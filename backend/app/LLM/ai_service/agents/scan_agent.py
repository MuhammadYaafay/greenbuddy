from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Any, Dict

from pydantic import ValidationError

from ai_service.db.database import Database
from ai_service.gemini.client import GeminiClient, GeminiClientError
from ai_service.models.scan_models import ScanReport
from ai_service.prompts.scan_prompt import build_scan_prompt
from ai_service.rag.retriever import RAGRetriever
from ai_service.utils.scan_comparator import compare_scans
from ai_service.vision.client import VisionClient, VisionClientError


LOGGER = logging.getLogger(__name__)


class PlantNotFoundError(Exception):
    pass


class VisionUnavailableError(Exception):
    pass


class AIServiceUnavailableError(Exception):
    pass


class ScanAgent:
    def __init__(
        self,
        database: Database,
        vision_client: VisionClient,
        rag_retriever: RAGRetriever,
        gemini_client: GeminiClient,
    ) -> None:
        self._database = database
        self._vision = vision_client
        self._rag = rag_retriever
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
            top_k=3,
            min_score=0.50,
            plant_name=str(plant.get("type") or vision_result.plant),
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
