from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional


SEVERITY_PENALTY = {
    "Low": 0.10,
    "Medium": 0.25,
    "High": 0.40,
    "Critical": 0.55,
}


def _estimate_health_score(current_scan: Dict[str, Any]) -> float:
    confidence = float(current_scan.get("confidence", 0.0))
    severity = str(current_scan.get("severity", "Medium"))
    penalty = SEVERITY_PENALTY.get(severity, 0.25)
    score = max(0.0, min(1.0, (1.0 - penalty) * (1.0 - (confidence * 0.3))))
    return round(score, 3)


def _trend_label(delta: float) -> str:
    if delta >= 0.15:
        return "Significant Improvement"
    if delta >= 0.05:
        return "Mild Improvement"
    if delta > -0.05:
        return "Stable"
    if delta > -0.15:
        return "Mild Decline"
    return "Significant Decline"


def compare_scans(previous_scan: Optional[Dict[str, Any]], current_scan: Dict[str, Any]) -> Dict[str, Any]:
    if previous_scan is None:
        return {
            "is_first_scan": True,
            "health_delta": None,
            "health_improved": None,
            "severity_changed": None,
            "previous_severity": None,
            "current_severity": current_scan.get("severity"),
            "previous_disease": None,
            "current_disease": current_scan.get("disease"),
            "treatment_was_applied": None,
            "previous_treatment": None,
            "days_between_scans": None,
            "trend_label": "Stable",
        }

    previous_health = float(previous_scan.get("health_score", 0.0))
    current_health = _estimate_health_score(current_scan)
    health_delta = round(current_health - previous_health, 3)

    previous_severity = str(previous_scan.get("severity", "Unknown"))
    current_severity = str(current_scan.get("severity", "Unknown"))
    previous_disease = str(previous_scan.get("disease", "Unknown"))
    current_disease = str(current_scan.get("disease", "Unknown"))
    previous_treatment = previous_scan.get("treatment_applied")
    treatment_was_applied = bool(previous_treatment)

    previous_time = previous_scan.get("created_at")
    days_between: Optional[int] = None
    if isinstance(previous_time, datetime):
        days_between = max((datetime.utcnow() - previous_time).days, 0)

    return {
        "is_first_scan": False,
        "health_delta": health_delta,
        "health_improved": health_delta > 0,
        "severity_changed": previous_severity != current_severity,
        "previous_severity": previous_severity,
        "current_severity": current_severity,
        "previous_disease": previous_disease,
        "current_disease": current_disease,
        "treatment_was_applied": treatment_was_applied,
        "previous_treatment": previous_treatment,
        "days_between_scans": days_between,
        "trend_label": _trend_label(health_delta),
    }
