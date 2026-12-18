/**
 * rag.routes.js — RAG pipeline & persistent chat session endpoints.
 *
 * POST   /api/rag/chat            — authenticated, rate-limited SSE stream (multi-turn)
 * GET    /api/rag/sessions        — list user's saved chat sessions
 * GET    /api/rag/sessions/:id    — fetch messages for one session
 * PATCH  /api/rag/sessions/:id    — rename session
 * DELETE /api/rag/sessions/:id    — delete session
 * GET    /api/rag/suggestions     — authenticated, returns quick tips JSON
 * POST   /api/rag/ingest/:id      — admin only, ingest single experience
 * POST   /api/rag/ingest-all      — admin only, bulk re-index all experiences
 */

import { Router } from "express";
import { body } from "express-validator";
import * as ragController from "../controllers/rag.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/role.middleware.js";
import { aiLimiter } from "../middleware/rateLimiter.js";

const router = Router();

// Multi-turn streaming chat
router.post(
  "/chat",
  authenticate,
  aiLimiter,
  [body("message").trim().notEmpty().withMessage("Message is required")],
  ragController.ragChatEndpoint,
);

// Persistent chat session history CRUD
router.get("/sessions", authenticate, ragController.listSessions);
router.get("/sessions/:id", authenticate, ragController.getSession);
router.patch("/sessions/:id", authenticate, ragController.renameSession);
router.delete("/sessions/:id", authenticate, ragController.deleteSession);

// Quick profile tips
router.get(
  "/suggestions",
  authenticate,
  aiLimiter,
  ragController.getProfileSuggestionsEndpoint,
);

// Admin ingestion — never runs during a chat request
router.post(
  "/ingest/:experienceId",
  authenticate,
  requireAdmin,
  ragController.ingestOne,
);
router.post("/ingest-all", authenticate, requireAdmin, ragController.ingestAll);

export default router;
