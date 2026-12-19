# GreenBuddy

GreenBuddy is a plant care app: scan a plant to get an AI-assisted health diagnosis, chat with an AI assistant for plant care advice, and track a garden with care schedules and alerts.

This is a team project, built together with Adil Javed. My main contribution was the vision model used for scan diagnosis (an EfficientNetB0 classifier).

This repo combines the two original project repos (mobile app and backend) into one, each with its full commit history preserved under its own folder.

## Structure

- `mobile/` — React Native (Expo) mobile app. Screens for home dashboard, plant scanning, AI chat, care schedules, alerts, and profile.
- `backend/` — FastAPI backend. Auth, plants, chat, and scan routes, plus an embedded AI service (Gemini client, vision client, RAG retrieval over Pinecone) under `backend/backend/API`.

See `mobile/README.md` and `backend/README.md` for the original per-project documentation.

## Stack

- **Mobile:** React Native, Expo, TypeScript
- **Backend:** Python, FastAPI, MongoDB
- **AI:** EfficientNetB0 vision model for disease classification, Gemini for chat, Pinecone for RAG-based retrieval over plant pathology reference material

## How to run

### Mobile

```bash
cd mobile
npm install
npx expo start
```

### Backend

```bash
cd backend/backend
pip install -r requirements.txt
cp .env.sample .env   # fill in MongoDB, Pinecone, and Gemini/Google credentials
uvicorn API.main:app --reload
```

### Data not included

This repo excludes two kinds of large files that aren't needed to read the code (see `.gitignore`):

- `backend/backend/rag/docs/*.pdf` — third-party plant pathology/extension PDFs used to build the RAG knowledge base. Add your own reference PDFs here before running the ingestion pipeline (`backend/backend/rag/ingest_pipeline.py`).
- `backend/backend/model/*.pth` — trained vision model weights. Add your own trained weights, or retrain using the model code in `backend/backend/model/`.
