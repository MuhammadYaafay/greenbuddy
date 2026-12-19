from fastapi import HTTPException, status
from datetime import datetime
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import List

from schemas.scans import ScanCreateRequest


class ScanService:
    """Service layer for scan operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.scans_collection = db["scans"]

    async def create_scan(self, user_id: str, request: ScanCreateRequest) -> dict:
        """Create a new scan result."""
        scan_data = {
            "user_id": user_id,
            "plantId": request.plantId,
            "plantName": request.plantName,
            "timestamp": datetime.utcnow().isoformat(),
            "image": request.image,
            "diagnosis": request.diagnosis,
            "confidence": request.confidence,
            "severity": request.severity,
            "affectedAreas": request.affectedAreas,
            "treatmentSteps": request.treatmentSteps,
            "treatmentDuration": request.treatmentDuration,
            "created_at": datetime.utcnow()
        }

        result = await self.scans_collection.insert_one(scan_data)
        scan_data["_id"] = result.inserted_id
        return self._format_scan(scan_data)

    async def get_user_scans(self, user_id: str) -> List[dict]:
        """Get all scans for a user."""
        cursor = self.scans_collection.find({"user_id": user_id}).sort("created_at", -1)
        scans = []
        async for scan in cursor:
            scans.append(self._format_scan(scan))
        return scans

    async def get_plant_scans(self, plant_id: str, user_id: str) -> List[dict]:
        """Get all scans for a specific plant."""
        cursor = self.scans_collection.find({
            "user_id": user_id,
            "plantId": plant_id
        }).sort("created_at", -1)
        
        scans = []
        async for scan in cursor:
            scans.append(self._format_scan(scan))
        return scans

    async def get_latest_scan(self, user_id: str) -> dict:
        """Get the latest scan for user."""
        scan = await self.scans_collection.find_one(
            {"user_id": user_id},
            sort=[("created_at", -1)]
        )
        
        if not scan:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No scans found"
            )
        
        return self._format_scan(scan)

    async def get_scan_by_id(self, scan_id: str, user_id: str) -> dict:
        """Get a specific scan by ID."""
        try:
            scan = await self.scans_collection.find_one({
                "_id": ObjectId(scan_id),
                "user_id": user_id
            })
            if not scan:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Scan not found"
                )
            return self._format_scan(scan)
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid scan ID"
            )

    def _format_scan(self, scan: dict) -> dict:
        """Format scan data for response."""
        return {
            "id": str(scan["_id"]),
            "plantId": scan.get("plantId"),
            "plantName": scan.get("plantName"),
            "timestamp": scan.get("timestamp"),
            "image": scan.get("image"),
            "diagnosis": scan.get("diagnosis"),
            "confidence": scan.get("confidence"),
            "severity": scan.get("severity"),
            "affectedAreas": scan.get("affectedAreas"),
            "treatmentSteps": scan.get("treatmentSteps", []),
            "treatmentDuration": scan.get("treatmentDuration")
        }
