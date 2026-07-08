# 🎓 PlaceHub — Placement Intelligence Platform

> An AI-powered placement preparation platform that connects students with senior placement experiences, powered by a Retrieval-Augmented Generation (RAG) system built on Google Gemini + MongoDB Atlas Vector Search.

[![Node.js](https://img.shields.io/badge/Node.js-20.x-green)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18.x-blue)](https://react.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.x-green)](https://mongodb.com)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.x-black)](https://socket.io)

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Features](#features)
4. [Data Flow & Architecture](#data-flow--architecture)
5. [RAG System — How It Works](#rag-system--how-it-works)
6. [Role-Based Access Control (RBAC)](#role-based-access-control-rbac)
7. [API Reference](#api-reference)
8. [Database Models](#database-models)
9. [Background Jobs](#background-jobs)
10. [Environment Variables](#environment-variables)
11. [Quick Start](#quick-start)
12. [MongoDB Atlas Vector Index Setup](#mongodb-atlas-vector-index-setup)

---

## Overview

PlaceHub is a full-stack web application that helps engineering students prepare for campus placements by:

- **Surfacing real placement experiences** shared by seniors who have been placed at top companies.
- **Providing AI-powered, personalized advice** via a RAG-based chat system that grounds every answer in actual senior experiences.
- **Tracking competitive programming (CP) performance** across LeetCode, Codeforces, CodeChef, and AtCoder, with automatic 6-hour sync.
- **Enabling direct mentoring** between placed seniors and current students via real-time chat.
- **Generating AI-powered resumes** tailored to the student's profile.
- **Comparing student vs senior profiles** to identify skill gaps and estimate time to close them.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React (Vite), TailwindCSS |
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Vector Store** | MongoDB Atlas Vector Search |
| **AI / LLM** | Google Gemini (`gemini-2.0-flash-lite`) |
| **Embeddings** | Google Gemini `text-embedding-004` (768-dim) |
| **AI Framework** | LangChain (LCEL) |
| **Auth** | JWT (access + refresh tokens), Passport.js, Google OAuth 2.0 |
| **Real-time** | Socket.IO |
| **File Storage** | Cloudinary (resumes, avatars) |
| **Email** | Nodemailer |
| **Rate Limiting** | express-rate-limit |
| **Job Scheduling** | node-cron |

---

## Features

### 🔐 Authentication & Accounts

- **Register** as a `student` or `senior` (role chosen at signup).
- **Email verification** — mandatory in production; auto-verified in development.
- **Login / Logout** using email + password.
- **Google OAuth 2.0** single sign-on.
- **Forgot password / Reset password** via time-limited email tokens (1 hour).
- **JWT access tokens** (15-minute expiry) + **refresh tokens** (7-day expiry) with in-memory blacklist for instant logout.

---

### 🤖 AI Chat (RAG-Powered — CareerVerse AI)

- A **placement advisor chatbot** that answers student questions using real senior placement experiences as context.
- Responses are **personalized** — the prompt includes the student's CGPA, LeetCode rating, problems solved, Codeforces rating, college, and branch.
- Supports an optional **company filter** — ask "How do I prepare for Google?" and only Google-related experiences are retrieved.
- Response is **streamed token-by-token** using Server-Sent Events (SSE) — no waiting for the full answer.
- Each response includes **source chips** (company, role, year, author) citing which senior experiences were used.
- **Profile suggestions** endpoint generates 5 actionable improvement tips in JSON using the student's current CP stats.

---

### 📖 Placement Experiences Feed

- Browse all published placement experiences with **pagination** and **sorting**.
- **Filter** by company, role, year, and tags (e.g., `dsa`, `system-design`).
- **Full-text search** across experience content.
- **View count** tracked per experience.
- **Upvote / un-upvote** any experience.
- **Comment** on experiences to ask follow-up questions.
- Seniors can write experiences with:
  - Company, Role, Year
  - Interview rounds (online, coding, technical, HR, managerial) with questions and tips
  - CGPA at placement, package offered (LPA), prep duration
  - Resources used, general tips, tags
  - Option to post **anonymously**
- Experiences are **automatically ingested** into the RAG vector store upon creation or update.

---

### 👨‍🎓 Senior Profiles & Discovery

- Browse all senior profiles with filters: company, role, year, CGPA range, tags, mentoring availability.
- Each senior profile shows: company, role, offer type (intern/FTE/PPO), package, skills, bio, LinkedIn.
- Seniors can **upload a resume** (PDF, stored on Cloudinary) and toggle whether it is publicly visible.
- Seniors can open or close themselves for **mentoring**.

---

### 💬 Real-Time Chat (Student ↔ Senior Mentoring)

- Students can **start a conversation** with a senior who has opened mentoring.
- Conversations are identified by a deterministic **conversation ID** (sorted user IDs).
- Supports text messages and file/link sharing.
- Messages are **marked as read** automatically when viewed.
- **Unread count** shown per conversation.
- Powered by **Socket.IO** for real-time delivery and online/last-seen status.

---

### 📊 Competitive Programming (CP) Dashboard

- Students and seniors can link their handles for: **LeetCode, Codeforces, CodeChef, AtCoder, GitHub**.
- Stats are **auto-synced every 6 hours** via a background cron job.
- Displayed stats include:
  - LeetCode: total solved, easy/medium/hard breakdown, contest rating, contest history.
  - Codeforces: rating, rank, problems solved, contests participated.
  - Aggregated: total problems, overall streak, total contests.

---

### 🔍 Profile Comparator

- Compare **your CP stats vs a senior's stats** side-by-side.
- Shows exact gaps in LeetCode rating, problems solved, Codeforces rating, contests.
- Automatically identifies **areas to improve** (e.g., "LeetCode hard problems", "Daily coding consistency").
- Provides a **rough time estimate** to close the gap (e.g., "3-6 months of consistent practice").

---

### 📄 AI Resume Builder

- Generates a tailored resume based on the student's profile, experience, and CP stats.
- Seniors can upload their actual resume and control visibility (public vs private).

---

## Data Flow & Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENT  (React / Vite)                  │
│  Pages: Home, Feed, RagChat, Dashboard, CpDashboard,        │
│         SeniorProfile, ProfileComparator, ChatPage, ...      │
└───────────────────────────┬─────────────────────────────────┘
                            │  HTTP (REST) + SSE + WebSocket
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   EXPRESS SERVER (Node.js)                   │
│                                                              │
│  Middleware stack (applied in order):                        │
│    1. Helmet          – security headers                     │
│    2. CORS                                                   │
│    3. Body parser     – JSON + URLencoded (10 MB limit)      │
│    4. Morgan          – request logging                      │
│    5. Rate limiter    – global + AI-specific bucket          │
│    6. Passport.js     – JWT strategy + Google OAuth 2.0      │
│                                                              │
│  Route groups:                                               │
│    /api/auth         →  auth.routes.js                      │
│    /api/profiles     →  profile.routes.js                   │
│    /api/experiences  →  experience.routes.js                │
│    /api/cp           →  cp.routes.js                        │
│    /api/resume       →  resume.routes.js                    │
│    /api/chat         →  chat.routes.js                      │
│    /api/rag          →  rag.routes.js                       │
│                                                              │
│  Socket.IO (real-time events):                               │
│    – User connect / disconnect  (online status)              │
│    – Message delivery           (student ↔ senior)          │
│    – Typing indicators                                       │
└────────────┬──────────────────────────┬─────────────────────┘
             │                          │
             ▼                          ▼
┌───────────────────────┐   ┌───────────────────────────────┐
│    MongoDB Atlas      │   │       Google Gemini API        │
│                       │   │                                │
│  Collections:         │   │  text-embedding-004 (768-dim)  │
│  • users              │   │    → vector embeddings         │
│  • experiences        │   │                                │
│  • seniorprofiles     │◄──┤  gemini-2.0-flash-lite         │
│  • ragdocuments       │   │    → streaming chat responses  │
│  • messages           │   │    → JSON profile suggestions  │
│  • conversations      │   │                                │
│  • cpstats            │   └───────────────────────────────┘
│  • resumes            │
│                       │
│  Vector Search Index: │
│  collection  : ragdocuments
│  index name  : vector_index
│  field       : embedding
│  dimensions  : 768
│  similarity  : cosine
└───────────────────────┘
```

---

## RAG System — How It Works

The RAG (Retrieval-Augmented Generation) system is the core AI feature.
It ensures that every chatbot answer is **grounded in real senior experiences**, not hallucinated.

---

### Step 1 — Ingestion Pipeline (Write Path)

When a senior creates or updates a placement experience, the app **automatically** ingests it into the vector store.
This happens asynchronously via `setImmediate` so it **never blocks** the HTTP response.

```
Senior creates or updates an Experience
              │
              ▼
  experience.controller.js
  └─ setImmediate( ingestExperience(id) )
              │
              ▼
  server/ai/ingest.js  ::  ingestExperience()

  ┌─────────────────────────────────────────────────────┐
  │                                                     │
  │  1. Fetch Experience from MongoDB                   │
  │     (populated with author.name)                    │
  │                                                     │
  │  2. Delete any existing chunks for this experience  │
  │     from both ragdocuments collection AND the       │
  │     Atlas vector index  (stale-data prevention)     │
  │                                                     │
  │  3. chunkExperience()  — build a single flat string │
  │       Company, Role, Year, CGPA at placement,       │
  │       Package, Prep duration, Resources used,       │
  │       Tags, General tips, Rounds summary            │
  │                                                     │
  │  4. RecursiveCharacterTextSplitter                  │
  │       chunkSize   : 500 characters                  │
  │       chunkOverlap: 50  characters                  │
  │       separators  : [\n\n, \n, ". ", " "]           │
  │                                                     │
  │  5. Attach metadata to every chunk:                 │
  │       { sourceId, sourceType, company, role,        │
  │         year, tags, author }                        │
  │                                                     │
  │  6. vectorStore.addDocuments(chunks)                │
  │       → Gemini text-embedding-004 embeds each chunk │
  │       → 768-dim vectors written to MongoDB Atlas    │
  │                                                     │
  │  7. RagDocument.insertMany()                        │
  │       → mirrors chunks in ragdocuments collection   │
  │         for admin inspection and re-ingestion       │
  │                                                     │
  └─────────────────────────────────────────────────────┘
```

**Admin bulk re-index:**
`POST /api/rag/ingest-all` (admin only) re-ingests every published experience.
It responds immediately and runs ingestion in the background.

---

### Step 2 — Chat Request (Read Path)

When a student sends a message in the CareerVerse AI chat:

```
Student sends a message
         │
         ▼
  POST /api/rag/chat
  middleware: authenticate + aiLimiter
         │
         ▼
  rag.controller.js  ::  ragChatEndpoint()

  1. Open SSE connection immediately
     Content-Type: text/event-stream
     Hard socket timeout: 20 seconds

  2. Load student CpStats from MongoDB
     (LeetCode totalSolved, contestRating,
      Codeforces rating)
         │
         ▼
  server/ai/ragChain.js  ::  ragChat()

  ┌─────────────────────────────────────────────────────┐
  │                                                     │
  │  A. Embed the user's question                       │
  │       Gemini text-embedding-004                     │
  │       → 768-dim query vector                        │
  │                                                     │
  │  B. Atlas Vector Search  (cosine similarity)        │
  │       top-k = 5 nearest chunks                      │
  │       Optional pre-filter: company == X             │
  │       → returns the 5 most relevant experience      │
  │         chunks from ragdocuments                    │
  │                                                     │
  │  C. Format retrieved chunks as context string       │
  │       [Source 1 - Google, SWE, 2024]                │
  │       <chunk text...>                               │
  │       ---                                           │
  │       [Source 2 - Amazon, SDE, 2023]                │
  │       <chunk text...>                               │
  │                                                     │
  │  D. Build prompt  (ChatPromptTemplate)              │
  │       System message:                               │
  │         CareerVerse AI persona description          │
  │         + student profile (CGPA, LeetCode,          │
  │           Codeforces, college, branch)              │
  │         + retrieved context from seniors            │
  │       Human message:                                │
  │         <the student's question>                    │
  │                                                     │
  │  E. Stream through Gemini                           │
  │       model        : gemini-2.0-flash-lite          │
  │       temperature  : 0.4                            │
  │       maxOutputTokens : 1024                        │
  │       LCEL chain: prompt → llm → StringOutputParser │
  │                                                     │
  └─────────────────────────────────────────────────────┘
         │
         ▼
  rag.controller.js streams SSE events to client:

    event: sources   data: [{company,role,year,author}]  ← first
    event: token     data: {"text":"The "}               ← streamed
    event: token     data: {"text":"best "}
    event: token     data: {"text":"way ..."}
    ...
    event: done      data: {}                            ← signals end
```

**Profile Suggestions (non-RAG):**
`GET /api/rag/suggestions` skips vector retrieval entirely.
It calls Gemini directly in JSON mode (`responseMimeType: application/json`) and returns exactly 5 actionable tips based on the student's CP stats.

---

### RAG Module Map

| File | Responsibility |
|---|---|
| `server/ai/embeddings.js` | Shared Gemini SDK + LangChain embeddings client, model config |
| `server/ai/chunking.js` | Experience → LangChain Documents via RecursiveCharacterTextSplitter |
| `server/ai/vectorStore.js` | MongoDB Atlas Vector Search connection and index config |
| `server/ai/ingest.js` | Full ingestion pipeline: chunk → embed → write to Atlas + mirror RagDocument |
| `server/ai/ragChain.js` | LCEL chain: retrieve → build prompt → stream Gemini |
| `server/ai/ragPipeline.js` | Legacy shim; holds `getProfileSuggestions` (raw Gemini SDK, JSON mode) |
| `server/controllers/rag.controller.js` | SSE streaming endpoint + admin ingestion endpoints |
| `server/routes/rag.routes.js` | Route definitions + middleware guards |
| `server/models/RagDocument.js` | MongoDB mirror of ingested chunks for admin inspection |

---

## Role-Based Access Control (RBAC)

PlaceHub has **three user roles**: `student`, `senior`, and `admin`.

### Role Permission Matrix

| Capability | Student | Senior | Admin |
|---|:---:|:---:|:---:|
| Browse experiences feed | ✅ | ✅ | ✅ |
| Upvote & comment on experiences | ✅ | ✅ | ✅ |
| Use CareerVerse AI chat | ✅ | ✅ | ✅ |
| View senior profiles | ✅ | ✅ | ✅ |
| Compare profiles with a senior | ✅ | ✅ | ✅ |
| Link CP handles | ✅ | ✅ | ✅ |
| Message a senior (if mentoring open) | ✅ | ❌ | ✅ |
| **Create placement experiences** | ❌ | ✅ | ✅ |
| Upload resume to Cloudinary | ❌ | ✅ | ✅ |
| Toggle resume public / private | ❌ | ✅ | ✅ |
| Open / close mentoring availability | ❌ | ✅ | ✅ |
| Edit / delete **own** experience | ❌ | ✅ | ✅ |
| Edit / delete **any** experience | ❌ | ❌ | ✅ |
| Trigger bulk RAG re-ingestion | ❌ | ❌ | ✅ |
| Manually ingest a single experience | ❌ | ❌ | ✅ |

---

### How RBAC Is Enforced

All role checks run in Express middleware **before** the controller executes.

#### 1. `authenticate` — Verifies the JWT

```
Every protected route
        │
        ▼
passport.authenticate('jwt', { session: false })
  Reads:     Authorization: Bearer <token>
  Verifies:  JWT signature (HS256) using JWT_SECRET
  Checks:    in-memory token blacklist (revoked at logout)
  Attaches:  req.user = { _id, name, email, role, isVerified, ... }
```

#### 2. `requireRole(...roles)` — Enforces role

```javascript
// OR logic — any listed role is accepted
export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role))
    return res.status(403).json({
      message: `Access denied. Required role: ${roles.join(' or ')}`
    });
  next();
};

// Convenience shortcuts
export const requireSenior = requireRole('senior', 'admin');
export const requireAdmin  = requireRole('admin');
```

#### 3. `requireOwnership(Model)` — Own resource or admin

```javascript
// Users can only modify documents they authored,
// unless they hold the admin role.
export const requireOwnership = (Model, paramName = 'id', ownerField = 'author') =>
  async (req, res, next) => {
    const doc = await Model.findById(req.params[paramName]);
    if (!doc) return res.status(404).json({ message: 'Not found' });
    if (
      doc[ownerField].toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'You can only modify your own content' });
    }
    req.resource = doc; // controller can use req.resource directly
    next();
  };
```

#### 4. `requireVerified` — Email verification gate

```javascript
export const requireVerified = (req, res, next) => {
  if (!req.user?.isVerified)
    return res.status(403).json({
      message: 'Please verify your email address before accessing this resource'
    });
  next();
};
```

#### Route-level examples

**Experiences:**

```
GET  /api/experiences                → public (no auth required)
POST /api/experiences                → authenticate + requireSenior + requireVerified
PUT  /api/experiences/:id            → authenticate + requireOwnership(Experience)
DELETE /api/experiences/:id          → authenticate + requireOwnership(Experience)
POST /api/experiences/:id/upvote     → authenticate
POST /api/experiences/:id/comment    → authenticate
```

**RAG:**

```
POST /api/rag/chat                   → authenticate + aiLimiter
GET  /api/rag/suggestions            → authenticate + aiLimiter
POST /api/rag/ingest/:experienceId   → authenticate + requireAdmin
POST /api/rag/ingest-all             → authenticate + requireAdmin
```

---

## API Reference

### Auth (`/api/auth`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/register` | Public | Register a new user |
| POST | `/login` | Public | Login with email + password |
| POST | `/logout` | JWT | Logout — blacklists the access token |
| POST | `/refresh` | Public | Exchange refresh token for new access token |
| POST | `/verify-email` | Public | Verify email with token from email |
| POST | `/forgot-password` | Public | Request a password-reset email |
| POST | `/reset-password` | Public | Reset password using reset token |
| GET | `/google` | Public | Start Google OAuth flow |
| GET | `/google/callback` | Public | Google OAuth redirect callback |

### Profiles (`/api/profiles`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/seniors` | JWT | List seniors (filterable by company, role, CGPA, etc.) |
| GET | `/seniors/:id` | JWT | Get a single senior profile |
| PUT | `/me` | JWT | Update own profile fields |
| POST | `/cp-handles` | JWT | Save competitive programming handles |
| GET | `/compare/:seniorId` | JWT | Compare own CP stats vs a senior |
| PUT | `/me/resume-public` | JWT + Senior | Toggle resume public/private |

### Experiences (`/api/experiences`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | Public | Paginated experience list with filters |
| GET | `/:id` | Public | Get a single experience (increments view count) |
| GET | `/company/:company` | Public | Filter experiences by company |
| POST | `/` | JWT + Senior | Create experience → auto-ingests into RAG |
| PUT | `/:id` | JWT + Owner | Update experience → re-ingests into RAG |
| DELETE | `/:id` | JWT + Owner | Delete experience |
| POST | `/:id/upvote` | JWT | Toggle upvote on an experience |
| POST | `/:id/comment` | JWT | Add a comment to an experience |

### CP Stats (`/api/cp`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/stats` | JWT | Get own CP stats from all platforms |
| POST | `/sync` | JWT | Trigger an immediate manual sync |

### RAG (`/api/rag`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/chat` | JWT + rate-limit | Stream an AI response via SSE |
| GET | `/suggestions` | JWT + rate-limit | Get 5 AI-generated profile tips |
| POST | `/ingest/:experienceId` | JWT + Admin | Ingest a single experience into vector store |
| POST | `/ingest-all` | JWT + Admin | Bulk re-ingest all published experiences |

### Chat (`/api/chat`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/conversations` | JWT | List all conversations (last 50) |
| GET | `/conversations/find-or-create/:seniorId` | JWT | Start or resume a conversation |
| GET | `/messages/:conversationId` | JWT | Paginated message history |
| POST | `/messages` | JWT | Send a message |
| PUT | `/messages/:id/read` | JWT | Mark a message as read |

---

## Database Models

| Model | Collection | Key Fields |
|---|---|---|
| `User` | `users` | `name, email, password (bcrypt×12), role, college, branch, cgpa, cpHandles, isVerified, refreshToken` |
| `SeniorProfile` | `seniorprofiles` | `user (ref), company, role, offerType, package, resumeUrl, isMentoringOpen, skills, tags, bio, rating` |
| `Experience` | `experiences` | `author (ref), company, role, year, rounds[], generalTips, tags[], upvotes[], comments[], isPublished, views` |
| `CpStats` | `cpstats` | `user (ref), leetcode{totalSolved, contestRating, ...}, codeforces{rating, rank, ...}, aggregated{}` |
| `RagDocument` | `ragdocuments` | `sourceType, sourceId, chunkIndex, content, embedding, metadata{company, role, year, tags, author}, isIndexed` |
| `Message` | `messages` | `conversationId, sender (ref), receiver (ref), content, type, isRead, readAt` |
| `Conversation` | `conversations` | `participants[], lastMessage, lastMessageAt` |
| `Resume` | `resumes` | `user (ref), content, generatedPdfUrl` |

---

## Background Jobs

### CP Scraper — runs every 6 hours

- **File:** `server/jobs/cpScraper.job.js`
- Starts automatically at server launch (disabled in `test` environment).
- Fetches every user who has at least one CP handle linked.
- Calls external platform APIs:
  - **LeetCode** — GraphQL API for problems solved (easy/medium/hard), contest rating, contest history.
  - **Codeforces** — REST API for rating, rank, contests, problems solved.
- Upserts a `CpStats` document per user.
- Recomputes aggregated metrics: total problems, overall streak, total contests.

---

## Environment Variables

### Server (`server/.env`)

```env
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MongoDB Atlas
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/placementPro

# JWT
JWT_SECRET=<a-strong-random-secret>
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=<another-strong-secret>
JWT_REFRESH_EXPIRES_IN=7d

# Google Gemini / AI
GOOGLE_API_KEY=<your-google-ai-studio-key>
GEMINI_CHAT_MODEL=gemini-2.0-flash-lite
GEMINI_EMBEDDING_MODEL=text-embedding-004
GEMINI_EMBEDDING_DIMENSIONS=768

# Google OAuth 2.0 (optional)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Cloudinary (file uploads — resumes, avatars)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Email via Nodemailer
NODEMAILER_HOST=smtp.gmail.com
NODEMAILER_PORT=587
NODEMAILER_USER=
NODEMAILER_PASS=
```

### Client (`client/.env`)

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

---

## Quick Start

```bash
# 1. Install root dependencies
npm install

# 2. Install server dependencies
cd server && npm install

# 3. Install client dependencies
cd ../client && npm install

# 4. Set up environment variables
cp server/.env.example server/.env
cp client/.env.example client/.env
# Edit both .env files with your credentials

# 5. Start both dev servers from the root
cd .. && npm run dev
```

> The root `package.json` uses **concurrently** to run the Express API (port 5000) and the Vite dev server (port 5173) simultaneously.

---

## MongoDB Atlas Vector Index Setup

Before the AI chat works, create a vector search index on the `ragdocuments` collection in your Atlas cluster.

Go to **Atlas UI → Search → Create Index → JSON Editor** and paste:

```json
{
  "collectionName": "ragdocuments",
  "database": "placementPro",
  "name": "vector_index",
  "type": "vectorSearch",
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    }
  ]
}
```

After the index is active, trigger an initial ingest via:

```
POST /api/rag/ingest-all        (requires an Admin JWT)
```

> **Important:** If you previously used an OpenAI 1536-dimensional embedding index, you **must** drop the old Atlas vector index and rebuild it at 768 dimensions before running the Gemini-based ingestion. Mixing dimensions will produce incorrect search results.
