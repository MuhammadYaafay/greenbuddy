from pydantic import BaseModel, Field
from typing import List, Optional


class CareTaskCreateRequest(BaseModel):
    """Request model for creating a care task."""
    plantId: str
    plantName: str
    type: str = Field(..., description="water, fertilize, prune, repot, or mist")
    description: str
    date: str
    priority: str = Field(..., description="high, medium, or low")


class CareTaskUpdateRequest(BaseModel):
    """Request model for updating a care task."""
    type: Optional[str] = None
    description: Optional[str] = None
    date: Optional[str] = None
    isCompleted: Optional[bool] = None
    priority: Optional[str] = None


class CareTaskResponse(BaseModel):
    """Response model for care task data."""
    id: str = Field(..., alias="_id")
    plantId: str
    plantName: str
    type: str
    description: str
    date: str
    isCompleted: bool
    priority: str

    class Config:
        populate_by_name = True


class CareTasksListResponse(BaseModel):
    """Response model for list of care tasks."""
    tasks: List[CareTaskResponse]


class CareTasksByDateResponse(BaseModel):
    """Response model for care tasks by date."""
    date: str
    tasks: List[CareTaskResponse]


class CareStatsResponse(BaseModel):
    """Response model for care statistics."""
    total_tasks: int
    completed_tasks: int
    completion_rate: float
