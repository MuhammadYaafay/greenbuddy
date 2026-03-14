from pydantic import BaseModel, Field
from typing import List


class ChatMessageCreateRequest(BaseModel):
    """Request model for creating a chat message."""
    sender: str = Field(..., description="user or assistant")
    message: str


class ChatMessageResponse(BaseModel):
    """Response model for chat message data."""
    id: str = Field(..., alias="_id")
    sender: str
    message: str
    timestamp: str

    class Config:
        populate_by_name = True


class ChatMessagesListResponse(BaseModel):
    """Response model for list of chat messages."""
    messages: List[ChatMessageResponse]


class ChatSendMessageRequest(BaseModel):
    """Request model for sending a message (user message)."""
    message: str = Field(..., min_length=1, max_length=2000)


class ChatSendMessageResponse(BaseModel):
    """Response model for sending a message."""
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse
