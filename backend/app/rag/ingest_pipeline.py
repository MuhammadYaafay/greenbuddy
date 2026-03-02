"""RAG ingestion pipeline for plant pathology PDFs.

This script:
1) Loads PDFs from a local directory using a table-friendly parser.
2) Extracts structured metadata from strict filename conventions.
3) Splits documents into optimized chunks.
4) Creates/validates a Pinecone serverless index.
5) Embeds and upserts chunks in batches.

Expected filename format:
    [Category]_[PlantSpecific]_[Source].pdf
Example:
    Veggie_TomatoDiseases_KState.pdf
"""

from __future__ import annotations

import argparse
import hashlib
import logging
import os
import re
import time
from pathlib import Path
from typing import Dict, Iterable, List, Tuple

from dotenv import load_dotenv
from langchain_core.documents import Document
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_openai import OpenAIEmbeddings
from langchain_pinecone import PineconeVectorStore
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import PyMuPDFLoader
from pinecone import Pinecone, ServerlessSpec


LOGGER = logging.getLogger("rag_ingestion")

# Conservative defaults for serverless Pinecone usage.
DEFAULT_INDEX_NAME = "plant-pathology-rag"
DEFAULT_DATA_DIR = str((Path(__file__).resolve().parent / "docs").resolve())
DEFAULT_BATCH_SIZE = 50
DEFAULT_EMBEDDING_PROVIDER = "huggingface"
DEFAULT_FREE_MODEL = "BAAI/bge-small-en-v1.5"

EMBEDDING_DIMS = {
    "text-embedding-3-small": 1536,
    "BAAI/bge-small-en-v1.5": 384,
    "sentence-transformers/all-MiniLM-L6-v2": 384,
    "intfloat/e5-base-v2": 768,
}

# Heuristic terms that indicate "non-plant-specific" filename middle segments.
GENERIC_PLANT_TOKENS = {
    "diseasediagnosis",
    "diagnosticfieldguide",
    "mastergardenerpathology",
    "pathologyprinciples",
    "visualsymptomsglossary",
    "organicgreensolutions",
    "pestmanagement",
    "symptomsremediestable",
    "hopsipmhandbook",
    "homegardenipm",
    "nematodemanagement",
    "nutrientdeficiencymatrix",
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Ingest plant pathology PDFs into Pinecone.")
    parser.add_argument(
        "--data-dir",
        default=os.getenv("RAG_DATA_DIR", DEFAULT_DATA_DIR),
        help="Directory containing source PDFs.",
    )
    parser.add_argument(
        "--index-name",
        default=os.getenv("PINECONE_INDEX_NAME", DEFAULT_INDEX_NAME),
        help="Pinecone index name.",
    )
    parser.add_argument(
        "--namespace",
        default=os.getenv("PINECONE_NAMESPACE", ""),
        help="Optional Pinecone namespace.",
    )
    parser.add_argument(
        "--pinecone-cloud",
        default=os.getenv("PINECONE_CLOUD", "aws"),
        help="Pinecone serverless cloud provider (e.g., aws, gcp, azure).",
    )
    parser.add_argument(
        "--pinecone-region",
        default=os.getenv("PINECONE_REGION", "us-east-1"),
        help="Pinecone serverless region.",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=int(os.getenv("RAG_UPSERT_BATCH_SIZE", DEFAULT_BATCH_SIZE)),
        help="Number of chunks per upsert batch.",
    )
    parser.add_argument(
        "--pause-seconds",
        type=float,
        default=float(os.getenv("RAG_BATCH_PAUSE_SECONDS", "0.2")),
        help="Pause between batches to reduce throttling risk.",
    )
    parser.add_argument(
        "--embedding-provider",
        choices=["huggingface", "openai"],
        default=os.getenv("EMBEDDING_PROVIDER", DEFAULT_EMBEDDING_PROVIDER),
        help="Embedding provider. Default is free local HuggingFace embeddings.",
    )
    parser.add_argument(
        "--embedding-model",
        default=os.getenv("EMBEDDING_MODEL", DEFAULT_FREE_MODEL),
        help="Embedding model name. Must match provider.",
    )
    parser.add_argument(
        "--embedding-device",
        default=os.getenv("EMBEDDING_DEVICE", "cpu"),
        help="Embedding device for HuggingFace models (cpu or cuda).",
    )
    return parser.parse_args()


def setup_logging() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )


def _split_camel_case(value: str) -> List[str]:
    return re.findall(r"[A-Z][a-z]*|[a-z]+|\d+", value)


def normalize_plant_specific(raw_value: str) -> str:
    """Map strict filename middle token to a practical plant-specific label.

    Example conversions:
      TomatoDiseases -> Tomato
      DiseaseDiagnosis -> General
    """
    if not raw_value:
        return "General"

    compact = re.sub(r"[^A-Za-z0-9]", "", raw_value).lower()
    if compact in GENERIC_PLANT_TOKENS:
        return "General"

    tokens = _split_camel_case(raw_value)
    if not tokens:
        return "General"

    first = tokens[0].strip()
    return first if first else "General"


def extract_metadata_from_filename(file_path: Path) -> Dict[str, str]:
    """Extract metadata from `[Category]_[PlantSpecific]_[Source].pdf` filename."""
    stem = file_path.stem
    parts = stem.split("_", maxsplit=2)
    if len(parts) != 3:
        raise ValueError(
            f"Filename does not match required pattern: {file_path.name}. "
            "Expected [Category]_[PlantSpecific]_[Source].pdf"
        )

    category, plant_specific_raw, _source = parts
    return {
        "plant_category": category.strip() or "General",
        "plant_specific": normalize_plant_specific(plant_specific_raw.strip()),
        "source_file": file_path.name,
    }


def load_pdf_documents(pdf_path: Path) -> List[Document]:
    """Load a PDF preserving page metadata.

    PyMuPDF handles many mixed-layout PDFs efficiently on CPU and generally
    preserves text blocks and row-like line breaks better than lightweight
    alternatives.
    """
    loader = PyMuPDFLoader(str(pdf_path))
    return loader.load()


def normalize_page_text(text: str) -> str:
    """Normalize extracted PDF text while preserving table-like row structure."""
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    normalized = re.sub(r"(\w)-\n(\w)", r"\1\2", normalized)
    normalized = "\n".join(line.rstrip() for line in normalized.split("\n"))
    normalized = re.sub(r"\n{3,}", "\n\n", normalized)
    return normalized.strip()


def build_documents_with_metadata(data_dir: Path) -> List[Document]:
    if not data_dir.exists() or not data_dir.is_dir():
        raise FileNotFoundError(f"Data directory not found: {data_dir}")

    pdf_paths = sorted(data_dir.glob("*.pdf"))
    if not pdf_paths:
        raise FileNotFoundError(f"No PDFs found in directory: {data_dir}")

    all_docs: List[Document] = []
    for pdf_path in pdf_paths:
        static_meta = extract_metadata_from_filename(pdf_path)
        pages = load_pdf_documents(pdf_path)

        for page_doc in pages:
            source_page_idx = page_doc.metadata.get("page", 0)
            page_number = int(source_page_idx) + 1
            page_doc.page_content = normalize_page_text(page_doc.page_content)
            page_doc.metadata = {
                **page_doc.metadata,
                **static_meta,
                "page_number": page_number,
                "source_file": static_meta["source_file"],
            }

        all_docs.extend(pages)
        LOGGER.info("Loaded %s pages from %s", len(pages), pdf_path.name)

    LOGGER.info("Loaded %s pages across %s PDFs", len(all_docs), len(pdf_paths))
    return all_docs


def chunk_documents(documents: List[Document]) -> List[Document]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=600,
        chunk_overlap=100,
        separators=["\n\n", "\n", "\t", " | ", " ", ""],
        keep_separator=True,
        add_start_index=True,
    )
    chunks = splitter.split_documents(documents)
    LOGGER.info("Split %s pages into %s chunks", len(documents), len(chunks))
    return chunks


def ensure_required_env(embedding_provider: str) -> Tuple[str, str]:
    openai_api_key = os.getenv("OPENAI_API_KEY", "")
    pinecone_api_key = os.getenv("PINECONE_API_KEY")

    missing: List[str] = []
    if embedding_provider == "openai" and not openai_api_key:
        missing.append("OPENAI_API_KEY")
    if not pinecone_api_key:
        missing.append("PINECONE_API_KEY")

    if missing:
        raise EnvironmentError(f"Missing required environment variables: {', '.join(missing)}")

    return openai_api_key, pinecone_api_key


def get_embedding_dimension(model_name: str) -> int:
    if model_name not in EMBEDDING_DIMS:
        raise ValueError(
            f"Unknown embedding model '{model_name}'. "
            f"Supported models: {', '.join(sorted(EMBEDDING_DIMS.keys()))}"
        )
    return EMBEDDING_DIMS[model_name]


def ensure_pinecone_index(
    pc: Pinecone,
    index_name: str,
    cloud: str,
    region: str,
    embedding_dimension: int,
) -> None:
    existing_index_names = set(pc.list_indexes().names())
    if index_name in existing_index_names:
        description = pc.describe_index(index_name)
        current_dim = int(description.dimension)
        if current_dim != embedding_dimension:
            raise ValueError(
                f"Pinecone index '{index_name}' dimension mismatch: "
                f"index={current_dim}, embedding_model={embedding_dimension}. "
                "Use a different index name or recreate the index."
            )
        LOGGER.info("Pinecone index already exists: %s (dim=%s)", index_name, current_dim)
        return

    LOGGER.info(
        "Creating Pinecone index '%s' (dim=%s, metric=cosine, %s/%s)",
        index_name,
        embedding_dimension,
        cloud,
        region,
    )
    pc.create_index(
        name=index_name,
        dimension=embedding_dimension,
        metric="cosine",
        spec=ServerlessSpec(cloud=cloud, region=region),
    )

    # Wait until index is ready to accept upserts.
    while True:
        status = pc.describe_index(index_name).status
        ready = status.get("ready", False) if isinstance(status, dict) else False
        if ready:
            break
        LOGGER.info("Waiting for Pinecone index '%s' to be ready...", index_name)
        time.sleep(2)


def chunked(iterable: List[Document], size: int) -> Iterable[List[Document]]:
    for start in range(0, len(iterable), size):
        yield iterable[start : start + size]


def build_chunk_id(doc: Document) -> str:
    source_file = str(doc.metadata.get("source_file", "unknown"))
    page_number = str(doc.metadata.get("page_number", "0"))
    start_index = str(doc.metadata.get("start_index", "0"))
    digest = hashlib.sha1(doc.page_content.encode("utf-8")).hexdigest()[:16]
    return f"{source_file}:{page_number}:{start_index}:{digest}"


def upsert_batches(
    vector_store: PineconeVectorStore,
    chunk_docs: List[Document],
    batch_size: int,
    pause_seconds: float,
) -> None:
    total = len(chunk_docs)
    if total == 0:
        LOGGER.warning("No chunks to upsert.")
        return

    batches = (total + batch_size - 1) // batch_size
    for batch_index, batch in enumerate(chunked(chunk_docs, batch_size), start=1):
        ids = [build_chunk_id(doc) for doc in batch]
        vector_store.add_documents(documents=batch, ids=ids)
        LOGGER.info("Upserted batch %s/%s (%s chunks)", batch_index, batches, len(batch))
        if pause_seconds > 0 and batch_index < batches:
            time.sleep(pause_seconds)


def main() -> None:
    load_dotenv(dotenv_path=Path(__file__).resolve().parents[3] / ".env", override=False)
    setup_logging()
    args = parse_args()
    ensure_required_env(args.embedding_provider)

    data_dir = Path(args.data_dir)
    LOGGER.info("Starting ingestion from %s", data_dir)

    documents = build_documents_with_metadata(data_dir)
    chunk_docs = chunk_documents(documents)

    if args.embedding_provider == "openai":
        embeddings = OpenAIEmbeddings(model=args.embedding_model)
    else:
        selected_device = args.embedding_device
        try:
            embeddings = HuggingFaceEmbeddings(
                model_name=args.embedding_model,
                model_kwargs={"device": selected_device},
                encode_kwargs={"normalize_embeddings": True},
            )
        except Exception as exc:
            if selected_device.lower() == "cuda":
                LOGGER.warning(
                    "Failed to initialize HuggingFace embeddings on CUDA (%s). Falling back to CPU.",
                    exc,
                )
                selected_device = "cpu"
                embeddings = HuggingFaceEmbeddings(
                    model_name=args.embedding_model,
                    model_kwargs={"device": selected_device},
                    encode_kwargs={"normalize_embeddings": True},
                )
            else:
                raise
        LOGGER.info("Using HuggingFace embeddings model '%s' on device '%s'", args.embedding_model, selected_device)

    embedding_dimension = get_embedding_dimension(args.embedding_model)
    pc = Pinecone(api_key=os.environ["PINECONE_API_KEY"])
    ensure_pinecone_index(
        pc,
        args.index_name,
        args.pinecone_cloud,
        args.pinecone_region,
        embedding_dimension,
    )

    vector_store = PineconeVectorStore(
        index_name=args.index_name,
        embedding=embeddings,
        namespace=args.namespace or None,
    )

    upsert_batches(
        vector_store=vector_store,
        chunk_docs=chunk_docs,
        batch_size=args.batch_size,
        pause_seconds=args.pause_seconds,
    )
    LOGGER.info(
        "Ingestion complete: %s chunks uploaded to index '%s'%s",
        len(chunk_docs),
        args.index_name,
        f" in namespace '{args.namespace}'" if args.namespace else "",
    )


if __name__ == "__main__":
    main()
