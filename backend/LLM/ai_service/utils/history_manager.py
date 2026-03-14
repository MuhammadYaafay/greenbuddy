from __future__ import annotations

from typing import Any, Dict, List, Tuple

from ai_service.db.database import Database
from ai_service.gemini.client import GeminiClient


class HistoryManager:
    def __init__(self, database: Database, gemini_client: GeminiClient) -> None:
        self._database = database
        self._gemini = gemini_client

    async def fetch_history(self, plant_id: str) -> Tuple[List[Dict[str, Any]], str]:
        recent_messages = await self._database.get_recent_messages(plant_id=plant_id, limit=6)
        summary = await self._database.get_chat_summary(plant_id=plant_id)
        return recent_messages, summary

    @staticmethod
    def format_history_for_prompt(recent_messages: List[Dict[str, Any]], summary: str) -> str:
        lines: List[str] = []
        if summary:
            lines.append("[HISTORY SUMMARY]")
            lines.append(summary)
            lines.append("")

        for message in recent_messages:
            role = str(message.get("role", "user"))
            content = str(message.get("content", "")).strip()
            if role == "scan_event":
                lines.append(f"[SCAN EVENT] {content}")
            elif role == "assistant":
                lines.append(f"Assistant: {content}")
            else:
                lines.append(f"User: {content}")

        if not lines:
            return "No prior conversation context."
        return "\n".join(lines)

    async def summarize_old_messages(self, plant_id: str) -> None:
        older_messages = await self._database.get_messages_older_than_recent(plant_id=plant_id, recent_limit=6)
        if not older_messages:
            return

        transcript_lines: List[str] = []
        for msg in older_messages:
            role = str(msg.get("role", "user"))
            content = str(msg.get("content", "")).strip()
            if role == "scan_event":
                transcript_lines.append(f"[SCAN EVENT] {content}")
            elif role == "assistant":
                transcript_lines.append(f"Assistant: {content}")
            else:
                transcript_lines.append(f"User: {content}")

        summary_prompt = (
            "Summarize the following plant-care conversation in 3-5 sentences. "
            "Capture key health events, treatments tried, and important user concerns. "
            "Keep it factual and compact.\n\n"
            f"Conversation:\n{'\n'.join(transcript_lines)}"
        )

        summary = await self._gemini.generate_text(summary_prompt)
        await self._database.upsert_chat_summary(plant_id=plant_id, summary=summary.strip())
