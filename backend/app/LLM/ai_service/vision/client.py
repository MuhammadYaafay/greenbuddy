from __future__ import annotations

import asyncio
import base64
import logging
import os
import re
import tempfile
from typing import Any, Dict, List, Optional, Tuple

from gradio_client import Client, handle_file

from ai_service.config import settings
from ai_service.models.scan_models import VisionResult


LOGGER = logging.getLogger(__name__)


class VisionClientError(Exception):
    pass


class VisionClient:
    def __init__(self) -> None:
        self._space_src = settings.huggingface_api_url
        self._client: Client | None = None

    async def _get_client(self) -> Client:
        if self._client is not None:
            return self._client

        def _build_client() -> Client:
            # Space is public; gradio_client.Client doesn't require/accept hf_token
            return Client(self._space_src)

        self._client = await asyncio.to_thread(_build_client)
        return self._client

    @staticmethod
    def _safe_float(value: Any, default: float = 0.0) -> float:
        try:
            numeric = float(value)
            if numeric < 0:
                return default
            return numeric
        except (TypeError, ValueError):
            return default

    def _extract_scores(self, payload: Any) -> Tuple[Dict[str, float], str, float]:
        if isinstance(payload, dict) and isinstance(payload.get("raw_scores"), dict):
            raw_scores = {k: self._safe_float(v) for k, v in payload["raw_scores"].items()}
            disease = str(payload.get("disease", "Unknown"))
            confidence = self._safe_float(payload.get("confidence", 0.0))
            return raw_scores, disease, confidence

        score_items: List[Dict[str, Any]] = []
        if isinstance(payload, list):
            score_items = [item for item in payload if isinstance(item, dict)]
        elif isinstance(payload, dict) and isinstance(payload.get("scores"), list):
            score_items = [item for item in payload["scores"] if isinstance(item, dict)]

        raw_scores: Dict[str, float] = {}
        for item in score_items:
            label = item.get("label") or item.get("class") or item.get("name")
            score = item.get("score")
            if label is None:
                continue
            raw_scores[str(label)] = self._safe_float(score)

        if raw_scores:
            disease, confidence = max(raw_scores.items(), key=lambda pair: pair[1])
            return raw_scores, disease, confidence

        if isinstance(payload, dict):
            disease = str(payload.get("disease", "Unknown"))
            confidence = self._safe_float(payload.get("confidence", 0.0))
            return {}, disease, confidence

        return {}, "Unknown", 0.0

    @staticmethod
    def _prepare_image(image_input: str) -> Tuple[Any, Optional[str]]:
        """Convert image input to a handle_file() reference.

        Returns (gradio_handle, temp_path_or_None).
        temp_path is set only when a temp file was created and must be cleaned up.
        """
        value = image_input.strip()

        # URL — pass directly
        if value.startswith("http://") or value.startswith("https://"):
            return handle_file(value), None

        # data-URI — strip header, decode, save to temp file
        if value.startswith("data:"):
            # data:image/jpeg;base64,/9j/4AAQ...
            _, _, after = value.partition(",")
            raw_bytes = base64.b64decode(after)
        else:
            # Plain base64 string
            raw_bytes = base64.b64decode(value)

        fd, tmp_path = tempfile.mkstemp(suffix=".jpg")
        try:
            os.write(fd, raw_bytes)
        finally:
            os.close(fd)
        return handle_file(tmp_path), tmp_path

    @staticmethod
    def _strip_markdown(text: str) -> str:
        """Remove markdown bold/italic markers."""
        return re.sub(r"\*{1,2}", "", text).strip()

    @classmethod
    def _parse_diagnosis_text(cls, diagnosis: str) -> Tuple[str, str, str, float]:
        """Parse the markdown diagnosis string from the Space.

        Returns (plant, disease, severity, confidence).
        """
        text = diagnosis.strip()

        def _field(pattern: str) -> str:
            m = re.search(pattern, text, flags=re.IGNORECASE)
            return cls._strip_markdown(m.group(1)).strip() if m else ""

        plant = _field(r"plant\s*[:=-]\s*([^\n]+)")
        disease = _field(r"disease\s*[:=-]\s*([^\n]+)")
        severity = _field(r"severity\s*[:=-]\s*([^\n]+)")

        # Fallback severity from keywords
        if not severity:
            lowered = text.lower()
            if "critical" in lowered:
                severity = "Critical"
            elif "high" in lowered or "severe" in lowered:
                severity = "High"
            elif "low" in lowered or "mild" in lowered:
                severity = "Low"
            else:
                severity = "Medium"

        confidence = 0.0
        match = re.search(r"(\d+(?:\.\d+)?)\s*%", text)
        if match:
            confidence = float(match.group(1)) / 100.0
        else:
            score_match = re.search(
                r"confidence\s*[:=]\s*(0(?:\.\d+)?|1(?:\.0+)?)",
                text.lower(),
            )
            if score_match:
                confidence = float(score_match.group(1))

        return (
            plant or "Unknown",
            disease or "Unknown",
            severity,
            max(0.0, min(confidence, 1.0)),
        )

    async def predict(self, image_base64: str) -> VisionResult:
        tmp_path: Optional[str] = None
        try:
            client = await self._get_client()
            image_handle, tmp_path = self._prepare_image(image_base64)
            payload = await asyncio.to_thread(
                client.predict,
                image=image_handle,
                api_name="/predict",
            )
        except Exception as exc:
            LOGGER.exception("Vision endpoint invocation failure")
            raise VisionClientError(f"Vision request failed: {exc}") from exc
        finally:
            if tmp_path:
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass

        try:
            if isinstance(payload, str):
                plant, disease, severity, confidence = self._parse_diagnosis_text(payload)
                return VisionResult(
                    plant=plant,
                    disease=disease,
                    confidence=confidence,
                    severity=severity,
                    raw_scores={},
                    low_confidence=confidence < 0.40,
                )

            raw_scores, disease, confidence = self._extract_scores(payload)
            plant = "Unknown"
            severity = "Medium"

            if isinstance(payload, dict):
                plant = str(payload.get("plant", payload.get("plant_type", "Unknown")))
                severity = str(payload.get("severity", "Medium"))

            low_confidence = confidence < 0.40
            return VisionResult(
                plant=plant,
                disease=disease,
                confidence=confidence,
                severity=severity,
                raw_scores=raw_scores,
                low_confidence=low_confidence,
            )
        except Exception as exc:
            LOGGER.exception("Vision response normalization failure")
            raise VisionClientError(f"Vision response missing required fields: {exc}") from exc
