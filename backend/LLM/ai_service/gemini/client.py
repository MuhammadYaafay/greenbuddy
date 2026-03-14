from __future__ import annotations

import asyncio
import logging

import httpx

from ai_service.config import settings


LOGGER = logging.getLogger(__name__)

_MAX_RETRIES = 3
_INITIAL_BACKOFF = 5.0  # seconds


class GeminiClientError(Exception):
    pass


class GeminiClient:
    def __init__(self) -> None:
        self._api_key = settings.gemini_api_key
        self._model = getattr(settings, "gemini_model", None) or "gemini-2.5-flash"
        self._timeout = httpx.Timeout(120.0)
        self._url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{self._model}:generateContent"
            f"?key={self._api_key}"
        )
        LOGGER.info("GeminiClient ready — model=%s", self._model)

    async def generate_text(self, prompt: str) -> str:
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2},
        }
        last_exc: Exception | None = None

        for attempt in range(_MAX_RETRIES + 1):
            try:
                async with httpx.AsyncClient(timeout=self._timeout) as client:
                    response = await client.post(self._url, json=payload)

                if response.status_code == 429:
                    wait = _INITIAL_BACKOFF * (2 ** attempt)
                    LOGGER.warning(
                        "Gemini 429 rate-limited (attempt %d/%d), retrying in %.1fs",
                        attempt + 1, _MAX_RETRIES + 1, wait,
                    )
                    await asyncio.sleep(wait)
                    continue

                response.raise_for_status()
                body = response.json()
                candidates = body.get("candidates", [])
                if not candidates:
                    raise GeminiClientError("Gemini returned no candidates")
                parts = candidates[0].get("content", {}).get("parts", [])
                text_parts = [part.get("text", "") for part in parts if part.get("text")]
                text = "\n".join(text_parts).strip()
                if not text:
                    raise GeminiClientError("Gemini returned empty text")
                return text

            except httpx.HTTPError as exc:
                last_exc = exc
                LOGGER.exception("Gemini HTTP failure (attempt %d)", attempt + 1)
            except GeminiClientError:
                raise
            except Exception as exc:
                LOGGER.exception("Gemini unexpected failure")
                raise GeminiClientError(f"Gemini API call failed: {exc}") from exc

        raise GeminiClientError(
            f"Gemini API request failed after {_MAX_RETRIES + 1} attempts: {last_exc}"
        ) from last_exc
