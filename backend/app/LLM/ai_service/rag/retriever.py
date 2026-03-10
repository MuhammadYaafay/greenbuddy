from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from ai_service.config import settings
from ai_service.rag.vector_store import PineconeVectorStore

# Terms that are too generic to use as a metadata filter value.
_GENERIC_PLANT_TERMS = {
    "plant", "plants", "general", "unknown", "disease",
    "diseases", "crop", "crops", "vegetation",
}


def _normalize_plant_specific(plant_name: str) -> Optional[str]:
    """Return the plant_specific filter value for *plant_name*.

    Mirrors the normalization applied during ingestion:
    - Split on whitespace and take the first token.
    - Capitalize it (first letter upper, rest lower).
    - Generic / unknown terms → None (no filter applied).
    """
    if not plant_name:
        return None
    first_token = re.split(r"[\s_\-]+", plant_name.strip())[0]
    normalized = first_token.capitalize()
    if normalized.lower() in _GENERIC_PLANT_TERMS:
        return None
    return normalized


class RAGRetriever:
    def __init__(self, vector_store: Optional[PineconeVectorStore] = None) -> None:
        self._vector_store = vector_store or PineconeVectorStore()

    @staticmethod
    def _expand_query(query: str, plant_name: Optional[str], disease_name: Optional[str]) -> str:
        parts = [query.strip()]
        if plant_name:
            parts.append(f"Plant: {plant_name.strip()}")
        if disease_name:
            parts.append(f"Disease: {disease_name.strip()}")
        return " | ".join(p for p in parts if p)

    def retrieve(
        self,
        query: str,
        top_k: Optional[int] = None,
        min_score: Optional[float] = None,
        plant_name: Optional[str] = None,
        disease_name: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        effective_top_k: int = top_k if top_k is not None else settings.rag_top_k
        effective_min_score: float = min_score if min_score is not None else settings.rag_min_score

        filter_dict: Optional[Dict[str, str]] = None
        plant_specific = _normalize_plant_specific(plant_name or "")
        if plant_specific:
            filter_dict = {"plant_specific": plant_specific}

        expanded_query = self._expand_query(
            query=query, plant_name=plant_name, disease_name=disease_name
        )
        matches = self._vector_store.query(
            expanded_query, top_k=effective_top_k, filter_dict=filter_dict
        )

        filtered: List[Dict[str, Any]] = []
        for item in matches:
            score = float(item.get("score", 0.0))
            if score < effective_min_score:
                continue
            filtered.append(
                {
                    "text": str(item.get("text", "")),
                    "source": str(item.get("source", "Unknown")),
                    "page_number": item.get("page_number", "N/A"),
                    "plant_category": str(item.get("plant_category", "")),
                    "plant_specific": str(item.get("plant_specific", "")),
                    "score": round(score, 3),
                }
            )
        return filtered

    @staticmethod
    def format_for_prompt(chunks: List[Dict[str, Any]]) -> str:
        if not chunks:
            return "No relevant knowledge base entries were found."

        lines: List[str] = []
        for idx, chunk in enumerate(chunks, start=1):
            source_label = chunk["source"]
            page = chunk.get("page_number", "N/A")
            if page != "N/A":
                source_label = f"{source_label} (p. {page})"
            lines.append(
                f"[Chunk {idx}] Source: {source_label} | Relevance: {chunk['score']}\n"
                f"{chunk['text']}"
            )
        return "\n\n".join(lines)
