from fastapi import HTTPException, status
from datetime import datetime
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import List

from schemas.chat import ChatMessageCreateRequest, ChatSendMessageRequest


class ChatService:
    """Service layer for chat operations."""

    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.messages_collection = db["chat_messages"]

    async def create_message(self, user_id: str, request: ChatMessageCreateRequest) -> dict:
        """Create a new chat message."""
        message_data = {
            "user_id": user_id,
            "sender": request.sender,
            "message": request.message,
            "timestamp": datetime.utcnow().isoformat(),
            "created_at": datetime.utcnow()
        }

        result = await self.messages_collection.insert_one(message_data)
        message_data["_id"] = result.inserted_id
        return self._format_message(message_data)

    async def get_user_messages(self, user_id: str) -> List[dict]:
        """Get all chat messages for a user."""
        cursor = self.messages_collection.find({"user_id": user_id}).sort("created_at", 1)
        messages = []
        async for message in cursor:
            messages.append(self._format_message(message))
        return messages

    async def clear_messages(self, user_id: str) -> dict:
        """Delete all messages for a user."""
        result = await self.messages_collection.delete_many({"user_id": user_id})
        return {"deleted_count": result.deleted_count}

    async def send_message(self, user_id: str, request: ChatSendMessageRequest) -> dict:
        """Send a user message and get AI assistant response."""
        # Create user message
        user_message_data = {
            "user_id": user_id,
            "sender": "user",
            "message": request.message,
            "timestamp": datetime.utcnow().isoformat(),
            "created_at": datetime.utcnow()
        }
        
        user_result = await self.messages_collection.insert_one(user_message_data)
        user_message_data["_id"] = user_result.inserted_id
        
        # Generate AI response (simulate for now)
        assistant_response = await self._generate_assistant_response(request.message)
        
        # Create assistant message
        assistant_message_data = {
            "user_id": user_id,
            "sender": "assistant",
            "message": assistant_response,
            "timestamp": datetime.utcnow().isoformat(),
            "created_at": datetime.utcnow()
        }
        
        assistant_result = await self.messages_collection.insert_one(assistant_message_data)
        assistant_message_data["_id"] = assistant_result.inserted_id
        
        return {
            "user_message": self._format_message(user_message_data),
            "assistant_message": self._format_message(assistant_message_data)
        }

    async def _generate_assistant_response(self, user_message: str) -> str:
        """Generate assistant response based on user message."""
        message_lower = user_message.lower()
        
        if "water" in message_lower:
            return "Watering frequency depends on the plant type, soil, and environment. Most tropical plants prefer soil that dries slightly between waterings. Always check the soil moisture before watering!"
        elif "yellow" in message_lower or "dying" in message_lower:
            return "Yellow leaves can indicate overwatering, underwatering, nutrient deficiency, or pest infestation. Check the soil moisture first, then consider if the plant is getting appropriate light."
        elif "fertiliz" in message_lower or "nutrition" in message_lower:
            return "Most plants need fertilizing during their growing season (spring and summer). Use a balanced fertilizer every 2-4 weeks. Always follow package instructions!"
        elif "light" in message_lower or "sun" in message_lower:
            return "Light needs vary by plant. Tropical plants generally prefer bright, indirect light. Direct afternoon sun can sometimes scorch delicate leaves."
        elif "pest" in message_lower or "bug" in message_lower:
            return "Common plant pests include spider mites and mealybugs. Isolate affected plants and treat with neem oil or insecticidal soap. Increase humidity to deter spider mites."
        else:
            return "That's a great question! I'm happy to help. Feel free to share more details about your plant care question."

    def _format_message(self, message: dict) -> dict:
        """Format message data for response."""
        return {
            "id": str(message["_id"]),
            "sender": message.get("sender"),
            "message": message.get("message"),
            "timestamp": message.get("timestamp")
        }
