import fetch from "node-fetch";
import PlatformCache from "../models/PlatformCache.js";
import { generateCodeforcesInsights } from "../ai/codeforcesAgent.js";

const memCache = new Map();
const MEM_TTL = 30 * 60 * 1000;   // 30 min
const DB_TTL  =  6 * 60 * 60 * 1000; // 6 hr

const sleep = ms => new Promise(r => setTimeout(r, ms));
let cfLastCall = 0;

async function cfFetch(url) {
  const gap = Date.now() - cfLastCall;
  if (gap < 600) await sleep(600 - gap);
  cfLastCall = Date.now();

  const res = await fetch(url, { headers: { "User-Agent": "PlacePrep/1.0" } });
  if (res.status === 503) { await sleep(3000); return cfFetch(url); }
  if (!res.ok) throw new Error(`CF API ${res.status}`);

  const json = await res.json();
  if (json.status !== "OK") throw new Error(`CF: ${json.comment}`);
  return json.result;
}

async function getCached(key, fetchFn) {
  const mem = memCache.get(key);
  if (mem && Date.now() - mem.t < MEM_TTL) return mem.d;

  const db = await PlatformCache.findOne({ key });
  if (db && Date.now() - db.fetchedAt.getTime() < DB_TTL) {
    memCache.set(key, { d: db.data, t: db.fetchedAt.getTime() });
    return db.data;
  }

  const data = await fetchFn();
  await PlatformCache.findOneAndUpdate(
    { key }, { data, fetchedAt: new Date() }, { upsert: true }
  );
  memCache.set(key, { d: data, t: Date.now() });
  return data;
}

export async function getCFData(handle) {
  return getCached(`cf_v2:${handle}`, async () => {
    const [userArr] = [await cfFetch(
      `https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`
    )];
    const user = userArr[0];
    await sleep(700);

    const subs = await cfFetch(
      `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=10000`
    );
    await sleep(700);

    const ratings = await cfFetch(
      `https://codeforces.com/api/user.rating?handle=${encodeURIComponent(handle)}`
    );

    const payload = buildCFPayload(user, subs, ratings);
    
    // Generate AI Insights
    try {
      const globalTags = await fetchGlobalCodeforcesProblems();
      const insights = await generateCodeforcesInsights(payload, globalTags);
      if (insights) {
        payload.aiInsights = insights;
      }
    } catch (e) {
      console.warn('Failed to fetch codeforces AI insights:', e);
    }
    
    return payload;
  });
}

// Export fetchCodeforcesStats to avoid breaking cpAggregator (it will be adapted)
export const fetchCodeforcesStats = getCFData;

export async function fetchGlobalCodeforcesProblems() {
  return getCached(`cf:global_problems_tags`, async () => {
    const data = await cfFetch(`https://codeforces.com/api/problemset.problems`);
    const tagMap = {};
    if (data && data.problems) {
      for (const p of data.problems) {
        for (const tag of p.tags || []) {
          tagMap[tag] = (tagMap[tag] || 0) + 1;
        }
      }
    }
    return tagMap;
  });
}

function buildCFPayload(user, subs, ratings) {
  const solved = new Map();
  const tagMap = {};
  const diffMap = {};
  const heatmap = {};
  const verdicts = {};
  const languages = {};
  
  let firstAccepted = null;
  let latestAccepted = null;
  let sumRating = 0;
  let ratedSolvedCount = 0;
  let hardestSolved = 0;
  let easiestSolved = Infinity;
  let totalSubmissions = subs.length;
  let acceptedSubmissions = 0;

  // Track sub calendar with all submissions
  const submissionCalendar = {};

  // Track rating buckets
  const RATING_BUCKETS = [800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2100, 2200, 2300, 2400, 2500, 2600, 2700, 2800, 2900, 3000, 3100, 3200, 3300, 3400, 3500];

  for (const sub of subs) {
    const timestamp = sub.creationTimeSeconds * 1000;
    const date = new Date(timestamp).toISOString().split("T")[0];
    
    heatmap[date] = (heatmap[date] || 0) + 1;
    submissionCalendar[date] = (submissionCalendar[date] || 0) + 1;

    // Verdict tracking
    const v = sub.verdict || "UNKNOWN";
    verdicts[v] = (verdicts[v] || 0) + 1;
    
    // Language tracking
    const lang = sub.programmingLanguage || "Unknown";
    languages[lang] = (languages[lang] || 0) + 1;

    if (v !== "OK") continue;
    acceptedSubmissions++;
    
    if (!firstAccepted || timestamp < firstAccepted) firstAccepted = timestamp;
    if (!latestAccepted || timestamp > latestAccepted) latestAccepted = timestamp;

    const key = `${sub.problem.contestId ?? "gym"}-${sub.problem.index}`;
    if (solved.has(key)) continue;
    solved.set(key, sub.problem);

    for (const tag of sub.problem.tags ?? []) {
      tagMap[tag] = (tagMap[tag] || 0) + 1;
    }

    const r = sub.problem.rating;
    if (r) {
      // Precise bucket tracking
      diffMap[r] = (diffMap[r] || 0) + 1;
      sumRating += r;
      ratedSolvedCount++;
      if (r > hardestSolved) hardestSolved = r;
      if (r < easiestSolved) easiestSolved = r;
    }
  }

  // Formatting buckets for easy bar charts
  const detailedDiffMap = {};
  for (const b of RATING_BUCKETS) {
    detailedDiffMap[b] = diffMap[b] || 0;
  }
  // Group >3500
  let over3500 = 0;
  for (const [r, count] of Object.entries(diffMap)) {
    if (Number(r) > 3500) over3500 += count;
  }
  if (over3500 > 0) detailedDiffMap['3500+'] = over3500;

  // Streak — unique ACTIVE dates sorted newest → oldest
  const dates = Object.keys(heatmap).sort((a, b) => (a > b ? -1 : 1));

  const today = new Date().toISOString().split("T")[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];

  let curStreak = 0, lonStreak = 0, tmp = 0;

  for (let i = 0; i < dates.length; i++) {
    if (i === 0) {
      if (dates[0] !== today && dates[0] !== yesterday) break;
      tmp = 1; curStreak = 1; continue;
    }
    const gap = Math.round(
      (new Date(dates[i - 1]) - new Date(dates[i])) / 86400000
    );
    if (gap === 1) { tmp++; curStreak = tmp; }
    else break;
  }

  // Longest streak over all history
  tmp = 0;
  for (let i = 0; i < dates.length; i++) {
    if (i === 0) { tmp = 1; lonStreak = 1; continue; }
    const gap = Math.round(
      (new Date(dates[i - 1]) - new Date(dates[i])) / 86400000
    );
    if (gap === 1) { tmp++; lonStreak = Math.max(lonStreak, tmp); }
    else tmp = 1;
  }
  
  // Contest Stats
  let bestRank = Infinity, worstRank = 0, sumRank = 0, maxGain = 0, maxLoss = 0;
  const ratingHistory = ratings.map(r => {
    const delta = r.newRating - r.oldRating;
    if (r.rank < bestRank) bestRank = r.rank;
    if (r.rank > worstRank) worstRank = r.rank;
    sumRank += r.rank;
    if (delta > maxGain) maxGain = delta;
    if (delta < maxLoss) maxLoss = delta;
    
    return {
      contest: r.contestName,
      date: new Date(r.ratingUpdateTimeSeconds * 1000).toISOString().split("T")[0],
      oldRating: r.oldRating,
      rating: r.newRating,
      delta: delta,
      rank: r.rank,
    };
  });

  return {
    handle:      user.handle,
    rating:      user.rating      ?? 0,
    maxRating:   user.maxRating   ?? 0,
    rank:        user.rank        ?? "unrated",
    maxRank:     user.maxRank     ?? "unrated",
    avatar:      user.titlePhoto  ?? user.avatar,
    country:     user.country     ?? "",
    totalSolved: solved.size,
    problemsSolved: solved.size,
    contestsCount: ratings.length,
    contestsGiven: ratings.length,
    currentStreak: curStreak,
    longestStreak: lonStreak,
    heatmap,
    submissionCalendar,
    totalSubmissions,
    successRate: totalSubmissions > 0 ? (acceptedSubmissions / totalSubmissions) * 100 : 0,
    firstAccepted: firstAccepted ? new Date(firstAccepted) : null,
    latestAccepted: latestAccepted ? new Date(latestAccepted) : null,
    avgSolvedRating: ratedSolvedCount > 0 ? sumRating / ratedSolvedCount : 0,
    hardestSolved: hardestSolved,
    easiestSolved: easiestSolved === Infinity ? 0 : easiestSolved,
    verdicts,
    languages,
    tagBreakdown:     Object.entries(tagMap).sort((a, b) => b[1] - a[1]).slice(0, 20),
    problemsByTag:    tagMap,
    diffHistogram:    detailedDiffMap,
    problemsByDifficulty: detailedDiffMap,
    ratingHistory:    ratingHistory,
    contestStats: ratings.length > 0 ? {
      bestRank,
      worstRank,
      averageRank: sumRank / ratings.length,
      maxGain,
      maxLoss
    } : null,
    lastSyncedAt: new Date().toISOString(),
  };
}
