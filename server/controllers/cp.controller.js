import User from '../models/User.js';
import CpStats from '../models/CpStats.js';
import { AppError } from '../middleware/errorHandler.js';
import { aggregateUserCpStats, getCpStats } from '../services/cpAggregator.service.js';

/**
 * POST /api/cp/sync — trigger manual sync for current user
 */
export const syncMyCpStats = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).lean();
    const handles = user.cpHandles || {};

    const hasHandles = Object.values(handles).some((h) => h && h.trim() !== '');
    if (!hasHandles) {
      throw new AppError('No CP handles configured. Please add your handles first.', 400);
    }

    // Mark as syncing
    await CpStats.findOneAndUpdate(
      { user: req.user._id },
      { $set: { syncStatus: 'syncing' } },
      { upsert: true }
    );

    // Run sync in background — return immediately
    setImmediate(async () => {
      try {
        await aggregateUserCpStats(req.user._id, handles);
      } catch (err) {
        console.error('[CP Sync] Error:', err.message);
        await CpStats.findOneAndUpdate(
          { user: req.user._id },
          { $set: { syncStatus: 'error', syncError: err.message } }
        );
      }
    });

    res.json({
      success: true,
      message: 'Sync started. Your stats will be updated shortly.',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/cp/stats/me
 */
export const getMyCpStats = async (req, res, next) => {
  try {
    const stats = await getCpStats(req.user._id);
    if (!stats) {
      return res.json({
        success: true,
        data: null,
        message: 'No stats yet. Add your CP handles and trigger a sync.',
      });
    }
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/cp/stats/:userId — public profile view
 */
export const getUserCpStats = async (req, res, next) => {
  try {
    const stats = await getCpStats(req.params.userId);
    if (!stats) throw new AppError('CP stats not found for this user', 404);
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/cp/leaderboard
 */
export const getLeaderboard = async (req, res, next) => {
  try {
    const { limit = 20, platform = 'total' } = req.query;

    let sortField = 'aggregated.totalProblems';
    if (platform === 'leetcode') sortField = 'leetcode.contestRating';
    if (platform === 'codeforces') sortField = 'codeforces.rating';

    const stats = await CpStats.find({})
      .populate('user', 'name avatar college branch graduationYear role')
      .sort({ [sortField]: -1 })
      .limit(parseInt(limit, 10))
      .lean();

    const leaderboard = stats
      .filter((s) => s.user) // Only include users that exist
      .map((s, i) => ({
        rank: i + 1,
        user: s.user,
        totalProblems: s.aggregated?.totalProblems || 0,
        totalContests: s.aggregated?.totalContests || 0,
        overallStreak: s.aggregated?.overallStreak || 0,
        leetcodeRating: s.leetcode?.contestRating || 0,
        codeforcesRating: s.codeforces?.rating || 0,
        lastUpdated: s.lastUpdated,
      }));

    res.json({ success: true, data: leaderboard });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/cp/streak/me
 */
export const getMyStreak = async (req, res, next) => {
  try {
    const stats = await CpStats.findOne({ user: req.user._id })
      .select('aggregated.overallStreak leetcode.streak github.currentStreak github.longestStreak lastUpdated')
      .lean();

    if (!stats) {
      return res.json({
        success: true,
        data: { overallStreak: 0, leetcodeStreak: 0, githubCurrentStreak: 0 },
      });
    }

    res.json({
      success: true,
      data: {
        overallStreak: stats.aggregated?.overallStreak || 0,
        leetcodeStreak: stats.leetcode?.streak || 0,
        githubCurrentStreak: stats.github?.currentStreak || 0,
        githubLongestStreak: stats.github?.longestStreak || 0,
        lastUpdated: stats.lastUpdated,
      },
    });
  } catch (err) {
    next(err);
  }
};

export default {
  syncMyCpStats,
  getMyCpStats,
  getUserCpStats,
  getLeaderboard,
  getMyStreak,
};
