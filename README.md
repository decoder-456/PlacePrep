# 🎓 PlaceHub (PlacePrep) — Placement Intelligence Platform

> An AI-powered campus placement preparation platform connecting engineering students with placed seniors, combining Retrieval-Augmented Generation (RAG) on Google Gemini + MongoDB Atlas Vector Search, an autonomous LangGraph LaTeX resume builder, multi-platform competitive programming analytics, company-wise LeetCode problem tracking, and real-time mentoring.

[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.x-green)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18.x-blue)](https://react.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20%2B%20Vector%20Search-green)](https://mongodb.com)
[![LangChain](https://img.shields.io/badge/LangChain-LCEL%20%2B%20LangGraph-purple)](https://js.langchain.com)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.x-black)](https://socket.io)

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Features](#features)
5. [Architecture & Data Flow](#architecture--data-flow)
6. [AI Systems — RAG & LangGraph Resume Agent](#ai-systems--rag--langgraph-resume-agent)
7. [Role-Based Access Control (RBAC)](#role-based-access-control-rbac)
8. [API Reference](#api-reference)
9. [Socket.IO Real-Time Events](#socketio-real-time-events)
10. [Database Models](#database-models)
11. [Background Jobs & Caching](#background-jobs--caching)
12. [Environment Variables](#environment-variables)
13. [Quick Start](#quick-start)
14. [MongoDB Atlas Vector Index Setup](#mongodb-atlas-vector-index-setup)

---

## Overview

PlaceHub (branded in the web UI as **PlacePrep**) helps engineering students prepare for technical placements end-to-end:

- **AI Placement Advisor (CareerVerse AI):** RAG-powered streaming chat grounded in real senior interview experiences and personalized with your CGPA and CP ratings.
- **LangGraph AI Resume Builder:** Multi-step autonomous agent that fills a Jake Gutierrez (`sb2nov`) LaTeX template, scores ATS compatibility iteratively, optimizes weak bullets, and supports DOCX/LaTeX/JSON/PDF export, AI section rewriting, and Job Description (JD) matching.
- **Company-Wise LeetCode Tracker:** Curated interview problem lists across 19 top tech companies and 5 timeframes, with topic/difficulty filters, bookmarks, and per-user solved progress.
- **Multi-Platform CP Dashboard & Contests:** Unified analytics, submission heatmaps, streaks, and global leaderboard across LeetCode, Codeforces, CodeChef, AtCoder, and GitHub, plus an upcoming LeetCode/Codeforces contest tracker.
- **Senior Hub & Profile Comparator:** Browse placed seniors and diff your CP stats side-by-side against theirs to see exact rating/problem gaps and an estimated practice timeline.
- **Placement Experiences Feed & Real-Time Mentoring:** Round-by-round interview write-ups with auto-RAG ingestion, upvotes, comments, and live 1-on-1 mentoring chat via Socket.IO.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 5, TailwindCSS, React Router v6 |
| **State & Data** | Zustand (auth & chat stores), TanStack React Query v5, Axios |
| **UI & Charts** | Recharts, `@dnd-kit`, `react-icons`, `react-hot-toast`, `dompurify` |
| **Backend** | Node.js (≥ 20), Express.js (ES Modules) |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Vector Store** | MongoDB Atlas Vector Search (`@langchain/mongodb`) |
| **AI / LLM** | Google Gemini (`@google/generative-ai`, `@langchain/google-genai`) |
| **AI Orchestration** | LangChain LCEL (`RunnableSequence`) & LangGraph (`@langchain/langgraph`) |
| **Auth & Security** | JWT (access + refresh tokens), Passport.js (JWT + Google OAuth 2.0), Helmet, CORS, `express-rate-limit`, `express-validator` |
| **Real-time** | Socket.IO 4 (WebSockets + presence + read receipts) |
| **Scraping & Export** | Puppeteer (CodeChef scraper & HTML-to-PDF export), `docx` (DOCX export), Cloudinary |
| **Email & Scheduling** | Nodemailer, `node-cron` |

---

## Project Structure

```text
placehub/
├── package.json                    # Monorepo scripts (concurrently)
├── README.md
├── SETUP.md
├── server/                         # Express + Socket.IO backend
│   ├── server.js                   # App entry point, middleware, routes, Socket.IO, cron startup
│   ├── MIGRATION.md                # Pinecone → MongoDB Atlas Vector Search migration guide
│   ├── ai/
│   │   ├── embeddings.js           # Shared GoogleGenerativeAI & LangChain embeddings clients
│   │   ├── chunking.js             # RecursiveCharacterTextSplitter for Experience → Documents
│   │   ├── vectorStore.js          # MongoDBAtlasVectorSearch singleton (ragdocuments / vector_index)
│   │   ├── ingest.js               # Experience ingestion & bulk re-indexing pipeline
│   │   ├── ragChain.js             # LCEL RAG chain for CareerVerse AI streaming chat
│   │   ├── ragPipeline.js          # Profile improvement tips (Gemini JSON mode)
│   │   ├── resumeAgent.js          # LangGraph StateGraph (fill → score → optimize → finalize)
│   │   ├── resumeAnalyzer.js       # ATS scoring & feedback for JSON resumes
│   │   └── templates.js            # Jake Gutierrez LaTeX template preamble & commands
│   ├── config/                     # db.js, passport.js, cloudinary.js
│   ├── controllers/                # auth, chat, cp, experience, profile, rag, resume
│   ├── jobs/                       # cpScraper.job.js, syncProfiles.js (6-hour cron jobs)
│   ├── middleware/                 # auth.middleware.js, role.middleware.js, rateLimiter.js, errorHandler.js
│   ├── models/                     # 11 Mongoose models
│   ├── routes/                     # 9 Express route modules
│   ├── services/                   # leetcode, codeforces, codechef, atcoder, github, cpAggregator, problems
│   └── socket/                     # socket.js (real-time messaging & presence)
└── client/                         # React + Vite frontend
    ├── src/
    │   ├── App.jsx                 # Public & protected routes + ErrorBoundary
    │   ├── api/                    # Axios instance + domain API clients + SSE clients
    │   ├── components/             # Sidebar, Navbar, HeatmapCalendar, RatingChart, JdMatchModal, etc.
    │   ├── hooks/                  # useCpStats, useSocket
    │   ├── pages/                  # Home, Dashboard, CpDashboard, Contests, Feed, ExperienceDetail,
    │   │                           # Seniors, SeniorProfile, ProfileComparator, RagChat,
    │   │                           # CompanyProblems, ResumeBuilder, ChatPage, Profile, Login, Register
    │   ├── store/                  # authStore.js, chatStore.js (Zustand)
    │   └── utils/                  # cpNormalizer.js, formatDate.js
    └── vite.config.js
```

---

## Features

### 🔐 Authentication & Accounts (`/login`, `/register`, `/auth/callback`)

- Register as a `student` or `senior` (automatically creates a `SeniorProfile` for seniors).
- Email verification flow (auto-verified in `development`; sends Nodemailer verification link in production; JWT Passport strategy requires `isVerified: true`).
- Email/password login and Google OAuth 2.0 single sign-on.
- Forgot password / reset password via time-limited email tokens.
- Short-lived JWT access tokens (`15m`) + refresh tokens (`7d`) with automatic client-side refresh on `401` and an in-memory access-token blacklist for logout.

### 📊 Unified Dashboard (`/dashboard`)

- Time-of-day greeting, aggregated CP overview, current & best coding streaks, and a multi-platform **Activity Heatmap** (`HeatmapCalendar`) combining LeetCode, GitHub, and Codeforces activity.

### 💻 Competitive Programming Dashboard & Leaderboard (`/cp`)

- Link handles for **LeetCode**, **Codeforces**, **CodeChef**, **AtCoder**, and **GitHub**.
- Platform integrations:
  - **LeetCode:** GraphQL API (solved breakdown, contest rating, global ranking, streak, badges, contest history, submission calendar).
  - **Codeforces:** Official REST API with memory + MongoDB `PlatformCache` (rating, max rating, rank, problems solved by tag/difficulty, rating history).
  - **CodeChef:** Headless Puppeteer scraper (stars, current/highest rating, ranks, contests, problems solved).
  - **AtCoder:** Official contest history JSON + Kenkoooo AC rank API.
  - **GitHub:** GraphQL API with `PlatformCache` (contributions, streaks, repos, stars, languages, contribution calendar — requires `GITHUB_TOKEN`).
- Aggregated stats (`totalProblems`, `totalContests`, `overallStreak`, `dailyActivity`), interactive Recharts rating graphs, global leaderboard (`total`, `leetcode`, `codeforces`), and manual sync (rate-limited to 3/hour) alongside 6-hour automatic background syncs.

### 🏆 Upcoming Contests (`/contests`)

- Fetches upcoming **Codeforces** and **LeetCode** contests, with platform filter tabs (`All`, `LeetCode`, `Codeforces`), countdown badges (`Starts Today`, `Tomorrow`, `In X days`), contest duration, and direct registration links.

### 🧩 Company-Wise LeetCode Problems (`/dashboard/problems`)

- Browse high-frequency LeetCode interview questions across **19 companies**: `Google`, `Amazon`, `Microsoft`, `Meta`, `Apple`, `Uber`, `LinkedIn`, `Adobe`, `Atlassian`, `Goldman Sachs`, `JP Morgan`, `Oracle`, `Samsung`, `Flipkart`, `Walmart`, `TCS`, `IBM`, `Visa`, `Nike`.
- **5 timeframes:** Last 30 Days (`30d`), 3 Months (`3m`), 6 Months (`6m`), 6+ Months (`6m+`), and All Time (`all`).
- Filter by topic, difficulty (`Easy`, `Medium`, `Hard`), search text, unsolved-only, and bookmarked-only; switch between **Table** and **Topics** views.
- Persist per-user **solved** and **bookmarked** progress in MongoDB (`UserProblemProgress`).
- Backed by CDN datasets with Stale-While-Revalidate caching in memory + `PlatformCache`.

### 🤖 CareerVerse AI — RAG Placement Advisor (`/ai-advisor`)

- Streaming placement advice grounded in senior interview experiences stored in MongoDB Atlas Vector Search.
- Personalizes answers with the user's CGPA, college, branch, LeetCode solved/rating, and Codeforces rating.
- Supports filtering retrieval by company (`companyFilter`).
- Streams named SSE events (`sources`, `token`, `done`, `error`) so source citation chips appear before tokens finish streaming.
- Quick profile improvement suggestions (`GET /api/rag/suggestions`) returning 5 actionable tips in JSON.

### 📄 LangGraph AI Resume Builder & ATS Studio (`/resume`)

- **Autonomous LangGraph Agent (`POST /api/resume/agent/build`):** Streams live progress (`step`, `latex`, `score`, `done`, `error`) as it populates a Jake Gutierrez LaTeX resume, scores it across 9 ATS categories, iterates up to 3 optimization passes when score < 75, and performs a final one-page layout compaction.
- **AI Improve (`POST /api/resume/agent/improve`):** Rewrites individual bullet points or sections for a target company.
- **Job Description Matcher (`POST /api/resume/agent/compare-jd`):** Compares resume JSON against a target JD and returns match percentage, missing keywords, suggestions, and interview readiness.
- **Multi-Format Export:** Download `.tex` (LaTeX), `.docx` (Word via `docx`), `.json`, or render HTML resume templates (`classic`, `modern`, `ats`) to PDF via Puppeteer.

### 📖 Placement Experiences Feed (`/feed`, `/experiences/:id`)

- Browse, search (full-text index), sort, and filter experiences by company, role, year, and tags.
- Detailed round-by-round breakdown (`online`, `coding`, `technical`, `hr`, `managerial`) with questions, tips, CGPA, package (LPA), prep duration, and resources used.
- Upvotes, comments, view counter, and optional anonymous posting for seniors.
- Automatically ingests new/updated experiences into the RAG vector store in the background.

### 👨‍🎓 Senior Hub & Profile Comparator (`/seniors`, `/seniors/:id`, `/compare`)

- Filterable directory of placed seniors (company, role, joining year, CGPA range, tags, mentoring availability, name search).
- Side-by-side **Profile Comparator** (`/compare`): diffs your LeetCode, Codeforces, and overall problem/contest/streak counts against a selected senior, lists targeted areas to improve, and estimates preparation time to close the gap.

### 💬 Real-Time Student ↔ Senior Mentoring Chat (`/chat`, `/chat/:userId`)

- Students can start conversations with seniors who have `isMentoringOpen: true`.
- Real-time message delivery, typing indicators, online/last-seen presence, soft delete, and read receipts over Socket.IO with unread counters in the sidebar.

---

## Architecture & Data Flow

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   CLIENT (React 18 / Vite / Tailwind)                │
│  Pages: Home, Dashboard, CpDashboard, Contests, Feed, Seniors,       │
│         ProfileComparator, RagChat, CompanyProblems, ResumeBuilder,  │
│         ChatPage, Profile                                            │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ REST (Axios) + SSE (fetch) + WebSocket
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                      EXPRESS SERVER (server/server.js)               │
│                                                                      │
│  Middleware: Helmet → CORS → Body Parser (10MB) → Morgan →           │
│              Rate Limiter → Passport (JWT + Google OAuth 2.0)        │
│                                                                      │
│  Routes:                                                             │
│    /api/auth          → auth.routes.js                               │
│    /api/profiles      → profile.routes.js                            │
│    /api/experiences   → experience.routes.js                         │
│    /api/cp            → cp.routes.js                                 │
│    /api/resume        → resume.routes.js                             │
│    /api/resume/agent  → resumeAgent.routes.js  (LangGraph + AI tools)│
│    /api/chat          → chat.routes.js                               │
│    /api/rag           → rag.routes.js          (SSE RAG Chat)        │
│    /api/problems      → problems.routes.js     (Company Problems)    │
│                                                                      │
│  Socket.IO (socket/socket.js): JWT handshake, messaging, typing,     │
│                                read receipts, soft-delete, presence  │
│  Cron Jobs (jobs/): 6-hour CP & profile sync                         │
└──────────────┬───────────────────────────┬───────────────────────────┘
               │                           │
               ▼                           ▼
┌────────────────────────────┐  ┌──────────────────────────────────────┐
│       MongoDB Atlas        │  │        Google Gemini & External      │
│                            │  │                                      │
│  Collections:              │  │  • Gemini Chat / Resume / ATS Models │
│  • users                   │  │  • Gemini Embeddings (RAG)           │
│  • seniorprofiles          │  │  • LeetCode & GitHub GraphQL APIs    │
│  • experiences             │  │  • Codeforces & AtCoder REST APIs    │
│  • cpstats                 │  │  • CodeChef (Puppeteer)              │
│  • ragdocuments            │  │  • jsDelivr CDN (Company Problems)   │
│  • messages                │  └──────────────────────────────────────┘
│  • conversations           │
│  • resumes                 │
│  • resumeversions          │
│  • platformcaches          │
│  • userproblemprogresses   │
│                            │
│  Vector Index:             │
│  ragdocuments/vector_index │
└────────────────────────────┘
```

---

## AI Systems — RAG & LangGraph Resume Agent

### 1. RAG Pipeline (CareerVerse AI)

Ingestion and retrieval are strictly separated so chat requests never trigger document embedding:

- **Write Path (`server/ai/ingest.js`):**
  1. Triggered automatically via `setImmediate` when an experience is created or updated (or manually by an admin via `POST /api/rag/ingest/:experienceId` or `POST /api/rag/ingest-all`).
  2. Deletes stale chunks for that `sourceId` in both `RagDocument` and the Atlas vector collection.
  3. Formats the experience into text (`chunkExperience` in `server/ai/chunking.js`) and splits with `RecursiveCharacterTextSplitter` (`chunkSize: 500`, `chunkOverlap: 50`).
  4. Embeds chunks via `@langchain/google-genai` and stores vectors in MongoDB Atlas (`ragdocuments`) while mirroring chunk metadata in `RagDocument`.

- **Read Path (`server/ai/ragChain.js` & `server/controllers/rag.controller.js`):**
  1. `POST /api/rag/chat` opens an SSE stream immediately (20-second server timeout) and loads the user's `CpStats`.
  2. Queries `MongoDBAtlasVectorSearch` (`k = 5`, optional `preFilter` on `company`).
  3. Runs a LangChain LCEL `RunnableSequence` (`ChatPromptTemplate → ChatGoogleGenerativeAI → StringOutputParser`).
  4. Streams named SSE events: `sources` → `token` (repeated) → `done` (or `error`).

### 2. LangGraph Resume Agent (`server/ai/resumeAgent.js`)

`POST /api/resume/agent/build` executes a compiled LangGraph `StateGraph`:

```text
  __start__
      │
      ▼
fill_template      (Gemini populates Jake Gutierrez LaTeX body)
      │
      ▼
  score_ats        (Gemini scores 0–100 + breakdown, weaknesses, missingKeywords)
      │
      ├──[ score < 75 && iteration < 3 ]──► optimize_latex ──┐
      │                                                      │
      └──────────────────────────────────────────────────────┘
      │
      ▼ [ score >= 75 || iteration >= 3 ]
finalize_latex     (Layout compaction & one-page polish)
      │
      ▼
     END
```

Events streamed to the client: `step`, `latex`, `score`, `done`, `error` (with 15-second `: ping` keep-alives).

---

## Role-Based Access Control (RBAC)

PlaceHub defines three user roles (`student`, `senior`, `admin`) enforced in Express middleware (`authenticate`, `requireRole`, `requireSenior`, `requireAdmin`, `requireOwnership`):

| Capability | Student | Senior | Admin |
|---|:---:|:---:|:---:|
| Browse experiences feed & view senior profiles | ✅ | ✅ | ✅ |
| Upvote & comment on experiences | ✅ | ✅ | ✅ |
| Use CareerVerse AI chat & profile suggestions | ✅ | ✅ | ✅ |
| Track CP stats, contests & company problems | ✅ | ✅ | ✅ |
| Build/analyze/export resumes (LangGraph & standard) | ✅ | ✅ | ✅ |
| Compare CP profile with a senior | ✅ | ✅ | ✅ |
| Initiate mentoring chat with an available senior | ✅ | ❌ | ❌ |
| Create placement experiences | ❌ | ✅ | ✅ |
| Maintain `SeniorProfile` (company, role, mentoring, resume visibility) | ❌ | ✅ | ❌ |
| Edit / delete **own** experience | ❌ | ✅ | ✅ |
| Edit / delete **any** experience | ❌ | ❌ | ✅ |
| Trigger RAG ingestion (`ingest`, `ingest-all`) | ❌ | ❌ | ✅ |

> **Note:** `findOrCreateConversation` uses `requireRole('student')`. Updating `SeniorProfile` fields via `PUT /api/profiles/me` applies when `req.user.role === 'senior'`.

---

## API Reference

### Auth (`/api/auth`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/register` | Public (rate-limited) | Register as `student` or `senior` |
| `POST` | `/login` | Public (rate-limited) | Login and receive access + refresh JWTs |
| `POST` | `/logout` | JWT | Blacklist current access token & clear refresh token |
| `POST` | `/refresh` | Public | Exchange refresh token for new token pair |
| `POST` | `/verify-email` | Public | Verify account with email verification token |
| `POST` | `/forgot-password` | Public (rate-limited) | Send password reset token via email |
| `POST` | `/reset-password` | Public (rate-limited) | Reset password using token |
| `GET` | `/google` | Public | Start Google OAuth 2.0 login |
| `GET` | `/google/callback` | Public | Google OAuth 2.0 callback |

### Profiles (`/api/profiles`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/seniors` | Public | List/filter senior profiles (company, role, year, CGPA, tags, mentoring, search) |
| `GET` | `/seniors/:id` | Public | Get a single senior profile |
| `PUT` | `/me` | JWT | Update user profile & (if senior) `SeniorProfile` fields (`isMentoringOpen`, `isResumePublic`, etc.) |
| `POST` | `/cp-handles` | JWT | Save LeetCode, Codeforces, CodeChef, AtCoder, and GitHub handles |
| `GET` | `/compare/:seniorId` | JWT | Compare own CP stats against a senior |
| `POST` | `/log-error` | Public | Log client `ErrorBoundary` crashes to `frontend-error.log` |

### Experiences (`/api/experiences`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/` | Public (optional JWT) | Paginated experiences list with filters & full-text search |
| `GET` | `/company/:company` | Public (optional JWT) | Filter experiences by company |
| `GET` | `/:id` | Public (optional JWT) | Get single experience (increments `views`) |
| `POST` | `/` | JWT + Senior/Admin | Create experience (auto-ingests into RAG) |
| `PUT` | `/:id` | JWT + Owner/Admin | Update experience (re-ingests into RAG) |
| `DELETE` | `/:id` | JWT + Owner/Admin | Delete experience |
| `POST` | `/:id/upvote` | JWT | Toggle upvote |
| `POST` | `/:id/comment` | JWT | Add a comment |

### Competitive Programming (`/api/cp`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/sync` | JWT (3/hr limit) | Trigger background sync across linked CP/GitHub handles |
| `GET` | `/stats/me` | JWT | Get current user's aggregated CP stats |
| `GET` | `/stats/:userId` | JWT | Get another user's CP stats |
| `GET` | `/leaderboard` | Public | Get CP leaderboard (`platform=total\|leetcode\|codeforces`) |
| `GET` | `/streak/me` | JWT | Get current user's coding streaks |

### Company Problems (`/api/problems`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/` | Public | List supported companies and timeframes |
| `GET` | `/:company` | Public | Get problems for a company (`timeframe`, `topic`, `difficulty`, `search`, `page`, `limit`) |
| `POST` | `/progress/toggle` | JWT | Mark a problem as solved/unsolved |
| `POST` | `/progress/bookmark` | JWT | Toggle bookmark on a problem |
| `GET` | `/progress/:company` | JWT | Get user's solved/bookmarked map for a company |

### RAG AI (`/api/rag`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/chat` | JWT + AI limit (20/hr) | Stream RAG-grounded advice via SSE |
| `GET` | `/suggestions` | JWT + AI limit (20/hr) | Generate 5 JSON profile improvement tips |
| `POST` | `/ingest/:experienceId` | JWT + Admin | Ingest a single experience into Atlas Vector Search |
| `POST` | `/ingest-all` | JWT + Admin | Bulk re-ingest all published experiences in background |

### Resume Builder & LangGraph Agent (`/api/resume` & `/api/resume/agent`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/resume/templates` | Public | List HTML resume templates (`classic`, `modern`, `ats`) |
| `GET` | `/api/resume/templates/:company` | Public | Get recommended template for a company |
| `GET` | `/api/resume` | JWT | List current user's saved resumes |
| `POST` | `/api/resume` | JWT | Create a resume |
| `PUT` | `/api/resume/:id` | JWT + Owner/Admin | Update a resume |
| `DELETE` | `/api/resume/:id` | JWT + Owner/Admin | Delete a resume |
| `POST` | `/api/resume/:id/analyze` | JWT + Owner/Admin + AI limit | Run ATS analysis on a saved resume |
| `POST` | `/api/resume/:id/export` | JWT + Owner/Admin | Export resume as PDF via Puppeteer |
| `POST` | `/api/resume/agent/build` | JWT + AI limit | Run LangGraph LaTeX resume builder + ATS loop (SSE) |
| `POST` | `/api/resume/agent/improve` | JWT + AI limit | AI-rewrite a resume bullet/section |
| `POST` | `/api/resume/agent/compare-jd` | JWT + AI limit | Compare resume JSON against a Job Description |
| `POST` | `/api/resume/agent/export-docx` | JWT | Export resume JSON as `.docx` |

### Mentoring Chat (`/api/chat`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/conversations` | JWT | List conversations with last message & unread count |
| `GET` | `/conversations/find-or-create/:seniorId` | JWT + Student | Start or resume a mentoring conversation |
| `GET` | `/messages/:conversationId` | JWT | Get paginated message history (marks received messages read) |
| `POST` | `/messages` | JWT | Send a message via REST |
| `PUT` | `/messages/:id/read` | JWT | Mark a specific message as read |

### Health Check

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Returns `{ status: 'ok', timestamp, env }` |

---

## Socket.IO Real-Time Events

Socket connections authenticate via `socket.handshake.auth.token` (HS256 JWT) and join a room named after `userId`:

- **Client → Server:** `send_message`, `delete_message` (soft delete), `read_message`, `typing_start`, `typing_stop`, `check_online`
- **Server → Client:** `new_message`, `message_delivered`, `message_deleted`, `message_read`, `typing_start`, `typing_stop`, `user_online`, `user_offline`

---

## Database Models

| Model | Collection | Purpose |
|---|---|---|
| `User` | `users` | Auth credentials (`bcrypt` × 12), role, academic info, `cpHandles`, presence (`isOnline`, `lastSeen`), tokens |
| `SeniorProfile` | `seniorprofiles` | Company, role, offerType (`intern`/`fte`/`ppo`/`unknown`), package, joiningYear, skills, tags, `isMentoringOpen`, `isResumePublic` |
| `Experience` | `experiences` | Company, role, year, interview `rounds[]`, CGPA, package, tips, tags, upvotes, comments, full-text search index |
| `CpStats` | `cpstats` | Per-platform stats (`leetcode`, `codeforces`, `codechef`, `atcoder`, `github`) + `aggregated` totals/streak/calendar |
| `RagDocument` | `ragdocuments` | Chunked experience text, vector embeddings, metadata (`company`, `role`, `year`, `tags`, `author`), `isIndexed` |
| `Message` | `messages` | Direct messages (`text`/`file`/`resume`), `conversationId`, read receipts, soft-delete flag |
| `Conversation` | `conversations` | Deterministic `_id` (`id1_id2`), participants, `lastMessage`, `lastMessageAt` |
| `Resume` | `resumes` | Structured resume sections, templateId (`classic`/`modern`/`ats`), ATS score, AI suggestions |
| `ResumeVersion` | `resumeversions` | Saved snapshots of structured `userData`, generated `latex`, `targetCompany`, and `score` |
| `PlatformCache` | `platformcaches` | Cached Codeforces, GitHub, and Company Problem payloads (7-day MongoDB TTL index) |
| `UserProblemProgress` | `userproblemprogresses` | Per-user solved and bookmarked state for company-wise LeetCode problems |

---

## Background Jobs & Caching

- **6-Hour Profile Sync (`server/jobs/syncProfiles.js`):** Loaded automatically at server startup (when `NODE_ENV !== 'test'`). Runs on `0 */6 * * *` to refresh Codeforces and GitHub data in `PlatformCache` with rate-limit delays.
- **CP Aggregator Cron (`server/jobs/cpScraper.job.js`):** Exports `startCpScraperJob` / `syncAllUsers` on `0 */6 * * *` (UTC) to sync full `CpStats` sequentially across all users with linked handles (supports `RUN_SYNC_ON_START=true` in production).
- **Platform & Problem Caching:** `PlatformCache` + in-memory maps reduce upstream API calls for Codeforces (`30m` memory / `6h` DB), GitHub (`30m` memory / `6h` DB), and Company Problems (`1h` memory / `24h` DB with Stale-While-Revalidate and fallback mock data on network failure).

---

## Environment Variables

### Server (`server/.env`)

Copy `server/.env.example` to `server/.env`:

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173

# Database
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/placehub

# JWT
JWT_SECRET=your_super_secret_jwt_key_minimum_32_characters_long
JWT_REFRESH_SECRET=your_super_secret_refresh_key_minimum_32_chars
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Google OAuth 2.0 (optional)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# Cloudinary (file uploads)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Gemini AI (LangChain + Resume Agent + Analyzer)
GOOGLE_API_KEY=your_gemini_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_CHAT_MODEL=gemini-2.0-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-2
# GEMINI_EMBEDDING_DIMENSIONS=3072   # Match your Atlas Vector Search index (default in code: 768)

# GitHub API (required for GitHub stats sync)
GITHUB_TOKEN=

# Email via Nodemailer (optional in development)
NODEMAILER_HOST=smtp.gmail.com
NODEMAILER_PORT=587
NODEMAILER_USER=
NODEMAILER_PASS=

# Session
SESSION_SECRET=your_session_secret_minimum_32_characters_long
```

### Client (`client/.env`)

Copy `client/.env.example` to `client/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_GA_ID=
```

---

## Quick Start

```bash
# 1. Install root, server, and client dependencies
npm install
npm run install:all

# 2. Configure environment variables
cp server/.env.example server/.env
cp client/.env.example client/.env
# Edit server/.env and client/.env with your MongoDB URI, Gemini API key, JWT secrets, etc.

# 3. Start both backend (port 5000) and frontend (port 5173) concurrently
npm run dev
```

Open **http://localhost:5173** in your browser.

For production build & start from the root:

```bash
npm run build
npm start
```

> When `NODE_ENV=production`, Express serves the built Vite bundle from `client/dist`.

---

## MongoDB Atlas Vector Index Setup

Before CareerVerse AI chat and RAG ingestion work, create a Vector Search index on the `ragdocuments` collection in MongoDB Atlas (see [server/MIGRATION.md](file:///d:/my_pro/placehub/server/MIGRATION.md) for full details):

1. Open your cluster in **MongoDB Atlas → Atlas Search → Create Search Index → Atlas Vector Search → JSON Editor**.
2. Set **Database** to match `MONGODB_URI` (e.g. `placehub`), **Collection** to `ragdocuments`, and **Index name** to `vector_index`.
3. Paste the index definition (ensure `numDimensions` matches your embedding model — `3072` for `gemini-embedding-2`, or `768` if configured for 768-dim embeddings):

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

4. Wait for the index status to become **Active**, then run an initial bulk ingestion as an Admin user:

```bash
curl -X POST http://localhost:5000/api/rag/ingest-all \
  -H "Authorization: Bearer YOUR_ADMIN_JWT"
```
