import PlatformCache from "../models/PlatformCache.js";

const SNEHA =
  "https://cdn.jsdelivr.net/gh/snehasishroy/leetcode-companywise-interview-questions@master";
const LIQUID =
  "https://cdn.jsdelivr.net/gh/liquidslr/leetcode-company-wise-problems@main";

const memCache = new Map();
const inFlight = new Map(); // Prevents duplicate concurrent fetches (cache stampede)

const fetchWithTimeout = async (url, options = {}, time = 8000) => {
  if (AbortSignal.timeout) {
    return fetch(url, { ...options, signal: AbortSignal.timeout(time) });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), time);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

function getTimestamp(val) {
  if (!val) return 0;
  const ms = val instanceof Date ? val.getTime() : Date.parse(val);
  return Number.isFinite(ms) ? ms : 0;
}

function buildFallbackData(key) {
  const [, , company = "google", timeframe = "all"] = key.split(":");
  return {
    company,
    timeframe,
    totalProblems: 1,
    diffBreakdown: { Easy: 1, Medium: 0, Hard: 0 },
    topics: [{ topic: "Mock Topic", count: 1 }],
    problems: [
      {
        id: 1,
        url: "https://leetcode.com/problems/two-sum/",
        title: "Two Sum (Mocked due to network block)",
        difficulty: "Easy",
        acceptance: 50.0,
        frequency: 100.0,
        tags: ["Mock Topic"],
        slug: "two-sum",
      },
    ],
    source: "Mock Data (Network Error)",
    fetchedAt: new Date().toISOString(),
  };
}

async function refreshAndStore(key, fn) {
  if (inFlight.has(key)) return inFlight.get(key);

  const task = (async () => {
    const data = await fn();
    const now = Date.now();
    memCache.set(key, { d: data, t: now });

    // Non-blocking DB write so the HTTP response isn't delayed
    PlatformCache.collection
      .findOneAndUpdate(
        { key },
        { $set: { data, fetchedAt: new Date(now) } },
        { upsert: true },
      )
      .catch((err) =>
        console.warn(`DB cache write failed for ${key}:`, err.message),
      );

    return data;
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, task);
  return task;
}

async function getCached(
  key,
  fn,
  memTTL = 60 * 60 * 1000,
  dbTTL = 24 * 60 * 60 * 1000,
) {
  const now = Date.now();

  // 1. Fast memory cache
  const mem = memCache.get(key);
  if (mem && now - mem.t < memTTL) return mem.d;

  // 2. Safe DB cache read
  let db = null;
  try {
    db = await PlatformCache.findOne({ key }).lean();
  } catch (err) {
    console.warn(`DB cache read failed for ${key}:`, err.message);
  }

  if (db?.data) {
    const fetchedMs = getTimestamp(db.fetchedAt);
    memCache.set(key, { d: db.data, t: fetchedMs || now });

    if (now - fetchedMs < dbTTL) {
      return db.data;
    }

    // Stale-While-Revalidate: return stale data instantly, refresh in background
    refreshAndStore(key, fn).catch((err) =>
      console.warn(`Background refresh failed for ${key}:`, err.message),
    );
    return db.data;
  }

  // 3. Cold cache: fetch now (deduplicated)
  try {
    return await refreshAndStore(key, fn);
  } catch (err) {
    console.warn(
      `Total failure for ${key}: ${err.message}. Returning fallback.`,
    );
    return buildFallbackData(key);
  }
}

const COMPANY_MAP = {
  google: { s: "google", l: "Google" },
  amazon: { s: "amazon", l: "Amazon" },
  microsoft: { s: "microsoft", l: "Microsoft" },
  meta: { s: "meta", l: "Meta" },
  apple: { s: "apple", l: "Apple" },
  uber: { s: "uber", l: "Uber" },
  linkedin: { s: "linkedin", l: "LinkedIn" },
  adobe: { s: "adobe", l: "Adobe" },
  atlassian: { s: "atlassian", l: null },
  "goldman-sachs": { s: "goldman-sachs", l: null },
  "jp-morgan": { s: "jp-morgan", l: null },
  oracle: { s: "oracle", l: null },
  samsung: { s: "samsung", l: null },
  flipkart: { s: "flipkart", l: null },
  walmart: { s: "walmart", l: null },
  tcs: { s: "tcs", l: null },
  ibm: { s: "ibm", l: null },
  visa: { s: "visa", l: null },
  nike: { s: "nike", l: null },
};

const TF_MAP = {
  "30d": { s: "thirty-days.csv", l: "1. Thirty Days.csv" },
  "3m": { s: "three-months.csv", l: "2. Three Months.csv" },
  "6m": { s: "six-months.csv", l: "3. Six Months.csv" },
  "6m+": { s: "more-than-six-months.csv", l: "4. More Than Six Months.csv" },
  all: { s: "all.csv", l: "5. All.csv" },
};

function parseSnehaCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const problems = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split(",");
    if (cols.length < 6) continue;

    const id = parseInt(cols[0], 10);
    if (Number.isNaN(id)) continue; // Skips the CSV header row

    // Handle titles that may contain commas and strip surrounding double-quotes
    const url = cols[1].trim();
    const frequency = parseFloat(cols[cols.length - 1]) || 0;
    const acceptance = parseFloat(cols[cols.length - 2]) || 0;
    const difficulty = cols[cols.length - 3].trim();
    const title = cols
      .slice(2, cols.length - 3)
      .join(",")
      .replace(/^"|"$/g, "")
      .trim();

    problems.push({
      id,
      url,
      title,
      difficulty,
      acceptance,
      frequency,
      tags: [],
      slug: url.split("/problems/")[1]?.replace(/\/$/, "") ?? "",
    });
  }

  return problems.sort((a, b) => b.frequency - a.frequency);
}

function parseLiquidTags(text) {
  const tagMap = Object.create(null);
  for (const line of text.trim().split(/\r?\n/)) {
    const m = line.match(
      /^(?:EASY|MEDIUM|HARD),(.+?),[\d.]+,[\d.]+,https:\/\/[^,]+,(?:"([^"]*)"|(.*))$/i,
    );
    if (!m) continue;
    const title = m[1].trim().toLowerCase();
    tagMap[title] = (m[2] ?? m[3] ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return tagMap;
}

export async function getCompanyProblems(company, timeframe = "all") {
  const normalizedCompany = String(company || "")
    .trim()
    .toLowerCase();
  const cmp = COMPANY_MAP[normalizedCompany];
  if (!cmp) throw new Error(`Company "${company}" not supported`);

  const normalizedTf = TF_MAP[timeframe] ? timeframe : "all";
  const tf = TF_MAP[normalizedTf];
  // Bumped cache key to problems:v2 so previously cached unstripped titles refresh cleanly
  const cacheKey = `problems:v2:${normalizedCompany}:${normalizedTf}`;

  return getCached(cacheKey, async () => {
    const snehaUrl = `${SNEHA}/${cmp.s}/${tf.s}`;
    const liqUrl = cmp.l ? encodeURI(`${LIQUID}/${cmp.l}/${tf.l}`) : null;

    // Fetch both CSVs in parallel
    const [snehaResult, liqResult] = await Promise.allSettled([
      fetchWithTimeout(snehaUrl, {}, 8000).then(async (res) => {
        if (!res.ok) throw new Error(`Sneha HTTP ${res.status}`);
        return res.text();
      }),
      liqUrl
        ? fetchWithTimeout(liqUrl, {}, 5000).then((res) =>
            res.ok ? res.text() : null,
          )
        : Promise.resolve(null),
    ]);

    if (snehaResult.status === "rejected") {
      throw new Error(
        `No data for ${normalizedCompany}/${normalizedTf}: ${snehaResult.reason?.message}`,
      );
    }

    const problems = parseSnehaCsv(snehaResult.value);

    if (liqResult.status === "fulfilled" && liqResult.value) {
      const tagMap = parseLiquidTags(liqResult.value);
      for (const p of problems) {
        p.tags = tagMap[p.title.toLowerCase()] ?? [];
      }
    }

    const topicCounts = Object.create(null);
    const diff = { Easy: 0, Medium: 0, Hard: 0 };

    for (const p of problems) {
      const topic = p.tags[0] ?? "General";
      topicCounts[topic] = (topicCounts[topic] || 0) + 1;
      if (diff[p.difficulty] !== undefined) diff[p.difficulty]++;
    }

    const topics = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([topic, count]) => ({ topic, count }));

    return {
      company: normalizedCompany,
      timeframe: normalizedTf,
      totalProblems: problems.length,
      diffBreakdown: diff,
      topics,
      problems,
      source:
        "snehasishroy/leetcode-companywise-interview-questions (May 2026)",
      fetchedAt: new Date().toISOString(),
    };
  });
}

export const SUPPORTED_COMPANIES = Object.keys(COMPANY_MAP);
export const SUPPORTED_TIMEFRAMES = Object.keys(TF_MAP);
