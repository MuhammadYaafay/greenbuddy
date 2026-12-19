from fastapi import HTTPException, status
from datetime import datetime
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.security import hash_password, verify_password, create_access_token
from schemas.auth import UserRegisterRequest, UserLoginRequest, UserProfileUpdateRequest
from models.user import User
from services.cloudinary_service import CloudinaryService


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
            "image": None,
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
                "email": request.email,
                "image": None,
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
                "email": user["email"],
                "image": user.get("image"),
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

    async def get_profile(self, user_id: str) -> dict:
        user = await self.get_user_by_id(user_id)
        return {
            "name": user.get("name", ""),
            "email": user.get("email", ""),
            "image": user.get("image"),
            "preferences": user.get("preferences", {
                "notifications": True,
                "darkMode": True,
                "theme": "dark",
            }),
            "created_at": user.get("created_at"),
        }

    async def update_profile(self, user_id: str, request: UserProfileUpdateRequest) -> dict:
        update_data = request.dict(exclude_unset=True)
        if not update_data:
            return await self.get_profile(user_id)

        if "image" in update_data:
            image_value = str(update_data.get("image") or "").strip()
            if not image_value:
                update_data["image"] = None
            else:
                cloudinary_service = CloudinaryService()
                update_data["image"] = await cloudinary_service.normalize_user_image(
                    image_input=image_value,
                    user_id=user_id,
                )

        if "email" in update_data:
            existing_user = await self.users_collection.find_one({"email": update_data["email"]})
            if existing_user and str(existing_user.get("_id")) != user_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Email already registered",
                )

        update_data["updated_at"] = datetime.utcnow()

        try:
            updated = await self.users_collection.find_one_and_update(
                {"_id": ObjectId(user_id)},
                {"$set": update_data},
                return_document=True,
            )
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid user ID",
            )

        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )

        return {
            "name": updated.get("name", ""),
            "email": updated.get("email", ""),
            "image": updated.get("image"),
            "preferences": updated.get("preferences", {
                "notifications": True,
                "darkMode": True,
                "theme": "dark",
            }),
            "created_at": updated.get("created_at"),
        }
