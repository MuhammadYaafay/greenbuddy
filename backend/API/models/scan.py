from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class ScanResult(BaseModel):
    """MongoDB ScanResult model."""
    id: Optional[str] = Field(default=None, alias="_id")
    user_id: str  # Reference to user
    plantId: str  # Reference to plant
    plantName: str
    timestamp: str  # ISO datetime string
    image: str  # Base64 or URL
    diagnosis: str
    confidence: int  # 0-100
    severity: str  # healthy, mild, moderate, severe
    affectedAreas: str
    treatmentSteps: List[str]
    treatmentDuration: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
