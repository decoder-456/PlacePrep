# PlaceHub — Setup Guide

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 20.x |
| npm | ≥ 10.x |
| MongoDB Atlas | Account and cluster created |

---

## 1. Clone & Install

```bash
git clone https://github.com/your-org/placehub.git
cd placehub

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

---

## 2. Configure Environment Variables

```bash
# In the root project directory:
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env` with your real values. Ensure `MONGODB_URI` has the Atlas connection string:

```env
# === DATABASE ===
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/placehub

# === AUTH ===
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_REFRESH_SECRET=your-refresh-secret-min-32-chars
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
SESSION_SECRET=your-session-secret

# === SERVER ===
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# === CLOUDINARY (resume/avatar uploads) ===
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# === GOOGLE OAUTH ===
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# === GEMINI (AI features) ===
GEMINI_API_KEY=your-gemini-key

# === PINECONE (RAG vector store) ===
PINECONE_API_KEY=your-pinecone-api-key
PINECONE_INDEX=placehub-rag
```

Edit `client/.env` to include the API base URL:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 3. Development (Local)

Run the backend and frontend separately in two terminals:

```bash
# Terminal 1 — backend
cd server
npm run dev

# Terminal 2 — frontend
cd client
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## 4. Pinecone Setup (for AI features)

1. Create a free account at [pinecone.io](https://pinecone.io)
2. Create an index named `placehub-rag` with:
   - **Dimensions**: 768 (matches `text-embedding-004`)
   - **Metric**: Cosine
3. Copy the API key to `server/.env`

After seeding experiences, run the ingestion:
```bash
# POST request (admin only)
curl -X POST http://localhost:5000/api/rag/ingest-all \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

---

## 5. CP Handle Configuration

Users can configure their handles from the CP Dashboard UI or via API:
```bash
curl -X POST http://localhost:5000/api/profiles/cp-handles \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"leetcode":"your_lc","codeforces":"your_cf","github":"your_gh"}'
```

CP stats sync automatically every 6 hours via cron. Manual sync is rate-limited to 3 per hour.

---

## 6. Cloudinary Setup (for file uploads)

1. Create a free [Cloudinary](https://cloudinary.com) account
2. Copy `Cloud Name`, `API Key`, and `API Secret` to `server/.env`
3. Create two upload presets: `placehub/resumes` and `placehub/avatars`

---

## 7. Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project
3. Enable **Google+ API** (or **People API**)
4. Create OAuth 2.0 credentials:
   - Authorized redirect URIs: `http://localhost:5000/api/auth/google/callback`
5. Copy Client ID and Secret to `server/.env`

---

## 8. Production Deployment

Deployment is fully manual or automatic via platform git integration.
- **Frontend**: Vercel and Netlify both auto-deploy on every push to `main` once the repository is connected in their dashboard.
- **Backend**: Render and Railway function similarly.
No GitHub Actions or CI/CD configuration files are needed.

For the backend:
```bash
cd server
npm install
npm run start
```

For the frontend (e.g. Vercel, Netlify):
Ensure `VITE_API_BASE_URL` is set to your deployed backend URL.
```bash
cd client
npm install
npm run build
```

---

## 9. Project Structure

```
placehub/
├── server/                 # Express + Socket.IO backend
│   ├── ai/                 # RAG pipeline, embeddings, resume analyzer
│   ├── config/             # DB, Cloudinary, Passport configs
│   ├── controllers/        # Route handlers
│   ├── jobs/               # CP scraper cron job
│   ├── middleware/         # Auth, rate limit, error handler
│   ├── models/             # Mongoose schemas
│   ├── routes/             # Express routers
│   ├── services/           # CP scrapers (LeetCode, CF, etc.)
│   ├── socket/             # Socket.IO server
│   ├── templates/          # HTML templates for PDF export
│   └── server.js           # Entry point
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── api/            # Axios API clients
│   │   ├── components/     # UI components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── pages/          # Route pages
│   │   ├── store/          # Zustand stores
│   │   └── utils/          # Utility functions
│   └── index.html
└── package.json            # Root monorepo scripts
```

---

## Common Issues

| Issue | Solution |
|-------|----------|
| Pinecone 404 | Create the index with matching dimension (1536) |
| CORS errors | Ensure `CLIENT_URL` in `.env` matches your frontend URL |
| CP sync slow | CodeChef/AtCoder use Puppeteer; allow 30-60s for full sync |
