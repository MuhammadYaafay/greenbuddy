from pydantic import BaseModel, Field
from typing import Optional


class UserPreferences(BaseModel):
    """User preferences model."""
    notifications: bool = True
    darkMode: bool = True
    theme: str = Field(..., description="light or dark")


class UserProfileUpdateRequest(BaseModel):
    """Request model for updating user profile."""
    name: Optional[str] = None
    email: Optional[str] = None


class UserPreferencesUpdateRequest(BaseModel):
    """Request model for updating user preferences."""
    notifications: Optional[bool] = None
    darkMode: Optional[bool] = None
    theme: Optional[str] = None


class UserProfileResponse(BaseModel):
    """Response model for user profile."""
    name: str
    email: str
    preferences: UserPreferences
