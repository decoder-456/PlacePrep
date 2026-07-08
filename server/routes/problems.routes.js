import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import {
  getCompanyProblems,
  SUPPORTED_COMPANIES,
  SUPPORTED_TIMEFRAMES,
} from "../services/problems.service.js";
import UserProblemProgress from "../models/UserProblemProgress.js";

const router = Router();

// GET /api/problems
// Returns list of all supported companies and timeframes
router.get("/", (req, res) => {
  res.json({ companies: SUPPORTED_COMPANIES, timeframes: SUPPORTED_TIMEFRAMES });
});

// GET /api/problems/:company?timeframe=all&topic=Array&difficulty=Medium&search=two+sum&page=1&limit=50
router.get("/:company", async (req, res, next) => {
  try {
    const { company }                           = req.params;
    const { timeframe="all", topic, difficulty, search, page=1, limit=50 } = req.query;

    const data     = await getCompanyProblems(company, timeframe);
    let   problems = [...data.problems];

    if (topic      && topic      !== "all") problems = problems.filter(p => p.tags.includes(topic));
    if (difficulty && difficulty !== "all") problems = problems.filter(p => p.difficulty === difficulty);
    if (search)                             problems = problems.filter(p =>
      p.title.toLowerCase().includes(search.toLowerCase())
    );

    const total     = problems.length;
    const start     = (Number(page) - 1) * Number(limit);
    const paginated = problems.slice(start, start + Number(limit));

    res.json({
      ...data,
      problems: paginated,
      pagination: { total, page: Number(page), limit: Number(limit),
                    pages: Math.ceil(total / Number(limit)) },
    });
  } catch (err) { next(err); }
});

// POST /api/problems/progress/toggle  { company, problemId, solved }
router.post("/progress/toggle", authenticate, async (req, res, next) => {
  try {
    const { company, problemId, problemTitle, solved } = req.body;
    const doc = await UserProblemProgress.findOneAndUpdate(
      { userId: req.user._id, company, problemId },
      { solved, problemTitle, solvedAt: solved ? new Date() : null },
      { upsert: true, new: true }
    );
    res.json(doc);
  } catch (err) { next(err); }
});

// POST /api/problems/progress/bookmark  { company, problemId, bookmarked }
router.post("/progress/bookmark", authenticate, async (req, res, next) => {
  try {
    const { company, problemId, problemTitle, bookmarked } = req.body;
    const doc = await UserProblemProgress.findOneAndUpdate(
      { userId: req.user._id, company, problemId },
      { bookmarked, problemTitle },
      { upsert: true, new: true }
    );
    res.json(doc);
  } catch (err) { next(err); }
});

// GET /api/problems/progress/:company  — all progress for a company
router.get("/progress/:company", authenticate, async (req, res, next) => {
  try {
    const progress = await UserProblemProgress.find({
      userId:  req.user._id,
      company: req.params.company,
    }).select("problemId solved bookmarked solvedAt");
    // Return as map { problemId: { solved, bookmarked, solvedAt } }
    const map = {};
    for (const p of progress) map[p.problemId] = p;
    res.json(map);
  } catch (err) { next(err); }
});

export default router;
