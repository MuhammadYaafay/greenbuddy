from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from core.security import get_current_user
from schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    AuthResponse,
    UserProfileResponse,
    UserProfileUpdateRequest,
)
from services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse)
async def register(request: UserRegisterRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    """Register a new user."""
    service = AuthService(db)
    return await service.register(request)


@router.post("/login", response_model=AuthResponse)
async def login(request: UserLoginRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    """Login user and return access token."""
    service = AuthService(db)
    return await service.login(request)


@router.get("/me", response_model=UserProfileResponse)
async def get_my_profile(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    service = AuthService(db)
    return await service.get_profile(current_user["user_id"])


@router.put("/me", response_model=UserProfileResponse)
async def update_my_profile(
    request: UserProfileUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    service = AuthService(db)
    return await service.update_profile(current_user["user_id"], request)
