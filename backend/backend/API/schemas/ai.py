from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator


# ---------------------------------------------------------------------------
# Scan request / response
# ---------------------------------------------------------------------------

class AIScanRequest(BaseModel):
    """Request body for the AI plant-scan endpoint."""
    plant_id: str = Field(..., description="MongoDB ObjectId of the plant to scan")
    image_base64: str = Field(
        ...,
        description=(
            "Base-64 encoded image string OR a data-URI "
            "(data:image/jpeg;base64,...) OR a public HTTPS URL"
        ),
    )
    heatmap_url: Optional[str] = Field(
        default=None, description="Optional URL of a pre-generated heat-map image"
    )


class ConfidenceSignal(BaseModel):
    score: float = Field(ge=0.0, le=1.0)
    observation: str

    @field_validator("score", mode="before")
    @classmethod
    def _coerce_score(cls, value: Any) -> float:
        if value is None:
            return 0.0
        return max(0.0, min(float(value), 1.0))


class ConfidenceBreakdown(BaseModel):
    leaf_color: ConfidenceSignal
    texture_pattern: ConfidenceSignal
    shape_deformation: ConfidenceSignal
    overall_health: ConfidenceSignal


class TreatmentStep(BaseModel):
    step: int
    action: str
    timing: str
    source: str


class RecommendedActions(BaseModel):
    immediate: str
    short_term: str
    long_term: str


class ScanReport(BaseModel):
    disease: str = ""
    summary: str
    confidence_breakdown: ConfidenceBreakdown
    affected_areas: List[str]
    treatment_plan: List[TreatmentStep] = Field(min_length=1)
    recommended_actions: RecommendedActions
    verified_sources: List[str]
    health_score: float = Field(ge=0.0, le=1.0)
    next_scan_days: int
    chat_narrative: str


class AIScanResponse(BaseModel):
    """Response from the AI scan endpoint."""
    scan_id: Any = Field(..., description="MongoDB ObjectId of the newly created scan record")
    report: ScanReport


# ---------------------------------------------------------------------------
# Chat request / response
# ---------------------------------------------------------------------------

class AIChatRequest(BaseModel):
    """Request body for the AI chat endpoint."""
    plant_id: str = Field(..., description="MongoDB ObjectId of the plant being discussed")
    message: str = Field(..., min_length=1, max_length=2000, description="User message text")


class ChatMessageDTO(BaseModel):
    id: Any
    plant_id: str
    user_id: Optional[str] = None
    role: str = Field(..., description="user | assistant | scan_event")
    content: str
    scan_id: Optional[Any] = None
    created_at: Any


class AIChatResponse(BaseModel):
    """Response from the AI chat endpoint."""
    response: str = Field(..., description="AI assistant reply text")
    messages: List[ChatMessageDTO] = Field(
        ..., description="Most recent 6 messages in the conversation thread"
    )


class VisionResult(BaseModel):
    plant: str
    disease: str
    confidence: float = Field(ge=0.0, le=1.0)
    severity: str
    raw_scores: Dict[str, float]
    low_confidence: bool = False
