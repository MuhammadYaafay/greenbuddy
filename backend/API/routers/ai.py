from __future__ import annotations

"""AI router — exposes embedded AI features through the authenticated API.

All endpoints require a valid JWT bearer token (same as every other route in
this API). Internally they delegate to LLMService, which runs agents in-process
inside the same API server.

Swagger tags: "ai"
"""

import base64
import logging
from json import JSONDecodeError

from fastapi import APIRouter, BackgroundTasks, Depends, status
from fastapi import HTTPException, Request
from pydantic import ValidationError
from starlette.datastructures import UploadFile

from core.config import settings
from core.security import get_current_user
from schemas.ai import AIScanRequest, AIScanResponse, AIChatRequest, AIChatResponse
from services.cloudinary_service import CloudinaryService
from services.llm_service import LLMService
from services.rate_limit_service import rate_limiter

router = APIRouter(prefix="/ai", tags=["ai"])

LOGGER = logging.getLogger(__name__)


def _pick_form_value(form: dict, *keys: str) -> str | None:
    for key in keys:
        value = form.get(key)
        if value is None:
            continue
        if isinstance(value, UploadFile):
            continue
        if isinstance(value, str):
            stripped = value.strip()
            if stripped:
                return stripped
            continue
        return str(value)
    return None


async def _parse_scan_request(request: Request) -> AIScanRequest:
    content_type = (request.headers.get("content-type") or "").lower()

    payload: dict
    if "multipart/form-data" in content_type:
        form = await request.form()

        image_value = (
            form.get("image")
            or form.get("file")
            or form.get("photo")
            or form.get("scan_image")
            or form.get("scanImage")
        )
        image_base64 = _pick_form_value(
            form,
            "image_base64",
            "imageBase64",
            "image",
            "photo",
            "scan_image",
            "scanImage",
        )

        if isinstance(image_value, UploadFile):
            file_bytes = await image_value.read()
            if not file_bytes:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image is empty")

            mime_type = image_value.content_type or "application/octet-stream"
            if not mime_type.startswith("image/"):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Uploaded file must be an image",
                )

            encoded = base64.b64encode(file_bytes).decode("ascii")
            image_base64 = f"data:{mime_type};base64,{encoded}"
        elif isinstance(image_value, str) and image_value.strip():
            image_base64 = image_value.strip()

        payload = {
            "plant_id": _pick_form_value(form, "plant_id", "plantId"),
            "image_base64": image_base64,
            "heatmap_url": _pick_form_value(form, "heatmap_url", "heatmapUrl"),
        }
    else:
        try:
            raw_payload = await request.json()
        except (JSONDecodeError, ValueError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Request body must be valid JSON or multipart form-data",
            )

        if not isinstance(raw_payload, dict):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="JSON request body must be an object",
            )

        payload = {
            "plant_id": raw_payload.get("plant_id") or raw_payload.get("plantId"),
            "image_base64": (
                raw_payload.get("image_base64")
                or raw_payload.get("imageBase64")
                or raw_payload.get("image")
                or raw_payload.get("photo")
                or raw_payload.get("scan_image")
                or raw_payload.get("scanImage")
            ),
            "heatmap_url": raw_payload.get("heatmap_url") or raw_payload.get("heatmapUrl"),
        }

    if not payload.get("image_base64"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image is required. Send image file field 'image' or a non-empty image_base64 string.",
        )

    try:
        return AIScanRequest.model_validate(payload)
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=exc.errors()) from exc


# ---------------------------------------------------------------------------
# Plant Scan — AI analysis
# ---------------------------------------------------------------------------

@router.post(
    "/scan",
    response_model=AIScanResponse,
    status_code=status.HTTP_200_OK,
    summary="Analyse a plant image with the AI model",
    description=(
        "Submit a Base-64 encoded plant photo (or a public image URL) for the "
        "full AI-powered diagnostic pipeline in this same API process:\n\n"
        "1. **Vision model** (HuggingFace Gradio space) classifies the disease and "
        "produces a confidence score.\n"
        "2. **RAG** retrieves relevant treatment knowledge from the Pinecone vector "
        "store.\n"
        "3. **Gemini** generates a structured JSON diagnostic report.\n"
        "4. The scan is persisted to *scan_history* in MongoDB.\n"
        "5. A *scan_event* chat message is automatically inserted for the plant.\n\n"
        "Returns the new scan document ID and the full structured report."
    ),
    responses={
        200: {"description": "Scan completed; returns scan_id and full diagnostic report"},
        400: {"description": "plant_id or image format is invalid"},
        401: {"description": "Missing or invalid bearer token"},
        404: {"description": "Plant not found"},
        429: {"description": "Rate limited — too many requests, retry after the indicated delay"},
        502: {"description": "Vision model or AI generation temporarily unavailable"},
    },
)
async def ai_scan(
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> AIScanResponse:
    """Analyse a plant image and persist the AI diagnostic report."""
    scan_limit = await rate_limiter.allow(
        key=f"ai_scan:{current_user['user_id']}",
        max_requests=settings.AI_SCAN_RATE_LIMIT_COUNT,
        window_seconds=settings.AI_SCAN_RATE_LIMIT_WINDOW_SECONDS,
    )
    if not scan_limit.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many scan requests. Please retry shortly.",
            headers={"Retry-After": str(scan_limit.retry_after_seconds)},
        )

    parsed_request = await _parse_scan_request(request)

    cloudinary_service = CloudinaryService()
    image_for_scan = await cloudinary_service.normalize_scan_image(
        image_input=parsed_request.image_base64,
        user_id=current_user["user_id"],
        plant_id=parsed_request.plant_id,
    )

    service = LLMService()
    result = await service.run_scan(
        plant_id=parsed_request.plant_id,
        image_base64=image_for_scan,
        heatmap_url=parsed_request.heatmap_url,
    )
    return AIScanResponse(**result)


# ---------------------------------------------------------------------------
# Plant Chat — AI assistant
# ---------------------------------------------------------------------------

@router.post(
    "/chat",
    response_model=AIChatResponse,
    status_code=status.HTTP_200_OK,
    summary="Send a message to the plant-care AI assistant",
    description=(
        "Send a natural-language question or message about a specific plant and "
        "receive a context-aware reply from the GreenBuddy AI assistant.\n\n"
        "The assistant uses:\n"
        "- The plant's full profile (name, type, age, location)\n"
        "- The plant's complete scan history\n"
        "- A rolling conversation summary + the 6 most recent messages\n"
        "- RAG-retrieved knowledge base articles (Pinecone)\n"
        "- Gemini LLM for natural response generation\n\n"
        "Older messages are automatically summarised in the background when the "
        "conversation exceeds 20 messages.\n\n"
        "Returns the assistant reply and the 6 most recent messages in the thread."
    ),
    responses={
        200: {"description": "AI reply and updated message list"},
        401: {"description": "Missing or invalid bearer token"},
        404: {"description": "Plant not found"},
        502: {"description": "AI assistant temporarily unavailable"},
    },
)
async def ai_chat(
    request: AIChatRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
) -> AIChatResponse:
    """Send a user message and get the AI assistant's plant-care reply."""
    chat_limit = await rate_limiter.allow(
        key=f"ai_chat:{current_user['user_id']}",
        max_requests=settings.AI_CHAT_RATE_LIMIT_COUNT,
        window_seconds=settings.AI_CHAT_RATE_LIMIT_WINDOW_SECONDS,
    )
    if not chat_limit.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many chat requests. Please retry shortly.",
            headers={"Retry-After": str(chat_limit.retry_after_seconds)},
        )

    service = LLMService()
    result = await service.run_chat(
        plant_id=request.plant_id,
        user_id=current_user["user_id"],
        message=request.message,
        background_tasks=background_tasks,
    )
    return AIChatResponse(**result)
