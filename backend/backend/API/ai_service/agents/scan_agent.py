from __future__ import annotations

import json
import logging
import re
from datetime import datetime
from typing import Any, Dict, List

from pydantic import ValidationError

from core.ai_database import AIDatabase
from ai_service.gemini.client import GeminiClient, GeminiClientError, GeminiRateLimitError
from ai_service.prompts.scan_prompt import build_scan_prompt
from schemas.ai import ScanReport
from ai_service.utils.scan_comparator import compare_scans
from ai_service.vision.client import VisionClient, VisionClientError


LOGGER = logging.getLogger(__name__)


class PlantNotFoundError(Exception):
    pass


class VisionUnavailableError(Exception):
    pass


class AIServiceUnavailableError(Exception):
    pass


class AIRateLimitError(Exception):
    """Raised when the upstream AI provider (Gemini) is rate-limited."""
    pass


class ScanAgent:
    def __init__(
        self,
        database: AIDatabase,
        vision_client: VisionClient,
        rag_retriever: Any,
        rag_enabled: bool,
        gemini_client: GeminiClient,
    ) -> None:
        self._database = database
        self._vision = vision_client
        self._rag = rag_retriever
        self._rag_enabled = rag_enabled
        self._gemini = gemini_client

    @staticmethod
    def _force_json_parse(raw_text: str) -> Dict[str, Any]:
        text = raw_text.strip()
        # Strip markdown code fences that Gemini often adds
        if text.startswith("```"):
            lines = text.split("\n")
            # Remove first line (```json) and last line (```)
            lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            text = "\n".join(lines).strip()
        parsed = json.loads(text)
        if not isinstance(parsed, dict):
            raise ValueError("Gemini response is not a JSON object")
        return parsed

    @staticmethod
    def _compute_health_score(confidence_breakdown: Dict[str, Any]) -> float:
        score_keys = ["leaf_color", "texture_pattern", "shape_deformation", "overall_health"]
        scores = []
        for key in score_keys:
            item = confidence_breakdown.get(key, {})
            score = float(item.get("score", 0.0))
            scores.append(score)
        if not scores:
            return 0.0
        return round(sum(scores) / len(scores), 3)

    @staticmethod
    def _build_scan_summary(
        date_value: datetime,
        disease: str,
        severity: str,
        confidence: float,
        first_treatment: str,
    ) -> str:
        date_str = date_value.strftime("%Y-%m-%d")
        confidence_pct = round(confidence * 100, 1)
        return (
            f"{date_str}: Detected {disease} ({severity} severity, {confidence_pct}% confidence). "
            f"Treatment: {first_treatment}."
        )

    @staticmethod
    def _normalize_token(value: Any) -> str:
        return str(value or "").strip().lower().replace("-", " ").replace("_", " ")

    @classmethod
    def _is_plant_mismatch(cls, profile_type: Any, detected_plant: Any) -> bool:
        expected = cls._normalize_token(profile_type)
        detected = cls._normalize_token(detected_plant)
        if not expected or not detected:
            return False
        # Extract first meaningful word from detected (handles "Squash___Powdery_Mildew")
        detected_first = re.split(r"[_\s]+", detected)[0].strip()
        if not detected_first:
            return False
        if expected in detected or detected in expected:
            return False
        if expected in detected_first or detected_first in expected:
            return False
        return True

    @staticmethod
    def _generic_safe_treatment_steps() -> List[Dict[str, Any]]:
        return [
            {
                "step": 1,
                "action": "Isolate the plant and remove visibly affected leaves with sterilized scissors.",
                "timing": "Immediately",
                "source": "Safe fallback protocol",
            },
            {
                "step": 2,
                "action": "Avoid overhead watering; water at soil level and improve airflow around the plant.",
                "timing": "Next 7 days",
                "source": "Safe fallback protocol",
            },
            {
                "step": 3,
                "action": "Monitor symptom progression daily and re-scan in 7 days for a more confident diagnosis.",
                "timing": "Daily monitoring",
                "source": "Safe fallback protocol",
            },
        ]

    @staticmethod
    def _extract_sources(rag_chunks: List[Dict[str, Any]]) -> List[str]:
        sources: List[str] = []
        for chunk in rag_chunks:
            source = str(chunk.get("source") or "").strip()
            if not source:
                continue
            page = chunk.get("page_number")
            label = f"{source} (p. {page})" if page not in (None, "", "N/A") else source
            if label not in sources:
                sources.append(label)
        return sources

    def _enforce_report_minimums(
        self,
        report_dict: Dict[str, Any],
        rag_chunks: List[Dict[str, Any]],
        plant_type: Any,
        detected_plant: Any,
    ) -> Dict[str, Any]:
        patched = dict(report_dict)

        treatment_plan = patched.get("treatment_plan")
        if not isinstance(treatment_plan, list):
            treatment_plan = []

        # Only use safe fallback if treatment_plan is completely missing AND
        # there is a confirmed plant type mismatch. Never replace a valid plan.
        if not treatment_plan and self._is_plant_mismatch(plant_type, detected_plant):
            patched["treatment_plan"] = self._generic_safe_treatment_steps()
        elif not treatment_plan:
            # Gemini returned empty list but no mismatch — use safe fallback
            patched["treatment_plan"] = self._generic_safe_treatment_steps()
        else:
            # Gemini returned a real treatment plan — always keep it
            patched["treatment_plan"] = treatment_plan

        verified_sources = patched.get("verified_sources")
        if not isinstance(verified_sources, list):
            verified_sources = []

        if self._rag_enabled and not verified_sources:
            retrieved_sources = self._extract_sources(rag_chunks)
            if not retrieved_sources:
                retrieved_sources = ["RAG knowledge base (no high-score chunk returned)"]
            patched["verified_sources"] = retrieved_sources
        else:
            patched["verified_sources"] = verified_sources

        return patched

    async def run(self, plant_id: str, image_base64: str, heatmap_url: str | None = None) -> Dict[str, Any]:
        plant = await self._database.get_plant_by_id(plant_id)
        if plant is None:
            raise PlantNotFoundError("Plant not found")

        previous_scan = await self._database.get_latest_scan(plant_id)

        try:
            vision_result = await self._vision.predict(image_base64=image_base64)
        except VisionClientError as exc:
            raise VisionUnavailableError(str(exc)) from exc

        comparison_data = compare_scans(previous_scan=previous_scan, current_scan=vision_result.model_dump())

        rag_chunks = self._rag.retrieve(
            query=f"{plant.get('type', '')} {vision_result.disease}".strip(),
            top_k=None,
            min_score=None,
            plant_name=str(plant.get("name") or plant.get("type") or vision_result.plant),
            disease_name=vision_result.disease,
        )
        rag_context = self._rag.format_for_prompt(rag_chunks)

        prompt = build_scan_prompt(
            plant_profile=plant,
            vision_output=vision_result.model_dump(),
            comparison_data=comparison_data,
            rag_context=rag_context,
        )

        try:
            raw_response = await self._gemini.generate_text(prompt)
        except GeminiRateLimitError as exc:
            raise AIRateLimitError(str(exc)) from exc
        except GeminiClientError as exc:
            raise AIServiceUnavailableError(str(exc)) from exc

        report_dict: Dict[str, Any]
        try:
            report_dict = self._force_json_parse(raw_response)
        except Exception:
            retry_prompt = (
                f"{prompt}\n\n"
                "IMPORTANT RETRY INSTRUCTION: Your previous response was invalid. "
                "Return ONLY valid JSON matching the schema, with no markdown and no extra text."
            )
            try:
                raw_response = await self._gemini.generate_text(retry_prompt)
                report_dict = self._force_json_parse(raw_response)
            except Exception as exc:
                LOGGER.error("Gemini raw response on JSON parse failure: %s", raw_response)
                raise AIServiceUnavailableError("Gemini returned invalid JSON after retry") from exc

        report_dict = self._enforce_report_minimums(
            report_dict=report_dict,
            rag_chunks=rag_chunks,
            plant_type=plant.get("type"),
            detected_plant=vision_result.plant,
        )

        disease_name = (
            str(
                report_dict.get("disease")
                or report_dict.get("disease_name")
                or report_dict.get("classification")
                or report_dict.get("predicted_class")
                or ""
            )
            .strip()
        )
        if not disease_name:
            disease_name = str(vision_result.disease or "").strip()
        report_dict["disease"] = disease_name

        try:
            report = ScanReport.model_validate(report_dict)
        except ValidationError as exc:
            LOGGER.error("Gemini raw response on schema validation failure: %s", raw_response)
            raise AIServiceUnavailableError(f"Gemini response schema invalid: {exc}") from exc

        final_health_score = self._compute_health_score(report.confidence_breakdown.model_dump())
        report_dict["health_score"] = final_health_score

        first_treatment = "No treatment provided"
        if report.treatment_plan:
            first_treatment = report.treatment_plan[0].action

        scan_summary = self._build_scan_summary(
            date_value=datetime.utcnow(),
            disease=vision_result.disease,
            severity=vision_result.severity,
            confidence=vision_result.confidence,
            first_treatment=first_treatment,
        )

        scan_id = await self._database.insert_scan_history(
            plant_id=plant_id,
            disease=vision_result.disease,
            confidence=vision_result.confidence,
            severity=vision_result.severity,
            health_score=final_health_score,
            full_report_json=report_dict,
            scan_summary=scan_summary,
            heatmap_url=heatmap_url,
            treatment_applied=first_treatment,
        )

        await self._database.insert_chat_message(
            plant_id=plant_id,
            user_id=str(plant.get("user_id")) if plant.get("user_id") is not None else None,
            role="scan_event",
            content=report.chat_narrative,
            scan_id=scan_id,
        )

        return {"scan_id": scan_id, "report": report_dict}
