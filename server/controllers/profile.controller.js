import { v2 as cloudinary } from "cloudinary";
import User from "../models/User.js";
import SeniorProfile from "../models/SeniorProfile.js";
import CpStats from "../models/CpStats.js";
import { AppError } from "../middleware/errorHandler.js";

// Configure Cloudinary from server/.env
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const hasCloudinaryConfig = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET,
  );

const uploadBufferToCloudinary = (buffer, options) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );
    stream.end(buffer);
  });

const destroyCloudinaryAsset = async (publicId, resourceType = "image") => {
  if (!publicId || !hasCloudinaryConfig()) return;
  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
    });
  } catch (err) {
    // Fallback check in case the older asset used the other resource type
    const fallbackType = resourceType === "raw" ? "image" : "raw";
    try {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: fallbackType,
      });
    } catch {
      console.warn("[Cloudinary] Cleanup skipped:", err.message);
    }
  }
};

/**
 * Strip private resume URLs before returning user data to other users.
 * Owners and admins can still see their own resume details.
 */
const sanitizeUserResume = (
  userDoc,
  seniorIsPublic = false,
  canSeePrivate = false,
) => {
  if (!userDoc) return null;
  const isPublic = Boolean(userDoc.isResumePublic || seniorIsPublic);
  const hasResume = Boolean(userDoc.resumeUrl);

  const sanitized = { ...userDoc };
  delete sanitized.resumeCloudinaryId;
  delete sanitized.resumeResourceType;

  sanitized.isResumePublic = isPublic;
  sanitized.hasResume = hasResume;

  if (!isPublic && !canSeePrivate) {
    sanitized.resumeUrl = "";
    sanitized.resumeOriginalName = "";
    sanitized.resumeFileSize = 0;
    sanitized.resumeFileType = "";
    sanitized.resumeUploadDate = null;
  }

  return sanitized;
};

/**
 * GET /api/profiles/seniors
 */
export const getSeniors = async (req, res, next) => {
  try {
    const {
      company,
      role,
      offerType,
      expertise,
      year,
      cgpaMin,
      cgpaMax,
      tags,
      mentoring,
      search,
      page = 1,
      limit = 24,
      sort = "-joiningYear",
    } = req.query;

    const filter = {};
    if (company) filter.company = { $regex: company, $options: "i" };
    if (role) filter.role = { $regex: role, $options: "i" };
    if (offerType && offerType !== "all")
      filter.offerType = offerType.toLowerCase();
    if (year) filter.joiningYear = parseInt(year, 10);
    if (mentoring === "true") filter.isMentoringOpen = true;

    if (expertise) {
      const expRegex = new RegExp(expertise.trim(), "i");
      filter.$or = [{ skills: expRegex }, { tags: expRegex }];
    } else if (tags) {
      filter.tags = { $in: tags.split(",").map((t) => t.trim().toLowerCase()) };
    }

    const userFilter = {};
    if (cgpaMin || cgpaMax) {
      userFilter.cgpa = {};
      if (cgpaMin) userFilter.cgpa.$gte = parseFloat(cgpaMin);
      if (cgpaMax) userFilter.cgpa.$lte = parseFloat(cgpaMax);
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 24;
    const skip = (pageNum - 1) * limitNum;

    const profiles = await SeniorProfile.find(filter)
      .populate({
        path: "user",
        match: userFilter,
        select:
          "name email avatar college branch graduationYear cgpa cpHandles isResumePublic resumeUrl resumeOriginalName resumeFileSize resumeFileType resumeUploadDate",
      })
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean();

    let validProfiles = profiles
      .filter((p) => p.user !== null)
      .map((p) => ({
        ...p,
        user: sanitizeUserResume(p.user, p.isResumePublic, false),
      }));

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      validProfiles = validProfiles.filter(
        (p) =>
          p.user?.name?.toLowerCase().includes(q) ||
          p.company?.toLowerCase().includes(q) ||
          p.role?.toLowerCase().includes(q) ||
          (p.skills || []).some((s) => s.toLowerCase().includes(q)) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q)),
      );
    }

    const total = await SeniorProfile.countDocuments(filter);

    res.json({
      success: true,
      data: validProfiles,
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
 * GET /api/profiles/seniors/:id
 */
export const getSeniorById = async (req, res, next) => {
  try {
    const profile = await SeniorProfile.findById(req.params.id)
      .populate(
        "user",
        "name email avatar college branch graduationYear cgpa cpHandles isResumePublic resumeUrl resumeOriginalName resumeFileSize resumeFileType resumeUploadDate",
      )
      .lean();

    if (!profile) throw new AppError("Senior profile not found", 404);

    const sanitizedProfile = {
      ...profile,
      user: sanitizeUserResume(profile.user, profile.isResumePublic, false),
    };

    res.json({ success: true, data: sanitizedProfile });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/profiles/me
 */
export const getMyProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select("-password -refreshToken")
      .lean();

    if (!user) throw new AppError("User not found", 404);

    const seniorProfile =
      user.role === "senior"
        ? await SeniorProfile.findOne({ user: req.user._id }).lean()
        : null;

    res.json({
      success: true,
      data: { user, seniorProfile },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/profiles/me
 */
export const updateMyProfile = async (req, res, next) => {
  try {
    const allowedFields = [
      "name",
      "college",
      "branch",
      "graduationYear",
      "cgpa",
      "avatar",
      "isResumePublic",
    ];
    const seniorAllowedFields = [
      "company",
      "role",
      "offerType",
      "package",
      "joiningYear",
      "linkedinUrl",
      "isResumePublic",
      "isMentoringOpen",
      "skills",
      "tags",
      "bio",
    ];

    const userUpdates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) userUpdates[field] = req.body[field];
    }
    if (Object.keys(userUpdates).length > 0) {
      await User.findByIdAndUpdate(req.user._id, userUpdates, {
        runValidators: true,
      });
    }

    if (req.user.role === "senior") {
      const seniorUpdates = {};
      for (const field of seniorAllowedFields) {
        if (req.body[field] !== undefined)
          seniorUpdates[field] = req.body[field];
      }
      if (Object.keys(seniorUpdates).length > 0) {
        await SeniorProfile.findOneAndUpdate(
          { user: req.user._id },
          seniorUpdates,
          { upsert: true, runValidators: true, new: true },
        );
      }
    }

    const updatedUser = await User.findById(req.user._id)
      .select("-password -refreshToken")
      .lean();
    const seniorProfile =
      req.user.role === "senior"
        ? await SeniorProfile.findOne({ user: req.user._id }).lean()
        : null;

    res.json({
      success: true,
      message: "Profile updated successfully",
      data: { user: updatedUser, seniorProfile },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/profiles/me/resume
 * Upload or replace the authenticated user's single resume (any role).
 * Accepts multipart/form-data: `resume` (file), optional `isResumePublic` ("true"/"false").
 */
export const uploadMyResume = async (req, res, next) => {
  try {
    if (!hasCloudinaryConfig()) {
      throw new AppError(
        "File storage is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
        503,
      );
    }

    if (!req.file) {
      throw new AppError(
        "Please attach a resume file (PDF, DOC, or DOCX).",
        400,
      );
    }

    const user = await User.findById(req.user._id);
    if (!user) throw new AppError("User not found", 404);

    // Clean up previous resume if one exists
    if (user.resumeCloudinaryId) {
      await destroyCloudinaryAsset(
        user.resumeCloudinaryId,
        user.resumeResourceType || "image",
      );
    }

    const isPdf = req.file.mimetype === "application/pdf";
    // Use "image" for standard PDFs so browsers can preview inline; "raw" for DOC/DOCX
    const resourceType = isPdf ? "image" : "raw";
    const safeName = (req.file.originalname || "resume.pdf")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 80);
    const publicId = isPdf
      ? `placeprep/resumes/${req.user._id}_${Date.now()}`
      : `placeprep/resumes/${req.user._id}_${Date.now()}_${safeName}`;

    const uploadResult = await uploadBufferToCloudinary(req.file.buffer, {
      public_id: publicId,
      resource_type: resourceType,
      overwrite: true,
      access_mode: "public",
    });

    user.resumeUrl = uploadResult.secure_url;
    user.resumeCloudinaryId = uploadResult.public_id;
    user.resumeResourceType = uploadResult.resource_type || resourceType;
    user.resumeOriginalName = req.file.originalname || safeName;
    user.resumeFileSize = req.file.size;
    user.resumeFileType = req.file.mimetype;
    user.resumeUploadDate = new Date();

    if (req.body.isResumePublic !== undefined) {
      user.isResumePublic =
        req.body.isResumePublic === true || req.body.isResumePublic === "true";
    }

    await user.save();

    // Keep SeniorProfile.isResumePublic in sync for senior users
    if (req.user.role === "senior" && req.body.isResumePublic !== undefined) {
      await SeniorProfile.findOneAndUpdate(
        { user: req.user._id },
        { $set: { isResumePublic: user.isResumePublic } },
      );
    }

    res.status(200).json({
      success: true,
      message: "Resume uploaded successfully.",
      data: {
        resumeUrl: user.resumeUrl,
        resumeOriginalName: user.resumeOriginalName,
        resumeFileSize: user.resumeFileSize,
        resumeFileType: user.resumeFileType,
        resumeUploadDate: user.resumeUploadDate,
        isResumePublic: user.isResumePublic,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/profiles/me/resume/visibility
 * Body: { isResumePublic: boolean }
 */
export const toggleResumeVisibility = async (req, res, next) => {
  try {
    const { isResumePublic } = req.body;
    if (typeof isResumePublic !== "boolean") {
      throw new AppError("isResumePublic must be a boolean.", 400);
    }

    const user = await User.findById(req.user._id);
    if (!user) throw new AppError("User not found", 404);

    if (isResumePublic && !user.resumeUrl) {
      throw new AppError("Upload a resume first before making it public.", 400);
    }

    user.isResumePublic = isResumePublic;
    await user.save();

    if (req.user.role === "senior") {
      await SeniorProfile.findOneAndUpdate(
        { user: req.user._id },
        { $set: { isResumePublic } },
      );
    }

    res.json({
      success: true,
      message: isResumePublic
        ? "Your resume is now public. Juniors can view it."
        : "Your resume is now private and hidden from others.",
      data: { isResumePublic: user.isResumePublic },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/profiles/me/resume
 */
export const deleteMyResume = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) throw new AppError("User not found", 404);

    if (user.resumeCloudinaryId) {
      await destroyCloudinaryAsset(
        user.resumeCloudinaryId,
        user.resumeResourceType || "image",
      );
    }

    user.resumeUrl = "";
    user.resumeCloudinaryId = "";
    user.resumeResourceType = "image";
    user.resumeOriginalName = "";
    user.resumeFileSize = 0;
    user.resumeFileType = "";
    user.resumeUploadDate = null;
    user.isResumePublic = false;
    await user.save();

    if (req.user.role === "senior") {
      await SeniorProfile.findOneAndUpdate(
        { user: req.user._id },
        { $set: { isResumePublic: false } },
      );
    }

    res.json({
      success: true,
      message: "Resume deleted successfully.",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/profiles/:userId/resume
 * Returns a user's resume if it is public, or if requested by the owner/admin.
 */
export const getUserResume = async (req, res, next) => {
  try {
    const targetUser = await User.findById(req.params.userId)
      .select(
        "name role college branch graduationYear isResumePublic resumeUrl resumeOriginalName resumeFileSize resumeFileType resumeUploadDate",
      )
      .lean();

    if (!targetUser) throw new AppError("User not found", 404);
    if (!targetUser.resumeUrl) {
      throw new AppError("This user has not uploaded a resume yet.", 404);
    }

    const isOwner = req.user?._id?.toString() === targetUser._id.toString();
    const isAdmin = req.user?.role === "admin";

    let seniorIsPublic = false;
    if (targetUser.role === "senior") {
      const sp = await SeniorProfile.findOne({ user: targetUser._id })
        .select("isResumePublic")
        .lean();
      seniorIsPublic = Boolean(sp?.isResumePublic);
    }

    const isPublic = Boolean(targetUser.isResumePublic || seniorIsPublic);

    if (!isPublic && !isOwner && !isAdmin) {
      throw new AppError("This user has kept their resume private.", 403);
    }

    res.json({
      success: true,
      data: {
        ownerName: targetUser.name,
        ownerRole: targetUser.role,
        resumeUrl: targetUser.resumeUrl,
        resumeOriginalName: targetUser.resumeOriginalName,
        resumeFileSize: targetUser.resumeFileSize,
        resumeFileType: targetUser.resumeFileType,
        resumeUploadDate: targetUser.resumeUploadDate,
        isResumePublic: isPublic,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/profiles/cp-handles
 */
export const saveCpHandles = async (req, res, next) => {
  try {
    const { leetcode, codeforces, codechef, atcoder, github } = req.body;
    const cpHandles = {};
    if (leetcode !== undefined) cpHandles["cpHandles.leetcode"] = leetcode;
    if (codeforces !== undefined)
      cpHandles["cpHandles.codeforces"] = codeforces;
    if (codechef !== undefined) cpHandles["cpHandles.codechef"] = codechef;
    if (atcoder !== undefined) cpHandles["cpHandles.atcoder"] = atcoder;
    if (github !== undefined) cpHandles["cpHandles.github"] = github;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: cpHandles },
      { new: true, runValidators: true },
    ).lean();

    res.json({
      success: true,
      message: "CP handles saved. Sync will run automatically every 6 hours.",
      data: user.cpHandles,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/profiles/compare/:seniorId
 */
export const compareProfiles = async (req, res, next) => {
  try {
    const [meUser, myStats, seniorStats, seniorProfile] = await Promise.all([
      User.findById(req.user._id)
        .select("name avatar college branch cgpa")
        .lean(),
      CpStats.findOne({ user: req.user._id }).lean(),
      CpStats.findOne({ user: req.params.seniorId }).lean(),
      SeniorProfile.findOne({ user: req.params.seniorId })
        .populate(
          "user",
          "name avatar college branch cgpa isResumePublic resumeUrl resumeOriginalName resumeFileType",
        )
        .lean(),
    ]);

    if (!seniorProfile) throw new AppError("Senior not found", 404);

    const safeSeniorUser = sanitizeUserResume(
      seniorProfile.user,
      seniorProfile.isResumePublic,
      false,
    );

    const me = myStats || { leetcode: {}, codeforces: {}, aggregated: {} };
    const sr = seniorStats || { leetcode: {}, codeforces: {}, aggregated: {} };

    const myCgpa = Number(meUser?.cgpa || 0);
    const srCgpa = Number(safeSeniorUser?.cgpa || 0);

    const diff = {
      senior: {
        id: seniorProfile._id,
        userId: safeSeniorUser?._id,
        name: safeSeniorUser?.name || "Senior",
        avatar: safeSeniorUser?.avatar || "",
        company: seniorProfile.company,
        role: seniorProfile.role,
        offerType: seniorProfile.offerType || "fte",
        joiningYear: seniorProfile.joiningYear,
        package: seniorProfile.package ?? seniorProfile.packageOffered ?? null,
        cgpa: srCgpa,
        skills: seniorProfile.skills || [],
        tags: seniorProfile.tags || [],
        isMentoringOpen: Boolean(seniorProfile.isMentoringOpen),
        isResumePublic: Boolean(safeSeniorUser?.isResumePublic),
        resumeUrl: safeSeniorUser?.resumeUrl || "",
        resumeOriginalName: safeSeniorUser?.resumeOriginalName || "",
        resumeFileType: safeSeniorUser?.resumeFileType || "",
      },
      academics: {
        myCgpa,
        seniorCgpa: srCgpa,
        cgpaGap: Number((srCgpa - myCgpa).toFixed(2)),
      },
      leetcode: {
        myRating: me.leetcode?.contestRating || 0,
        seniorRating: sr.leetcode?.contestRating || 0,
        ratingGap:
          (sr.leetcode?.contestRating || 0) - (me.leetcode?.contestRating || 0),
        mySolved: me.leetcode?.totalSolved || 0,
        seniorSolved: sr.leetcode?.totalSolved || 0,
        solvedGap:
          (sr.leetcode?.totalSolved || 0) - (me.leetcode?.totalSolved || 0),
        myContests: me.leetcode?.contestHistory?.length || 0,
        seniorContests: sr.leetcode?.contestHistory?.length || 0,
        myEasy: me.leetcode?.easySolved || 0,
        myMedium: me.leetcode?.mediumSolved || 0,
        myHard: me.leetcode?.hardSolved || 0,
        seniorEasy: sr.leetcode?.easySolved || 0,
        seniorMedium: sr.leetcode?.mediumSolved || 0,
        seniorHard: sr.leetcode?.hardSolved || 0,
      },
      codeforces: {
        myRating: me.codeforces?.rating || 0,
        seniorRating: sr.codeforces?.rating || 0,
        ratingGap: (sr.codeforces?.rating || 0) - (me.codeforces?.rating || 0),
        mySolved: me.codeforces?.problemsSolved || 0,
        seniorSolved: sr.codeforces?.problemsSolved || 0,
        solvedGap:
          (sr.codeforces?.problemsSolved || 0) -
          (me.codeforces?.problemsSolved || 0),
        myContests: me.codeforces?.contestsGiven || 0,
        seniorContests: sr.codeforces?.contestsGiven || 0,
        myRank: me.codeforces?.rank || "unrated",
        seniorRank: sr.codeforces?.rank || "unrated",
      },
      overall: {
        myTotal: me.aggregated?.totalProblems || 0,
        seniorTotal: sr.aggregated?.totalProblems || 0,
        totalGap:
          (sr.aggregated?.totalProblems || 0) -
          (me.aggregated?.totalProblems || 0),
        myStreak: me.aggregated?.overallStreak || 0,
        seniorStreak: sr.aggregated?.overallStreak || 0,
        myContests: me.aggregated?.totalContests || 0,
        seniorContests: sr.aggregated?.totalContests || 0,
      },
    };

    const strengths = [];
    const areasToImprove = [];

    if (diff.leetcode.seniorSolved > 0) {
      if (diff.leetcode.mySolved >= diff.leetcode.seniorSolved) {
        strengths.push({
          metric: "LeetCode Volume",
          detail: `You solved ${diff.leetcode.mySolved} problems (${diff.leetcode.mySolved - diff.leetcode.seniorSolved} ahead of senior).`,
        });
      } else if (diff.leetcode.solvedGap > 30) {
        areasToImprove.push({
          priority: diff.leetcode.solvedGap > 150 ? "High" : "Medium",
          metric: "LeetCode Problem Count",
          gap: `+${diff.leetcode.solvedGap} problems`,
          action: `Solve 2–3 medium/hard LeetCode problems daily to reach ${diff.leetcode.seniorSolved}.`,
        });
      }
    }

    if (diff.leetcode.seniorRating > 0) {
      if (diff.leetcode.myRating >= diff.leetcode.seniorRating) {
        strengths.push({
          metric: "LeetCode Contest Rating",
          detail: `Strong rating (${diff.leetcode.myRating}) matching or beating senior (${diff.leetcode.seniorRating}).`,
        });
      } else if (diff.leetcode.ratingGap > 80) {
        areasToImprove.push({
          priority: diff.leetcode.ratingGap > 200 ? "High" : "Medium",
          metric: "LeetCode Contest Rating",
          gap: `+${diff.leetcode.ratingGap} rating`,
          action:
            "Participate in weekly & biweekly contests and upsolve Q3/Q4.",
        });
      }
    }

    if (diff.leetcode.seniorHard > 0) {
      if (diff.leetcode.myHard >= diff.leetcode.seniorHard) {
        strengths.push({
          metric: "Hard DSA Mastery",
          detail: `You have ${diff.leetcode.myHard} Hard problems solved (senior: ${diff.leetcode.seniorHard}).`,
        });
      } else if (diff.leetcode.seniorHard - diff.leetcode.myHard >= 10) {
        areasToImprove.push({
          priority: "Medium",
          metric: "Hard Difficulty Problems",
          gap: `+${diff.leetcode.seniorHard - diff.leetcode.myHard} hard`,
          action:
            "Focus on Hard DP, Graphs, and Trees from company-wise lists.",
        });
      }
    }

    if (diff.codeforces.seniorRating > 0) {
      if (diff.codeforces.myRating >= diff.codeforces.seniorRating) {
        strengths.push({
          metric: "Codeforces Rating",
          detail: `Ahead on Codeforces (${diff.codeforces.myRating} vs ${diff.codeforces.seniorRating}).`,
        });
      } else if (diff.codeforces.ratingGap > 100) {
        areasToImprove.push({
          priority: diff.codeforces.ratingGap > 250 ? "High" : "Medium",
          metric: "Codeforces Rating",
          gap: `+${diff.codeforces.ratingGap} rating`,
          action:
            "Practice Div. 2 C/D problems and give virtual rounds twice a week.",
        });
      }
    }

    if (diff.overall.myStreak >= Math.max(7, diff.overall.seniorStreak)) {
      strengths.push({
        metric: "Daily Consistency",
        detail: `${diff.overall.myStreak}-day active streak shows strong daily momentum.`,
      });
    } else if (diff.overall.myStreak < 7) {
      areasToImprove.push({
        priority: "Low",
        metric: "Daily Consistency",
        gap: `${diff.overall.myStreak}d streak`,
        action:
          "Build a 14+ day streak by solving at least 1 problem every day.",
      });
    }

    if (myCgpa > 0 && srCgpa > 0) {
      if (myCgpa >= srCgpa) {
        strengths.push({
          metric: "Academic CGPA",
          detail: `Your CGPA (${myCgpa}) meets or exceeds the senior's (${srCgpa}).`,
        });
      } else if (srCgpa - myCgpa >= 0.4) {
        areasToImprove.push({
          priority: "Low",
          metric: "CGPA Cutoff Safety",
          gap: `-${(srCgpa - myCgpa).toFixed(2)} CGPA`,
          action:
            "Keep semester grades high to comfortably clear shortlist cutoffs.",
        });
      }
    }

    const ratio = (mine, target) =>
      target > 0 ? Math.min(1, mine / target) : 1;
    const readinessScore = Math.round(
      (ratio(diff.leetcode.mySolved, diff.leetcode.seniorSolved) * 0.3 +
        ratio(diff.leetcode.myRating, diff.leetcode.seniorRating) * 0.25 +
        ratio(diff.codeforces.myRating, diff.codeforces.seniorRating) * 0.25 +
        ratio(diff.overall.myTotal, diff.overall.seniorTotal) * 0.2) *
        100,
    );

    const totalGap = Math.max(0, diff.overall.totalGap);
    let estimatedTime = "You are already at or above this benchmark!";
    if (totalGap > 500) estimatedTime = "9–12 months of consistent practice";
    else if (totalGap > 200)
      estimatedTime = "4–6 months of consistent practice";
    else if (totalGap > 80) estimatedTime = "2–3 months of focused practice";
    else if (totalGap > 0 || areasToImprove.length > 0)
      estimatedTime = "3–6 weeks of targeted polish";

    diff.overall.readinessScore = readinessScore;
    diff.overall.strengths = strengths;
    diff.overall.areasToImprove = areasToImprove;
    diff.overall.estimatedTimeToMatch = estimatedTime;

    res.json({ success: true, data: diff });
  } catch (err) {
    next(err);
  }
};

export default {
  getSeniors,
  getSeniorById,
  getMyProfile,
  updateMyProfile,
  uploadMyResume,
  toggleResumeVisibility,
  deleteMyResume,
  getUserResume,
  saveCpHandles,
  compareProfiles,
};
