# PDF RAG Chat

Upload a PDF, ask questions about it, and get answers grounded in the document —
choose **Groq** (Llama 3.3) or **Gemini** (2.0 Flash) as the answering model.

## Architecture

```
┌───────────┐      upload / ask       ┌───────────┐
│  React    │ ───────────────────────▶│  Node/    │
│ (Vite)    │◀─────────────────────── │  Express  │
└───────────┘        JSON             └─────┬─────┘
                                             │
                     ┌───────────────────────┼───────────────────────┐
                     │                       │                       │
              extract + chunk         embed (Gemini)         answer (Groq/Gemini)
                     │                       │                       │
                     ▼                       ▼                       ▼
              pdf-parse              text-embedding-004      chosen chat model
                                             │
                                             ▼
                                   ┌───────────────────┐
                                   │  Redis Stack       │
                                   │  (RediSearch,      │
                                   │  HNSW vector index)│
                                   └───────────────────┘
```

**Flow**

1. User uploads a PDF → backend extracts text (`pdf-parse`) and splits it into
   overlapping chunks.
2. Each chunk is embedded with Gemini's `text-embedding-004` model and stored
   as a Redis HASH with a `FLOAT32` vector field, indexed via RediSearch (HNSW, cosine).
   *(Embeddings always use Gemini because Groq does not offer an embeddings API —
   this is independent of which model answers your question.)*
3. When the user asks a question, the backend embeds the question, runs a
   Redis **KNN vector search** to find the most relevant chunks, and sends
   them as context to whichever LLM the user picked — **Groq** or **Gemini**.

## Prerequisites

- Docker & Docker Compose
- A free [Groq API key](https://console.groq.com/keys)
- A free [Gemini API key](https://aistudio.google.com/apikey) (required even if
  you only plan to answer with Groq, since it powers embeddings/search)

## Setup

1. Copy the env example and fill in your keys:

   ```bash
   cp backend/.env.example .env
   ```

   Edit `.env` (at the project root, next to `docker-compose.yml`) and set:

   ```
   GROQ_API_KEY=your_groq_key
   GEMINI_API_KEY=your_gemini_key
   ```

2. Start everything:

   ```bash
   docker compose up --build
   ```

3. Open the app:

   - Frontend: http://localhost:5173
   - Backend health check: http://localhost:5000/api/health
   - RedisInsight (optional, to inspect vectors): http://localhost:8001

## Usage

1. Click **Upload PDF** and select a file.
2. Pick **Groq** or **Gemini** with the radio buttons.
3. Optionally narrow the "Search scope" dropdown to one specific document
   (otherwise it searches across everything you've uploaded).
4. Ask a question — the answer streams back with the source chunks it used,
   so you can verify grounding.

## Project layout

```
rag-app/
├── docker-compose.yml
├── backend/
│   ├── src/
│   │   ├── server.js          # Express app entry
│   │   ├── redisClient.js     # Redis connection + vector index setup
│   │   ├── pdfProcessor.js    # PDF text extraction + chunking
│   │   ├── embeddings.js      # Gemini embeddings
│   │   ├── llm/groq.js        # Groq chat completion
│   │   ├── llm/gemini.js      # Gemini chat completion
│   │   └── routes/            # upload, chat, documents endpoints
│   └── Dockerfile
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── components/        # FileUpload, ChatBox, ProviderSelector
    │   └── api.js
    └── Dockerfile
```

## Notes & things to harden for production

- Uploaded PDFs are stored temporarily and deleted after processing; only
  extracted text chunks + embeddings persist in Redis.
- Scanned/image-only PDFs won't extract text — add OCR (e.g. Tesseract) if
  you need that.
- Embedding calls are sequential and rate-limit-friendly for demo use; for
  large PDFs, add batching/concurrency control and retry/backoff.
- Add auth, per-user document scoping, and file-size/type validation
  hardening before exposing this publicly.
