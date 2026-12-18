import axios from "axios";
import PlatformCache from "../models/PlatformCache.js";

const LC_BASE_URL = "https://leetcode.com";
const LC_GRAPHQL_URL = "https://leetcode.com/graphql";

const memCache = new Map();
const MEM_TTL = 30 * 60 * 1000; // 30 min
const DB_TTL = 6 * 60 * 60 * 1000; // 6 hr

let cachedCsrf = { token: "", fetchedAt: 0 };
const CSRF_TTL = 60 * 60 * 1000; // 1 hr

const DEFAULT_HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json",
  Origin: LC_BASE_URL,
  Referer: LC_BASE_URL,
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

const axiosInstance = axios.create({
  timeout: 20000,
  headers: DEFAULT_HEADERS,
});

function cleanUsername(raw) {
  if (!raw) return "";
  return String(raw)
    .trim()
    .replace(/^@/, "")
    .replace(/^(https?:\/\/)?(www\.)?leetcode\.com\/(u\/)?/i, "")
    .split(/[/?#]/)[0]
    .trim();
}

/**
 * Normalize LeetCode's submissionCalendar (Unix seconds or YYYY-MM-DD)
 * into a clean { "YYYY-MM-DD": count } map.
 */
function normalizeCalendar(rawCalendar) {
  if (!rawCalendar) return {};

  let parsed = rawCalendar;
  if (typeof rawCalendar === "string") {
    try {
      parsed = JSON.parse(rawCalendar);
    } catch {
      return {};
    }
  }

  const normalized = {};
  for (const [key, rawCount] of Object.entries(parsed || {})) {
    const count = Number(rawCount) || 0;
    if (count <= 0) continue;

    let dateKey = "";
    if (/^\d{10}$/.test(key)) {
      dateKey = new Date(parseInt(key, 10) * 1000).toISOString().slice(0, 10);
    } else if (/^\d{13}$/.test(key)) {
      dateKey = new Date(parseInt(key, 10)).toISOString().slice(0, 10);
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
      dateKey = key;
    }

    if (dateKey) {
      normalized[dateKey] = (normalized[dateKey] || 0) + count;
    }
  }

  return normalized;
}

/**
 * Compute both active currentStreak and longestStreak from a YYYY-MM-DD calendar map.
 * Uses UTC day numbers to match LeetCode's 00:00 UTC daily reset exactly.
 */
function computeStreaks(calendar = {}) {
  const activeDates = Object.keys(calendar)
    .filter(
      (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && (Number(calendar[d]) || 0) > 0,
    )
    .sort(); // chronological ascending

  if (activeDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const toDayNum = (dateStr) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < activeDates.length; i++) {
    if (toDayNum(activeDates[i]) - toDayNum(activeDates[i - 1]) === 1) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  const now = new Date();
  const todayDayNum = Math.floor(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) /
      86400000,
  );
  const lastDayNum = toDayNum(activeDates[activeDates.length - 1]);

  // Active if the user solved today or yesterday (today's window still open)
  let currentStreak = 0;
  if (todayDayNum - lastDayNum <= 1 && todayDayNum - lastDayNum >= -1) {
    currentStreak = 1;
    for (let i = activeDates.length - 2; i >= 0; i--) {
      if (toDayNum(activeDates[i + 1]) - toDayNum(activeDates[i]) === 1) {
        currentStreak++;
      } else {
        break;
      }
    }
  }

  return { currentStreak, longestStreak };
}

async function getCsrfToken(force = false) {
  if (
    !force &&
    cachedCsrf.token &&
    Date.now() - cachedCsrf.fetchedAt < CSRF_TTL
  ) {
    return cachedCsrf.token;
  }

  try {
    const res = await axios.get(`${LC_BASE_URL}/`, {
      timeout: 10000,
      headers: {
        "User-Agent": DEFAULT_HEADERS["User-Agent"],
        Accept: "text/html,application/xhtml+xml",
      },
    });

    const setCookie = res.headers["set-cookie"];
    const cookieStr = Array.isArray(setCookie)
      ? setCookie.join("; ")
      : String(setCookie || "");
    const match = cookieStr.match(/csrftoken=([^;]+)/);

    if (match?.[1]) {
      cachedCsrf = { token: match[1], fetchedAt: Date.now() };
      return cachedCsrf.token;
    }
  } catch (err) {
    console.warn("[LeetCode] Failed to fetch CSRF token:", err.message);
  }

  return cachedCsrf.token || "";
}

const COMBINED_QUERY = `
  query getFullLeetCodeProfile($username: String!) {
    matchedUser(username: $username) {
      username
      submitStats {
        acSubmissionNum {
          difficulty
          count
        }
      }
      profile {
        ranking
        userAvatar
        realName
      }
      badges {
        name
        icon
      }
      userCalendar {
        submissionCalendar
        streak
        totalActiveDays
      }
    }
    userContestRanking(username: $username) {
      attendedContestsCount
      rating
      globalRanking
      totalParticipants
      topPercentage
      badge {
        name
      }
    }
    userContestRankingHistory(username: $username) {
      attended
      trendDirection
      problemsSolved
      totalProblems
      finishTimeInSeconds
      rating
      ranking
      contest {
        title
        startTime
      }
    }
  }
`;

const fetchGraphQL = async (
  query,
  variables,
  username,
  { useCsrf = false, allowCsrfRetry = true } = {},
) => {
  const headers = {
    ...DEFAULT_HEADERS,
    Referer: `${LC_BASE_URL}/u/${encodeURIComponent(username)}/`,
  };

  if (useCsrf) {
    const csrfToken = await getCsrfToken(true);
    if (csrfToken) {
      headers["x-csrftoken"] = csrfToken;
      headers.Cookie = `csrftoken=${csrfToken}`;
    }
  }

  try {
    const response = await axiosInstance.post(
      LC_GRAPHQL_URL,
      { query, variables },
      { headers },
    );

    const { data, errors } = response.data || {};
    if (errors?.length && !data) {
      throw new Error(errors[0].message || "LeetCode GraphQL returned errors");
    }
    if (errors?.length) {
      console.warn(
        `[LeetCode] Partial GraphQL warning for "${username}":`,
        errors[0].message,
      );
    }

    return data || {};
  } catch (err) {
    const status = err.response?.status;

    if (status === 429) {
      throw new Error(
        "LeetCode rate limit reached (429). Please wait 1–2 minutes before syncing again.",
      );
    }

    if (allowCsrfRetry && status === 403) {
      console.warn(
        `[LeetCode] HTTP 403 for "${username}", retrying once with CSRF token...`,
      );
      return fetchGraphQL(query, variables, username, {
        useCsrf: true,
        allowCsrfRetry: false,
      });
    }

    throw err;
  }
};

export const fetchLeetCodeStats = async (rawUsername, options = {}) => {
  const username = cleanUsername(rawUsername);
  if (!username) throw new Error("LeetCode username is required");

  // Bumped to lc:v5 so old Unix-timestamp cache records are replaced with YYYY-MM-DD
  const cacheKey = `lc:v5:${username.toLowerCase()}`;
  const forceRefresh = Boolean(options.forceRefresh);

  if (!forceRefresh) {
    const mem = memCache.get(cacheKey);
    if (mem && Date.now() - mem.t < MEM_TTL) return mem.d;

    const db = await PlatformCache.findOne({ key: cacheKey }).lean();
    if (db && Date.now() - new Date(db.fetchedAt).getTime() < DB_TTL) {
      memCache.set(cacheKey, {
        d: db.data,
        t: new Date(db.fetchedAt).getTime(),
      });
      return db.data;
    }
  }

  let data;
  try {
    data = await fetchGraphQL(COMBINED_QUERY, { username }, username);
  } catch (err) {
    console.error(
      `[LeetCode] Sync failed for "${username}":`,
      err.response?.status || "",
      err.message,
    );
    throw new Error(err.message);
  }

  const user = data?.matchedUser;
  if (!user) {
    throw new Error(`LeetCode user "${username}" not found`);
  }

  const stats = user.submitStats?.acSubmissionNum || [];
  const getSolvedByDifficulty = (difficulty) =>
    stats.find((s) => s.difficulty === difficulty)?.count || 0;

  const calendar = user.userCalendar || null;
  const submissionCalendar = normalizeCalendar(calendar?.submissionCalendar);
  const { currentStreak, longestStreak } = computeStreaks(submissionCalendar);

  const contestRanking = data?.userContestRanking || null;
  const rawHistory = Array.isArray(data?.userContestRankingHistory)
    ? data.userContestRankingHistory
    : [];

  const attendedContests = rawHistory.filter((c) => c.attended);
  const latestAttended = attendedContests[attendedContests.length - 1];

  const contestRating = Math.round(
    contestRanking?.rating || latestAttended?.rating || 0,
  );
  const attendedContestsCount =
    contestRanking?.attendedContestsCount ?? attendedContests.length;

  const contestHistory = attendedContests.slice(-50).map((c) => ({
    contest: c.contest?.title || "",
    rating: Math.round(c.rating || 0),
    rank: c.ranking || 0,
    date: c.contest?.startTime
      ? new Date(c.contest.startTime * 1000)
      : new Date(),
  }));

  const payload = {
    username: user.username || username,
    totalSolved: getSolvedByDifficulty("All"),
    easySolved: getSolvedByDifficulty("Easy"),
    mediumSolved: getSolvedByDifficulty("Medium"),
    hardSolved: getSolvedByDifficulty("Hard"),
    contestRating,
    attendedContestsCount,
    globalRanking: contestRanking?.globalRanking || user.profile?.ranking || 0,
    streak: currentStreak,
    longestStreak: Math.max(longestStreak, calendar?.streak || 0),
    totalActiveDays:
      calendar?.totalActiveDays || Object.keys(submissionCalendar).length,
    badges: (user.badges || []).map((b) => b.name).slice(0, 20),
    submissionCalendar,
    contestHistory,
  };

  await PlatformCache.findOneAndUpdate(
    { key: cacheKey },
    { $set: { data: payload, fetchedAt: new Date() } },
    { upsert: true },
  );
  memCache.set(cacheKey, { d: payload, t: Date.now() });

  return payload;
};

export default { fetchLeetCodeStats };
