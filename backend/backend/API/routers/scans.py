from datetime import datetime
import base64
from json import JSONDecodeError

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import ValidationError
from starlette.datastructures import UploadFile

from core.config import settings
from core.database import get_db
from core.security import get_current_user
from schemas.scans import (
    ScanCreateRequest,
    ScanHistoryItemResponse,
    ScanHistoryResponse,
    ScanResponse,
    ScansListResponse,
)
from services.cloudinary_service import CloudinaryService
from services.llm_service import LLMService
from services.rate_limit_service import rate_limiter

router = APIRouter(prefix="/scans", tags=["scan"])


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


async def _parse_scan_request(request: Request) -> ScanCreateRequest:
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
        return ScanCreateRequest.model_validate(payload)
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=exc.errors()) from exc


def _object_id_or_none(value: str) -> ObjectId | None:
    if ObjectId.is_valid(value):
        return ObjectId(value)
    return None


async def _ensure_plant_access(db: AsyncIOMotorDatabase, plant_id: str, user_id: str) -> None:
    object_id = _object_id_or_none(plant_id)
    query = {"id": plant_id, "user_id": user_id}
    if object_id is not None:
        query = {"$or": [{"_id": object_id, "user_id": user_id}, {"id": plant_id, "user_id": user_id}]}

    plant = await db["plants"].find_one(query, {"_id": 1})
    if not plant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")


def _normalize_datetime(value: object) -> object:
    if isinstance(value, datetime):
        return value.isoformat()
    return value


def _format_scan_history_item(scan: dict) -> dict:
    return {
        "id": str(scan.get("_id") or scan.get("id")),
        "plant_id": str(scan.get("plant_id") or ""),
        "disease": scan.get("disease") or "",
        "confidence": float(scan.get("confidence") or 0.0),
        "severity": scan.get("severity") or "",
        "health_score": float(scan.get("health_score") or 0.0),
        "full_report_json": scan.get("full_report_json") or {},
        "scan_summary": scan.get("scan_summary") or "",
        "heatmap_url": scan.get("heatmap_url"),
        "treatment_applied": scan.get("treatment_applied"),
        "created_at": _normalize_datetime(scan.get("created_at")),
    }


@router.post("", response_model=ScanResponse, status_code=status.HTTP_200_OK)
async def create_scan(
    request: Request,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Legacy path mapped to AI scan flow."""
    scan_limit = await rate_limiter.allow(
        key=f"legacy_scan:{current_user['user_id']}",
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
    await _ensure_plant_access(db, parsed_request.plant_id, current_user["user_id"])

    cloudinary_service = CloudinaryService()
    image_for_scan = await cloudinary_service.normalize_scan_image(
        image_input=parsed_request.image_base64,
        user_id=current_user["user_id"],
        plant_id=parsed_request.plant_id,
    )

    service = LLMService()
    return await service.run_scan(
        plant_id=parsed_request.plant_id,
        image_base64=image_for_scan,
        heatmap_url=parsed_request.heatmap_url,
    )


@router.get("", response_model=ScansListResponse)
async def get_scans(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Get all AI scan-history records for the current user."""
    plant_ids = []
    cursor = db["plants"].find({"user_id": current_user["user_id"]}, {"_id": 1, "id": 1})
    async for plant in cursor:
        plant_ids.append(str(plant.get("_id")))
        legacy_id = plant.get("id")
        if legacy_id:
            plant_ids.append(str(legacy_id))

    if not plant_ids:
        return {"scans": []}

    scan_cursor = db["scan_history"].find({"plant_id": {"$in": plant_ids}}).sort("created_at", -1)
    scans = []
    async for scan in scan_cursor:
        scans.append(_format_scan_history_item(scan))

    return {"scans": scans}


@router.get("/latest", response_model=ScanHistoryItemResponse)
async def get_latest_scan(
    plant_id: str = Query(..., description="Plant to fetch latest scan for"),
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Get the latest AI scan for a specific plant."""
    await _ensure_plant_access(db, plant_id, current_user["user_id"])

    scan = await db["scan_history"].find_one({"plant_id": plant_id}, sort=[("created_at", -1)])
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No scans found")
    return _format_scan_history_item(scan)


@router.get("/plant/{plant_id}", response_model=ScanHistoryResponse)
async def get_plant_scan_history(
    plant_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Get AI scan history for a specific plant."""
    await _ensure_plant_access(db, plant_id, current_user["user_id"])

    cursor = db["scan_history"].find({"plant_id": plant_id}).sort("created_at", -1)
    scans = []
    async for scan in cursor:
        scans.append(_format_scan_history_item(scan))

    return {"plant_id": plant_id, "scans": scans}


@router.get("/{scan_id}", response_model=ScanHistoryItemResponse)
async def get_scan(
    scan_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Get a specific AI scan-history record by ID."""
    object_id = _object_id_or_none(scan_id)
    if object_id is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid scan ID")

    scan = await db["scan_history"].find_one({"_id": object_id})
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")

    await _ensure_plant_access(db, str(scan.get("plant_id") or ""), current_user["user_id"])
    return _format_scan_history_item(scan)
