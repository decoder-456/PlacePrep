/**
 * rag.controller.js — SSE streaming chat + ingestion admin endpoints.
 *
 * SSE Event Format (named events, per spec):
 *   event: sources   data: [{company, role, year, author}, ...]
 *   event: token     data: {"text": "..."}
 *   event: done      data: {}
 *   event: error     data: {"message": "..."}
 *
 * IMPORTANT: ingestion (ingestExperience, ingestAllExperiences) is NEVER
 * called inside the chat request path. Chat is read-only retrieval + LLM stream.
 */

import { ragChat } from '../ai/ragChain.js';
import { ingestExperience, ingestAllExperiences } from '../ai/ingest.js';
import { getProfileSuggestions } from '../ai/ragPipeline.js';
import CpStats from '../models/CpStats.js';
import { AppError } from '../middleware/errorHandler.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function requireAiConfig(res) {
  if (!process.env.GOOGLE_API_KEY && !process.env.GEMINI_API_KEY) {
    res.status(503).json({
      success: false,
      message: 'AI features are not configured on this server. Please set GOOGLE_API_KEY.',
    });
    return false;
  }
  return true;
}

// ─── POST /api/rag/chat — SSE streaming ──────────────────────────────────────
/**
 * Streams a RAG-grounded Gemini response via Server-Sent Events.
 * Hard timeout of 20 s — if Gemini/Atlas hangs the socket closes gracefully.
 */
export const ragChatEndpoint = async (req, res, next) => {
  if (!requireAiConfig(res)) return;

  const { message, companyFilter } = req.body;
  if (!message?.trim()) {
    return next(new AppError('Message is required', 400));
  }

  // 20-second hard timeout on the request socket
  req.setTimeout(20000, () => {
    if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ message: 'Request timed out' })}\n\n`);
      res.end();
    }
  });

  // Open SSE immediately — client never hangs waiting for headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  try {
    // Load CP stats for personalised prompt context
    const cpStats = await CpStats.findOne({ user: req.user._id })
      .select('leetcode.totalSolved leetcode.contestRating codeforces.rating aggregated')
      .lean();

    const { stream, sources } = await ragChat({
      question: message.trim(),
      userProfile: { ...req.user.toObject?.() ?? req.user, cpStats },
      companyFilter: companyFilter || null,
    });

    // Send source chips first so the client can render them before tokens arrive
    res.write(`event: sources\ndata: ${JSON.stringify(sources)}\n\n`);

    for await (const chunk of stream) {
      if (res.writableEnded) break;
      res.write(`event: token\ndata: ${JSON.stringify({ text: chunk })}\n\n`);
    }

    if (!res.writableEnded) {
      res.write(`event: done\ndata: {}\n\n`);
      res.end();
    }
  } catch (err) {
    console.error('[RAG] Chat error:', err.message);
    if (!res.writableEnded) {
      res.write(
        `event: error\ndata: ${JSON.stringify({ message: 'Something went wrong, please try again' })}\n\n`
      );
      res.end();
    }
  }
};

// ─── POST /api/rag/ingest/:experienceId (admin) ───────────────────────────────
export const ingestOne = async (req, res, next) => {
  if (!requireAiConfig(res)) return;
  try {
    const result = await ingestExperience(req.params.experienceId);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/rag/ingest-all (admin) ─────────────────────────────────────────
export const ingestAll = async (req, res, next) => {
  if (!requireAiConfig(res)) return;
  try {
    // Respond immediately, run bulk ingestion in background
    res.json({
      success: true,
      message: 'Bulk ingestion started in background. Check server logs for progress.',
    });

    setImmediate(async () => {
      try {
        const result = await ingestAllExperiences();
        console.log('[RAG] Bulk ingest complete:', result);
      } catch (err) {
        console.error('[RAG] Bulk ingest failed:', err.message);
      }
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/rag/suggestions ─────────────────────────────────────────────────
export const getProfileSuggestionsEndpoint = async (req, res, next) => {
  if (!requireAiConfig(res)) return;
  try {
    const cpStats = await CpStats.findOne({ user: req.user._id }).lean();
    const tips = await getProfileSuggestions(req.user, cpStats);
    res.json({ success: true, data: tips });
  } catch (err) {
    next(err);
  }
};

export default {
  ragChatEndpoint,
  ingestOne,
  ingestAll,
  getProfileSuggestionsEndpoint,
};
