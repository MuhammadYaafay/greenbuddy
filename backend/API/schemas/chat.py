from typing import Any, List, Optional

from pydantic import BaseModel, Field


class ChatMessageCreateRequest(BaseModel):
    """AI-aligned request model for chat messages."""
    plant_id: str = Field(..., description="MongoDB ObjectId of the plant thread")
    message: str = Field(..., min_length=1, max_length=2000)


class ChatMessageResponse(BaseModel):
    """AI chat message DTO."""
    id: Any
    plant_id: str
    user_id: Optional[str] = None
    role: str = Field(..., description="user | assistant | scan_event")
    content: str
    scan_id: Optional[Any] = None
    created_at: Any


class ChatMessagesListResponse(BaseModel):
    """Response model for list of chat messages."""
    messages: List[ChatMessageResponse]


class ChatSendMessageRequest(BaseModel):
    """Request model for sending a message to the AI assistant."""
    plant_id: str = Field(..., description="MongoDB ObjectId of the plant thread")
    message: str = Field(..., min_length=1, max_length=2000)


class ChatSendMessageResponse(BaseModel):
    """Response model matching /ai/chat output shape."""
    response: str
    messages: List[ChatMessageResponse]


class ChatClearMessagesResponse(BaseModel):
    """Response model for clearing a plant conversation."""
    deleted_count: int
