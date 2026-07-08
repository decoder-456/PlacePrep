import fetch from "node-fetch";
import PlatformCache from "../models/PlatformCache.js";

const memCache = new Map();
const MEM_TTL  = 30 * 60 * 1000;
const DB_TTL   =  6 * 60 * 60 * 1000;

async function getCached(key, fn) {
  const mem = memCache.get(key);
  if (mem && Date.now() - mem.t < MEM_TTL) return mem.d;
  const db = await PlatformCache.findOne({ key });
  if (db && Date.now() - db.fetchedAt.getTime() < DB_TTL) {
    memCache.set(key, { d: db.data, t: db.fetchedAt.getTime() });
    return db.data;
  }
  const data = await fn();
  await PlatformCache.findOneAndUpdate(
    { key }, { data, fetchedAt: new Date() }, { upsert: true }
  );
  memCache.set(key, { d: data, t: Date.now() });
  return data;
}

const GH_QUERY = `
query($u: String!) {
  user(login: $u) {
    name login avatarUrl bio
    followers { totalCount }
    following  { totalCount }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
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

export async function getGitHubData(username) {
  return getCached(`gh:${username}`, async () => {
    const token = process.env.GITHUB_TOKEN;
    if (!token) throw new Error(
      "GITHUB_TOKEN missing. Add it to .env — generate at github.com/settings/tokens/new (no scopes needed)"
    );

    const res = await fetch("https://api.github.com/graphql", {
      method:  "POST",
      headers: {
        "Authorization":      `Bearer ${token}`,
        "Content-Type":       "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({ query: GH_QUERY, variables: { u: username } }),
    });

    if (res.status === 401) throw new Error(
      "GitHub token invalid or expired. Regenerate at github.com/settings/tokens"
    );
    if (!res.ok) throw new Error(`GitHub GraphQL ${res.status}`);

    const { data, errors } = await res.json();
    if (errors?.length) throw new Error(errors[0].message);
    if (!data?.user)    throw new Error(`GitHub user "${username}" not found`);

    return buildGHPayload(data.user);
  });
}

export const fetchGitHubStats = getGitHubData;

function buildGHPayload(user) {
  // 1. Flatten contribution calendar → heatmap
  const heatmap = {};
  for (const week of user.contributionsCollection.contributionCalendar.weeks)
    for (const day of week.contributionDays)
      if (day.contributionCount > 0)
        heatmap[day.date] = day.contributionCount;

  // 2. Build complete date range to find streaks accurately
  const allDates = [];
  if (Object.keys(heatmap).length > 0) {
    const sortedKeys = Object.keys(heatmap).sort();
    const start = new Date(sortedKeys[0]);
    const end   = new Date();                     // today
    for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1))
      allDates.push(d.toISOString().split("T")[0]);
  }

  // 3. Current streak (walk backwards from today)
  let curStreak = 0;
  for (let i = allDates.length - 1; i >= 0; i--) {
    const d     = allDates[i];
    const count = heatmap[d] ?? 0;
    const today = new Date().toISOString().split("T")[0];
    if (d === today && count === 0) continue;  // today not yet contributed — don't break
    if (count > 0)  curStreak++;
    else            break;
  }

  // 4. Longest streak
  let lonStreak = 0, tmp = 0;
  for (const d of allDates) {
    if ((heatmap[d] ?? 0) > 0) { tmp++; lonStreak = Math.max(lonStreak, tmp); }
    else tmp = 0;
  }

  // 5. Language frequency
  const langMap = {};
  for (const repo of user.repositories.nodes)
    if (repo.primaryLanguage)
      langMap[repo.primaryLanguage.name] = (langMap[repo.primaryLanguage.name] || 0) + 1;

  const totalStars = user.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0);
  const cc         = user.contributionsCollection;

  return {
    username:           user.login,
    name:               user.name,
    avatar:             user.avatarUrl,
    bio:                user.bio,
    followers:          user.followers.totalCount,
    following:          user.following.totalCount,
    totalRepos:         user.repositories.totalCount,
    totalStars,
    totalCommits:       cc.totalCommitContributions,
    totalPRs:           cc.totalPullRequestContributions,
    totalIssues:        cc.totalIssueContributions,
    totalContributions: cc.contributionCalendar.totalContributions,
    currentStreak:      curStreak,
    longestStreak:      lonStreak,
    heatmap,            // { "YYYY-MM-DD": count } — only non-zero dates
    languages:          Object.entries(langMap).sort((a, b) => b[1] - a[1]),
    topRepos:           user.repositories.nodes
                          .filter(r => !r.isPrivate)
                          .slice(0, 6)
                          .map(r => ({
                            name:     r.name,
                            stars:    r.stargazerCount,
                            forks:    r.forkCount,
                            language: r.primaryLanguage?.name,
                            color:    r.primaryLanguage?.color,
                          })),
    lastSyncedAt: new Date().toISOString(),
  };
}
