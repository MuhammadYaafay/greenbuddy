from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from ai_service.config import settings
from ai_service.rag.vector_store import PineconeVectorStore

# Terms that are too generic to use as a metadata filter value.
_GENERIC_PLANT_TERMS = {
    "plant", "plants", "general", "unknown", "disease",
    "diseases", "crop", "crops", "vegetation",
    # Plant type categories from the app — too broad to filter by
    "succulent", "fern", "flowering", "vegetable", "herb", "tree",
}

# Maps vision model plant names → stored plant_specific values in Pinecone
_PLANT_NAME_TO_RAG_CATEGORY: dict[str, str] = {
    # Tomato cluster
    "tomato": "Tomato",
    "pepper": "Tomato",
    "bellpepper": "Tomato",
    "chili": "Tomato",
    # Cucurbit cluster
    "cucumber": "Cucurbit",
    "squash": "Cucurbit",
    "zucchini": "Cucurbit",
    "pumpkin": "Cucurbit",
    "melon": "Cucurbit",
    "watermelon": "Cucurbit",
    "gourd": "Cucurbit",
    "cucurbit": "Cucurbit",
    # Basil cluster
    "basil": "Basil",
    # Grapevine cluster
    "grape": "Grapevine",
    "grapevine": "Grapevine",
    # Plants with no specific PDFs → use General docs
    "potato": "General",
    "apple": "General",
    "cherry": "General",
    "corn": "General",
    "maize": "General",
    "strawberry": "General",
    "peach": "General",
    "orange": "General",
    "blueberry": "General",
    "raspberry": "General",
    "soybean": "General",
    "bean": "General",
    "rice": "General",
    "wheat": "General",
}


def _resolve_rag_category(plant_name: str) -> Optional[str]:
    """Map a raw vision model plant name to a stored plant_specific value.

    Returns None if no mapping found (triggers no metadata filter,
    so all chunks including General ones are searched).
    """
    if not plant_name:
        return None

    # Normalize full string
    key = plant_name.strip().lower().replace("_", "").replace("-", "").replace(" ", "")

    # Direct lookup on full normalized name
    if key in _PLANT_NAME_TO_RAG_CATEGORY:
        return _PLANT_NAME_TO_RAG_CATEGORY[key]

    # Token-level lookup: split on underscores, spaces, hyphens
    # Handles cases like "My Squash Plant", "Squash___Powdery_Mildew", "garden-squash"
    tokens = re.split(r"[_\s\-]+", plant_name.strip().lower())
    for token in tokens:
        token_clean = token.replace("_", "").replace("-", "").strip()
        if not token_clean:
            continue
        if token_clean in _PLANT_NAME_TO_RAG_CATEGORY:
            return _PLANT_NAME_TO_RAG_CATEGORY[token_clean]

    # Partial substring match as last resort
    for known_key, category in _PLANT_NAME_TO_RAG_CATEGORY.items():
        if known_key in key or key in known_key:
            return category

    return None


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
        rag_category = _resolve_rag_category(plant_name or "")
        if rag_category and rag_category != "General":
            # Filter to specific plant docs; General docs are always searched as fallback
            filter_dict = {"plant_specific": rag_category}

        expanded_query = self._expand_query(
            query=query, plant_name=plant_name, disease_name=disease_name
        )
        matches = self._vector_store.query(
            expanded_query, top_k=effective_top_k, filter_dict=filter_dict
        )

        filtered = self._apply_score_filter(matches, effective_min_score)

        # Fallback: if plant-specific filter returned nothing, retry without filter
        if not filtered and filter_dict is not None:
            matches = self._vector_store.query(
                expanded_query, top_k=effective_top_k, filter_dict=None
            )
            filtered = self._apply_score_filter(matches, effective_min_score)

        # Second fallback: if still nothing, lower the score threshold by 0.15
        if not filtered:
            relaxed_score = max(0.0, effective_min_score - 0.15)
            matches = self._vector_store.query(
                expanded_query, top_k=effective_top_k, filter_dict=None
            )
            filtered = self._apply_score_filter(matches, relaxed_score)

        return filtered

    @staticmethod
    def _apply_score_filter(
        matches: List[Dict[str, Any]], min_score: float
    ) -> List[Dict[str, Any]]:
        filtered: List[Dict[str, Any]] = []
        for item in matches:
            score = float(item.get("score", 0.0))
            if score < min_score:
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
