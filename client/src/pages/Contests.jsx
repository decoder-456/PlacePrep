import React, { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FaChevronLeft,
  FaChevronRight,
  FaCalendarAlt,
  FaCalendarPlus,
  FaClock,
  FaExternalLinkAlt,
  FaListUl,
  FaTrophy,
} from "react-icons/fa";

// ─── Platform Styling & Metadata ──────────────────────────────────────────────
const PLATFORMS = {
  LeetCode: {
    label: "LeetCode",
    short: "LC",
    pill: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
    dot: "bg-amber-500",
    badge:
      "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  },
  Codeforces: {
    label: "Codeforces",
    short: "CF",
    pill: "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/30",
    dot: "bg-blue-500",
    badge: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
  },
  CodeChef: {
    label: "CodeChef",
    short: "CC",
    pill: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    dot: "bg-emerald-500",
    badge:
      "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  },
  AtCoder: {
    label: "AtCoder",
    short: "AC",
    pill: "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/30",
    dot: "bg-violet-500",
    badge:
      "bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30",
  },
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const BIWEEK_MS = 14 * DAY_MS;

// ─── Date & Calendar Helpers ──────────────────────────────────────────────────
function toLocalDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDuration(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function buildGoogleCalendarUrl(contest) {
  const toGCalIso = (ms) =>
    new Date(ms)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  const start = toGCalIso(contest.dateTs);
  const end = toGCalIso(
    contest.dateTs + (contest.durationSeconds || 5400) * 1000,
  );
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${contest.title} (${contest.platform})`,
    dates: `${start}/${end}`,
    details: `Competitive Programming Contest on ${contest.platform}.\nJoin here: ${contest.url}`,
    location: contest.url,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generates deterministic recurring contests (LeetCode Weekly/Biweekly, CodeChef Starters, AtCoder ABC)
 * overlapping the visible calendar window [rangeStartMs, rangeEndMs].
 */
function generateRecurringContests(rangeStartMs, rangeEndMs) {
  const results = [];

  // Verified UTC anchors
  const schedules = [
    {
      platform: "LeetCode",
      anchorTs: Date.UTC(2024, 11, 29, 2, 30, 0), // Weekly Contest 430 — Sun 02:30 UTC (08:00 IST)
      anchorNum: 430,
      stepMs: WEEK_MS,
      durationSeconds: 90 * 60,
      build: (num, ts) => ({
        id: `lc-weekly-${num}`,
        platform: "LeetCode",
        title: `Weekly Contest ${num}`,
        shortTitle: `Weekly #${num}`,
        url: `https://leetcode.com/contest/weekly-contest-${num}`,
        dateTs: ts,
        durationSeconds: 90 * 60,
        duration: "1h 30m",
        isRecurring: true,
      }),
    },
    {
      platform: "LeetCode",
      anchorTs: Date.UTC(2025, 0, 4, 14, 30, 0), // Biweekly Contest 147 — Sat 14:30 UTC (20:00 IST)
      anchorNum: 147,
      stepMs: BIWEEK_MS,
      durationSeconds: 90 * 60,
      build: (num, ts) => ({
        id: `lc-biweekly-${num}`,
        platform: "LeetCode",
        title: `Biweekly Contest ${num}`,
        shortTitle: `Biweekly #${num}`,
        url: `https://leetcode.com/contest/biweekly-contest-${num}`,
        dateTs: ts,
        durationSeconds: 90 * 60,
        duration: "1h 30m",
        isRecurring: true,
      }),
    },
    {
      platform: "CodeChef",
      anchorTs: Date.UTC(2025, 0, 1, 14, 30, 0), // Starters 167 — Wed 14:30 UTC (20:00 IST)
      anchorNum: 167,
      stepMs: WEEK_MS,
      durationSeconds: 120 * 60,
      build: (num, ts) => ({
        id: `cc-starters-${num}`,
        platform: "CodeChef",
        title: `CodeChef Starters ${num}`,
        shortTitle: `Starters #${num}`,
        url: `https://www.codechef.com/START${num}`,
        dateTs: ts,
        durationSeconds: 120 * 60,
        duration: "2h",
        isRecurring: true,
      }),
    },
    {
      platform: "AtCoder",
      anchorTs: Date.UTC(2025, 0, 4, 12, 0, 0), // ABC 387 — Sat 12:00 UTC (17:30 IST)
      anchorNum: 387,
      stepMs: WEEK_MS,
      durationSeconds: 100 * 60,
      build: (num, ts) => ({
        id: `ac-abc-${num}`,
        platform: "AtCoder",
        title: `AtCoder Beginner Contest ${num}`,
        shortTitle: `ABC ${num}`,
        url: `https://atcoder.jp/contests/abc${num}`,
        dateTs: ts,
        durationSeconds: 100 * 60,
        duration: "1h 40m",
        isRecurring: true,
      }),
    },
  ];

  for (const sched of schedules) {
    const firstIndex = Math.floor(
      (rangeStartMs - sched.anchorTs) / sched.stepMs,
    );
    const lastIndex = Math.ceil((rangeEndMs - sched.anchorTs) / sched.stepMs);

    for (let idx = firstIndex; idx <= lastIndex; idx++) {
      const ts = sched.anchorTs + idx * sched.stepMs;
      if (ts >= rangeStartMs && ts <= rangeEndMs) {
        results.push(sched.build(sched.anchorNum + idx, ts));
      }
    }
  }

  return results;
}

// ─── Live Countdown Hook ──────────────────────────────────────────────────────
function useCountdown(targetTs) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!targetTs) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [targetTs]);

  if (!targetTs) return null;
  const diff = Math.max(0, targetTs - now);
  const days = Math.floor(diff / DAY_MS);
  const hours = Math.floor((diff % DAY_MS) / (60 * 60 * 1000));
  const mins = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
  const secs = Math.floor((diff % (60 * 1000)) / 1000);
  return { diff, days, hours, mins, secs };
}

// ─── Contest Detail Card (Right Sidebar & List View) ──────────────────────────
function ContestDetailCard({ contest, nowTs }) {
  const meta = PLATFORMS[contest.platform] || PLATFORMS.Codeforces;
  const startDate = new Date(contest.dateTs);
  const endTs = contest.dateTs + (contest.durationSeconds || 5400) * 1000;

  const isLive = nowTs >= contest.dateTs && nowTs <= endTs;
  const isPast = nowTs > endTs;

  const timeStr = startDate.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateStr = startDate.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div
      className={`p-4 rounded-2xl border transition-all ${
        isPast
          ? "bg-slate-50/60 dark:bg-zinc-900/40 border-slate-200/70 dark:border-zinc-800/70 opacity-75"
          : "bg-white dark:bg-[#111114] border-slate-200 dark:border-zinc-800 hover:border-indigo-400/70 shadow-xs"
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${meta.badge}`}
          >
            {contest.platform}
          </span>
          {isLive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              LIVE NOW
            </span>
          )}
          {isPast && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-200/70 dark:bg-zinc-800 text-slate-500">
              Ended
            </span>
          )}
        </div>

        <span className="text-[11px] font-mono text-slate-400 shrink-0">
          {contest.duration}
        </span>
      </div>

      <h4 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mt-2 leading-snug">
        {contest.title}
      </h4>

      <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-zinc-400 mt-1.5">
        <FaClock className="w-3 h-3 text-slate-400 shrink-0" />
        <span>
          {dateStr} · {timeStr}
        </span>
      </div>

      <div className="flex items-center gap-2 mt-3.5 pt-3 border-t border-slate-100 dark:border-zinc-800/80">
        <a
          href={contest.url}
          target="_blank"
          rel="noreferrer"
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
        >
          <span>
            {isPast ? "View Contest" : isLive ? "Enter Contest" : "Register"}
          </span>
          <FaExternalLinkAlt className="w-2.5 h-2.5" />
        </a>

        {!isPast && (
          <a
            href={buildGoogleCalendarUrl(contest)}
            target="_blank"
            rel="noreferrer"
            title="Add reminder to Google Calendar"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <FaCalendarPlus className="w-3.5 h-3.5 text-indigo-500" />
            <span>Remind</span>
          </a>
        )}
      </div>
    </div>
  );
}

// ─── Main Contests Page ───────────────────────────────────────────────────────
export default function Contests() {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toLocalDateKey(today), [today]);

  const [viewYear, setViewYear] = useState(() => today.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(() => todayKey);
  const [platformFilter, setPlatformFilter] = useState("All");
  const [viewMode, setViewMode] = useState("calendar"); // 'calendar' | 'list'

  // Build 35- or 42-day calendar grid cells for the active month
  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = firstOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

    const cells = [];
    for (let i = 0; i < totalCells; i++) {
      const date = new Date(viewYear, viewMonth, 1 - startOffset + i);
      cells.push({
        date,
        key: toLocalDateKey(date),
        dayNum: date.getDate(),
        inCurrentMonth: date.getMonth() === viewMonth,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const rangeStartMs = calendarCells[0].date.getTime();
  const rangeEndMs =
    calendarCells[calendarCells.length - 1].date.getTime() + DAY_MS - 1;

  // Fetch Codeforces contests (live API)
  const { data: cfContests = [], isLoading: loadingCf } = useQuery({
    queryKey: ["codeforces-contest-list"],
    queryFn: async () => {
      const res = await fetch(
        "https://codeforces.com/api/contest.list?gym=false",
      );
      const json = await res.json();
      if (json.status !== "OK" || !Array.isArray(json.result)) return [];

      // Keep all upcoming contests + recent contests from last 45 days for calendar history
      const cutoffSec = Math.floor((Date.now() - 45 * DAY_MS) / 1000);
      return json.result
        .filter(
          (c) =>
            c.startTimeSeconds &&
            (c.phase === "BEFORE" ||
              c.phase === "CODING" ||
              c.startTimeSeconds >= cutoffSec),
        )
        .map((c) => {
          const dateTs = c.startTimeSeconds * 1000;
          const shortTitle = c.name
            .replace(/^Codeforces\s+/i, "")
            .replace(/\s*\([^)]*\)/g, "")
            .trim();
          return {
            id: `cf-${c.id}`,
            platform: "Codeforces",
            title: c.name,
            shortTitle: shortTitle || c.name,
            url: `https://codeforces.com/contest/${c.id}`,
            dateTs,
            durationSeconds: c.durationSeconds || 7200,
            duration: formatDuration(c.durationSeconds || 7200),
            isRecurring: false,
          };
        });
    },
    staleTime: 1000 * 60 * 30, // 30 min
  });

  // Merge live Codeforces contests with deterministic LeetCode, CodeChef & AtCoder schedules
  const allContestsForRange = useMemo(() => {
    const recurring = generateRecurringContests(rangeStartMs, rangeEndMs);
    const cfInRange = cfContests.filter(
      (c) => c.dateTs >= rangeStartMs && c.dateTs <= rangeEndMs,
    );

    return [...recurring, ...cfInRange].sort((a, b) => a.dateTs - b.dateTs);
  }, [cfContests, rangeStartMs, rangeEndMs]);

  // Apply platform filter
  const filteredContests = useMemo(() => {
    if (platformFilter === "All") return allContestsForRange;
    return allContestsForRange.filter((c) => c.platform === platformFilter);
  }, [allContestsForRange, platformFilter]);

  // Group filtered contests by local YYYY-MM-DD key
  const contestsByDay = useMemo(() => {
    const map = {};
    for (const c of filteredContests) {
      const key = toLocalDateKey(new Date(c.dateTs));
      if (!map[key]) map[key] = [];
      map[key].push(c);
    }
    return map;
  }, [filteredContests]);

  // Next upcoming contest across current/next 30 days for the live countdown banner
  const nextUpcomingContest = useMemo(() => {
    const now = Date.now();
    const upcomingPool = [
      ...generateRecurringContests(now, now + 21 * DAY_MS),
      ...cfContests.filter((c) => c.dateTs > now),
    ]
      .filter((c) => platformFilter === "All" || c.platform === platformFilter)
      .sort((a, b) => a.dateTs - b.dateTs);

    return upcomingPool[0] || null;
  }, [cfContests, platformFilter]);

  const countdown = useCountdown(nextUpcomingContest?.dateTs);

  // Platform counts inside the visible month
  const platformCounts = useMemo(() => {
    const counts = {
      All: 0,
      LeetCode: 0,
      Codeforces: 0,
      CodeChef: 0,
      AtCoder: 0,
    };
    for (const c of allContestsForRange) {
      const d = new Date(c.dateTs);
      if (d.getMonth() === viewMonth && d.getFullYear() === viewYear) {
        counts.All++;
        if (counts[c.platform] !== undefined) counts[c.platform]++;
      }
    }
    return counts;
  }, [allContestsForRange, viewMonth, viewYear]);

  const selectedDayContests = contestsByDay[selectedDateKey] || [];

  const upcomingMonthContests = useMemo(() => {
    const now = Date.now();
    return filteredContests.filter(
      (c) => c.dateTs + (c.durationSeconds || 5400) * 1000 >= now,
    );
  }, [filteredContests]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    "en-US",
    {
      month: "long",
      year: "numeric",
    },
  );

  const selectedDayLabel = useMemo(() => {
    const [y, m, d] = selectedDateKey.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  }, [selectedDateKey]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateKey(toLocalDateKey(now));
  };

  const nowTs = Date.now();

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* ── Top Banner + Live Next-Contest Countdown ── */}
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
            Global Contest Calendar · Local Timezone
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-1.5">
            Competitive Programming Contests
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
            Unified schedule across LeetCode (Weekly & Biweekly), Codeforces,
            CodeChef Starters, and AtCoder.
          </p>
        </div>

        {/* Next Up Countdown Card */}
        {nextUpcomingContest && countdown && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-600/10 via-violet-600/10 to-purple-600/10 dark:from-indigo-500/15 dark:to-violet-500/15 border border-indigo-500/25 flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase font-bold text-indigo-600 dark:text-indigo-400">
                  Next Contest
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                    PLATFORMS[nextUpcomingContest.platform]?.badge
                  }`}
                >
                  {nextUpcomingContest.platform}
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate max-w-[260px] mt-0.5">
                {nextUpcomingContest.title}
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                {new Date(nextUpcomingContest.dateTs).toLocaleString([], {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 font-mono text-center">
                {[
                  { val: countdown.days, unit: "d" },
                  { val: countdown.hours, unit: "h" },
                  { val: countdown.mins, unit: "m" },
                  { val: countdown.secs, unit: "s" },
                ].map((b) => (
                  <div
                    key={b.unit}
                    className="px-2 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 min-w-[40px]"
                  >
                    <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                      {String(b.val).padStart(2, "0")}
                    </span>
                    <span className="text-[10px] text-slate-400 ml-0.5">
                      {b.unit}
                    </span>
                  </div>
                ))}
              </div>

              <a
                href={nextUpcomingContest.url}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shrink-0 transition-colors"
              >
                Register ↗
              </a>
            </div>
          </div>
        )}
      </div>

      {/* ── Filter Bar & View Toggle ── */}
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        {/* Platform Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {["All", "LeetCode", "Codeforces", "CodeChef", "AtCoder"].map(
            (plat) => {
              const active = platformFilter === plat;
              const meta = PLATFORMS[plat];
              return (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setPlatformFilter(plat)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    active
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                      : "bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-indigo-400"
                  }`}
                >
                  {meta && (
                    <span
                      className={`w-2 h-2 rounded-full ${active ? "bg-white" : meta.dot}`}
                    />
                  )}
                  <span>{plat}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.2 rounded ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-200/70 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400"
                    }`}
                  >
                    {platformCounts[plat] ?? 0}
                  </span>
                </button>
              );
            },
          )}
        </div>

        {/* View Mode Switcher */}
        <div className="flex bg-slate-100 dark:bg-zinc-900 p-1 rounded-xl border border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === "calendar"
                ? "bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
            }`}
          >
            <FaCalendarAlt className="w-3 h-3" />
            <span>Calendar</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === "list"
                ? "bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
            }`}
          >
            <FaListUl className="w-3 h-3" />
            <span>Agenda List</span>
          </button>
        </div>
      </div>

      {/* ── MAIN WORKSPACE: Calendar View vs Agenda List View ── */}
      {viewMode === "calendar" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT (8 cols): Interactive Monthly Calendar Grid */}
          <div className="lg:col-span-8 bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
            {/* Calendar Month Navigation Bar */}
            <div className="p-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-zinc-100">
                  {monthLabel}
                </h2>
                {loadingCf && (
                  <span className="text-[11px] font-mono text-indigo-500 animate-pulse">
                    Syncing CF...
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="p-2 rounded-xl border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  <FaChevronLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="p-2 rounded-xl border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  <FaChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Weekday Header Row */}
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* 7-Column Day Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-zinc-800/80">
              {calendarCells.map((cell) => {
                const dayContests = contestsByDay[cell.key] || [];
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedDateKey;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.key)}
                    className={`min-h-[86px] sm:min-h-[112px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors relative focus:outline-none ${
                      !cell.inCurrentMonth
                        ? "bg-slate-50/50 dark:bg-zinc-950/40 text-slate-400 dark:text-zinc-600"
                        : "bg-white dark:bg-[#111114] hover:bg-slate-50/90 dark:hover:bg-zinc-900/50"
                    } ${
                      isSelected
                        ? "ring-2 ring-inset ring-indigo-500 bg-indigo-50/30 dark:bg-indigo-500/10"
                        : ""
                    }`}
                  >
                    {/* Day Number */}
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center ${
                          isToday
                            ? "bg-indigo-600 text-white shadow-xs"
                            : cell.inCurrentMonth
                              ? "text-slate-800 dark:text-zinc-200"
                              : "text-slate-400 dark:text-zinc-600"
                        }`}
                      >
                        {cell.dayNum}
                      </span>

                      {dayContests.length > 0 && (
                        <span className="sm:hidden w-2 h-2 rounded-full bg-indigo-500" />
                      )}
                    </div>

                    {/* Desktop Event Pills */}
                    <div className="hidden sm:flex flex-col gap-1 w-full mt-1.5">
                      {dayContests.slice(0, 2).map((c) => {
                        const meta =
                          PLATFORMS[c.platform] || PLATFORMS.Codeforces;
                        const time = new Date(c.dateTs).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: false,
                        });
                        return (
                          <div
                            key={c.id}
                            title={`${c.platform}: ${c.title} (${time})`}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono truncate border ${meta.pill}`}
                          >
                            <span className="font-bold">{meta.short}</span>{" "}
                            {time} · {c.shortTitle}
                          </div>
                        );
                      })}
                      {dayContests.length > 2 && (
                        <span className="text-[10px] font-mono font-semibold text-indigo-600 dark:text-indigo-400 px-1">
                          +{dayContests.length - 2} more
                        </span>
                      )}
                    </div>

                    {/* Mobile Dot Strip */}
                    {dayContests.length > 0 && (
                      <div className="flex sm:hidden items-center gap-1 mt-2">
                        {dayContests.slice(0, 4).map((c) => (
                          <span
                            key={c.id}
                            className={`w-1.5 h-1.5 rounded-full ${
                              PLATFORMS[c.platform]?.dot || "bg-indigo-500"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT (4 cols): Selected Day Inspector + Upcoming Queue */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
            {/* Selected Date Card */}
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-bold">
                    Selected Date
                  </p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                    {selectedDayLabel}
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300">
                  {selectedDayContests.length}{" "}
                  {selectedDayContests.length === 1 ? "contest" : "contests"}
                </span>
              </div>

              {selectedDayContests.length > 0 ? (
                <div className="space-y-3">
                  {selectedDayContests.map((c) => (
                    <ContestDetailCard key={c.id} contest={c} nowTs={nowTs} />
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center rounded-xl bg-slate-50/70 dark:bg-zinc-900/50 border border-dashed border-slate-200 dark:border-zinc-800">
                  <FaTrophy className="w-6 h-6 text-slate-300 dark:text-zinc-700 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-zinc-400">
                    No contests scheduled on this day
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Click any highlighted date on the calendar to inspect
                    rounds.
                  </p>
                </div>
              )}
            </div>

            {/* Recurring Cadence Legend */}
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 font-mono">
                Weekly Schedule Reference
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-zinc-300">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    LeetCode Weekly
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Every Sun · 08:00 IST
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-zinc-300">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    LeetCode Biweekly
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Alt Sat · 20:00 IST
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-zinc-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    CodeChef Starters
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Every Wed · 20:00 IST
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-zinc-300">
                    <span className="w-2 h-2 rounded-full bg-violet-500" />
                    AtCoder Beginner
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Every Sat · 17:30 IST
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* ── AGENDA LIST VIEW ── */
        <div className="space-y-4">
          {upcomingMonthContests.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {upcomingMonthContests.map((c) => (
                <ContestDetailCard key={c.id} contest={c} nowTs={nowTs} />
              ))}
            </div>
          ) : (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-12 text-center">
              <p className="text-sm font-bold text-slate-700 dark:text-zinc-300">
                No upcoming {platformFilter !== "All" ? platformFilter : ""}{" "}
                contests in {monthLabel}
              </p>
              <button
                type="button"
                onClick={goNextMonth}
                className="mt-3 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500"
              >
                Check Next Month →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
