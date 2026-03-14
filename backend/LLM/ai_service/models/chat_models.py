from __future__ import annotations

from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel


class ChatRequest(BaseModel):
    plant_id: str
    user_id: str
    message: str


class ChatMessageDTO(BaseModel):
    id: Any
    plant_id: str
    user_id: Optional[str] = None
    role: str
    content: str
    scan_id: Optional[Any] = None
    created_at: datetime


class ChatResponse(BaseModel):
    response: str
    messages: List[ChatMessageDTO]
