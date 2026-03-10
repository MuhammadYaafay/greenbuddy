from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from ai_service.config import settings


class Database:
    def __init__(self) -> None:
        self._client: Optional[AsyncIOMotorClient] = None
        self._db: Optional[AsyncIOMotorDatabase] = None

    async def connect(self) -> None:
        if self._client is None:
            self._client = AsyncIOMotorClient(settings.mongodb_url)
            self._db = self._client[settings.mongodb_db_name]

    async def disconnect(self) -> None:
        if self._client is not None:
            self._client.close()
            self._client = None
            self._db = None

    def _require_db(self) -> AsyncIOMotorDatabase:
        if self._db is None:
            raise RuntimeError("MongoDB client is not initialized")
        return self._db

    @staticmethod
    def _normalize_id(value: Any) -> Any:
        if isinstance(value, ObjectId):
            return str(value)
        return value

    @classmethod
    def _normalize_doc(cls, doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        if doc is None:
            return None
        normalized = dict(doc)
        if "_id" in normalized:
            normalized["id"] = cls._normalize_id(normalized["_id"])
            normalized.pop("_id", None)
        return normalized

    @staticmethod
    def _object_id_or_none(value: str) -> Optional[ObjectId]:
        if ObjectId.is_valid(value):
            return ObjectId(value)
        return None

    async def get_plant_by_id(self, plant_id: str) -> Optional[Dict[str, Any]]:
        plants = self._require_db()["plants"]
        object_id = self._object_id_or_none(plant_id)

        query: Dict[str, Any] = {"id": plant_id}
        if object_id is not None:
            query = {"$or": [{"_id": object_id}, {"id": plant_id}]}

        doc = await plants.find_one(query)
        normalized = self._normalize_doc(doc)
        if normalized and "id" not in normalized:
            normalized["id"] = plant_id
        return normalized

    async def get_latest_scan(self, plant_id: str) -> Optional[Dict[str, Any]]:
        scan_history = self._require_db()["scan_history"]
        doc = await scan_history.find_one({"plant_id": plant_id}, sort=[("created_at", -1)])
        return self._normalize_doc(doc)

    async def get_scan_summaries(self, plant_id: str) -> List[str]:
        scan_history = self._require_db()["scan_history"]
        cursor = scan_history.find({"plant_id": plant_id}, {"scan_summary": 1}).sort("created_at", 1)
        summaries: List[str] = []
        async for doc in cursor:
            summary = doc.get("scan_summary")
            if summary:
                summaries.append(str(summary))
        return summaries

    async def insert_scan_history(
        self,
        plant_id: str,
        disease: str,
        confidence: float,
        severity: str,
        health_score: float,
        full_report_json: Dict[str, Any],
        scan_summary: str,
        heatmap_url: Optional[str],
        treatment_applied: Optional[str],
    ) -> Any:
        scan_history = self._require_db()["scan_history"]
        payload = {
            "plant_id": plant_id,
            "disease": disease,
            "confidence": confidence,
            "severity": severity,
            "health_score": health_score,
            "full_report_json": full_report_json,
            "scan_summary": scan_summary,
            "heatmap_url": heatmap_url,
            "treatment_applied": treatment_applied,
            "created_at": datetime.utcnow(),
        }
        result = await scan_history.insert_one(payload)
        return str(result.inserted_id)

    async def insert_chat_message(
        self,
        plant_id: str,
        user_id: Optional[str],
        role: str,
        content: str,
        scan_id: Optional[Any] = None,
    ) -> Any:
        chat_messages = self._require_db()["chat_messages"]
        payload = {
            "plant_id": plant_id,
            "user_id": user_id,
            "role": role,
            "content": content,
            "scan_id": scan_id,
            "created_at": datetime.utcnow(),
        }
        result = await chat_messages.insert_one(payload)
        return str(result.inserted_id)

    async def get_recent_messages(self, plant_id: str, limit: int = 6) -> List[Dict[str, Any]]:
        chat_messages = self._require_db()["chat_messages"]
        cursor = chat_messages.find({"plant_id": plant_id}).sort("created_at", -1).limit(limit)
        docs: List[Dict[str, Any]] = []
        async for doc in cursor:
            normalized = self._normalize_doc(doc)
            if normalized:
                docs.append(normalized)

        docs.sort(key=lambda item: item.get("created_at", datetime.min))
        return docs

    async def get_total_messages_count(self, plant_id: str) -> int:
        chat_messages = self._require_db()["chat_messages"]
        return int(await chat_messages.count_documents({"plant_id": plant_id}))

    async def get_chat_summary(self, plant_id: str) -> str:
        plant_chat_meta = self._require_db()["plant_chat_meta"]
        doc = await plant_chat_meta.find_one({"plant_id": plant_id}, {"chat_summary": 1})
        if not doc or not doc.get("chat_summary"):
            return ""
        return str(doc["chat_summary"])

    async def get_messages_older_than_recent(self, plant_id: str, recent_limit: int = 6) -> List[Dict[str, Any]]:
        chat_messages = self._require_db()["chat_messages"]

        recent_cursor = chat_messages.find({"plant_id": plant_id}, {"_id": 1}).sort("created_at", -1).limit(recent_limit)
        recent_ids: List[ObjectId] = []
        async for doc in recent_cursor:
            recent_ids.append(doc["_id"])

        query: Dict[str, Any] = {"plant_id": plant_id}
        if recent_ids:
            query["_id"] = {"$nin": recent_ids}

        cursor = chat_messages.find(query).sort("created_at", 1)
        messages: List[Dict[str, Any]] = []
        async for doc in cursor:
            normalized = self._normalize_doc(doc)
            if normalized:
                messages.append(normalized)
        return messages

    async def upsert_chat_summary(self, plant_id: str, summary: str) -> None:
        plant_chat_meta = self._require_db()["plant_chat_meta"]
        await plant_chat_meta.update_one(
            {"plant_id": plant_id},
            {
                "$set": {
                    "chat_summary": summary,
                    "last_summarized_at": datetime.utcnow(),
                }
            },
            upsert=True,
        )


database = Database()
