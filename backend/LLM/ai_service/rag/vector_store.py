from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

from langchain_huggingface import HuggingFaceEmbeddings
from langchain_pinecone import PineconeVectorStore as LangchainPineconeStore

from ai_service.config import settings


LOGGER = logging.getLogger(__name__)


class PineconeVectorStore:
    """Wrapper around langchain_pinecone using the same embedding setup as the ingestion pipeline."""

    def __init__(self) -> None:
        embeddings = HuggingFaceEmbeddings(
            model_name=settings.embedding_model,
            model_kwargs={"device": settings.embedding_device},
            encode_kwargs={"normalize_embeddings": True},
        )
        self._store = LangchainPineconeStore(
            index_name=settings.pinecone_index_name,
            embedding=embeddings,
            namespace=settings.pinecone_namespace or None,
        )
        LOGGER.info(
            "PineconeVectorStore ready — index=%s model=%s namespace=%s",
            settings.pinecone_index_name,
            settings.embedding_model,
            settings.pinecone_namespace or "(default)",
        )

    def query(
        self,
        query_text: str,
        top_k: int = 8,
        filter_dict: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        scored_results = self._store.similarity_search_with_score(
            query=query_text,
            k=top_k,
            filter=filter_dict,
        )

        normalized: List[Dict[str, Any]] = []
        for doc, score in scored_results:
            meta = doc.metadata or {}
            normalized.append(
                {
                    "text": doc.page_content,
                    "source": str(meta.get("source_file", "Unknown")),
                    "page_number": meta.get("page_number", "N/A"),
                    "plant_category": meta.get("plant_category", ""),
                    "plant_specific": meta.get("plant_specific", ""),
                    "score": float(score),
                }
            )
        return normalized
