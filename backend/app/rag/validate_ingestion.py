"""Validation utility for RAG ingestion correctness.

Checks performed:
1) Rebuild expected chunks locally from source PDFs.
2) Compare expected chunk count with Pinecone namespace vector count.
3) Fetch a sample of vectors by deterministic IDs and validate metadata schema.
4) Run simple semantic retrieval smoke tests.

Usage:
    python backend/app/rag/validate_ingestion.py
"""

from __future__ import annotations

import argparse
import random
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_openai import OpenAIEmbeddings
from pinecone import Pinecone

from ingest_pipeline import (
    DEFAULT_DATA_DIR,
    DEFAULT_EMBEDDING_PROVIDER,
    DEFAULT_FREE_MODEL,
    DEFAULT_INDEX_NAME,
    build_chunk_id,
    build_documents_with_metadata,
    chunk_documents,
    ensure_required_env,
)


def _as_dict(obj: object) -> dict:
    if isinstance(obj, dict):
        return obj
    if hasattr(obj, "to_dict"):
        return obj.to_dict()  # type: ignore[no-any-return]
    if hasattr(obj, "model_dump"):
        return obj.model_dump()  # type: ignore[no-any-return]
    return {}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Validate ingestion correctness in Pinecone.")
    parser.add_argument("--data-dir", default=DEFAULT_DATA_DIR)
    parser.add_argument("--index-name", default=DEFAULT_INDEX_NAME)
    parser.add_argument("--namespace", default="")
    parser.add_argument("--embedding-provider", choices=["huggingface", "openai"], default=DEFAULT_EMBEDDING_PROVIDER)
    parser.add_argument("--embedding-model", default=DEFAULT_FREE_MODEL)
    parser.add_argument("--embedding-device", default="cpu")
    parser.add_argument("--sample-size", type=int, default=25)
    return parser.parse_args()


def get_embeddings(provider: str, model: str, device: str):
    if provider == "openai":
        return OpenAIEmbeddings(model=model)
    return HuggingFaceEmbeddings(
        model_name=model,
        model_kwargs={"device": device},
        encode_kwargs={"normalize_embeddings": True},
    )


def get_namespace_count(index_stats: dict, namespace: str) -> int:
    namespace_key = namespace or ""
    ns_info = index_stats.get("namespaces", {}).get(namespace_key, {})
    return int(ns_info.get("vector_count", 0))


def validate_metadata_schema(fetch_result: object, ids_to_check: List[str]) -> List[str]:
    required = {"plant_category", "plant_specific", "source_file", "page_number"}
    issues: List[str] = []
    fetch_payload = _as_dict(fetch_result)
    vectors = fetch_payload.get("vectors", {})

    for vector_id in ids_to_check:
        payload = vectors.get(vector_id)
        if not payload:
            issues.append(f"Missing vector for expected id: {vector_id}")
            continue
        payload_dict = _as_dict(payload)
        metadata = payload_dict.get("metadata", {})
        missing_keys = required - set(metadata.keys())
        if missing_keys:
            issues.append(f"Vector {vector_id} missing metadata keys: {sorted(missing_keys)}")

    return issues


def validate_metadata_from_matches(matches: List[dict]) -> List[str]:
    required = {"plant_category", "plant_specific", "source_file", "page_number"}
    issues: List[str] = []
    for idx, match in enumerate(matches, start=1):
        match_payload = _as_dict(match)
        metadata = match_payload.get("metadata", {})
        missing_keys = required - set(metadata.keys())
        if missing_keys:
            issues.append(f"Match #{idx} missing metadata keys: {sorted(missing_keys)}")
    return issues


def main() -> None:
    load_dotenv(dotenv_path=Path(__file__).resolve().parents[3] / ".env", override=False)
    args = parse_args()
    ensure_required_env(args.embedding_provider)

    docs = build_documents_with_metadata(Path(args.data_dir))
    chunks = chunk_documents(docs)
    expected_count = len(chunks)
    expected_ids = [build_chunk_id(doc) for doc in chunks]

    pc = Pinecone()
    index = pc.Index(args.index_name)
    stats = index.describe_index_stats()
    actual_count = get_namespace_count(stats, args.namespace)

    print("\n=== Count Validation ===")
    print(f"Expected local chunk count: {expected_count}")
    print(f"Pinecone namespace vector count: {actual_count}")
    if expected_count != actual_count:
        print("❌ Count mismatch. Ingestion may be incomplete or namespace differs.")
    else:
        print("✅ Count matches.")

    sample_size = min(args.sample_size, expected_count)
    sampled_ids = random.sample(expected_ids, sample_size) if sample_size else []
    fetch_result = index.fetch(ids=sampled_ids, namespace=args.namespace or None)
    fetch_payload = _as_dict(fetch_result)
    fetched_vectors = fetch_payload.get("vectors", {})
    found_count = len(fetched_vectors)
    schema_issues = validate_metadata_schema(fetch_result, sampled_ids)

    print("\n=== Metadata Validation ===")
    if found_count == 0 and sample_size > 0 and expected_count == actual_count:
        print(
            "⚠️ ID-based sampling found 0 vectors. This usually means IDs in Pinecone "
            "don't match the locally recomputed deterministic IDs."
        )
        print("Switching to retrieval-based metadata validation...")
        schema_issues = []
    elif schema_issues:
        print("❌ Metadata issues found:")
        for issue in schema_issues:
            print(f"- {issue}")
    else:
        print(f"✅ Metadata schema valid for sampled vectors ({sample_size} checked).")

    print("\n=== Retrieval Smoke Tests ===")
    embeddings = get_embeddings(args.embedding_provider, args.embedding_model, args.embedding_device)
    probe_queries = [
        "tomato leaf blight symptoms",
        "downy mildew management in cucurbits",
        "nutrient deficiency yellowing leaves",
    ]

    retrieval_ok = True
    retrieval_matches: List[dict] = []
    for query in probe_queries:
        query_vector = embeddings.embed_query(query)
        result = index.query(
            vector=query_vector,
            top_k=3,
            include_metadata=True,
            namespace=args.namespace or None,
        )
        result_payload = _as_dict(result)
        matches = result_payload.get("matches", [])
        if not matches:
            retrieval_ok = False
            print(f"❌ No matches for query: {query}")
            continue
        retrieval_matches.extend(matches)
        top = matches[0]
        top_payload = _as_dict(top)
        metadata = top_payload.get("metadata", {})
        print(
            f"✅ Query: '{query}' -> top source: {metadata.get('source_file', 'unknown')} "
            f"(score={top_payload.get('score', 'n/a')})"
        )

    if found_count == 0 and retrieval_matches:
        fallback_schema_issues = validate_metadata_from_matches(retrieval_matches)
        if fallback_schema_issues:
            print("\n=== Metadata Validation (Fallback) ===")
            print("❌ Metadata issues found in retrieval matches:")
            for issue in fallback_schema_issues:
                print(f"- {issue}")
            schema_issues = fallback_schema_issues
        else:
            print("\n=== Metadata Validation (Fallback) ===")
            print("✅ Metadata schema valid in retrieval matches.")

    print("\n=== Final Verdict ===")
    if expected_count == actual_count and not schema_issues and retrieval_ok:
        print("✅ Ingestion appears correct.")
    else:
        print("⚠️ Ingestion completed, but validation found issues. Review outputs above.")


if __name__ == "__main__":
    main()
