import Experience from "../models/Experience.js";
import { AppError } from "../middleware/errorHandler.js";
import { ingestExperience } from "../ai/ingest.js";

// Estimate reading time in minutes
const estimateReadTime = (exp) => {
  const textParts = [
    exp.description || "",
    exp.generalTips || "",
    ...(exp.rounds || []).map(
      (r) => `${r.name || ""} ${r.tips || ""} ${(r.questions || []).join(" ")}`,
    ),
  ];
  const words = textParts.join(" ").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
};

/**
 * GET /api/experiences
 * Supports filtering by company, role, year, tags, roundType, search, and sorting (recent | popular | highest_ctc)
 */
export const getExperiences = async (req, res, next) => {
  try {
    const {
      company,
      role,
      year,
      tags,
      roundType,
      search,
      page = 1,
      limit = 12,
      sort = "recent",
    } = req.query;

    const filter = { isPublished: true };
    if (company) filter.company = { $regex: company, $options: "i" };
    if (role) filter.role = { $regex: role, $options: "i" };
    if (year) filter.year = parseInt(year, 10);
    if (tags)
      filter.tags = { $in: tags.split(",").map((t) => t.trim().toLowerCase()) };
    if (roundType && roundType !== "all") {
      filter["rounds.type"] = { $regex: `^${roundType}$`, $options: "i" };
    }
    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { company: { $regex: q, $options: "i" } },
        { role: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { tags: { $regex: q, $options: "i" } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(30, parseInt(limit, 10) || 12);
    const skip = (pageNum - 1) * limitNum;

    let sortObj = { createdAt: -1 };
    if (sort === "highest_ctc") sortObj = { packageOffered: -1, createdAt: -1 };
    else if (sort === "popular") sortObj = { views: -1, createdAt: -1 };

    const [experiences, total, companyFacets] = await Promise.all([
      Experience.find(filter)
        .populate({ path: "author", select: "name avatar college role" })
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Experience.countDocuments(filter),
      Experience.aggregate([
        { $match: { isPublished: true } },
        { $group: { _id: "$company", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
    ]);

    const currentUserId = req.user?._id?.toString();

    let sanitized = experiences.map((exp) => {
      const upvotes = exp.upvotes || [];
      return {
        _id: exp._id,
        company: exp.company,
        role: exp.role,
        year: exp.year,
        cgpaAtPlacement: exp.cgpaAtPlacement,
        packageOffered: exp.packageOffered,
        prepDuration: exp.prepDuration,
        description: exp.description,
        generalTips: exp.generalTips,
        tags: exp.tags || [],
        views: exp.views || 0,
        createdAt: exp.createdAt,
        isAnonymous: exp.isAnonymous,
        author: exp.isAnonymous ? null : exp.author,
        roundCount: (exp.rounds || []).length,
        roundTypes: (exp.rounds || []).map((r) =>
          (r.type || "round").toLowerCase(),
        ),
        upvoteCount: upvotes.length,
        hasUpvoted: currentUserId
          ? upvotes.some((id) => id.toString() === currentUserId)
          : false,
        commentCount: (exp.comments || []).length,
        readTimeMin: estimateReadTime(exp),
      };
    });

    // If sorting by popular, prioritize upvoteCount then views
    if (sort === "popular") {
      sanitized.sort(
        (a, b) => b.upvoteCount - a.upvoteCount || b.views - a.views,
      );
    }

    res.json({
      success: true,
      data: sanitized,
      facets: {
        topCompanies: companyFacets.map((c) => ({
          name: c._id,
          count: c.count,
        })),
      },
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/experiences (senior only)
 */
export const createExperience = async (req, res, next) => {
  try {
    const {
      company,
      role,
      year,
      rounds,
      cgpaAtPlacement,
      packageOffered,
      prepDuration,
      resourcesUsed,
      generalTips,
      description,
      tags,
      isAnonymous,
    } = req.body;

    const experience = await Experience.create({
      author: req.user._id,
      company,
      role,
      year,
      rounds: rounds || [],
      cgpaAtPlacement,
      packageOffered,
      prepDuration,
      resourcesUsed: resourcesUsed || [],
      generalTips,
      description,
      tags: (tags || []).map((t) => t.toLowerCase()),
      isAnonymous: isAnonymous || false,
    });

    setImmediate(async () => {
      try {
        await ingestExperience(experience._id);
      } catch (err) {
        console.error("[RAG] Auto-ingest failed:", err.message);
      }
    });

    res.status(201).json({
      success: true,
      message: "Experience shared successfully",
      data: experience,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/experiences/:id
 */
export const getExperienceById = async (req, res, next) => {
  try {
    const experience = await Experience.findById(req.params.id)
      .populate("author", "name avatar college role")
      .populate("comments.author", "name avatar")
      .lean();

    if (!experience) throw new AppError("Experience not found", 404);

    // Increment view count in background
    Experience.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } }).catch(
      () => {},
    );

    // Fetch related experiences from the same company
    const related = await Experience.find({
      _id: { $ne: experience._id },
      company: { $regex: `^${experience.company}$`, $options: "i" },
      isPublished: true,
    })
      .select("company role year packageOffered views")
      .sort("-createdAt")
      .limit(3)
      .lean();

    const currentUserId = req.user?._id?.toString();
    const upvotes = experience.upvotes || [];

    const result = {
      ...experience,
      author: experience.isAnonymous ? null : experience.author,
      upvoteCount: upvotes.length,
      hasUpvoted: currentUserId
        ? upvotes.some((id) => id.toString() === currentUserId)
        : false,
      readTimeMin: estimateReadTime(experience),
      relatedExperiences: related,
    };

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/experiences/:id
 */
export const updateExperience = async (req, res, next) => {
  try {
    const experience = req.resource;
    const allowedUpdates = [
      "company",
      "role",
      "year",
      "rounds",
      "cgpaAtPlacement",
      "packageOffered",
      "prepDuration",
      "resourcesUsed",
      "generalTips",
      "description",
      "tags",
      "isAnonymous",
      "isPublished",
    ];

    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) experience[key] = req.body[key];
    }

    await experience.save();

    setImmediate(async () => {
      try {
        await ingestExperience(experience._id);
      } catch (err) {
        console.error("[RAG] Re-ingest failed:", err.message);
      }
    });

    res.json({
      success: true,
      message: "Experience updated",
      data: experience,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/experiences/:id
 */
export const deleteExperience = async (req, res, next) => {
  try {
    await req.resource.deleteOne();
    res.json({ success: true, message: "Experience deleted successfully" });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/experiences/:id/upvote
 */
export const upvoteExperience = async (req, res, next) => {
  try {
    const experience = await Experience.findById(req.params.id);
    if (!experience) throw new AppError("Experience not found", 404);

    const userId = req.user._id;
    const hasUpvoted = experience.upvotes.some(
      (id) => id.toString() === userId.toString(),
    );

    if (hasUpvoted) experience.upvotes.pull(userId);
    else experience.upvotes.push(userId);

    await experience.save();

    res.json({
      success: true,
      data: {
        upvoted: !hasUpvoted,
        upvoteCount: experience.upvotes.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/experiences/:id/comment
 */
export const addComment = async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) throw new AppError("Comment text is required", 400);

    const experience = await Experience.findById(req.params.id);
    if (!experience) throw new AppError("Experience not found", 404);

    experience.comments.push({
      author: req.user._id,
      text: text.trim(),
      createdAt: new Date(),
    });

    await experience.save();

    const updated = await Experience.findById(req.params.id)
      .populate("comments.author", "name avatar")
      .lean();

    res.status(201).json({
      success: true,
      message: "Comment added",
      data: updated.comments[updated.comments.length - 1],
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/experiences/company/:company
 */
export const getByCompany = async (req, res, next) => {
  try {
    const { company } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [experiences, total] = await Promise.all([
      Experience.find({
        company: { $regex: company, $options: "i" },
        isPublished: true,
      })
        .populate("author", "name avatar")
        .sort("-createdAt")
        .skip(skip)
        .limit(parseInt(limit, 10))
        .lean(),
      Experience.countDocuments({
        company: { $regex: company, $options: "i" },
        isPublished: true,
      }),
    ]);

    res.json({
      success: true,
      data: experiences,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        pages: Math.ceil(total / parseInt(limit, 10)),
      },
    });
  } catch (err) {
    next(err);
  }
};

export default {
  getExperiences,
  createExperience,
  getExperienceById,
  updateExperience,
  deleteExperience,
  upvoteExperience,
  addComment,
  getByCompany,
};
