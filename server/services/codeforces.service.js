import fetch from "node-fetch";
import PlatformCache from "../models/PlatformCache.js";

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
  return getCached(`cf:${handle}`, async () => {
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

    return buildCFPayload(user, subs, ratings);
  });
}

// Export fetchCodeforcesStats to avoid breaking cpAggregator (it will be adapted)
export const fetchCodeforcesStats = getCFData;

function buildCFPayload(user, subs, ratings) {
  const solved  = new Map();   // key → problem obj (deduplication)
  const tagMap  = {};          // tag → count
  const diffMap = {};          // rating bucket → count
  const heatmap = {};          // YYYY-MM-DD → submission count (ALL verdicts)

  for (const sub of subs) {
    const date = new Date(sub.creationTimeSeconds * 1000)
      .toISOString().split("T")[0];
    heatmap[date] = (heatmap[date] || 0) + 1;

    if (sub.verdict !== "OK") continue;

    const key = `${sub.problem.contestId ?? "gym"}-${sub.problem.index}`;
    if (solved.has(key)) continue;
    solved.set(key, sub.problem);

    for (const tag of sub.problem.tags ?? [])
      tagMap[tag] = (tagMap[tag] || 0) + 1;

    const r = sub.problem.rating;
    if (r) {
      const bucket = r >= 2000 ? "2000+" : String(Math.floor(r / 200) * 200);
      diffMap[bucket] = (diffMap[bucket] || 0) + 1;
    }
  }

  // Streak — unique ACTIVE dates sorted newest → oldest
  const dates = [...new Set(
    subs.map(s =>
      new Date(s.creationTimeSeconds * 1000).toISOString().split("T")[0]
    )
  )].sort((a, b) => (a > b ? -1 : 1));

  const today     = new Date().toISOString().split("T")[0];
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

  return {
    handle:      user.handle,
    rating:      user.rating      ?? 0,
    maxRating:   user.maxRating   ?? 0,
    rank:        user.rank        ?? "unrated",
    maxRank:     user.maxRank     ?? "unrated",
    avatar:      user.titlePhoto  ?? user.avatar,
    country:     user.country     ?? "",
    totalSolved: solved.size,
    contestsCount: ratings.length,
    currentStreak: curStreak,
    longestStreak: lonStreak,
    heatmap,          // { "2025-01-14": 3 }
    tagBreakdown:     Object.entries(tagMap).sort((a, b) => b[1] - a[1]).slice(0, 20),
    diffHistogram:    diffMap,
    ratingHistory:    ratings.map(r => ({
      contest:     r.contestName,
      date:        new Date(r.ratingUpdateTimeSeconds * 1000).toISOString().split("T")[0],
      oldRating:   r.oldRating,
      rating:      r.newRating,
      delta:       r.newRating - r.oldRating,
      rank:        r.rank,
    })),
    lastSyncedAt: new Date().toISOString(),
  };
}
