from __future__ import annotations

import asyncio
import logging

import httpx

from ai_service.config import settings


LOGGER = logging.getLogger(__name__)

_RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}


class GeminiClientError(Exception):
    pass


class GeminiRateLimitError(GeminiClientError):
    """Raised when the Gemini API returns 429 after exhausting all retries."""
    pass


class GeminiClient:
    def __init__(self) -> None:
        self._api_key = settings.gemini_api_key
        self._model = getattr(settings, "gemini_model", None) or "gemini-2.5-flash"
        self._timeout = httpx.Timeout(max(1.0, float(settings.gemini_timeout_seconds)))
        self._max_retries = max(0, int(settings.gemini_max_retries))
        self._initial_backoff = max(0.0, float(settings.gemini_initial_backoff_seconds))
        self._max_backoff = max(self._initial_backoff, float(settings.gemini_max_backoff_seconds))
        self._url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{self._model}:generateContent"
            f"?key={self._api_key}"
        )
        LOGGER.info(
            "GeminiClient ready — model=%s timeout=%.1fs retries=%d",
            self._model,
            self._timeout.read,
            self._max_retries,
        )

    async def generate_text(self, prompt: str) -> str:
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2},
        }
        last_exc: Exception | None = None

        for attempt in range(self._max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self._timeout) as client:
                    response = await client.post(self._url, json=payload)

                if response.status_code in _RETRYABLE_STATUS_CODES and attempt < self._max_retries:
                    wait = min(self._initial_backoff * (2 ** attempt), self._max_backoff)
                    LOGGER.warning(
                        "Gemini HTTP %d (attempt %d/%d), retrying in %.1fs",
                        response.status_code,
                        attempt + 1,
                        self._max_retries + 1,
                        wait,
                    )
                    if wait > 0:
                        await asyncio.sleep(wait)
                    continue

                # All retries exhausted for a retryable status — raise specific error
                if response.status_code == 429:
                    retry_after = response.headers.get("Retry-After", "60")
                    raise GeminiRateLimitError(
                        f"Gemini API rate limited (429) after {attempt + 1} attempts. "
                        f"Retry-After: {retry_after}s"
                    )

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

                if attempt < self._max_retries:
                    wait = min(self._initial_backoff * (2 ** attempt), self._max_backoff)
                    if wait > 0:
                        await asyncio.sleep(wait)
            except GeminiClientError:
                raise
            except Exception as exc:
                LOGGER.exception("Gemini unexpected failure")
                raise GeminiClientError(f"Gemini API call failed: {exc}") from exc

        raise GeminiClientError(
            f"Gemini API request failed after {self._max_retries + 1} attempts: {last_exc}"
        ) from last_exc
