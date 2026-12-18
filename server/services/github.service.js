import fetch from "node-fetch";
import PlatformCache from "../models/PlatformCache.js";

const memCache = new Map();
const MEM_TTL = 30 * 60 * 1000;
const DB_TTL = 6 * 60 * 60 * 1000;

function cleanUsername(raw) {
  if (!raw) return "";
  return String(raw)
    .trim()
    .replace(/^@/, "")
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\/+$/, "");
}

async function getCached(key, fn, forceRefresh = false) {
  if (!forceRefresh) {
    const mem = memCache.get(key);
    if (mem && Date.now() - mem.t < MEM_TTL) return mem.d;

    const db = await PlatformCache.findOne({ key }).lean();
    if (db && Date.now() - new Date(db.fetchedAt).getTime() < DB_TTL) {
      memCache.set(key, { d: db.data, t: new Date(db.fetchedAt).getTime() });
      return db.data;
    }
  }

  const data = await fn();
  await PlatformCache.findOneAndUpdate(
    { key },
    { $set: { data, fetchedAt: new Date() } },
    { upsert: true },
  );
  memCache.set(key, { d: data, t: Date.now() });
  return data;
}

const GH_QUERY = `
query($u: String!) {
  user(login: $u) {
    name login avatarUrl bio
    followers { totalCount }
    following { totalCount }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: STARGAZERS, direction: DESC }
    ) {
      totalCount
      nodes {
        name stargazerCount forkCount isPrivate
        primaryLanguage { name color }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays { date contributionCount }
        }
      }
    }
  }
}`;

export async function getGitHubData(rawUsername, options = {}) {
  const username = cleanUsername(rawUsername);
  if (!username) throw new Error("GitHub username is required");

  return getCached(
    `gh:v2:${username.toLowerCase()}`,
    async () => {
      const token = process.env.GITHUB_TOKEN;
      if (!token) {
        throw new Error(
          "GITHUB_TOKEN missing in .env — generate a personal access token at github.com/settings/tokens",
        );
      }

      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "PlacePrep/1.0",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify({ query: GH_QUERY, variables: { u: username } }),
      });

      if (res.status === 401) {
        throw new Error(
          "GitHub token invalid or expired. Regenerate at github.com/settings/tokens",
        );
      }
      if (!res.ok) throw new Error(`GitHub GraphQL ${res.status}`);

      const { data, errors } = await res.json();
      if (errors?.length) throw new Error(errors[0].message);
      if (!data?.user) throw new Error(`GitHub user "${username}" not found`);

      return buildGHPayload(data.user);
    },
    Boolean(options.forceRefresh),
  );
}

export const fetchGitHubStats = getGitHubData;

function buildGHPayload(user) {
  const heatmap = {};
  const contributionCalendar = [];

  for (const week of user.contributionsCollection.contributionCalendar.weeks) {
    for (const day of week.contributionDays) {
      contributionCalendar.push({
        date: day.date,
        count: day.contributionCount,
      });
      if (day.contributionCount > 0) {
        heatmap[day.date] = day.contributionCount;
      }
    }
  }

  // Build complete date range for streak accuracy
  const allDates = [];
  if (Object.keys(heatmap).length > 0) {
    const sortedKeys = Object.keys(heatmap).sort();
    const start = new Date(sortedKeys[0]);
    const end = new Date();
    for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      allDates.push(d.toISOString().split("T")[0]);
    }
  }

  const today = new Date().toISOString().split("T")[0];
  let curStreak = 0;
  for (let i = allDates.length - 1; i >= 0; i--) {
    const d = allDates[i];
    const count = heatmap[d] ?? 0;
    if (d === today && count === 0) continue;
    if (count > 0) curStreak++;
    else break;
  }

  let lonStreak = 0;
  let tmp = 0;
  for (const d of allDates) {
    if ((heatmap[d] ?? 0) > 0) {
      tmp++;
      lonStreak = Math.max(lonStreak, tmp);
    } else {
      tmp = 0;
    }
  }

  const langMap = {};
  for (const repo of user.repositories.nodes) {
    if (repo.primaryLanguage?.name) {
      langMap[repo.primaryLanguage.name] =
        (langMap[repo.primaryLanguage.name] || 0) + 1;
    }
  }

  // Plain object required by CpStats Mongoose Map<String, Number>
  const languages = Object.fromEntries(
    Object.entries(langMap).sort((a, b) => b[1] - a[1]),
  );

  const totalStars = user.repositories.nodes.reduce(
    (s, r) => s + r.stargazerCount,
    0,
  );

  return {
    username: user.login,
    totalContributions:
      user.contributionsCollection.contributionCalendar.totalContributions,
    currentStreak: curStreak,
    longestStreak: lonStreak,
    publicRepos: user.repositories.totalCount,
    totalStars,
    languages,
    contributionCalendar,
    heatmap,
  };
}
