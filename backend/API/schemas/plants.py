from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


class PlantCreateRequest(BaseModel):
    """Request model for creating a plant."""
    name: str = Field(..., min_length=1, max_length=100)
    type: str = Field(..., description="Plant type: Succulent, Fern, Flowering, Vegetable, Herb, Tree")
    location: str = Field(..., description="Location: Indoor or Outdoor")
    age_months: Optional[int] = Field(default=None, ge=0, description="Plant age in months")
    image: Optional[str] = None
    sunlight: str
    wateringFrequency: str
    fertilizeFrequency: str
    notes: Optional[str] = None


class PlantUpdateRequest(BaseModel):
    """Request model for updating a plant."""
    name: Optional[str] = None
    type: Optional[str] = None
    location: Optional[str] = None
    age_months: Optional[int] = Field(default=None, ge=0)
    image: Optional[str] = None
    sunlight: Optional[str] = None
    wateringFrequency: Optional[str] = None
    fertilizeFrequency: Optional[str] = None
    notes: Optional[str] = None
    lastWatered: Optional[str] = None
    nextWaterDate: Optional[str] = None


class PlantResponse(BaseModel):
    """Response model for plant data."""
    id: str = Field(..., alias="_id")
    name: str
    type: str
    location: str
    age_months: Optional[int] = None
    healthScore: int
    health_score: float = 0.75
    image: Optional[str] = None
    lastWatered: str
    nextWaterDate: str
    sunlight: str
    wateringFrequency: str
    fertilizeFrequency: str
    notes: Optional[str] = None
    addedDate: str

    class Config:
        populate_by_name = True


class PlantsListResponse(BaseModel):
    """Response model for list of plants."""
    plants: List[PlantResponse]
