from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from core.security import get_current_user
from schemas.care import CareTaskCreateRequest, CareTaskUpdateRequest, CareTaskResponse, CareTasksListResponse, CareTasksByDateResponse, CareStatsResponse
from services.care_service import CareService

router = APIRouter(prefix="/care", tags=["care"])


@router.post("", response_model=CareTaskResponse, status_code=status.HTTP_201_CREATED)
async def create_care_task(
    request: CareTaskCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Create a new care task."""
    service = CareService(db)
    return await service.create_task(current_user["user_id"], request)


@router.get("", response_model=CareTasksListResponse)
async def get_care_tasks(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get all care tasks for the current user."""
    service = CareService(db)
    tasks = await service.get_user_tasks(current_user["user_id"])
    return {"tasks": tasks}


@router.get("/by-date/{date}", response_model=CareTasksByDateResponse)
async def get_tasks_by_date(
    date: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get care tasks for a specific date (format: YYYY-MM-DD)."""
    service = CareService(db)
    tasks = await service.get_tasks_by_date(current_user["user_id"], date)
    return {"date": date, "tasks": tasks}


@router.put("/{task_id}/toggle", response_model=CareTaskResponse)
async def toggle_task_completion(
    task_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Toggle task completion status."""
    service = CareService(db)
    return await service.toggle_task_completion(task_id, current_user["user_id"])


@router.put("/{task_id}", response_model=CareTaskResponse)
async def update_care_task(
    task_id: str,
    request: CareTaskUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Update a care task."""
    service = CareService(db)
    return await service.update_task(task_id, current_user["user_id"], request)


@router.delete("/{task_id}")
async def delete_care_task(
    task_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Delete a care task."""
    service = CareService(db)
    return await service.delete_task(task_id, current_user["user_id"])


@router.get("/stats/summary", response_model=CareStatsResponse)
async def get_care_stats(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get care task statistics for the user."""
    service = CareService(db)
    return await service.get_care_stats(current_user["user_id"])
