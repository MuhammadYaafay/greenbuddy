from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from core.security import get_current_user
from schemas.chat import ChatMessageCreateRequest, ChatMessageResponse, ChatMessagesListResponse, ChatSendMessageRequest, ChatSendMessageResponse
from services.chat_service import ChatService

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/message", response_model=ChatMessageResponse, status_code=status.HTTP_201_CREATED)
async def create_message(
    request: ChatMessageCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Create a new chat message."""
    service = ChatService(db)
    return await service.create_message(current_user["user_id"], request)


@router.get("/messages", response_model=ChatMessagesListResponse)
async def get_messages(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get all chat messages for the current user."""
    service = ChatService(db)
    messages = await service.get_user_messages(current_user["user_id"])
    return {"messages": messages}


@router.post("/send", response_model=ChatSendMessageResponse)
async def send_message(
    request: ChatSendMessageRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Send a user message and get AI assistant response."""
    service = ChatService(db)
    return await service.send_message(current_user["user_id"], request)


@router.delete("/messages/clear")
async def clear_messages(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Clear all chat messages for the user."""
    service = ChatService(db)
    return await service.clear_messages(current_user["user_id"])
