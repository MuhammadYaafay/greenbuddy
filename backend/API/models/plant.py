from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class Plant(BaseModel):
    """MongoDB Plant model."""
    id: Optional[str] = Field(default=None, alias="_id")
    user_id: str  # Reference to user who owns this plant
    name: str
    type: str  # Succulent, Fern, Flowering, Vegetable, Herb, Tree
    location: str  # Indoor or Outdoor
    age_months: Optional[int] = None  # Plant age in months — used by AI scan/chat prompts
    healthScore: int = 0  # Starts neutral and is updated by AI scans
    health_score: float = 0.0  # Starts neutral and is updated by AI scans
    image: Optional[str] = None
    lastWatered: str  # ISO date string
    nextWaterDate: str  # ISO date string
    sunlight: str
    wateringFrequency: str
    fertilizeFrequency: str
    notes: Optional[str] = None
    addedDate: str  # ISO date string
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
