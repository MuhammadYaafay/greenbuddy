import json
from typing import List
from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    # Database
    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "greenbuddy"
    
    # Security
    SECRET_KEY: str = "your-secret-key-change-this-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # LLM / AI micro-service
    AI_SERVICE_URL: str = "http://localhost:8001"
    AI_SERVICE_TIMEOUT: float = 120.0

    # API-side throttling to protect upstream Gemini limits
    AI_SCAN_RATE_LIMIT_COUNT: int = 30
    AI_SCAN_RATE_LIMIT_WINDOW_SECONDS: int = 60
    AI_CHAT_RATE_LIMIT_COUNT: int = 20
    AI_CHAT_RATE_LIMIT_WINDOW_SECONDS: int = 60

    # Cloudinary uploads (optional but recommended)
    CLOUDINARY_UPLOAD_ENABLED: bool = False
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""
    CLOUDINARY_MAX_IMAGE_BYTES: int = 8 * 1024 * 1024
    CLOUDINARY_ALLOWED_FORMATS_RAW: str = "jpg,jpeg,png,webp"
    
    # CORS (.env may provide comma-separated or JSON array values)
    ALLOWED_ORIGINS: str = (
        "http://localhost:19000,"
        "http://localhost:19001,"
        "http://localhost:3000,"
        "exp://,"
        "http://127.0.0.1:19000"
    )

    @property
    def allowed_origins_list(self) -> List[str]:
        """Normalize allowed origins from JSON array or comma-separated string."""
        raw = (self.ALLOWED_ORIGINS or "").strip()
        if not raw:
            return []

        # JSON array format: ["http://localhost:3000", "exp://"]
        if raw.startswith("[") and raw.endswith("]"):
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    return [str(origin).strip() for origin in parsed if str(origin).strip()]
            except json.JSONDecodeError:
                # Fall through to relaxed comma parsing below.
                pass

            # Relaxed list parsing for values like ['http://a', 'http://b']
            raw = raw[1:-1]

        return [
            origin.strip().strip('"').strip("'")
            for origin in raw.split(",")
            if origin.strip().strip('"').strip("'")
        ]

    @property
    def cloudinary_allowed_formats_list(self) -> List[str]:
        raw = (self.CLOUDINARY_ALLOWED_FORMATS_RAW or "").strip()
        if not raw:
            return ["jpg", "jpeg", "png", "webp"]
        return [
            fmt.strip().lower()
            for fmt in raw.split(",")
            if fmt.strip()
        ]

    @property
    def cloudinary_allowed_mime_types(self) -> set[str]:
        mapping = {
            "jpg": "image/jpeg",
            "jpeg": "image/jpeg",
            "png": "image/png",
            "webp": "image/webp",
        }
        mime_types = {
            mapping[fmt]
            for fmt in self.cloudinary_allowed_formats_list
            if fmt in mapping
        }
        return mime_types or {"image/jpeg", "image/png", "image/webp"}

    @property
    def cloudinary_allowed_formats(self) -> tuple[str, ...]:
        return tuple(self.cloudinary_allowed_formats_list)
    
    class Config:
        env_file = str(Path(__file__).resolve().parents[3] / ".env")
        case_sensitive = True
        extra = "ignore"


settings = Settings()
