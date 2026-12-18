import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import cpApi from "../api/cpApi";
import HeatmapCalendar from "../components/HeatmapCalendar";
import { getRatingTier } from "../components/ui";

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
function buildHeatmapData(cpStats) {
  if (!cpStats) return {};
  const merged = {};

  const addCalendar = (rawCalendar, platform) => {
    if (!rawCalendar) return;
    let calendar = rawCalendar;
    if (typeof calendar === "string") {
      try {
        calendar = JSON.parse(calendar);
      } catch {
        calendar = {};
      }
    }
    const entries =
      calendar instanceof Map
        ? [...calendar.entries()]
        : Object.entries(calendar);

    entries.forEach(([dateOrTs, rawCount]) => {
      const count = Number(rawCount) || 0;
      if (count <= 0) return;

      let key = String(dateOrTs).trim();
      if (/^\d{9,10}$/.test(key)) {
        key = new Date(Number(key) * 1000).toISOString().slice(0, 10);
      } else if (/^\d{13}$/.test(key)) {
        key = new Date(Number(key)).toISOString().slice(0, 10);
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;

      if (!merged[key]) merged[key] = {};
      merged[key][platform] = (merged[key][platform] || 0) + count;
    });
  };

  addCalendar(cpStats.leetcode?.submissionCalendar, "leetcode");
  addCalendar(cpStats.codeforces?.submissionCalendar, "codeforces");

  let ghCalendar = cpStats.github?.contributionCalendar;
  if (typeof ghCalendar === "string") {
    try {
      ghCalendar = JSON.parse(ghCalendar);
    } catch {
      ghCalendar = [];
    }
  }
  if (Array.isArray(ghCalendar)) {
    addCalendar(
      ghCalendar.reduce((acc, d) => {
        if (d?.date) acc[d.date] = d.count;
        return acc;
      }, {}),
      "github",
    );
  }

  let cfHistory = cpStats.codeforces?.ratingHistory;
  if (typeof cfHistory === "string") {
    try {
      cfHistory = JSON.parse(cfHistory);
    } catch {
      cfHistory = [];
    }
  }
  if (Array.isArray(cfHistory)) {
    cfHistory.forEach((entry) => {
      if (entry?.date) {
        const key = new Date(entry.date).toISOString().slice(0, 10);
        if (!merged[key]) merged[key] = {};
        if (!merged[key].codeforces) merged[key].codeforces = 1;
      }
    });
  }

  // Fallback to aggregated.dailyActivity if individual platform maps are empty
  if (Object.keys(merged).length === 0 && cpStats.aggregated?.dailyActivity) {
    addCalendar(cpStats.aggregated.dailyActivity, "leetcode");
  }

  return merged;
}

function calculateBestStreak(heatmapData) {
  const dates = Object.keys(heatmapData).sort();
  if (dates.length === 0) return 0;

  let best = 0;
  let current = 0;
  let prevDate = null;

  for (const date of dates) {
    if (!prevDate) {
      current = 1;
    } else {
      const d1 = new Date(prevDate);
      const d2 = new Date(date);
      const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
      current = diffDays === 1 ? current + 1 : 1;
    }
    best = Math.max(best, current);
    prevDate = date;
  }
  return best;
}

function KpiCard({
  label,
  value,
  subtext,
  badge,
  accentBorder = "border-t-indigo-500",
  delay = 0,
}) {
  return (
    <div
      style={{ animationDelay: `${delay}ms` }}
      className={`bg-white rounded-2xl border border-slate-200/90 border-t-2 ${accentBorder} p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 animate-slide-up flex flex-col justify-between`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </span>
        {badge}
      </div>

      <div className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-3 tabular-nums">
        {value}
      </div>

      {subtext && (
        <p className="text-xs font-medium text-slate-500 mt-2 truncate">
          {subtext}
        </p>
      )}
    </div>
  );
}

function ContestRow({ platform, title, timeLabel, url, isToday }) {
  const isLC = platform === "LeetCode";
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 border-b border-slate-100 last:border-0 group">
      <div className="flex items-center gap-3.5 min-w-0">
        <span
          className={`w-10 h-10 rounded-xl font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
            isLC
              ? "bg-amber-50 text-amber-700 border-amber-200/80"
              : "bg-blue-50 text-blue-700 border-blue-200/80"
          }`}
        >
          {isLC ? "LC" : "CF"}
        </span>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
            {title}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span
              className={`inline-block px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold ${
                isToday
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {timeLabel}
            </span>
            <span className="text-xs text-slate-400">{platform}</span>
          </div>
        </div>
      </div>

      <a
        href={url || "#"}
        target="_blank"
        rel="noreferrer"
        className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-indigo-600 border border-slate-200 hover:border-indigo-600 text-slate-700 hover:text-white text-xs font-semibold transition-all shrink-0"
      >
        Register ↗
      </a>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuthStore();

  const { data: cpStats, isLoading } = useQuery({
    queryKey: ["cpStats", "me"],
    queryFn: () => cpApi.getMyStats().then((r) => r.data.data),
  });

  const heatmapData = useMemo(() => buildHeatmapData(cpStats), [cpStats]);
  const bestStreak = useMemo(
    () => calculateBestStreak(heatmapData),
    [heatmapData],
  );
  const activeDaysCount = useMemo(
    () => Object.keys(heatmapData).length,
    [heatmapData],
  );

  const totalProblems = cpStats?.aggregated?.totalProblems ?? 0;
  const currentStreak = cpStats?.aggregated?.overallStreak ?? 0;
  const totalContests = cpStats?.aggregated?.totalContests ?? 0;
  const lcRating = cpStats?.leetcode?.contestRating ?? 0;
  const lcSolved = cpStats?.leetcode?.totalSolved ?? 0;
  const cfRating = cpStats?.codeforces?.rating ?? 0;
  const cfMaxRating = cpStats?.codeforces?.maxRating ?? 0;

  const lcTier = getRatingTier(lcRating, "lc");
  const cfTier = getRatingTier(cfRating, "cf");

  const nextMilestone = Math.max(30, Math.ceil((currentStreak + 1) / 15) * 15);
  const milestonePct = Math.min(
    100,
    Math.round((currentStreak / nextMilestone) * 100),
  );

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      }),
    [],
  );

  const { data: upcomingContests, isLoading: isLoadingContests } = useQuery({
    queryKey: ["upcomingContestsV2"],
    queryFn: async () => {
      let allContests = [];

      // Codeforces Contests
      try {
        const res = await fetch(
          "https://codeforces.com/api/contest.list?gym=false",
        );
        const data = await res.json();
        if (data.status === "OK") {
          const cfContests = data.result
            .filter((c) => c.phase === "BEFORE")
            .map((c) => {
              const date = new Date(c.startTimeSeconds * 1000);
              const diffDays = Math.ceil(
                (date - new Date()) / (1000 * 60 * 60 * 24),
              );
              return {
                platform: "Codeforces",
                title: c.name,
                timeLabel: diffDays > 0 ? `In ${diffDays}d` : "Today",
                isToday: diffDays <= 0,
                url: `https://codeforces.com/contest/${c.id}`,
                dateTs: c.startTimeSeconds * 1000,
              };
            });
          allContests = [...allContests, ...cfContests];
        }
      } catch {
        // Ignore network failure for individual contest source
      }

      // LeetCode Contests
      try {
        const lcRes = await fetch("https://leetcode.com/graphql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: "{ topTwoContests { title titleSlug startTime duration } }",
          }),
        });
        const lcData = await lcRes.json();
        if (lcData?.data?.topTwoContests) {
          const now = Date.now();
          const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
          const lcContests = lcData.data.topTwoContests
            .filter((c) => {
              const startTimeMs = c.startTime * 1000;
              return startTimeMs > now && startTimeMs < now + oneWeekMs;
            })
            .map((c) => {
              const date = new Date(c.startTime * 1000);
              const diffDays = Math.ceil(
                (date - new Date()) / (1000 * 60 * 60 * 24),
              );
              return {
                platform: "LeetCode",
                title: c.title,
                timeLabel: diffDays > 0 ? `In ${diffDays}d` : "Today",
                isToday: diffDays <= 0,
                url: `https://leetcode.com/contest/${c.titleSlug}`,
                dateTs: c.startTime * 1000,
              };
            });
          allContests = [...allContests, ...lcContests];
        }
      } catch {
        // Ignore network failure for individual contest source
      }

      return allContests.sort((a, b) => a.dateTs - b.dateTs).slice(0, 4);
    },
    staleTime: 1000 * 60 * 60,
  });

  const hasCpData =
    !!cpStats?.leetcode?.totalSolved ||
    !!cpStats?.codeforces?.rating ||
    !!cpStats?.github?.publicRepos;

  const platformRows = [
    {
      name: "LeetCode",
      dot: "bg-amber-500",
      metric: lcSolved ? `${lcSolved} solved` : "Not linked",
      sub: lcRating ? `Rating ${Math.round(lcRating)}` : "Connect handle",
    },
    {
      name: "Codeforces",
      dot: "bg-blue-600",
      metric: cfRating ? `${cfRating} rating` : "Not linked",
      sub: cfMaxRating ? `Peak ${cfMaxRating}` : "Connect handle",
    },
    {
      name: "CodeChef",
      dot: "bg-orange-500",
      metric: cpStats?.codechef?.currentRating
        ? `${cpStats.codechef.currentRating} rating`
        : "Not linked",
      sub: cpStats?.codechef?.stars || "Connect handle",
    },
    {
      name: "GitHub",
      dot: "bg-emerald-600",
      metric:
        cpStats?.github?.publicRepos != null
          ? `${cpStats.github.publicRepos} repos`
          : "Not linked",
      sub:
        cpStats?.github?.totalContributions != null
          ? `${cpStats.github.totalContributions} contributions`
          : "Connect handle",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900 font-sans pb-20">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6 animate-fade-in">
        {/* ── LIGHT WORKSPACE HEADER ── */}
        <header className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {todayFormatted}
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 font-mono text-[11px] font-semibold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {currentStreak}d active streak
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {getTimeGreeting()},{" "}
              <span className="text-indigo-600">
                {user?.name?.split(" ")[0] ?? "there"}
              </span>
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Track daily problem consistency, contest ratings, and upcoming
              rounds in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/contests"
              className="px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-sm font-semibold transition-colors"
            >
              Contests
            </Link>
            <Link
              to="/cp"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-sm font-bold shadow-sm hover:shadow transition-all"
            >
              <span>Full CP Stats</span>
              <span>→</span>
            </Link>
          </div>
        </header>

        {/* ── ONBOARDING CALLOUT (Only shown if no platforms connected yet) ── */}
        {!isLoading && !hasCpData && (
          <div className="bg-indigo-50/80 border border-indigo-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Connect your coding handles to populate your dashboard
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Link LeetCode, Codeforces, CodeChef, or GitHub on the CP
                Analytics page to sync your stats automatically.
              </p>
            </div>
            <Link
              to="/cp"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 text-center"
            >
              Link Handles →
            </Link>
          </div>
        )}

        {/* ── 4-COLUMN KPI TELEMETRY STRIP ── */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Problems Solved"
            value={isLoading ? "—" : totalProblems.toLocaleString()}
            subtext={`${totalContests} rated contests attended`}
            accentBorder="border-t-indigo-600"
            badge={
              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono text-[10px] font-semibold">
                TOTAL
              </span>
            }
            delay={0}
          />

          <KpiCard
            label="Best Streak"
            value={isLoading ? "—" : `${bestStreak}d`}
            subtext={
              currentStreak > 0
                ? `Current run: ${currentStreak} days`
                : "Solve 1 problem today to start"
            }
            accentBorder="border-t-emerald-500"
            badge={
              <span
                className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold ${
                  currentStreak > 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {currentStreak > 0 ? "ACTIVE" : "IDLE"}
              </span>
            }
            delay={60}
          />

          <KpiCard
            label="LeetCode Rating"
            value={isLoading ? "—" : lcRating ? Math.round(lcRating) : "—"}
            subtext={
              lcTier?.label && lcTier.label !== "Unrated"
                ? `${lcTier.label} · ${lcSolved} solved`
                : `${lcSolved} problems solved`
            }
            accentBorder="border-t-amber-500"
            badge={
              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-mono text-[10px] font-semibold">
                LC
              </span>
            }
            delay={120}
          />

          <KpiCard
            label="Codeforces Rating"
            value={isLoading ? "—" : cfRating || "—"}
            subtext={
              cfTier?.label
                ? `${cfTier.label}${cfMaxRating ? ` · Max ${cfMaxRating}` : ""}`
                : "Unrated"
            }
            accentBorder="border-t-blue-600"
            badge={
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-mono text-[10px] font-semibold">
                CF
              </span>
            }
            delay={180}
          />
        </section>

        {/* ── ROW 2: UNIFIED ACTIVITY (8 COLS) + STREAK MOMENTUM (4 COLS) ── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Unified Activity Heatmap */}
          <div className="lg:col-span-8 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Unified Activity
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeDaysCount} active days across LeetCode, Codeforces &
                  GitHub in the last year
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  LC
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600" />
                  CF
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  GH
                </span>
              </div>
            </div>

            {isLoading ? (
              <div className="h-40 bg-slate-100 animate-pulse rounded-xl" />
            ) : (
              <div className="w-full overflow-x-auto pb-1">
                <HeatmapCalendar activityData={heatmapData} />
              </div>
            )}
          </div>

          {/* Light Streak & Milestone Card */}
          <div className="lg:col-span-4 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Daily Momentum
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-mono text-[11px] font-bold">
                  {milestonePct}%
                </span>
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900">
                {currentStreak > 0
                  ? `${currentStreak}-day streak active`
                  : "Start a new streak"}
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Consistent daily practice compounds faster than weekend
                marathons. Solve at least one problem today to advance toward
                your {nextMilestone}-day milestone.
              </p>
            </div>

            <div className="mt-6 space-y-3">
              <div className="flex justify-between items-center font-mono text-xs">
                <span className="text-slate-600 font-semibold">
                  {currentStreak}d logged
                </span>
                <span className="text-slate-400">Goal: {nextMilestone}d</span>
              </div>

              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 rounded-full transition-all duration-700"
                  style={{ width: `${milestonePct}%` }}
                />
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                <span>
                  All-time record:{" "}
                  <strong className="text-slate-800">{bestStreak}d</strong>
                </span>
                <Link
                  to="/cp"
                  className="font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Sync stats →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── ROW 3: UPCOMING CONTESTS (7 COLS) + PLATFORM SNAPSHOT (5 COLS) ── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Upcoming Contests */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Upcoming Contests
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Next scheduled rated rounds across platforms
                </p>
              </div>
              <Link
                to="/contests"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors"
              >
                View All →
              </Link>
            </div>

            {isLoadingContests ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-14 bg-slate-100 rounded-xl" />
                <div className="h-14 bg-slate-100 rounded-xl" />
                <div className="h-14 bg-slate-100 rounded-xl" />
              </div>
            ) : upcomingContests?.length > 0 ? (
              <div>
                {upcomingContests.map((item, i) => (
                  <ContestRow key={i} {...item} />
                ))}
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-slate-400">
                No upcoming contests scheduled right now.
              </div>
            )}
          </div>

          {/* Connected Platforms Snapshot */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Connected Judges
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live profile summary
                  </p>
                </div>
                <Link
                  to="/cp"
                  className="text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
                >
                  Manage
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {platformRows.map((p) => (
                  <div
                    key={p.name}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${p.dot}`} />
                      <span className="text-sm font-semibold text-slate-800">
                        {p.name}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {p.metric}
                      </div>
                      <div className="text-[11px] text-slate-400">{p.sub}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Link
              to="/cp"
              className="mt-4 w-full py-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-center text-xs font-semibold text-slate-700 hover:text-indigo-700 transition-colors"
            >
              Open Full Telemetry & Heatmaps →
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
