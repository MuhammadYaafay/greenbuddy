from pydantic import BaseModel, Field
from typing import List, Optional


class AlertCreateRequest(BaseModel):
    """Request model for creating an alert."""
    type: str = Field(..., description="water, fertilize, pest, or health")
    title: str
    description: str
    plantName: str
    plantId: str
    priority: str = Field(..., description="urgent, high, medium, or low")


class AlertResponse(BaseModel):
    """Response model for alert data."""
    id: str = Field(..., alias="_id")
    type: str
    title: str
    description: str
    plantName: str
    plantId: str
    priority: str
    timestamp: str
    isRead: bool

    class Config:
        populate_by_name = True


class AlertsListResponse(BaseModel):
    """Response model for list of alerts."""
    alerts: List[AlertResponse]


class AlertMarkReadRequest(BaseModel):
    """Request model for marking alert as read."""
    isRead: bool


class AlertUnreadCountResponse(BaseModel):
    """Response model for unread alert count."""
    unread_count: int
