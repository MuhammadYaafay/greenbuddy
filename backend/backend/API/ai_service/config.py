from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv


def _load_env() -> None:
    # Search upward for the project-level .env so embedded AI works from API runtime.
    current = Path(__file__).resolve()
    for parent in current.parents:
        candidate = parent / ".env"
        if candidate.exists():
            load_dotenv(dotenv_path=candidate, override=False)
            return

    # Fallback to default dotenv behavior if no explicit .env was found.
    load_dotenv(override=False)


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str
    pinecone_api_key: str
    pinecone_index_name: str
    huggingface_api_url: str
    huggingface_api_token: str
    mongodb_url: str
    mongodb_db_name: str
    # Gemini model
    gemini_model: str = "gemini-2.0-flash"
    # RAG / embedding settings — must match the values used during ingestion
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_device: str = "cpu"
    pinecone_namespace: str = ""
    rag_min_score: float = 0.72
    rag_top_k: int = 8
    ai_service_port: int = 8001
    gemini_timeout_seconds: float = 30.0
    gemini_max_retries: int = 1
    gemini_initial_backoff_seconds: float = 1.0
    gemini_max_backoff_seconds: float = 4.0


def get_settings() -> Settings:
    _load_env()

    required_keys = [
        "GEMINI_API_KEY",
        "PINECONE_API_KEY",
        "PINECONE_INDEX_NAME",
        "HUGGINGFACE_API_URL",
        "HUGGINGFACE_API_TOKEN",
        "MONGODB_URL",
    ]
    missing = [key for key in required_keys if not os.getenv(key)]
    if missing:
        raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")

    return Settings(
        gemini_api_key=os.environ["GEMINI_API_KEY"],
        pinecone_api_key=os.environ["PINECONE_API_KEY"],
        pinecone_index_name=os.environ["PINECONE_INDEX_NAME"],
        huggingface_api_url=os.environ["HUGGINGFACE_API_URL"],
        huggingface_api_token=os.environ["HUGGINGFACE_API_TOKEN"],
        mongodb_url=os.environ["MONGODB_URL"],
        mongodb_db_name=os.getenv("MONGODB_DB_NAME", "greenbuddy"),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
        embedding_model=os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5"),
        embedding_device=os.getenv("EMBEDDING_DEVICE", "cpu"),
        pinecone_namespace=os.getenv("PINECONE_NAMESPACE", ""),
        rag_min_score=float(os.getenv("RAG_MIN_RETRIEVAL_SCORE", "0.72")),
        rag_top_k=int(os.getenv("RAG_TOP_K", "8")),
        ai_service_port=int(os.getenv("AI_SERVICE_PORT", "8001")),
        gemini_timeout_seconds=float(os.getenv("GEMINI_TIMEOUT_SECONDS", "30")),
        gemini_max_retries=int(os.getenv("GEMINI_MAX_RETRIES", "1")),
        gemini_initial_backoff_seconds=float(os.getenv("GEMINI_INITIAL_BACKOFF_SECONDS", "1")),
        gemini_max_backoff_seconds=float(os.getenv("GEMINI_MAX_BACKOFF_SECONDS", "4")),
    )


settings = get_settings()
