from __future__ import annotations

"""AI router — exposes embedded AI features through the authenticated API.

All endpoints require a valid JWT bearer token (same as every other route in
this API). Internally they delegate to LLMService, which runs agents in-process
inside the same API server.

Swagger tags: "ai"
"""

from fastapi import APIRouter, BackgroundTasks, Depends, status

from core.security import get_current_user
from schemas.ai import AIScanRequest, AIScanResponse, AIChatRequest, AIChatResponse
from services.llm_service import LLMService

router = APIRouter(prefix="/ai", tags=["ai"])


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
        502: {"description": "Vision model or AI generation temporarily unavailable"},
    },
)
async def ai_scan(
    request: AIScanRequest,
    current_user: dict = Depends(get_current_user),
) -> AIScanResponse:
    """Analyse a plant image and persist the AI diagnostic report."""
    service = LLMService()
    result = await service.run_scan(
        plant_id=request.plant_id,
        image_base64=request.image_base64,
        heatmap_url=request.heatmap_url,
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
    service = LLMService()
    result = await service.run_chat(
        plant_id=request.plant_id,
        user_id=current_user["user_id"],
        message=request.message,
        background_tasks=background_tasks,
    )
    return AIChatResponse(**result)
