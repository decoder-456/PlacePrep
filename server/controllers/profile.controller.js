import User from '../models/User.js';
import SeniorProfile from '../models/SeniorProfile.js';
import CpStats from '../models/CpStats.js';
import path from 'path';
import { AppError } from '../middleware/errorHandler.js';
import { uploadStreamToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';
import { getProfileSuggestions } from '../ai/ragPipeline.js';


/**
 * GET /api/profiles/seniors
 * Filterable by company, role, year, cgpa range, tags
 */
export const getSeniors = async (req, res, next) => {
  try {
    const {
      company,
      role,
      year,
      cgpaMin,
      cgpaMax,
      tags,
      mentoring,
      search,
      page = 1,
      limit = 12,
      sort = '-createdAt',
    } = req.query;

    const filter = {};
    if (company) filter.company = { $regex: company, $options: 'i' };
    if (role) filter.role = { $regex: role, $options: 'i' };
    if (year) filter.joiningYear = parseInt(year, 10);
    if (mentoring === 'true') filter.isMentoringOpen = true;
    if (tags) filter.tags = { $in: tags.split(',').map((t) => t.trim().toLowerCase()) };

    // We need to filter by CGPA (stored in User), so join differently
    let userFilter = {};
    if (cgpaMin || cgpaMax) {
      if (cgpaMin) userFilter.cgpa = { $gte: parseFloat(cgpaMin) };
      if (cgpaMax) userFilter.cgpa = { ...userFilter.cgpa, $lte: parseFloat(cgpaMax) };
    }
    if (search) {
      userFilter.name = { $regex: search, $options: 'i' };
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    let query = SeniorProfile.find(filter)
      .populate({
        path: 'user',
        match: userFilter,
        select: 'name email avatar college branch graduationYear cgpa cpHandles isResumePublic resumeUrl resumeCloudinaryId resumeOriginalName resumeFileSize resumeFileType resumeUploadDate',
      })
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit, 10))
      .lean();

    const [profiles, total] = await Promise.all([
      query,
      SeniorProfile.countDocuments(filter),
    ]);

    // Filter out profiles where user didn't match (CGPA filter)
    const validProfiles = profiles.filter((p) => p.user !== null);

    res.json({
      success: true,
      data: validProfiles,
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
 * GET /api/profiles/seniors/:id
 */
export const getSeniorById = async (req, res, next) => {
  try {
    const profile = await SeniorProfile.findById(req.params.id)
      .populate('user', 'name email avatar college branch graduationYear cgpa cpHandles isResumePublic resumeUrl resumeCloudinaryId resumeOriginalName resumeFileSize resumeFileType resumeUploadDate')
      .lean();

    if (!profile) throw new AppError('Senior profile not found', 404);

    res.json({ success: true, data: profile });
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
      'name', 'college', 'branch', 'graduationYear', 'cgpa', 'avatar',
    ];
    const seniorAllowedFields = [
      'company', 'role', 'offerType', 'package', 'joiningYear',
      'linkedinUrl', 'isResumePublic', 'isMentoringOpen', 'skills', 'tags', 'bio',
    ];

    // Update User fields
    const userUpdates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) userUpdates[field] = req.body[field];
    }

    if (Object.keys(userUpdates).length > 0) {
      await User.findByIdAndUpdate(req.user._id, userUpdates, { runValidators: true });
    }

    if (req.user.role === 'senior') {
      const seniorUpdates = {};
      for (const field of seniorAllowedFields) {
        if (req.body[field] !== undefined) seniorUpdates[field] = req.body[field];
      }

      if (Object.keys(seniorUpdates).length > 0) {
        await SeniorProfile.findOneAndUpdate(
          { user: req.user._id },
          seniorUpdates,
          { upsert: true, runValidators: true, new: true }
        );
      }
    }

    const updatedUser = await User.findById(req.user._id).lean();
    const seniorProfile = req.user.role === 'senior'
      ? await SeniorProfile.findOne({ user: req.user._id }).lean()
      : null;

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: updatedUser,
        seniorProfile,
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
    if (leetcode !== undefined) cpHandles['cpHandles.leetcode'] = leetcode;
    if (codeforces !== undefined) cpHandles['cpHandles.codeforces'] = codeforces;
    if (codechef !== undefined) cpHandles['cpHandles.codechef'] = codechef;
    if (atcoder !== undefined) cpHandles['cpHandles.atcoder'] = atcoder;
    if (github !== undefined) cpHandles['cpHandles.github'] = github;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: cpHandles },
      { new: true, runValidators: true }
    ).lean();

    res.json({
      success: true,
      message: 'CP handles saved. Sync will run automatically every 6 hours.',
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
    const [myStats, seniorStats, seniorProfile] = await Promise.all([
      CpStats.findOne({ user: req.user._id }).lean(),
      CpStats.findOne({ user: req.params.seniorId }).lean(),
      SeniorProfile.findOne({ user: req.params.seniorId })
        .populate('user', 'name avatar college cgpa')
        .lean(),
    ]);

    if (!seniorProfile) throw new AppError('Senior not found', 404);

    const me = myStats || { leetcode: {}, codeforces: {}, aggregated: {} };
    const seniorStatsSafe = seniorStats || { leetcode: {}, codeforces: {}, aggregated: {} };

    const diff = {
      senior: {
        name: seniorProfile.user?.name || 'Senior',
        avatar: seniorProfile.user?.avatar || '',
        company: seniorProfile.company,
        role: seniorProfile.role,
        package: seniorProfile.packageOffered,
        cgpa: seniorProfile.user?.cgpa,
      },
      leetcode: {
        myRating: me.leetcode?.contestRating || 0,
        seniorRating: seniorStatsSafe.leetcode?.contestRating || 0,
        ratingGap: (seniorStatsSafe.leetcode?.contestRating || 0) - (me.leetcode?.contestRating || 0),
        mySolved: me.leetcode?.totalSolved || 0,
        seniorSolved: seniorStatsSafe.leetcode?.totalSolved || 0,
        solvedGap: (seniorStatsSafe.leetcode?.totalSolved || 0) - (me.leetcode?.totalSolved || 0),
        myContests: me.leetcode?.contestHistory?.length || 0,
        seniorContests: seniorStatsSafe.leetcode?.contestHistory?.length || 0,
        myEasy: me.leetcode?.easySolved || 0,
        myMedium: me.leetcode?.mediumSolved || 0,
        myHard: me.leetcode?.hardSolved || 0,
        seniorEasy: seniorStatsSafe.leetcode?.easySolved || 0,
        seniorMedium: seniorStatsSafe.leetcode?.mediumSolved || 0,
        seniorHard: seniorStatsSafe.leetcode?.hardSolved || 0,
      },
      codeforces: {
        myRating: me.codeforces?.rating || 0,
        seniorRating: seniorStatsSafe.codeforces?.rating || 0,
        ratingGap: (seniorStatsSafe.codeforces?.rating || 0) - (me.codeforces?.rating || 0),
        mySolved: me.codeforces?.problemsSolved || 0,
        seniorSolved: seniorStatsSafe.codeforces?.problemsSolved || 0,
        myContests: me.codeforces?.contestsGiven || 0,
        seniorContests: seniorStatsSafe.codeforces?.contestsGiven || 0,
        myRank: me.codeforces?.rank || 'unrated',
        seniorRank: seniorStatsSafe.codeforces?.rank || 'unrated',
      },
      overall: {
        myTotal: me.aggregated?.totalProblems || 0,
        seniorTotal: seniorStatsSafe.aggregated?.totalProblems || 0,
        totalGap: (seniorStatsSafe.aggregated?.totalProblems || 0) - (me.aggregated?.totalProblems || 0),
        myStreak: me.aggregated?.overallStreak || 0,
        seniorStreak: seniorStatsSafe.aggregated?.overallStreak || 0,
        myContests: me.aggregated?.totalContests || 0,
        seniorContests: seniorStatsSafe.aggregated?.totalContests || 0,
      },
    };

    // Calculate areas to improve
    const areasToImprove = [];
    if (diff.leetcode.solvedGap > 50) areasToImprove.push('LeetCode problem count');
    if (diff.leetcode.ratingGap > 200) areasToImprove.push('LeetCode contest rating');
    if (diff.codeforces.ratingGap > 200) areasToImprove.push('Codeforces rating');
    if (diff.codeforces.mySolved < diff.codeforces.seniorSolved * 0.7) areasToImprove.push('Codeforces problems');
    if (diff.overall.myStreak < 7) areasToImprove.push('Daily coding consistency');
    if (diff.leetcode.myHard < 10) areasToImprove.push('Hard difficulty problems');

    // Rough time estimate
    const totalGap = diff.overall.totalGap;
    let estimatedTime = 'You are on track!';
    if (totalGap > 500) estimatedTime = '12+ months of consistent practice';
    else if (totalGap > 200) estimatedTime = '6-9 months of consistent practice';
    else if (totalGap > 100) estimatedTime = '3-6 months of consistent practice';
    else if (totalGap > 0) estimatedTime = '1-3 months of focused practice';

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
  updateMyProfile,
  saveCpHandles,
  compareProfiles,
};
