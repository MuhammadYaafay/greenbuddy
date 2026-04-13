from fastapi import HTTPException, status
from datetime import datetime
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import List

from schemas.plants import PlantCreateRequest, PlantUpdateRequest
from services.cloudinary_service import CloudinaryService


class PlantService:
    """Service layer for plant operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.plants_collection = db["plants"]

    async def create_plant(self, user_id: str, request: PlantCreateRequest) -> dict:
        """Create a new plant for user."""
        now = datetime.utcnow().isoformat()
        plant_object_id = ObjectId()

        cloudinary_service = CloudinaryService()
        image_value = await cloudinary_service.normalize_plant_image(
            image_input=request.image or "",
            user_id=user_id,
            plant_id=str(plant_object_id),
        )
        
        plant_data = {
            "_id": plant_object_id,
            "user_id": user_id,
            "name": request.name,
            "type": request.type,
            "location": request.location,
            "age_months": request.age_months,  # Used by AI scan/chat prompts
            "healthScore": 75,  # Default display health score (0-100)
            "health_score": 0.75,  # Default float health score (0.0-1.0) updated by AI layer
            "image": image_value,
            "lastWatered": now,
            "nextWaterDate": now,
            "sunlight": request.sunlight,
            "wateringFrequency": request.wateringFrequency,
            "fertilizeFrequency": request.fertilizeFrequency,
            "notes": request.notes or "",
            "addedDate": now,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        result = await self.plants_collection.insert_one(plant_data)
        plant_data["_id"] = result.inserted_id
        return self._format_plant(plant_data)

    async def get_user_plants(self, user_id: str) -> List[dict]:
        """Get all plants for a user."""
        cursor = self.plants_collection.find({"user_id": user_id})
        plants = []
        async for plant in cursor:
            plants.append(self._format_plant(plant))
        return plants

    async def get_plant_by_id(self, plant_id: str, user_id: str) -> dict:
        """Get a specific plant by ID (verify user ownership)."""
        try:
            plant = await self.plants_collection.find_one({
                "_id": ObjectId(plant_id),
                "user_id": user_id
            })
            if not plant:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Plant not found"
                )
            return self._format_plant(plant)
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid plant ID"
            )

    async def update_plant(self, plant_id: str, user_id: str, request: PlantUpdateRequest) -> dict:
        """Update a plant."""
        try:
            update_data = request.dict(exclude_unset=True)
            update_data["updated_at"] = datetime.utcnow()

            result = await self.plants_collection.find_one_and_update(
                {"_id": ObjectId(plant_id), "user_id": user_id},
                {"$set": update_data},
                return_document=True
            )
            
            if not result:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Plant not found"
                )
            return self._format_plant(result)
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid plant ID"
            )

    async def delete_plant(self, plant_id: str, user_id: str) -> dict:
        """Delete a plant."""
        try:
            result = await self.plants_collection.delete_one({
                "_id": ObjectId(plant_id),
                "user_id": user_id
            })
            
            if result.deleted_count == 0:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Plant not found"
                )
            
            return {"message": "Plant deleted successfully"}
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid plant ID"
            )

    def _format_plant(self, plant: dict) -> dict:
        """Format plant data for response."""
        return {
            "id": str(plant["_id"]),
            "name": plant.get("name"),
            "type": plant.get("type"),
            "location": plant.get("location"),
            "age_months": plant.get("age_months"),
            "healthScore": plant.get("healthScore", 75),
            "health_score": plant.get("health_score", 0.75),
            "image": plant.get("image", ""),
            "lastWatered": plant.get("lastWatered"),
            "nextWaterDate": plant.get("nextWaterDate"),
            "sunlight": plant.get("sunlight"),
            "wateringFrequency": plant.get("wateringFrequency"),
            "fertilizeFrequency": plant.get("fertilizeFrequency"),
            "notes": plant.get("notes", ""),
            "addedDate": plant.get("addedDate")
        }
