from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from core.security import get_current_user
from schemas.scans import ScanCreateRequest, ScanResponse, ScansListResponse, ScanHistoryResponse
from services.scan_service import ScanService

router = APIRouter(prefix="/scans", tags=["scans"])


@router.post("", response_model=ScanResponse, status_code=status.HTTP_201_CREATED)
async def create_scan(
    request: ScanCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Create a new scan result."""
    service = ScanService(db)
    return await service.create_scan(current_user["user_id"], request)


@router.get("", response_model=ScansListResponse)
async def get_scans(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get all scans for the current user."""
    service = ScanService(db)
    scans = await service.get_user_scans(current_user["user_id"])
    return {"scans": scans}


@router.get("/latest", response_model=ScanResponse)
async def get_latest_scan(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get the latest scan for the current user."""
    service = ScanService(db)
    return await service.get_latest_scan(current_user["user_id"])


@router.get("/plant/{plant_id}", response_model=ScanHistoryResponse)
async def get_plant_scan_history(
    plant_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get scan history for a specific plant."""
    service = ScanService(db)
    scans = await service.get_plant_scans(plant_id, current_user["user_id"])
    
    # Get plant name from first scan or use placeholder
    plant_name = scans[0]["plantName"] if scans else plant_id
    
    return {
        "plantId": plant_id,
        "plantName": plant_name,
        "scans": scans
    }


@router.get("/{scan_id}", response_model=ScanResponse)
async def get_scan(
    scan_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get a specific scan by ID."""
    service = ScanService(db)
    return await service.get_scan_by_id(scan_id, current_user["user_id"])
