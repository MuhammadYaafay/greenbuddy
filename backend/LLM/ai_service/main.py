from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import APIRouter, BackgroundTasks, FastAPI, HTTPException

from ai_service.agents.chat_agent import AIAssistantUnavailableError, ChatAgent, PlantNotFoundError as ChatPlantNotFoundError
from ai_service.agents.scan_agent import AIServiceUnavailableError, PlantNotFoundError as ScanPlantNotFoundError, ScanAgent, VisionUnavailableError
from ai_service.db.database import database
from ai_service.gemini.client import GeminiClient
from ai_service.models.chat_models import ChatRequest, ChatResponse
from ai_service.models.scan_models import ScanRequest, ScanResponse
from ai_service.rag.retriever import RAGRetriever
from ai_service.vision.client import VisionClient
from ai_service.utils.history_manager import HistoryManager


gemini_client = GeminiClient()
rag_retriever = RAGRetriever()
vision_client = VisionClient()
history_manager = HistoryManager(database=database, gemini_client=gemini_client)
scan_agent = ScanAgent(
    database=database,
    vision_client=vision_client,
    rag_retriever=rag_retriever,
    gemini_client=gemini_client,
)
chat_agent = ChatAgent(
    database=database,
    rag_retriever=rag_retriever,
    gemini_client=gemini_client,
    history_manager=history_manager,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    await database.connect()
    try:
        yield
    finally:
        await database.disconnect()


app = FastAPI(title="GreenBuddy AI Service", lifespan=lifespan)
router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/scan", response_model=ScanResponse)
async def scan_endpoint(payload: ScanRequest) -> ScanResponse:
    try:
        result = await scan_agent.run(
            plant_id=payload.plant_id,
            image_base64=payload.image_base64,
            heatmap_url=payload.heatmap_url,
        )
        return ScanResponse(scan_id=result["scan_id"], report=result["report"])
    except ScanPlantNotFoundError:
        raise HTTPException(status_code=404, detail="Plant not found")
    except VisionUnavailableError:
        raise HTTPException(status_code=502, detail="Vision model unavailable")
    except AIServiceUnavailableError:
        raise HTTPException(status_code=502, detail="AI service temporarily unavailable")


@router.post("/chat", response_model=ChatResponse)
async def chat_endpoint(payload: ChatRequest, background_tasks: BackgroundTasks) -> ChatResponse:
    try:
        result = await chat_agent.run(
            plant_id=payload.plant_id,
            user_id=payload.user_id,
            message=payload.message,
            background_tasks=background_tasks,
        )
        return ChatResponse(response=result["response"], messages=result["messages"])
    except ChatPlantNotFoundError:
        raise HTTPException(status_code=404, detail="Plant not found")
    except AIAssistantUnavailableError:
        raise HTTPException(status_code=502, detail="AI assistant temporarily unavailable")


app.include_router(router)
