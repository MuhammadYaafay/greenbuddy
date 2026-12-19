from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from schemas.ai import ScanReport


class ScanCreateRequest(BaseModel):
    """AI-aligned request model for creating a scan."""
    plant_id: str = Field(..., description="MongoDB ObjectId of the plant to scan")
    image_base64: str = Field(
        ...,
        description=(
            "Base-64 encoded image string OR a data-URI "
            "(data:image/jpeg;base64,...) OR a public HTTPS URL"
        ),
    )
    heatmap_url: Optional[str] = Field(default=None, description="Optional heat-map image URL")


class ScanResponse(BaseModel):
    """Response model for AI scan generation."""
    scan_id: Any
    report: ScanReport


class ScanHistoryItemResponse(BaseModel):
    """Scan-history record stored by the AI scan pipeline."""
    id: Any
    plant_id: str
    disease: str
    confidence: float
    severity: str
    health_score: float
    full_report_json: Dict[str, Any]
    scan_summary: str
    heatmap_url: Optional[str] = None
    treatment_applied: Optional[str] = None
    created_at: Any


class ScansListResponse(BaseModel):
    """Response model for list of AI scan-history records."""
    scans: List[ScanHistoryItemResponse]


class ScanHistoryResponse(BaseModel):
    """Response model for scan history of a specific plant."""
    plant_id: str
    scans: List[ScanHistoryItemResponse]
