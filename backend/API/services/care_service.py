from fastapi import HTTPException, status
from datetime import datetime
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import List

from schemas.care import CareTaskCreateRequest, CareTaskUpdateRequest


class CareService:
    """Service layer for care task operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.tasks_collection = db["care_tasks"]

    async def create_task(self, user_id: str, request: CareTaskCreateRequest) -> dict:
        """Create a new care task."""
        task_data = {
            "user_id": user_id,
            "plantId": request.plantId,
            "plantName": request.plantName,
            "type": request.type,
            "description": request.description,
            "date": request.date,
            "isCompleted": False,
            "priority": request.priority,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        result = await self.tasks_collection.insert_one(task_data)
        task_data["_id"] = result.inserted_id
        return self._format_task(task_data)

    async def get_user_tasks(self, user_id: str) -> List[dict]:
        """Get all care tasks for a user."""
        cursor = self.tasks_collection.find({"user_id": user_id}).sort("date", 1)
        tasks = []
        async for task in cursor:
            tasks.append(self._format_task(task))
        return tasks

    async def get_tasks_by_date(self, user_id: str, date: str) -> List[dict]:
        """Get care tasks for a specific date."""
        cursor = self.tasks_collection.find({
            "user_id": user_id,
            "date": date
        }).sort("priority", 1)
        
        tasks = []
        async for task in cursor:
            tasks.append(self._format_task(task))
        return tasks

    async def toggle_task_completion(self, task_id: str, user_id: str) -> dict:
        """Toggle task completion status."""
        try:
            # Get current task to toggle the isCompleted field
            task = await self.tasks_collection.find_one({
                "_id": ObjectId(task_id),
                "user_id": user_id
            })
            
            if not task:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Task not found"
                )
            
            # Toggle completion status
            new_status = not task.get("isCompleted", False)
            
            result = await self.tasks_collection.find_one_and_update(
                {"_id": ObjectId(task_id), "user_id": user_id},
                {"$set": {"isCompleted": new_status, "updated_at": datetime.utcnow()}},
                return_document=True
            )
            
            return self._format_task(result)
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid task ID"
            )

    async def update_task(self, task_id: str, user_id: str, request: CareTaskUpdateRequest) -> dict:
        """Update a care task."""
        try:
            update_data = request.dict(exclude_unset=True)
            update_data["updated_at"] = datetime.utcnow()

            result = await self.tasks_collection.find_one_and_update(
                {"_id": ObjectId(task_id), "user_id": user_id},
                {"$set": update_data},
                return_document=True
            )
            
            if not result:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Task not found"
                )
            return self._format_task(result)
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid task ID"
            )

    async def delete_task(self, task_id: str, user_id: str) -> dict:
        """Delete a care task."""
        try:
            result = await self.tasks_collection.delete_one({
                "_id": ObjectId(task_id),
                "user_id": user_id
            })
            
            if result.deleted_count == 0:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Task not found"
                )
            
            return {"message": "Task deleted successfully"}
        except Exception as e:
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid task ID"
            )

    async def get_care_stats(self, user_id: str) -> dict:
        """Get care task statistics for user."""
        total = await self.tasks_collection.count_documents({"user_id": user_id})
        completed = await self.tasks_collection.count_documents({
            "user_id": user_id,
            "isCompleted": True
        })
        
        completion_rate = (completed / total * 100) if total > 0 else 0
        
        return {
            "total_tasks": total,
            "completed_tasks": completed,
            "completion_rate": round(completion_rate, 2)
        }

    def _format_task(self, task: dict) -> dict:
        """Format task data for response."""
        return {
            "id": str(task["_id"]),
            "plantId": task.get("plantId"),
            "plantName": task.get("plantName"),
            "type": task.get("type"),
            "description": task.get("description"),
            "date": task.get("date"),
            "isCompleted": task.get("isCompleted", False),
            "priority": task.get("priority")
        }
