from fastapi import HTTPException, status
from datetime import datetime
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.security import hash_password, verify_password, create_access_token
from schemas.auth import UserRegisterRequest, UserLoginRequest
from models.user import User


class AuthService:
    """Service layer for authentication operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.users_collection = db["users"]

    async def register(self, request: UserRegisterRequest) -> dict:
        """Register a new user."""
        # Check if email already exists
        existing_user = await self.users_collection.find_one({"email": request.email})
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )

        # Create new user
        user_data = {
            "name": request.name,
            "email": request.email,
            "password_hash": hash_password(request.password),
            "preferences": {
                "notifications": True,
                "darkMode": True,
                "theme": "dark"
            },
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        result = await self.users_collection.insert_one(user_data)
        user_data["_id"] = result.inserted_id

        # Create access token
        access_token = create_access_token(data={"sub": str(result.inserted_id)})

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "name": request.name,
                "email": request.email
            }
        }

    async def login(self, request: UserLoginRequest) -> dict:
        """Authenticate user and return access token."""
        # Find user by email
        user = await self.users_collection.find_one({"email": request.email})
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password"
            )

        # Verify password
        if not verify_password(request.password, user["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password"
            )

        # Create access token
        access_token = create_access_token(data={"sub": str(user["_id"])})

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "name": user["name"],
                "email": user["email"]
            }
        }

    async def get_user_by_id(self, user_id: str) -> dict:
        """Get user by ID."""
        try:
            user = await self.users_collection.find_one({"_id": ObjectId(user_id)})
            if not user:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="User not found"
                )
            return user
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid user ID"
            )
