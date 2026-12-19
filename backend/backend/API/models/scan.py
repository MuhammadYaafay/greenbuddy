from datetime import datetime
from typing import Optional, List, Any, Dict
from pydantic import BaseModel, Field


class ScanResult(BaseModel):
    """MongoDB ScanResult model.

    The API layer stores user-facing summary fields (used by the mobile app).
    The AI layer (scan_history collection) stores these same fields plus the
    rich ``full_report_json`` and ``scan_summary`` string that the LLM layer
    writes.  Both layers share the same ``scan_history`` MongoDB collection.

    Field alignment with the LLM layer (ai_service/db/database.py):
    - ``disease``    (replaces ``diagnosis``)
    - ``confidence`` float 0-1 (was int 0-100)
    - ``health_score``         — computed by AI scan agent
    - ``full_report_json``     — full structured Gemini report
    - ``scan_summary``         — one-line human-readable summary
    - ``heatmap_url``          — optional heat-map image URL
    - ``treatment_applied``    — first recommended treatment action
    """
    id: Optional[str] = Field(default=None, alias="_id")
    # Ownership
    user_id: str
    plant_id: str = Field(alias="plant_id")  # LLM layer uses snake_case plant_id

    # Mobile-app friendly summary fields (kept for backwards compat)
    plantName: Optional[str] = None

    # Core AI fields — aligned with LLM layer (scan_history collection)
    disease: str  # Detected disease name (was "diagnosis" in old schema)
    confidence: float = Field(ge=0.0, le=1.0)  # 0.0–1.0 float (was int 0-100)
    severity: str  # Low | Medium | High | Critical
    health_score: float = Field(default=0.0, ge=0.0, le=1.0)
    scan_summary: Optional[str] = None          # One-line human summary
    heatmap_url: Optional[str] = None
    treatment_applied: Optional[str] = None
    full_report_json: Optional[Dict[str, Any]] = None  # Full Gemini JSON report

    # Legacy / mobile app fields (still accepted if provided by client)
    image: Optional[str] = None             # Base-64 or URL of the scanned image
    affectedAreas: Optional[List[str]] = None
    treatmentSteps: Optional[List[str]] = None

    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
