# greenBuddy-Backend

GreenBuddy backend for plant care, disease scanning, and AI-assisted plant chat.

The current production path is centered on `backend/API`. The AI scan and AI chat flows are now embedded directly inside the API server.

## Current architecture

- `backend/API` contains the active FastAPI application.
- `backend/API/ai_service` contains the embedded AI logic used by `/ai/scan` and `/ai/chat`.
- `backend/rag` contains PDF ingestion and validation scripts for the Pinecone-backed RAG knowledge base.
- `backend/model` contains the standalone plant vision demo app and trained model assets.

## Repository structure

### Root files

- `README.md`: main project guide.
- `requirements.txt`: shared Python dependencies for the API and RAG tooling.
- `.env`: local runtime configuration.
- `.env.sample`: example environment variables to copy and customize.

### Active API app

- `backend/API/main.py`: FastAPI entrypoint.
- `backend/API/core`: configuration, MongoDB connection, and security helpers.
- `backend/API/routers`: HTTP route groups such as `auth`, `plants`, `chat`, `scan`, and `ai`.
- `backend/API/schemas`: request and response models.
- `backend/API/services`: service-layer logic used by the routers.
- `backend/API/models`: internal model definitions.
- `backend/API/ai_service`: embedded AI pipeline, including:
	- `agents`: chat and scan orchestration.
	- `gemini`: Gemini client integration.
	- `vision`: Hugging Face vision client integration.
	- `rag`: runtime retrieval against the vector store.
	- `prompts`: prompt builders.
	- `utils`: history management and scan comparison helpers.

### RAG tooling

- `backend/rag/ingest_pipeline.py`: ingests source PDFs into Pinecone.
- `backend/rag/validate_ingestion.py`: validates metadata and ingestion results.
- `backend/rag/test_chain.py`: tests retrieval and generation behavior.
- `backend/rag/docs`: source PDFs used for ingestion.

### Vision model demo

- `backend/model/app.py`: standalone Gradio app for model inference.
- `backend/model/best_plant_model.pth`: trained weights.
- `backend/model/class_names.json`: label map.
- `backend/model/requirements.txt`: minimal commented dependency list for the standalone model app.
- `backend/model/README-STARTER.md`: extra notes for running the demo model app.

## Prerequisites

- Python 3.11 or 3.12
- MongoDB running locally or reachable by connection string
- Pinecone account and index for RAG features
- Gemini / Google API credentials
- Access to the Hugging Face Space used by the vision client

## Setup

### 1. Create a virtual environment

From the repository root:

```bash
python -m venv venv
source venv/bin/activate
```

### 2. Install dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Configure environment variables

Copy the sample file and update it with your local values:

```bash
cp .env.sample .env
```

Important variables to review:

- `MONGODB_URL`
- `MONGODB_DB_NAME`
- `SECRET_KEY`
- `GOOGLE_API_KEY`
- `GEMINI_API_KEY`
- `PINECONE_API_KEY`
- `PINECONE_INDEX_NAME`
- `PINECONE_REGION`
- `EMBEDDING_PROVIDER`
- `EMBEDDING_MODEL`
- `HUGGINGFACE_API_URL`
- `HUGGINGFACE_API_TOKEN`
- `ALLOWED_ORIGINS`

Optional but recommended for image storage:

- `CLOUDINARY_UPLOAD_ENABLED`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_MAX_IMAGE_BYTES`
- `CLOUDINARY_ALLOWED_FORMATS_RAW`

To reduce Gemini 429/rate-limit failures, the API applies per-user throttling on
AI endpoints. Tune with:

- `AI_SCAN_RATE_LIMIT_COUNT`
- `AI_SCAN_RATE_LIMIT_WINDOW_SECONDS`
- `AI_CHAT_RATE_LIMIT_COUNT`
- `AI_CHAT_RATE_LIMIT_WINDOW_SECONDS`

When Cloudinary upload is enabled, `/ai/scan` and `/scans` will validate
base64/data-URI image payloads, upload them to Cloudinary, and pass the secure
URL to the vision pipeline. Existing public image URLs are still supported.
For safety, local/private-network URLs (for example `localhost`, `127.0.0.1`,
RFC1918 private IP ranges) are rejected.

The same Cloudinary normalization is also applied when creating plants via
`POST /plants`: if `image` is base64/data-URI it is uploaded and the resulting
secure URL is what gets stored in MongoDB.
Device-local URI formats such as `file://` or `content://` are rejected by the
backend; the client must send base64/data-URI or a public HTTPS URL.

## Running the API

The active backend app is inside `backend/API`.

```bash
cd backend/API
uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

After startup:

- Swagger UI: `http://127.0.0.1:8001/docs`
- OpenAPI JSON: `http://127.0.0.1:8001/openapi.json`
- Health check: `http://127.0.0.1:8001/health`

## Main API areas

- `auth`: authentication and JWT flow.
- `plants`: plant CRUD and profile data.
- `care`: plant care management endpoints.
- `alerts`: plant alert endpoints.
- `chat`: legacy chat endpoints now aligned with the embedded AI chat flow.
- `scan`: legacy scan endpoints now aligned with the embedded AI scan flow.
- `ai`: primary AI endpoints:
	- `POST /ai/scan`
	- `POST /ai/chat`

## RAG setup

The AI scan and chat flows use Pinecone-backed retrieval when the embedding and vector-store dependencies are installed and configured.

### Ingest documents into Pinecone

From the repository root:

```bash
python backend/rag/ingest_pipeline.py
```

### Validate ingestion

```bash
python backend/rag/validate_ingestion.py
```

### Test retrieval chain

```bash
python backend/rag/test_chain.py
```

If RAG dependencies are missing, the API will still run, but scan/chat will fall back to non-RAG behavior and log a warning.

## Standalone model demo

If you only want to run the vision demo UI instead of the API:

```bash
cd backend/model
python app.py
```

See `backend/model/README-STARTER.md` for additional details.

## Recommended workflow

1. Create and activate the virtual environment.
2. Install `requirements.txt`.
3. Configure `.env`.
4. Start MongoDB.
5. Run the API from `backend/API`.
6. Open Swagger and test `/auth`, `/plants`, `/ai/scan`, and `/ai/chat`.
7. If you need knowledge-grounded AI responses, ingest the RAG docs into Pinecone.