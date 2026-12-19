from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime


class UserRegisterRequest(BaseModel):
    """Request model for user registration."""
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)


class UserLoginRequest(BaseModel):
    """Request model for user login."""
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    """Response model for user data."""
    name: str
    email: str
    image: Optional[str] = None


class AuthResponse(BaseModel):
    """Response model for authentication endpoints."""
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class UserPreferencesResponse(BaseModel):
    notifications: bool = True
    darkMode: bool = True
    theme: str = "dark"


class UserProfileResponse(UserResponse):
    preferences: UserPreferencesResponse
    created_at: Optional[datetime] = None


class UserProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    email: Optional[EmailStr] = None
    image: Optional[str] = None
