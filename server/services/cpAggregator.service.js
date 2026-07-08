import { fetchLeetCodeStats } from './leetcode.service.js';
import { fetchCodeforcesStats } from './codeforces.service.js';
import { fetchCodeChefStats } from './codechef.service.js';
import { fetchAtCoderStats } from './atcoder.service.js';
import { fetchGitHubStats } from './github.service.js';
import CpStats from '../models/CpStats.js';

/**
 * Merge multiple submission calendars (unix timestamp → count) into one aggregated map.
 * Converts date strings to a unified YYYY-MM-DD format.
 */
const mergeCalendars = (...calendars) => {
  const merged = {};
  for (const cal of calendars) {
    if (!cal) continue;
    const entries = cal instanceof Map ? Object.fromEntries(cal) : cal;
    for (const [key, count] of Object.entries(entries)) {
      let dateKey = key;
      // LeetCode uses Unix timestamps as keys
      if (/^\d{10}$/.test(key)) {
        dateKey = new Date(parseInt(key, 10) * 1000).toISOString().split('T')[0];
      }
      merged[dateKey] = (merged[dateKey] || 0) + (count || 0);
    }
  }
  return merged;
};

/**
 * Calculate overall streak from a merged daily activity map.
 */
const calculateOverallStreak = (dailyActivity) => {
  const today = new Date().toISOString().split('T')[0];
  const sortedDates = Object.keys(dailyActivity).sort().reverse();

  let streak = 0;
  let expected = today;

  for (const date of sortedDates) {
    if (date === expected && dailyActivity[date] > 0) {
      streak++;
      const d = new Date(date);
      d.setDate(d.getDate() - 1);
      expected = d.toISOString().split('T')[0];
    } else if (date < expected) {
      break;
    }
  }
  return streak;
};

/**
 * Aggregate all CP platform stats for a user.
 * Uses Promise.allSettled to allow partial failures.
 */
export const aggregateUserCpStats = async (userId, cpHandles) => {
  const {
    leetcode: lcHandle,
    codeforces: cfHandle,
    codechef: ccHandle,
    atcoder: acHandle,
    github: ghHandle,
  } = cpHandles;

  const tasks = [
    lcHandle ? fetchLeetCodeStats(lcHandle) : Promise.reject(new Error('No LeetCode handle')),
    cfHandle ? fetchCodeforcesStats(cfHandle) : Promise.reject(new Error('No CF handle')),
    ccHandle ? fetchCodeChefStats(ccHandle) : Promise.reject(new Error('No CodeChef handle')),
    acHandle ? fetchAtCoderStats(acHandle) : Promise.reject(new Error('No AtCoder handle')),
    ghHandle ? fetchGitHubStats(ghHandle) : Promise.reject(new Error('No GitHub handle')),
  ];

  const [lcResult, cfResult, ccResult, acResult, ghResult] = await Promise.allSettled(tasks);

  const lc = lcResult.status === 'fulfilled' ? lcResult.value : null;
  const cf = cfResult.status === 'fulfilled' ? cfResult.value : null;
  const cc = ccResult.status === 'fulfilled' ? ccResult.value : null;
  const ac = acResult.status === 'fulfilled' ? acResult.value : null;
  const gh = ghResult.status === 'fulfilled' ? ghResult.value : null;

  // Log any failures
  [lcResult, cfResult, ccResult, acResult, ghResult].forEach((r, i) => {
    if (r.status === 'rejected') {
      const platforms = ['LeetCode', 'Codeforces', 'CodeChef', 'AtCoder', 'GitHub'];
      console.warn(`[CPAggregator] ${platforms[i]} failed:`, r.reason?.message);
    }
  });

  // Build GitHub contribution calendar as timestamp → count map
  const ghCalendar = {};
  if (gh?.heatmap) {
    Object.assign(ghCalendar, gh.heatmap);
  } else if (gh?.contributionCalendar) {
    for (const { date, count } of gh.contributionCalendar) {
      ghCalendar[date] = count;
    }
  }

  // Merge all calendars into unified daily activity
  const dailyActivity = mergeCalendars(
    lc?.submissionCalendar || {},
    ghCalendar,
    cf?.submissionCalendar || cf?.heatmap || {}
  );

  // Compute aggregated totals
  const totalProblems =
    (lc?.totalSolved || 0) +
    (cf?.problemsSolved || cf?.totalSolved || 0) +
    (cc?.problemsSolved || 0) +
    (ac?.problemsSolved || 0);

  const totalContests =
    (lc?.contestHistory?.length || 0) +
    (cf?.contestsGiven || cf?.contestsCount || 0) +
    (cc?.contestsGiven || 0) +
    (ac?.contestsGiven || 0);

  const overallStreak = calculateOverallStreak(dailyActivity);

  // Upsert CpStats
  const cpStatsData = {
    user: userId,
    ...(lc && { leetcode: lc }),
    ...(cf && { codeforces: cf }),
    ...(cc && { codechef: cc }),
    ...(ac && { atcoder: ac }),
    ...(gh && { github: gh }),
    aggregated: {
      totalProblems,
      totalContests,
      overallStreak,
      dailyActivity,
    },
    lastUpdated: new Date(),
    syncStatus: 'success',
    syncError: null,
  };

  const saved = await CpStats.findOneAndUpdate(
    { user: userId },
    { $set: cpStatsData },
    { upsert: true, new: true }
  );

  return saved;
};

export const getCpStats = async (userId) => {
  return await CpStats.findOne({ user: userId }).lean();
};

export default { aggregateUserCpStats, getCpStats };
