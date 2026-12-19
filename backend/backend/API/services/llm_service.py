from __future__ import annotations

import logging
from typing import Any, Dict, List

from fastapi import BackgroundTasks, HTTPException, status

from core.ai_database import ai_database


LOGGER = logging.getLogger(__name__)


class _NoopRAGRetriever:
	"""Fallback retriever used when vector store dependencies are unavailable."""

	@staticmethod
	def retrieve(*args: Any, **kwargs: Any) -> List[Dict[str, Any]]:
		return []

	@staticmethod
	def format_for_prompt(chunks: List[Dict[str, Any]]) -> str:
		if not chunks:
			return "No relevant knowledge base entries were found."
		return "\n\n".join(str(chunk) for chunk in chunks)


class _EmbeddedAIEngine:
	"""Single in-process AI engine shared by all API requests."""

	def __init__(self) -> None:
		from ai_service.agents.chat_agent import ChatAgent
		from ai_service.agents.scan_agent import ScanAgent
		from ai_service.gemini.client import GeminiClient
		from ai_service.utils.history_manager import HistoryManager
		from ai_service.vision.client import VisionClient

		self._gemini_client = GeminiClient()
		self._vision_client = VisionClient()

		try:
			from ai_service.rag.retriever import RAGRetriever

			rag_retriever: Any = RAGRetriever()
			rag_enabled = True
		except Exception as exc:
			LOGGER.warning("RAG retriever unavailable; continuing without RAG context: %s", exc)
			rag_retriever = _NoopRAGRetriever()
			rag_enabled = False

		history_manager = HistoryManager(database=ai_database, gemini_client=self._gemini_client)

		self._scan_agent = ScanAgent(
			database=ai_database,
			vision_client=self._vision_client,
			rag_retriever=rag_retriever,
			rag_enabled=rag_enabled,
			gemini_client=self._gemini_client,
		)
		self._chat_agent = ChatAgent(
			database=ai_database,
			rag_retriever=rag_retriever,
			gemini_client=self._gemini_client,
			history_manager=history_manager,
		)

	async def run_scan(self, plant_id: str, image_base64: str, heatmap_url: str | None = None) -> Dict[str, Any]:
		return await self._scan_agent.run(
			plant_id=plant_id,
			image_base64=image_base64,
			heatmap_url=heatmap_url,
		)

	async def run_chat(
		self,
		plant_id: str,
		user_id: str,
		message: str,
		background_tasks: BackgroundTasks,
	) -> Dict[str, Any]:
		return await self._chat_agent.run(
			plant_id=plant_id,
			user_id=user_id,
			message=message,
			background_tasks=background_tasks,
		)


class LLMService:
	"""API service facade for embedded AI execution (single-process)."""

	_engine: _EmbeddedAIEngine | None = None

	def __init__(self) -> None:
		if LLMService._engine is None:
			LLMService._engine = _EmbeddedAIEngine()
		self._engine = LLMService._engine

	async def run_scan(
		self,
		plant_id: str,
		image_base64: str,
		heatmap_url: str | None,
	) -> Dict[str, Any]:
		from ai_service.agents.scan_agent import (
			AIRateLimitError,
			AIServiceUnavailableError,
			PlantNotFoundError as ScanPlantNotFoundError,
			VisionUnavailableError,
		)

		try:
			return await self._engine.run_scan(plant_id=plant_id, image_base64=image_base64, heatmap_url=heatmap_url)
		except ScanPlantNotFoundError:
			raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")
		except VisionUnavailableError:
			raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Vision model unavailable")
		except AIRateLimitError:
			raise HTTPException(
				status_code=status.HTTP_429_TOO_MANY_REQUESTS,
				detail="AI service is temporarily rate-limited. Please retry in a minute.",
				headers={"Retry-After": "60"},
			)
		except AIServiceUnavailableError:
			raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="AI service temporarily unavailable")

	async def run_chat(
		self,
		plant_id: str,
		user_id: str,
		message: str,
		background_tasks: BackgroundTasks,
	) -> Dict[str, Any]:
		from ai_service.agents.chat_agent import (
			AIAssistantUnavailableError,
			PlantNotFoundError as ChatPlantNotFoundError,
		)

		try:
			return await self._engine.run_chat(
				plant_id=plant_id,
				user_id=user_id,
				message=message,
				background_tasks=background_tasks,
			)
		except ChatPlantNotFoundError:
			raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")
		except AIAssistantUnavailableError:
			raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="AI assistant temporarily unavailable")
