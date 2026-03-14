from __future__ import annotations

import logging
from typing import Any, Dict, List

from fastapi import BackgroundTasks

from ai_service.db.database import Database
from ai_service.gemini.client import GeminiClient, GeminiClientError
from ai_service.prompts.chat_prompt import build_chat_prompt
from ai_service.rag.retriever import RAGRetriever
from ai_service.utils.history_manager import HistoryManager


LOGGER = logging.getLogger(__name__)


class PlantNotFoundError(Exception):
    pass


class AIAssistantUnavailableError(Exception):
    pass


class ChatAgent:
    def __init__(
        self,
        database: Database,
        rag_retriever: RAGRetriever,
        gemini_client: GeminiClient,
        history_manager: HistoryManager,
    ) -> None:
        self._database = database
        self._rag = rag_retriever
        self._gemini = gemini_client
        self._history = history_manager

    async def run(
        self,
        plant_id: str,
        user_id: str,
        message: str,
        background_tasks: BackgroundTasks,
    ) -> Dict[str, Any]:
        plant = await self._database.get_plant_by_id(plant_id)
        if plant is None:
            raise PlantNotFoundError("Plant not found")

        scan_summaries = await self._database.get_scan_summaries(plant_id)
        recent_messages, summary = await self._history.fetch_history(plant_id)
        latest_scan = await self._database.get_latest_scan(plant_id)

        latest_disease = latest_scan.get("disease") if latest_scan else None
        plant_type = str(plant.get("type") or "")

        rag_chunks = self._rag.retrieve(
            query=message,
            top_k=3,
            min_score=0.50,
            plant_name=plant_type,
            disease_name=str(latest_disease) if latest_disease else None,
        )
        rag_context = self._rag.format_for_prompt(rag_chunks)

        formatted_history = self._history.format_history_for_prompt(recent_messages, summary)
        prompt = build_chat_prompt(
            plant_profile=plant,
            scan_summaries=scan_summaries,
            formatted_history=formatted_history,
            rag_context=rag_context,
            user_message=message,
        )

        await self._database.insert_chat_message(
            plant_id=plant_id,
            user_id=user_id,
            role="user",
            content=message,
            scan_id=None,
        )

        try:
            response_text = await self._gemini.generate_text(prompt)
        except GeminiClientError as exc:
            LOGGER.error("Gemini raw failure in chat flow: %s", str(exc))
            raise AIAssistantUnavailableError(str(exc)) from exc

        await self._database.insert_chat_message(
            plant_id=plant_id,
            user_id=user_id,
            role="assistant",
            content=response_text,
            scan_id=None,
        )

        total_count = await self._database.get_total_messages_count(plant_id)
        if total_count > 20:
            background_tasks.add_task(self._history.summarize_old_messages, plant_id)

        updated_messages = await self._database.get_recent_messages(plant_id=plant_id, limit=6)

        return {
            "response": response_text,
            "messages": updated_messages,
        }
