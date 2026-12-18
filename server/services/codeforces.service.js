import fetch from "node-fetch";
import PlatformCache from "../models/PlatformCache.js";

const memCache = new Map();
const MEM_TTL = 30 * 60 * 1000; // 30 min
const DB_TTL = 6 * 60 * 60 * 1000; // 6 hr

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let cfLastCall = 0;

function cleanHandle(raw) {
  if (!raw) return "";
  return String(raw)
    .trim()
    .replace(/^@/, "")
    .replace(/^https?:\/\/(www\.)?codeforces\.com\/profile\//i, "")
    .replace(/\/+$/, "");
}

async function cfFetch(url) {
  const gap = Date.now() - cfLastCall;
  if (gap < 650) await sleep(650 - gap);
  cfLastCall = Date.now();

  const res = await fetch(url, {
    headers: { "User-Agent": "PlacePrep/1.0 (contact@placeprep.app)" },
  });
  if (res.status === 503 || res.status === 429) {
    await sleep(3000);
    return cfFetch(url);
  }
  if (!res.ok) throw new Error(`CF API ${res.status}`);

  const json = await res.json();
  if (json.status !== "OK") throw new Error(`CF: ${json.comment}`);
  return json.result;
}

async function getCached(key, fetchFn, forceRefresh = false) {
  if (!forceRefresh) {
    const mem = memCache.get(key);
    if (mem && Date.now() - mem.t < MEM_TTL) return mem.d;

    const db = await PlatformCache.findOne({ key }).lean();
    if (db && Date.now() - new Date(db.fetchedAt).getTime() < DB_TTL) {
      memCache.set(key, { d: db.data, t: new Date(db.fetchedAt).getTime() });
      return db.data;
    }
  }

  const data = await fetchFn();
  await PlatformCache.findOneAndUpdate(
    { key },
    { $set: { data, fetchedAt: new Date() } },
    { upsert: true },
  );
  memCache.set(key, { d: data, t: Date.now() });
  return data;
}

export async function getCFData(rawHandle, options = {}) {
  const handle = cleanHandle(rawHandle);
  if (!handle) throw new Error("Codeforces handle is required");

  return getCached(
    `cf:v2:${handle.toLowerCase()}`,
    async () => {
      const userArr = await cfFetch(
        `https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`,
      );
      const user = userArr[0];
      await sleep(700);

      const subs = await cfFetch(
        `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=10000`,
      );
      await sleep(700);

      const ratings = await cfFetch(
        `https://codeforces.com/api/user.rating?handle=${encodeURIComponent(handle)}`,
      );

      return buildCFPayload(user, subs, ratings);
    },
    Boolean(options.forceRefresh),
  );
}

export const fetchCodeforcesStats = getCFData;

function buildCFPayload(user, subs, ratings) {
  const solved = new Map();
  const tagMap = {};
  const diffMap = {};
  const heatmap = {};

  for (const sub of subs) {
    const date = new Date(sub.creationTimeSeconds * 1000)
      .toISOString()
      .split("T")[0];
    heatmap[date] = (heatmap[date] || 0) + 1;

    if (sub.verdict !== "OK") continue;

    const key = sub.problem.contestId
      ? `${sub.problem.contestId}-${sub.problem.index}`
      : `gym-${sub.problem.name}-${sub.problem.index}`;

    if (solved.has(key)) continue;
    solved.set(key, sub.problem);

    for (const tag of sub.problem.tags ?? []) {
      tagMap[tag] = (tagMap[tag] || 0) + 1;
    }

    const r = sub.problem.rating;
    if (r) {
      const bucket = r >= 2000 ? "2000+" : String(Math.floor(r / 200) * 200);
      diffMap[bucket] = (diffMap[bucket] || 0) + 1;
    }
  }

  const problemsByTag = Object.fromEntries(
    Object.entries(tagMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20),
  );

  return {
    handle: user.handle,
    rating: user.rating ?? 0,
    maxRating: user.maxRating ?? 0,
    rank: user.rank ?? "unrated",
    maxRank: user.maxRank ?? "unrated",
    problemsSolved: solved.size,
    contestsGiven: ratings.length,
    problemsByTag,
    problemsByDifficulty: diffMap,
    submissionCalendar: heatmap,
    ratingHistory: ratings.map((r) => ({
      contest: r.contestName,
      rating: r.newRating,
      rank: r.rank,
      date: new Date(r.ratingUpdateTimeSeconds * 1000),
    })),
  };
}
