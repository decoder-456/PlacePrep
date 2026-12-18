import { fetchLeetCodeStats } from "./leetcode.service.js";
import { fetchCodeforcesStats } from "./codeforces.service.js";
import { fetchCodeChefStats } from "./codechef.service.js";
import { fetchAtCoderStats } from "./atcoder.service.js";
import { fetchGitHubStats } from "./github.service.js";
import CpStats from "../models/CpStats.js";

const normalizeHandle = (raw) =>
  String(raw || "")
    .trim()
    .replace(/^@/, "")
    .replace(/^(https?:\/\/)?(www\.)?[^/]+\/(u\/|profile\/|users\/)?/i, "")
    .split(/[/?#]/)[0]
    .toLowerCase();

/**
 * Merge multiple submission calendars into one unified YYYY-MM-DD → count map.
 */
const mergeCalendars = (...calendars) => {
  const merged = {};
  for (const cal of calendars) {
    if (!cal) continue;
    const entries = cal instanceof Map ? Object.fromEntries(cal) : cal;
    for (const [key, rawCount] of Object.entries(entries)) {
      const count = Number(rawCount) || 0;
      if (count <= 0) continue;

      let dateKey = key;
      if (/^\d{10}$/.test(key)) {
        dateKey = new Date(parseInt(key, 10) * 1000)
          .toISOString()
          .split("T")[0];
      }
      merged[dateKey] = (merged[dateKey] || 0) + count;
    }
  }
  return merged;
};

/**
 * Calculate overall active streak (allows today to be 0 if yesterday was active).
 */
const calculateOverallStreak = (dailyActivity) => {
  const activeDates = Object.keys(dailyActivity)
    .filter((d) => (Number(dailyActivity[d]) || 0) > 0)
    .sort()
    .reverse();

  if (activeDates.length === 0) return 0;

  const today = new Date().toISOString().split("T")[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];

  if (activeDates[0] !== today && activeDates[0] !== yesterday) {
    return 0;
  }

  let streak = 1;
  for (let i = 1; i < activeDates.length; i++) {
    const gap = Math.round(
      (new Date(activeDates[i - 1]) - new Date(activeDates[i])) / 86400000,
    );
    if (gap === 1) streak++;
    else break;
  }
  return streak;
};

const toPlainObject = (val) => {
  if (!val) return {};
  return val instanceof Map ? Object.fromEntries(val) : val;
};

/**
 * Aggregate all CP platform stats for a user.
 * @param {string|ObjectId} userId
 * @param {object} cpHandles
 * @param {object} options - { forceRefresh?: boolean }
 */
export const aggregateUserCpStats = async (
  userId,
  cpHandles = {},
  options = {},
) => {
  const {
    leetcode: lcHandle,
    codeforces: cfHandle,
    codechef: ccHandle,
    atcoder: acHandle,
    github: ghHandle,
  } = cpHandles;

  const tasks = [
    lcHandle?.trim()
      ? fetchLeetCodeStats(lcHandle, options)
      : Promise.resolve(null),
    cfHandle?.trim()
      ? fetchCodeforcesStats(cfHandle, options)
      : Promise.resolve(null),
    ccHandle?.trim()
      ? fetchCodeChefStats(ccHandle, options)
      : Promise.resolve(null),
    acHandle?.trim()
      ? fetchAtCoderStats(acHandle, options)
      : Promise.resolve(null),
    ghHandle?.trim()
      ? fetchGitHubStats(ghHandle, options)
      : Promise.resolve(null),
  ];

  const [lcResult, cfResult, ccResult, acResult, ghResult] =
    await Promise.allSettled(tasks);

  const lc = lcResult.status === "fulfilled" ? lcResult.value : null;
  const cf = cfResult.status === "fulfilled" ? cfResult.value : null;
  const cc = ccResult.status === "fulfilled" ? ccResult.value : null;
  const ac = acResult.status === "fulfilled" ? acResult.value : null;
  const gh = ghResult.status === "fulfilled" ? ghResult.value : null;

  const errors = [];
  const platforms = ["LeetCode", "Codeforces", "CodeChef", "AtCoder", "GitHub"];
  [lcResult, cfResult, ccResult, acResult, ghResult].forEach((r, i) => {
    if (r.status === "rejected") {
      const msg = r.reason?.message || "Unknown error";
      console.warn(`[CPAggregator] ${platforms[i]} failed:`, msg);
      errors.push(`${platforms[i]}: ${msg}`);
    }
  });

  const existing = await CpStats.findOne({ user: userId }).lean();

  // Only fall back to existing LeetCode data if it belongs to the same handle
  const cleanLcHandle = normalizeHandle(lcHandle);
  const existingLcHandle = normalizeHandle(
    existing?.leetcode?.username || existing?.leetcode?.handle,
  );
  const sameLcHandle =
    Boolean(cleanLcHandle) &&
    (!existingLcHandle || existingLcHandle === cleanLcHandle);

  let finalLc = null;
  if (cleanLcHandle) {
    if (lc) {
      const prevCal = sameLcHandle
        ? toPlainObject(existing?.leetcode?.submissionCalendar)
        : {};
      const nextCal = toPlainObject(lc.submissionCalendar);

      finalLc = {
        ...lc,
        username: lc.username || cleanLcHandle,
        // Preserve previous calendar/contest history only if same handle & secondary query transiently returned empty
        submissionCalendar: Object.keys(nextCal).length > 0 ? nextCal : prevCal,
        contestHistory:
          lc.contestHistory?.length > 0
            ? lc.contestHistory
            : sameLcHandle
              ? existing?.leetcode?.contestHistory || []
              : [],
        contestRating:
          lc.contestRating > 0
            ? lc.contestRating
            : sameLcHandle
              ? existing?.leetcode?.contestRating || 0
              : 0,
        attendedContestsCount:
          lc.attendedContestsCount > 0
            ? lc.attendedContestsCount
            : sameLcHandle
              ? existing?.leetcode?.attendedContestsCount || 0
              : 0,
      };

      console.log("[CPAggregator] LeetCode synced:", {
        handle: finalLc.username,
        totalSolved: finalLc.totalSolved,
        contestRating: finalLc.contestRating,
        streak: finalLc.streak,
        calendarDays: Object.keys(finalLc.submissionCalendar || {}).length,
        contests: finalLc.contestHistory?.length || 0,
      });
    } else if (sameLcHandle && existing?.leetcode) {
      finalLc = existing.leetcode;
    }
  }

  const finalCf = cfHandle?.trim() ? cf || existing?.codeforces || null : null;
  const finalCc = ccHandle?.trim() ? cc || existing?.codechef || null : null;
  const finalAc = acHandle?.trim() ? ac || existing?.atcoder || null : null;
  const finalGh = ghHandle?.trim() ? gh || existing?.github || null : null;

  // Build GitHub calendar map
  const ghCalendar = {};
  if (finalGh?.heatmap) {
    Object.assign(ghCalendar, finalGh.heatmap);
  } else if (Array.isArray(finalGh?.contributionCalendar)) {
    for (const { date, count } of finalGh.contributionCalendar) {
      if (count > 0) ghCalendar[date] = count;
    }
  }

  const dailyActivity = mergeCalendars(
    finalLc?.submissionCalendar || {},
    ghCalendar,
    finalCf?.submissionCalendar || {},
  );

  const totalProblems =
    (finalLc?.totalSolved || 0) +
    (finalCf?.problemsSolved || 0) +
    (finalCc?.problemsSolved || 0) +
    (finalAc?.problemsSolved || 0);

  const lcContests = Math.max(
    finalLc?.contestHistory?.length || 0,
    finalLc?.attendedContestsCount || 0,
  );

  const totalContests =
    lcContests +
    (finalCf?.contestsGiven || 0) +
    (finalCc?.contestsGiven || 0) +
    (finalAc?.contestsGiven || 0);

  const overallStreak = calculateOverallStreak(dailyActivity);

  const setUpdate = {
    user: userId,
    aggregated: {
      totalProblems,
      totalContests,
      overallStreak,
      dailyActivity,
    },
    lastUpdated: new Date(),
    syncStatus:
      errors.length > 0 && !lc && !cf && !cc && !ac && !gh
        ? "error"
        : "success",
    syncError: errors.length > 0 ? errors.join(" | ") : null,
  };

  const unsetUpdate = {};
  if (finalLc) setUpdate.leetcode = finalLc;
  else unsetUpdate.leetcode = 1;

  if (finalCf) setUpdate.codeforces = finalCf;
  else unsetUpdate.codeforces = 1;

  if (finalCc) setUpdate.codechef = finalCc;
  else unsetUpdate.codechef = 1;

  if (finalAc) setUpdate.atcoder = finalAc;
  else unsetUpdate.atcoder = 1;

  if (finalGh) {
    const { heatmap: _omit, ...ghClean } = finalGh;
    setUpdate.github = ghClean;
  } else {
    unsetUpdate.github = 1;
  }

  const updateQuery = { $set: setUpdate };
  if (Object.keys(unsetUpdate).length > 0) {
    updateQuery.$unset = unsetUpdate;
  }

  const saved = await CpStats.findOneAndUpdate({ user: userId }, updateQuery, {
    upsert: true,
    new: true,
  });

  return saved;
};

export const getCpStats = async (userId) => {
  return await CpStats.findOne({ user: userId }).lean();
};

export default { aggregateUserCpStats, getCpStats };
