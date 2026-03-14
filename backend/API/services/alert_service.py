from fastapi import HTTPException, status
from datetime import datetime
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import List

from schemas.alerts import AlertCreateRequest


class AlertService:
    """Service layer for alert operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.alerts_collection = db["alerts"]

    async def create_alert(self, user_id: str, request: AlertCreateRequest) -> dict:
        """Create a new alert."""
        alert_data = {
            "user_id": user_id,
            "type": request.type,
            "title": request.title,
            "description": request.description,
            "plantName": request.plantName,
            "plantId": request.plantId,
            "priority": request.priority,
            "timestamp": datetime.utcnow().isoformat(),
            "isRead": False,
            "created_at": datetime.utcnow()
        }

        result = await self.alerts_collection.insert_one(alert_data)
        alert_data["_id"] = result.inserted_id
        return self._format_alert(alert_data)

    async def get_user_alerts(self, user_id: str) -> List[dict]:
        """Get all alerts for a user."""
        cursor = self.alerts_collection.find({"user_id": user_id}).sort("created_at", -1)
        alerts = []
        async for alert in cursor:
            alerts.append(self._format_alert(alert))
        return alerts

    async def mark_as_read(self, alert_id: str, user_id: str) -> dict:
        """Mark alert as read."""
        try:
            result = await self.alerts_collection.find_one_and_update(
                {"_id": ObjectId(alert_id), "user_id": user_id},
                {"$set": {"isRead": True}},
                return_document=True
            )
            
            if not result:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Alert not found"
                )
            return self._format_alert(result)
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid alert ID"
            )

    async def mark_all_as_read(self, user_id: str) -> dict:
        """Mark all alerts as read for user."""
        result = await self.alerts_collection.update_many(
            {"user_id": user_id, "isRead": False},
            {"$set": {"isRead": True}}
        )
        return {"modified_count": result.modified_count}

    async def dismiss_alert(self, alert_id: str, user_id: str) -> dict:
        """Delete/dismiss an alert."""
        try:
            result = await self.alerts_collection.delete_one({
                "_id": ObjectId(alert_id),
                "user_id": user_id
            })
            
            if result.deleted_count == 0:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Alert not found"
                )
            
            return {"message": "Alert dismissed"}
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid alert ID"
            )

    async def get_unread_count(self, user_id: str) -> dict:
        """Get count of unread alerts for user."""
        count = await self.alerts_collection.count_documents({
            "user_id": user_id,
            "isRead": False
        })
        return {"unread_count": count}

    def _format_alert(self, alert: dict) -> dict:
        """Format alert data for response."""
        return {
            "id": str(alert["_id"]),
            "type": alert.get("type"),
            "title": alert.get("title"),
            "description": alert.get("description"),
            "plantName": alert.get("plantName"),
            "plantId": alert.get("plantId"),
            "priority": alert.get("priority"),
            "timestamp": alert.get("timestamp"),
            "isRead": alert.get("isRead", False)
        }
