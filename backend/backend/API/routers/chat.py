from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from core.security import get_current_user
from schemas.chat import (
    ChatClearMessagesResponse,
    ChatMessageCreateRequest,
    ChatMessagesListResponse,
    ChatSendMessageRequest,
    ChatSendMessageResponse,
)
from services.llm_service import LLMService

router = APIRouter(prefix="/chat", tags=["chat"])


def _object_id_or_none(value: str) -> ObjectId | None:
    if ObjectId.is_valid(value):
        return ObjectId(value)
    return None


async def _ensure_plant_access(db: AsyncIOMotorDatabase, plant_id: str, user_id: str) -> None:
    object_id = _object_id_or_none(plant_id)
    query = {"id": plant_id, "user_id": user_id}
    if object_id is not None:
        query = {"$or": [{"_id": object_id, "user_id": user_id}, {"id": plant_id, "user_id": user_id}]}

    plant = await db["plants"].find_one(query, {"_id": 1})
    if not plant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")


def _normalize_datetime(value: object) -> object:
    if isinstance(value, datetime):
        return value.isoformat()
    return value


def _format_chat_message(message: dict) -> dict:
    return {
        "id": str(message.get("_id") or message.get("id")),
        "plant_id": str(message.get("plant_id") or ""),
        "user_id": str(message.get("user_id")) if message.get("user_id") is not None else None,
        "role": message.get("role") or message.get("sender") or "assistant",
        "content": message.get("content") or message.get("message") or "",
        "scan_id": str(message.get("scan_id")) if message.get("scan_id") is not None else None,
        "created_at": _normalize_datetime(message.get("created_at") or message.get("timestamp")),
    }


@router.post("/message", response_model=ChatSendMessageResponse, status_code=status.HTTP_200_OK)
async def create_message(
    request: ChatMessageCreateRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Legacy path mapped to AI chat assistant flow."""
    await _ensure_plant_access(db, request.plant_id, current_user["user_id"])

    service = LLMService()
    result = await service.run_chat(
        plant_id=request.plant_id,
        user_id=current_user["user_id"],
        message=request.message,
        background_tasks=background_tasks,
    )
    return {
        "response": result["response"],
        "messages": [_format_chat_message(message) for message in result.get("messages", [])],
    }


@router.get("/messages", response_model=ChatMessagesListResponse)
async def get_messages(
    plant_id: str = Query(..., description="Plant thread to read messages from"),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Get recent messages for a plant using the AI chat storage format."""
    await _ensure_plant_access(db, plant_id, current_user["user_id"])

    cursor = db["chat_messages"].find({"plant_id": plant_id}).sort("created_at", -1).limit(limit)
    messages = []
    async for message in cursor:
        messages.append(_format_chat_message(message))

    messages.reverse()
    return {"messages": messages}


@router.post("/send", response_model=ChatSendMessageResponse)
async def send_message(
    request: ChatSendMessageRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Send a user message and get AI assistant response (legacy path)."""
    await _ensure_plant_access(db, request.plant_id, current_user["user_id"])

    service = LLMService()
    result = await service.run_chat(
        plant_id=request.plant_id,
        user_id=current_user["user_id"],
        message=request.message,
        background_tasks=background_tasks,
    )
    return {
        "response": result["response"],
        "messages": [_format_chat_message(message) for message in result.get("messages", [])],
    }


@router.delete("/messages/clear", response_model=ChatClearMessagesResponse)
async def clear_messages(
    plant_id: str = Query(..., description="Plant thread to clear"),
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Clear all chat messages for a plant thread."""
    await _ensure_plant_access(db, plant_id, current_user["user_id"])

    result = await db["chat_messages"].delete_many({"plant_id": plant_id})
    return {"deleted_count": result.deleted_count}
