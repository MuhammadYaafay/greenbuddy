from pydantic import BaseModel, Field
from typing import List, Optional


class ScanCreateRequest(BaseModel):
    """Request model for creating a scan result."""
    plantId: str
    plantName: str
    image: str
    diagnosis: str
    confidence: int = Field(..., ge=0, le=100)
    severity: str = Field(..., description="healthy, mild, moderate, or severe")
    affectedAreas: str
    treatmentSteps: List[str]
    treatmentDuration: str


class ScanResponse(BaseModel):
    """Response model for scan data."""
    id: str = Field(..., alias="_id")
    plantId: str
    plantName: str
    timestamp: str
    image: str
    diagnosis: str
    confidence: int
    severity: str
    affectedAreas: str
    treatmentSteps: List[str]
    treatmentDuration: str

    class Config:
        populate_by_name = True


class ScansListResponse(BaseModel):
    """Response model for list of scans."""
    scans: List[ScanResponse]


class ScanHistoryResponse(BaseModel):
    """Response model for scan history of a plant."""
    plantId: str
    plantName: str
    scans: List[ScanResponse]
