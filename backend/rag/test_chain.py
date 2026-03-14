"""Quick end-to-end RAG chain test using Gemini + Pinecone.

This script validates retrieval + generation together and prints answer + sources.
"""

from __future__ import annotations

import os
import re
import time
from pathlib import Path
from typing import Any, Dict, Optional

from dotenv import load_dotenv
from langchain_core.messages import BaseMessage
from langchain_core.prompts import ChatPromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_pinecone import PineconeVectorStore


def load_environment() -> None:
    root_env = Path(__file__).resolve().parents[3] / ".env"
    load_dotenv(dotenv_path=root_env, override=False)


def ensure_env() -> None:
    missing = []
    if not os.getenv("PINECONE_API_KEY"):
        missing.append("PINECONE_API_KEY")
    if not os.getenv("GOOGLE_API_KEY"):
        missing.append("GOOGLE_API_KEY")
    if missing:
        raise EnvironmentError(f"Missing required environment variables: {', '.join(missing)}")


def normalize_filter(filter_dict: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not filter_dict:
        return None

    normalized = dict(filter_dict)
    value = normalized.get("plant_specific")
    if isinstance(value, str):
        normalized["plant_specific"] = value.strip().capitalize()
    return normalized


def parse_retry_seconds(message: str, default_seconds: int = 20) -> int:
    match = re.search(r"retry in\s+(\d+(?:\.\d+)?)s", message, re.IGNORECASE)
    if not match:
        return default_seconds
    return max(int(float(match.group(1))) + 1, 1)


def main() -> None:
    load_environment()
    ensure_env()

    embedding_model = os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5")
    embedding_device = os.getenv("EMBEDDING_DEVICE", "cpu")
    index_name = os.getenv("PINECONE_INDEX_NAME", "plant-pathology-rag")
    namespace = os.getenv("PINECONE_NAMESPACE", "") or None
    gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    min_retrieval_score = float(os.getenv("RAG_MIN_RETRIEVAL_SCORE", "0.72"))
    default_top_k = int(os.getenv("RAG_TOP_K", "8"))
    pause_seconds = int(os.getenv("RAG_TEST_PAUSE_SECONDS", "15"))
    max_429_retries = int(os.getenv("RAG_TEST_MAX_429_RETRIES", "2"))

    print("Loading embeddings and Pinecone vector store...")
    embeddings = HuggingFaceEmbeddings(
        model_name=embedding_model,
        model_kwargs={"device": embedding_device},
        encode_kwargs={"normalize_embeddings": True},
    )

    vectorstore = PineconeVectorStore(
        index_name=index_name,
        embedding=embeddings,
        namespace=namespace,
    )

    system_prompt = (
        "You are an expert plant pathologist and botanist. "
        "Use only the retrieved context to diagnose likely issues and suggest safe, home-garden-appropriate next steps. "
        "If the context does not contain enough information, say you do not know. "
        "Do not hallucinate, and do not invent pesticides, dosages, or commercial-farm advice not present in context.\n\n"
        "When possible, provide: probable diagnosis, key evidence, and practical treatment options.\n\n"
        "Context:\n{context}"
    )

    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", system_prompt),
            ("human", "{input}"),
        ]
    )

    def format_context(docs: list) -> str:
        sections = []
        for idx, doc in enumerate(docs, start=1):
            source_file = doc.metadata.get("source_file", "Unknown")
            page_number = doc.metadata.get("page_number", "N/A")
            score = doc.metadata.get("retrieval_score", "N/A")
            sections.append(
                f"[Chunk {idx}] Source: {source_file} | Page: {page_number} | Score: {score}\n{doc.page_content}"
            )
        return "\n\n".join(sections)

    def ask_question(query: str, filter_dict: Optional[Dict[str, Any]] = None, top_k: int = default_top_k) -> None:
        print(f"\n--- Question: {query} ---")
        search_kwargs: Dict[str, Any] = {"k": top_k}

        normalized_filter = normalize_filter(filter_dict)
        if normalized_filter:
            search_kwargs["filter"] = normalized_filter
            print(f"Applying filter: {normalized_filter}")

        scored_results = vectorstore.similarity_search_with_score(
            query=query,
            k=top_k,
            filter=search_kwargs.get("filter"),
        )

        docs = []
        for doc, score in scored_results:
            numeric_score = float(score)
            if numeric_score >= min_retrieval_score:
                doc.metadata["retrieval_score"] = round(numeric_score, 4)
                docs.append(doc)

        print(
            f"Retrieved {len(scored_results)} chunks, kept {len(docs)} with score >= {min_retrieval_score:.2f}."
        )
        context = format_context(docs)
        messages = prompt.format_messages(input=query, context=context)

        llm_response: Optional[BaseMessage] = None
        llm = ChatGoogleGenerativeAI(model=gemini_model, temperature=0)
        print(f"Using Gemini model: {gemini_model}")
        for attempt in range(max_429_retries + 1):
            try:
                llm_response = llm.invoke(messages)
                break
            except Exception as exc:
                message = str(exc)
                model_not_found = "NOT_FOUND" in message or "404" in message or "not found" in message.lower()
                rate_limited = "RESOURCE_EXHAUSTED" in message or "429" in message

                if model_not_found:
                    raise RuntimeError(
                        f"Configured model '{gemini_model}' is unavailable for this API key/project."
                    ) from exc

                if rate_limited and attempt < max_429_retries:
                    wait_seconds = parse_retry_seconds(message)
                    print(
                        f"Rate-limited on {gemini_model}. Waiting {wait_seconds}s before retry "
                        f"({attempt + 1}/{max_429_retries})..."
                    )
                    time.sleep(wait_seconds)
                    continue

                if rate_limited and "limit: 0" in message:
                    raise RuntimeError(
                        "Gemini free-tier quota appears unavailable for this key/project (limit: 0). "
                        "Enable billing, wait for quota reset, or use another LLM provider key."
                    ) from exc

                raise

        if llm_response is None:
            raise RuntimeError("Failed to get response from Gemini after retries.")

        answer = llm_response.content if isinstance(llm_response.content, str) else str(llm_response.content)

        print("\nAnswer:")
        print(answer)
        print("\nSources Used:")
        if not docs:
            print(f"- No chunks met score threshold ({min_retrieval_score:.2f}).")

        seen = set()
        for doc in docs:
            source_file = doc.metadata.get("source_file", "Unknown")
            page_number = doc.metadata.get("page_number", "N/A")
            score = doc.metadata.get("retrieval_score", "N/A")
            key = (source_file, page_number)
            if key in seen:
                continue
            seen.add(key)
            print(f"- {source_file} (Page {page_number}, score={score})")

    ask_question(
        "My basil leaves are turning yellow and have a fuzzy dark gray growth on the underside. "
        "What is this and how do I treat it organically?"
    )
    if pause_seconds > 0:
        print(f"\nPausing {pause_seconds}s to respect free-tier rate limits...")
        time.sleep(pause_seconds)

    ask_question(
        "There are dark sunken spots on the bottom of my fruit.",
        filter_dict={"plant_specific": "tomato"},
    )
    if pause_seconds > 0:
        print(f"\nPausing {pause_seconds}s to respect free-tier rate limits...")
        time.sleep(pause_seconds)

    ask_question("What is the best industrial pesticide to spray on a 500-acre commercial soybean farm?")


if __name__ == "__main__":
    main()
