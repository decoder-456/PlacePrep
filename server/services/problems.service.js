import PlatformCache from "../models/PlatformCache.js";

const SNEHA  = "https://cdn.jsdelivr.net/gh/snehasishroy/leetcode-companywise-interview-questions@master";
const LIQUID = "https://cdn.jsdelivr.net/gh/liquidslr/leetcode-company-wise-problems@main";

const memCache = new Map();

const fetchWithTimeout = async (url, options = {}, time = 8000) => {
  const signal = AbortSignal.timeout ? AbortSignal.timeout(time) : (() => {
    const c = new AbortController();
    setTimeout(() => c.abort(), time);
    return c.signal;
  })();
  return await fetch(url, { ...options, signal });
};

async function getCached(key, fn, memTTL = 60*60*1000, dbTTL = 24*60*60*1000) {
  const mem = memCache.get(key);
  if (mem && Date.now() - mem.t < memTTL) return mem.d;
  
  // Use .lean() to bypass expensive Mongoose casting for large Mixed data
  const db = await PlatformCache.findOne({ key }).lean();
  if (db && Date.now() - db.fetchedAt.getTime() < dbTTL) {
    memCache.set(key, { d: db.data, t: db.fetchedAt.getTime() });
    return db.data;
  }
  
  try {
    const data = await fn();
    
    // Use .collection.findOneAndUpdate to bypass massive Mixed schema validation overhead
    await PlatformCache.collection.findOneAndUpdate(
      { key },
      { $set: { data, fetchedAt: new Date() } },
      { upsert: true }
    );
    
    memCache.set(key, { d: data, t: Date.now() });
    return data;
  } catch (err) {
    if (db) {
      console.warn(`Fetch failed for ${key}, using stale data. Error: ${err.message}`);
      return db.data;
    }
    console.warn(`Total failure for ${key}. Returning fallback mock data.`);
    // Fallback mock data so the app doesn't crash if github/jsdelivr is completely blocked
    return {
      company: key.split(':')[1] || 'google',
      timeframe: key.split(':')[2] || 'all',
      totalProblems: 1,
      diffBreakdown: { Easy: 1, Medium: 0, Hard: 0 },
      topics: [{ topic: 'Mock Topic', count: 1 }],
      problems: [{
        id: 1,
        url: 'https://leetcode.com/problems/two-sum/',
        title: 'Two Sum (Mocked due to network block)',
        difficulty: 'Easy',
        acceptance: 50.0,
        frequency: 100.0,
        tags: ['Mock Topic'],
        slug: 'two-sum'
      }],
      byTopic: { 'Mock Topic': [] },
      source: "Mock Data (Network Error)",
      fetchedAt: new Date().toISOString(),
    };
  }
}

// Map user-facing company name → folder names in each repo
const COMPANY_MAP = {
  google:        { s: "google",        l: "Google"    },
  amazon:        { s: "amazon",        l: "Amazon"    },
  microsoft:     { s: "microsoft",     l: "Microsoft" },
  meta:          { s: "meta",          l: "Meta"      },
  apple:         { s: "apple",         l: "Apple"     },
  uber:          { s: "uber",          l: "Uber"      },
  linkedin:      { s: "linkedin",      l: "LinkedIn"  },
  adobe:         { s: "adobe",         l: "Adobe"     },
  atlassian:     { s: "atlassian",     l: null        },
  "goldman-sachs": { s: "goldman-sachs", l: null      },
  "jp-morgan":   { s: "jp-morgan",     l: null        },
  oracle:        { s: "oracle",        l: null        },
  samsung:       { s: "samsung",       l: null        },
  flipkart:      { s: "flipkart",      l: null        },
  walmart:       { s: "walmart",       l: null        },
  tcs:           { s: "tcs",           l: null        },
  ibm:           { s: "ibm",           l: null        },
  visa:          { s: "visa",          l: null        },
  nike:          { s: "nike",          l: null        },
};

// Map frontend timeframe key → filenames in each repo
const TF_MAP = {
  "30d":  { s: "thirty-days.csv",             l: "1. Thirty Days.csv"             },
  "3m":   { s: "three-months.csv",            l: "2. Three Months.csv"            },
  "6m":   { s: "six-months.csv",              l: "3. Six Months.csv"              },
  "6m+":  { s: "more-than-six-months.csv",    l: "4. More Than Six Months.csv"    },
  "all":  { s: "all.csv",                     l: "5. All.csv"                     },
};

function parseSnehaCsv(text) {
  // cols: ID, URL, Title, Difficulty, Acceptance%, Frequency%
  return text.trim().split("\n")
    .filter(l => l.trim())
    .map(line => {
      const cols = line.split(",");
      if (cols.length < 6) return null;
      const [id, url, title, difficulty, acceptance, frequency] = cols;
      return {
        id:         parseInt(id)               || 0,
        url:        url.trim(),
        title:      title.trim(),
        difficulty: difficulty.trim(),          // "Easy" | "Medium" | "Hard"
        acceptance: parseFloat(acceptance)      || 0,
        frequency:  parseFloat(frequency)       || 0,
        tags:       [],                         // filled from liquidslr
        slug:       url.trim().split("/problems/")[1]?.replace(/\/$/, "") ?? "",
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.frequency - a.frequency);  // highest frequency first
}

function parseLiquidTags(text) {
  // cols: Difficulty, Title, Freq%, AcceptRate, URL, "Tags"
  // Tags cell is a quoted string like "Array, Hash Table, String"
  const tagMap = {};
  for (const line of text.trim().split("\n")) {
    // Match the quoted tags at the end (last quoted field)
    const m = line.match(/^(?:EASY|MEDIUM|HARD),(.+?),[\d.]+,[\d.]+,https:\/\/[^,]+,(?:"([^"]*)"|(.*))$/i);
    if (!m) continue;
    const title = m[1].trim().toLowerCase();
    const tags  = (m[2] ?? m[3] ?? "").split(",").map(t => t.trim()).filter(Boolean);
    tagMap[title] = tags;
  }
  return tagMap;
}

export async function getCompanyProblems(company, timeframe = "all") {
  const cmp = COMPANY_MAP[company.toLowerCase()];
  if (!cmp) throw new Error(`Company "${company}" not supported`);

  const tf = TF_MAP[timeframe] ?? TF_MAP.all;

  return getCached(`problems:${company}:${timeframe}`, async () => {
    console.log(`[Trace] 1. Fetching snehasishroy...`);
    let t = Date.now();
    // 1. Fetch from snehasishroy (required)
    const snehaUrl = `${SNEHA}/${cmp.s}/${tf.s}`;
    const snehaRes = await fetchWithTimeout(snehaUrl);
    if (!snehaRes.ok) throw new Error(`No data for ${company}/${timeframe}`);
    console.log(`[Trace] 1.1 fetchWithTimeout done in ${Date.now() - t}ms`);
    
    t = Date.now();
    const snehaText = await snehaRes.text();
    console.log(`[Trace] 1.2 snehaRes.text() done in ${Date.now() - t}ms (length: ${snehaText.length})`);
    
    t = Date.now();
    let problems = parseSnehaCsv(snehaText);
    console.log(`[Trace] 1.3 parseSnehaCsv done in ${Date.now() - t}ms`);

    // 2. Fetch tags from liquidslr (optional — skip on failure)
    if (cmp.l) {
      try {
        console.log(`[Trace] 2. Fetching liquidslr...`);
        t = Date.now();
        const liqUrl = encodeURI(`${LIQUID}/${cmp.l}/${tf.l}`);
        const liqRes = await fetchWithTimeout(liqUrl, {}, 5000);
        console.log(`[Trace] 2.1 fetchWithTimeout liqRes done in ${Date.now() - t}ms`);
        
        if (liqRes.ok) {
          t = Date.now();
          const liqText = await liqRes.text();
          console.log(`[Trace] 2.2 liqRes.text() done in ${Date.now() - t}ms`);
          
          t = Date.now();
          const tagMap = parseLiquidTags(liqText);
          console.log(`[Trace] 2.3 parseLiquidTags done in ${Date.now() - t}ms`);
          
          t = Date.now();
          problems = problems.map(p => ({
            ...p,
            tags: tagMap[p.title.toLowerCase()] ?? [],
          }));
          console.log(`[Trace] 2.4 mapping tags done in ${Date.now() - t}ms`);
        }
      } catch (e) { console.log(`[Trace] liquidslr fetch failed:`, e.message); }
    }

    console.log(`[Trace] 3. Building topic counts...`);
    t = Date.now();
    // 3. Calculate topic counts directly (primary tag = first tag)
    const topicCounts = {};
    for (const p of problems) {
      const topic = p.tags[0] ?? "General";
      topicCounts[topic] = (topicCounts[topic] || 0) + 1;
    }
    console.log(`[Trace] 3. done in ${Date.now() - t}ms`);

    console.log(`[Trace] 4. Building final objects...`);
    t = Date.now();
    // 4. Difficulty breakdown
    const diff = { Easy: 0, Medium: 0, Hard: 0 };
    for (const p of problems)
      if (diff[p.difficulty] !== undefined) diff[p.difficulty]++;

    // 5. All unique topics sorted by count desc
    const topics = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([topic, count]) => ({ topic, count }));
    
    console.log(`[Trace] 4. done in ${Date.now() - t}ms`);

    return {
      company, timeframe,
      totalProblems: problems.length,
      diffBreakdown: diff,
      topics,
      problems,   // full list, frequency-sorted
      source:     "snehasishroy/leetcode-companywise-interview-questions (May 2026)",
      fetchedAt:  new Date().toISOString(),
    };
  });
}

export const SUPPORTED_COMPANIES = Object.keys(COMPANY_MAP);
export const SUPPORTED_TIMEFRAMES = Object.keys(TF_MAP);
