from datetime import datetime

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from core.security import get_current_user
from schemas.scans import (
    ScanCreateRequest,
    ScanHistoryItemResponse,
    ScanHistoryResponse,
    ScanResponse,
    ScansListResponse,
)
from services.llm_service import LLMService

router = APIRouter(prefix="/scans", tags=["scan"])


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
    request: ScanCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Legacy path mapped to AI scan flow."""
    await _ensure_plant_access(db, request.plant_id, current_user["user_id"])

    service = LLMService()
    return await service.run_scan(
        plant_id=request.plant_id,
        image_base64=request.image_base64,
        heatmap_url=request.heatmap_url,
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
