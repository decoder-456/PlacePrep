import Experience from '../models/Experience.js';
import { AppError } from '../middleware/errorHandler.js';
import { ingestExperience } from '../ai/ingest.js';

/**
 * GET /api/experiences
 * Paginated, filterable by company, role, year, tags
 */
export const getExperiences = async (req, res, next) => {
  try {
    const {
      company,
      role,
      year,
      tags,
      search,
      page = 1,
      limit = 10,
      sort = '-createdAt',
    } = req.query;

    const filter = { isPublished: true };
    if (company) filter.company = { $regex: company, $options: 'i' };
    if (role) filter.role = { $regex: role, $options: 'i' };
    if (year) filter.year = parseInt(year, 10);
    if (tags) filter.tags = { $in: tags.split(',').map((t) => t.trim().toLowerCase()) };
    if (search) filter.$text = { $search: search };

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [experiences, total] = await Promise.all([
      Experience.find(filter)
        .populate({
          path: 'author',
          select: 'name avatar college role',
        })
        .select('-comments -rounds.questions') // Slim list view
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit, 10))
        .lean(),
      Experience.countDocuments(filter),
    ]);

    // Anonymize if isAnonymous
    const sanitized = experiences.map((exp) => ({
      ...exp,
      author: exp.isAnonymous ? null : exp.author,
    }));

    res.json({
      success: true,
      data: sanitized,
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

    // Auto-ingest into RAG pipeline
    setImmediate(async () => {
      try {
        await ingestExperience(experience._id);
      } catch (err) {
        console.error('[RAG] Auto-ingest failed:', err.message);
      }
    });

    res.status(201).json({
      success: true,
      message: 'Experience shared successfully',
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
      .populate('author', 'name avatar college role')
      .populate('comments.author', 'name avatar')
      .populate('upvotes', '_id')
      .lean();

    if (!experience) throw new AppError('Experience not found', 404);

    // Increment view count
    await Experience.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });

    const result = {
      ...experience,
      author: experience.isAnonymous ? null : experience.author,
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
      'company', 'role', 'year', 'rounds', 'cgpaAtPlacement', 'packageOffered',
      'prepDuration', 'resourcesUsed', 'generalTips', 'description', 'tags', 'isAnonymous', 'isPublished',
    ];

    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) experience[key] = req.body[key];
    }

    await experience.save();

    // Re-ingest into RAG
    setImmediate(async () => {
      try {
        await ingestExperience(experience._id);
      } catch (err) {
        console.error('[RAG] Re-ingest failed:', err.message);
      }
    });

    res.json({ success: true, message: 'Experience updated', data: experience });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/experiences/:id
 */
export const deleteExperience = async (req, res, next) => {
  try {
    const experience = req.resource;

    await experience.deleteOne();

    res.json({ success: true, message: 'Experience deleted successfully' });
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
    if (!experience) throw new AppError('Experience not found', 404);

    const userId = req.user._id;
    const hasUpvoted = experience.upvotes.some((id) => id.toString() === userId.toString());

    if (hasUpvoted) {
      experience.upvotes.pull(userId);
    } else {
      experience.upvotes.push(userId);
    }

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
    if (!text?.trim()) throw new AppError('Comment text is required', 400);

    const experience = await Experience.findById(req.params.id);
    if (!experience) throw new AppError('Experience not found', 404);

    experience.comments.push({
      author: req.user._id,
      text: text.trim(),
      createdAt: new Date(),
    });

    await experience.save();

    const updated = await Experience.findById(req.params.id)
      .populate('comments.author', 'name avatar')
      .lean();

    const newComment = updated.comments[updated.comments.length - 1];

    res.status(201).json({
      success: true,
      message: 'Comment added',
      data: newComment,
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
        company: { $regex: company, $options: 'i' },
        isPublished: true,
      })
        .populate('author', 'name avatar')
        .sort('-createdAt')
        .skip(skip)
        .limit(parseInt(limit, 10))
        .lean(),
      Experience.countDocuments({
        company: { $regex: company, $options: 'i' },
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
