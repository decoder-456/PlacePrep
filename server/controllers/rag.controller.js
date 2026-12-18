/**
 * rag.controller.js — Multi-turn SSE streaming chat, session persistence, and admin ingestion.
 *
 * SSE Event Format:
 *   event: session   data: { _id, title, companyFilter, updatedAt }
 *   event: sources   data: [{ company, role, year, author, sourceId }, ...]
 *   event: token     data: { text: "..." }
 *   event: done      data: { sessionId }
 *   event: error     data: { message: "..." }
 */

import mongoose from 'mongoose';
import { ragChat } from '../ai/ragChain.js';
import { ingestExperience, ingestAllExperiences } from '../ai/ingest.js';
import { getProfileSuggestions } from '../ai/ragPipeline.js';
import CpStats from '../models/CpStats.js';
import RagSession from '../models/RagSession.js';
import { AppError } from '../middleware/errorHandler.js';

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

function buildSessionTitle(message, companyFilter) {
  const clean = String(message || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return companyFilter ? `${companyFilter} Prep` : 'New Coaching Session';
  return clean.length > 64 ? `${clean.slice(0, 61)}...` : clean;
}

// ─── POST /api/rag/chat — Multi-Turn SSE Streaming ────────────────────────────
export const ragChatEndpoint = async (req, res, next) => {
  if (!requireAiConfig(res)) return;

  const { message, companyFilter = '', sessionId = null } = req.body;
  const trimmedMessage = message?.trim();
  if (!trimmedMessage) {
    return next(new AppError('Message is required', 400));
  }

  // 60-second timeout to allow query rewrite + retrieval + structured streaming
  req.setTimeout(60000, () => {
    if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ message: 'Request timed out' })}\n\n`);
      res.end();
    }
  });

  // Load existing session (if valid and owned by user) or initialize a new one
  let session = null;
  try {
    if (sessionId && mongoose.Types.ObjectId.isValid(sessionId)) {
      session = await RagSession.findOne({ _id: sessionId, user: req.user._id });
    }

    if (!session) {
      session = await RagSession.create({
        user: req.user._id,
        title: buildSessionTitle(trimmedMessage, companyFilter),
        companyFilter: String(companyFilter || '').trim(),
        messages: [],
      });
    } else if (companyFilter !== undefined) {
      session.companyFilter = String(companyFilter || '').trim();
    }
  } catch (err) {
    return next(err);
  }

  // Capture prior turns before appending the current message
  const priorHistory = session.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  // Open SSE stream
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  const writeSse = (event, data) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    // Send session metadata immediately so the UI binds activeSessionId
    writeSse('session', {
      _id: session._id,
      title: session.title,
      companyFilter: session.companyFilter,
      updatedAt: session.updatedAt,
    });

    const cpStats = await CpStats.findOne({ user: req.user._id })
      .select('leetcode.totalSolved leetcode.contestRating codeforces.rating aggregated')
      .lean();

    const { stream, sources, standaloneQuery } = await ragChat({
      question: trimmedMessage,
      userProfile: { ...(req.user.toObject?.() ?? req.user), cpStats },
      companyFilter: companyFilter || null,
      chatHistory: priorHistory,
    });

    writeSse('sources', sources);

    let fullAssistantReply = '';
    for await (const chunk of stream) {
      if (clientClosed || res.writableEnded) break;
      fullAssistantReply += chunk;
      writeSse('token', { text: chunk });
    }

    // Persist turn to MongoDB if we generated content
    if (fullAssistantReply.trim()) {
      session.messages.push(
        {
          role: 'user',
          content: trimmedMessage,
          standaloneQuery,
        },
        {
          role: 'assistant',
          content: fullAssistantReply,
          sources,
        }
      );

      // Cap stored history per session at 100 messages to keep documents lean
      if (session.messages.length > 100) {
        session.messages = session.messages.slice(-100);
      }

      await session.save();
    }

    writeSse('done', {
      sessionId: session._id,
      title: session.title,
      updatedAt: session.updatedAt,
    });

    if (!res.writableEnded) res.end();
  } catch (err) {
    console.error('[RAG] Chat error:', err.message);
    writeSse('error', { message: 'Something went wrong, please try again.' });
    if (!res.writableEnded) res.end();
  }
};

// ─── Saved Chat Session CRUD ──────────────────────────────────────────────────

/**
 * GET /api/rag/sessions — list current user's past conversations (newest first)
 */
export const listSessions = async (req, res, next) => {
  try {
    const sessions = await RagSession.aggregate([
      { $match: { user: req.user._id } },
      { $sort: { updatedAt: -1 } },
      { $limit: 40 },
      {
        $project: {
          title: 1,
          companyFilter: 1,
          updatedAt: 1,
          createdAt: 1,
          messageCount: { $size: { $ifNull: ['$messages', []] } },
        },
      },
    ]);

    res.json({ success: true, data: sessions });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/rag/sessions/:id — load full message history for one session
 */
export const getSession = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid session ID', 400));
    }

    const session = await RagSession.findOne({
      _id: id,
      user: req.user._id,
    }).lean();

    if (!session) {
      return next(new AppError('Chat session not found', 404));
    }

    res.json({ success: true, data: session });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/rag/sessions/:id — rename a saved session
 */
export const renameSession = async (req, res, next) => {
  try {
    const { id } = req.params;
    const title = String(req.body.title || '').trim();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid session ID', 400));
    }
    if (!title) {
      return next(new AppError('Title is required', 400));
    }

    const updated = await RagSession.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: { title: title.slice(0, 120) } },
      { new: true }
    )
      .select('title companyFilter updatedAt createdAt')
      .lean();

    if (!updated) {
      return next(new AppError('Chat session not found', 404));
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/rag/sessions/:id — delete a saved session
 */
export const deleteSession = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid session ID', 400));
    }

    const deleted = await RagSession.findOneAndDelete({
      _id: id,
      user: req.user._id,
    }).lean();

    if (!deleted) {
      return next(new AppError('Chat session not found', 404));
    }

    res.json({ success: true, message: 'Session deleted', data: { _id: id } });
  } catch (err) {
    next(err);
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
  listSessions,
  getSession,
  renameSession,
  deleteSession,
  ingestOne,
  ingestAll,
  getProfileSuggestionsEndpoint,
};
