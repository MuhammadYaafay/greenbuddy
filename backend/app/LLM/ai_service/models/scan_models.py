from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator


class ScanRequest(BaseModel):
    plant_id: str
    image_base64: str
    heatmap_url: Optional[str] = None


class ConfidenceSignal(BaseModel):
    score: float = 0.0
    observation: str = ""

    @field_validator("score", mode="before")
    @classmethod
    def _coerce_score(cls, v: Any) -> float:
        if v is None:
            return 0.0
        return max(0.0, min(float(v), 1.0))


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
    summary: str
    confidence_breakdown: ConfidenceBreakdown
    affected_areas: List[str]
    treatment_plan: List[TreatmentStep]
    recommended_actions: RecommendedActions
    verified_sources: List[str]
    health_score: float = Field(ge=0, le=1)
    next_scan_days: int
    chat_narrative: str


class ScanResponse(BaseModel):
    scan_id: Any
    report: ScanReport


class VisionResult(BaseModel):
    plant: str
    disease: str
    confidence: float = Field(ge=0, le=1)
    severity: str
    raw_scores: Dict[str, float]
    low_confidence: bool = False
