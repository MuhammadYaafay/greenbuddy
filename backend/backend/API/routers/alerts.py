from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from core.security import get_current_user
from schemas.alerts import AlertCreateRequest, AlertResponse, AlertsListResponse, AlertMarkReadRequest, AlertUnreadCountResponse
from services.alert_service import AlertService

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.post("", response_model=AlertResponse, status_code=status.HTTP_201_CREATED)
async def create_alert(
    request: AlertCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Create a new alert."""
    service = AlertService(db)
    return await service.create_alert(current_user["user_id"], request)


@router.get("", response_model=AlertsListResponse)
async def get_alerts(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get all alerts for the current user."""
    service = AlertService(db)
    alerts = await service.get_user_alerts(current_user["user_id"])
    return {"alerts": alerts}


@router.put("/{alert_id}/read", response_model=AlertResponse)
async def mark_alert_as_read(
    alert_id: str,
    request: AlertMarkReadRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Mark an alert as read."""
    service = AlertService(db)
    return await service.mark_as_read(alert_id, current_user["user_id"])


@router.put("/mark-all-read")
async def mark_all_alerts_as_read(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Mark all alerts as read for the user."""
    service = AlertService(db)
    return await service.mark_all_as_read(current_user["user_id"])


@router.delete("/{alert_id}")
async def dismiss_alert(
    alert_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Dismiss/delete an alert."""
    service = AlertService(db)
    return await service.dismiss_alert(alert_id, current_user["user_id"])


@router.get("/unread/count", response_model=AlertUnreadCountResponse)
async def get_unread_count(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get count of unread alerts for the user."""
    service = AlertService(db)
    return await service.get_unread_count(current_user["user_id"])
