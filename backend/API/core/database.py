from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from core.config import settings

client: AsyncIOMotorClient | None = None
db: AsyncIOMotorDatabase | None = None


async def connect_to_mongo():
    """Connect to MongoDB."""
    global client, db
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.MONGODB_DB_NAME]
    print("Connected to MongoDB")


async def close_mongo_connection():
    """Close MongoDB connection."""
    global client
    if client:
        client.close()
    print("Closed MongoDB connection")


def get_db() -> AsyncIOMotorDatabase:
    """Get database instance."""
    return db
