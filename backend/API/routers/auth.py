from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from schemas.auth import UserRegisterRequest, UserLoginRequest, AuthResponse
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
