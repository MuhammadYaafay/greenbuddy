from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class CareTask(BaseModel):
    """MongoDB CareTask model."""
    id: Optional[str] = Field(default=None, alias="_id")
    user_id: str  # Reference to user
    plantId: str  # Reference to plant
    plantName: str
    type: str  # water, fertilize, prune, repot, mist
    description: str
    date: str  # ISO date string (YYYY-MM-DD)
    isCompleted: bool = False
    priority: str  # high, medium, low
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
