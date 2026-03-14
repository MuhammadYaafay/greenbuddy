from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    """MongoDB ChatMessage model."""
    id: Optional[str] = Field(default=None, alias="_id")
    user_id: str  # Reference to user
    sender: str  # user or assistant
    message: str
    timestamp: str  # ISO datetime string
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
