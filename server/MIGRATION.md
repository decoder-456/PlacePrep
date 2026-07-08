# PlaceHub RAG System — Migration Guide

## What Changed

| Area | Before | After |
|------|--------|-------|
| Embedding SDK | Raw `@google/generative-ai` (`batchEmbedContents`) | `@langchain/google-genai` `GoogleGenerativeAIEmbeddings` |
| LLM SDK | Raw `@google/generative-ai` (`generateContentStream`) | `@langchain/google-genai` `ChatGoogleGenerativeAI` |
| Chunking | Custom `chunkText()` character splitter | `RecursiveCharacterTextSplitter` from `@langchain/textsplitters` |
| Vector Store | Pinecone (`@pinecone-database/pinecone`) | **MongoDB Atlas Vector Search** (`@langchain/mongodb`) |
| Chain abstraction | Manual prompt + stream loop | LangChain LCEL `RunnableSequence` |
| SSE event format | `data: { type: "chunk", content }` | Named events: `event: token\ndata: { text }` |
| Env var (primary) | `GEMINI_API_KEY` | `GOOGLE_API_KEY` (with `GEMINI_API_KEY` as fallback) |

## New Files

| File | Purpose |
|------|---------|
| `server/ai/chunking.js` | `RecursiveCharacterTextSplitter` — converts Experience → LangChain `Document[]` |
| `server/ai/vectorStore.js` | MongoDB Atlas Vector Search singleton |
| `server/ai/ingest.js` | Ingestion functions (never called in chat path) |
| `server/ai/ragChain.js` | LCEL chain — retrieval + prompt + LLM + stream |

## Modified Files

| File | Change |
|------|--------|
| `server/ai/embeddings.js` | Now exports LangChain `embeddings` singleton; keeps `getGemini()` for resumeAnalyzer |
| `server/ai/ragPipeline.js` | Stripped to `getProfileSuggestions` only |
| `server/controllers/rag.controller.js` | Imports from new modules; new SSE event format; 20 s timeout |
| `server/controllers/experience.controller.js` | Import updated to `ingest.js` |
| `client/src/pages/RagChat.jsx` | Parses named SSE events; 15 s client timeout |

## Removed OpenAI References

- No OpenAI SDK was in this project — was already on Gemini.
- `@pinecone-database/pinecone` is still in `package.json` (not removed to avoid lock churn) but is no longer used in any code path. You can `npm uninstall @pinecone-database/pinecone` when ready.

## New Environment Variables

Add to your `.env` (same value as `GEMINI_API_KEY` — just a new name the LangChain SDK reads):

```bash
GOOGLE_API_KEY=your_gemini_api_key_here
GEMINI_CHAT_MODEL=gemini-2.0-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-2
```

Keep `GEMINI_API_KEY` too — `resumeAnalyzer.js` still uses the raw SDK which reads it.

---

## ⚠️ Required: Create MongoDB Atlas Vector Search Index

Before you run any ingestion, create the vector index in Atlas UI:

### Step-by-step

1. Go to **[cloud.mongodb.com](https://cloud.mongodb.com)** and open your cluster.
2. Click **"Atlas Search"** in the left sidebar (or the **"Search"** tab on your cluster).
3. Click **"Create Search Index"**.
4. Choose **"Atlas Vector Search"** (not "Atlas Search Full-Text").
5. Select the **JSON editor** option and paste the definition below, then click **"Next"** → **"Create Search Index"**:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 3072,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "metadata.company"
    }
  ]
}
```

6. Set:
   - **Database**: `placehub` (or whatever your DB name is)
   - **Collection**: `ragdocuments`
   - **Index name**: `vector_index`

7. Wait for the index to build (usually 1–2 minutes for an empty collection).

> **Why 3072 dimensions?** `gemini-embedding-2` produces 3072-dimensional vectors on Google AI Studio. This must match exactly.

---

## Running Ingestion

After the Atlas index is ready, populate the vector store:

```bash
# Ingest all published experiences (admin endpoint)
curl -X POST http://localhost:5000/api/rag/ingest-all \
  -H "Authorization: Bearer <admin_token>"
```

Or via Postman/Thunder Client. Check server logs for progress:

```
[RAG] Ingested experience <id>: 4 chunk(s)
[RAG] Bulk ingest complete — 12 experiences, 48 total chunks
```

New experiences are auto-ingested (fire-and-forget) when a senior creates a post.

---

## Ingestion vs Chat — Architectural Guarantee

```
POST /api/rag/chat
  └─ ragChatEndpoint
       └─ ragChat()        ← READ ONLY: retrieval + LLM stream
            └─ vectorStore.asRetriever().invoke()
            └─ chain.stream()
            ↑ INGESTION NEVER HAPPENS HERE

POST /api/experiences (create)
  └─ createExperience()
       └─ experience.save()
       └─ res.status(201).json()     ← responds to user IMMEDIATELY
       └─ ingestExperience().catch() ← fire-and-forget background
```

This separation is why the chat endpoint responds in ~2–3 seconds instead of 30–40 minutes.
