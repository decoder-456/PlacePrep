import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as ChartTooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import cpApi from "../api/cpApi";
import profileApi from "../api/profileApi";
import { useAuthStore } from "../store/authStore";

const TABS = [
  { id: "Overview", short: "ALL", accent: "text-indigo-600" },
  { id: "LeetCode", short: "LC", accent: "text-amber-600" },
  { id: "Codeforces", short: "CF", accent: "text-blue-600" },
  { id: "CodeChef", short: "CC", accent: "text-orange-600" },
  { id: "AtCoder", short: "AC", accent: "text-cyan-600" },
  { id: "GitHub", short: "GH", accent: "text-emerald-600" },
];

const PLATFORM_FIELDS = [
  {
    key: "leetcode",
    label: "LeetCode",
    placeholder: "neal_wu",
    dot: "bg-amber-500",
  },
  {
    key: "codeforces",
    label: "Codeforces",
    placeholder: "tourist",
    dot: "bg-blue-600",
  },
  {
    key: "codechef",
    label: "CodeChef",
    placeholder: "gennady.korot",
    dot: "bg-orange-500",
  },
  {
    key: "atcoder",
    label: "AtCoder",
    placeholder: "rng_58",
    dot: "bg-cyan-600",
  },
  {
    key: "github",
    label: "GitHub",
    placeholder: "torvalds",
    dot: "bg-emerald-600",
  },
];

function getRankTier(rankOrRating, platform = "codeforces") {
  const str = String(rankOrRating || "").toLowerCase();

  if (platform === "codeforces" && str) {
    if (str.includes("legendary")) return { text: "text-amber-600" };
    if (str.includes("grandmaster")) return { text: "text-rose-600" };
    if (str.includes("master") && !str.includes("candidate"))
      return { text: "text-orange-600" };
    if (str.includes("candidate")) return { text: "text-violet-600" };
    if (str.includes("expert")) return { text: "text-blue-600" };
    if (str.includes("specialist")) return { text: "text-cyan-600" };
    if (str.includes("pupil")) return { text: "text-emerald-600" };
    return { text: "text-slate-600" };
  }

  const num = Number(rankOrRating) || 0;
  if (num >= 2400) return { text: "text-rose-600" };
  if (num >= 2000) return { text: "text-orange-600" };
  if (num >= 1600) return { text: "text-violet-600" };
  if (num >= 1200) return { text: "text-blue-600" };
  if (num >= 800) return { text: "text-cyan-600" };
  if (num > 0) return { text: "text-emerald-600" };
  return { text: "text-slate-700" };
}

function CustomChartTooltip({
  active,
  payload,
  label,
  accentColor = "#4f46e5",
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-lg text-xs">
      <div className="font-mono text-slate-400 mb-1 truncate max-w-[200px]">
        {label}
      </div>
      <div className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: accentColor }}
        />
        <span>{Math.round(payload[0].value)}</span>
      </div>
    </div>
  );
}

function KpiTile({
  label,
  value,
  subtext,
  accent = "text-slate-900",
  delay = 0,
}) {
  return (
    <div
      style={{ animationDelay: `${delay}ms` }}
      className="bg-white border border-slate-200/90 hover:border-indigo-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 animate-slide-up flex flex-col justify-between"
    >
      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <div
        className={`font-display text-3xl sm:text-4xl font-bold tracking-tight mt-2.5 tabular-nums ${accent}`}
      >
        {value ?? "—"}
      </div>
      {subtext && (
        <div className="text-xs text-slate-500 mt-2 truncate">{subtext}</div>
      )}
    </div>
  );
}

function HandlesDrawer({ open, onClose, handles, onSave, isSaving }) {
  const [form, setForm] = useState(handles || {});

  useEffect(() => {
    setForm(handles || {});
  }, [handles, open]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs animate-fade-in"
      />
      <div className="relative z-10 w-full max-w-md bg-white border-l border-slate-200 h-full p-6 sm:p-8 flex flex-col justify-between overflow-y-auto shadow-2xl animate-slide-in-right">
        <div>
          <div className="flex items-center justify-between pb-5 border-b border-slate-200">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900">
                Platform Handles
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Link your competitive profiles for unified stats and charts.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 flex items-center justify-center cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>

          <form
            id="handles-drawer-form"
            onSubmit={handleSubmit}
            className="space-y-4 mt-6"
          >
            {PLATFORM_FIELDS.map(({ key, label, placeholder, dot }) => (
              <div key={key} className="space-y-1.5">
                <label
                  htmlFor={`handle-${key}`}
                  className="flex items-center justify-between text-xs font-mono font-semibold text-slate-600 uppercase tracking-wider"
                >
                  <span className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${dot}`} />
                    {label}
                  </span>
                  {form[key]?.trim() && (
                    <span className="text-[10px] text-emerald-600 font-semibold lowercase">
                      linked
                    </span>
                  )}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-400">
                    @
                  </span>
                  <input
                    id={`handle-${key}`}
                    type="text"
                    value={form[key] || ""}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [key]: e.target.value }))
                    }
                    placeholder={placeholder}
                    className="w-full pl-8 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  />
                </div>
              </div>
            ))}
          </form>
        </div>

        <div className="pt-6 border-t border-slate-200 flex items-center gap-3 mt-8">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="handles-drawer-form"
            disabled={isSaving}
            id="save-handles-btn"
            className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-sm font-bold shadow-sm disabled:opacity-50 transition-all cursor-pointer"
          >
            {isSaving ? "Saving..." : "Save Handles"}
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyPlatformState({ platform, onConnect }) {
  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-12 text-center shadow-sm animate-fade-in">
      <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center font-mono text-indigo-600 text-xl font-bold">
        &lt;/&gt;
      </div>
      <h3 className="font-display text-2xl font-bold text-slate-900 mb-2">
        Connect {platform}
      </h3>
      <p className="text-sm text-slate-500 max-w-md mx-auto mb-6 leading-relaxed">
        Add your {platform} username to pull ratings, contest deltas, and
        activity heatmaps into your dashboard.
      </p>
      <button
        type="button"
        onClick={onConnect}
        className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-sm font-bold shadow-sm transition-all cursor-pointer"
      >
        Link {platform} Handle
      </button>
    </div>
  );
}

function RatingTrajectoryChart({
  history = [],
  title = "Rating Trajectory",
  stroke = "#4f46e5",
  gradientId = "ratingGrad",
}) {
  const chartData = useMemo(() => {
    return (history || [])
      .map((entry, idx) => {
        const rating = Number(entry.newRating ?? entry.rating ?? 0);
        if (!rating) return null;
        const raw =
          entry.contestName ||
          entry.contest?.title ||
          entry.contest ||
          `Contest #${idx + 1}`;
        return {
          name:
            typeof raw === "string" && raw.length > 24
              ? `${raw.slice(0, 24)}…`
              : String(raw),
          rating: Math.round(rating),
        };
      })
      .filter(Boolean)
      .slice(-25);
  }, [history]);

  if (!chartData.length) {
    return (
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm flex flex-col justify-center items-center min-h-[280px] text-center">
        <div className="font-mono text-xs uppercase tracking-wider text-slate-400 mb-1">
          {title}
        </div>
        <p className="text-sm text-slate-500">
          No rated contest history recorded yet.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-display text-lg font-bold text-slate-900">
          {title}
        </h3>
        <span className="font-mono text-xs text-slate-400">
          Last {chartData.length} contests
        </span>
      </div>
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={stroke} stopOpacity={0.22} />
                <stop offset="95%" stopColor={stroke} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#e2e8f0"
            />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{
                fill: "#64748b",
                fontSize: 11,
                fontFamily: "JetBrains Mono",
              }}
              dy={10}
              minTickGap={36}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{
                fill: "#64748b",
                fontSize: 11,
                fontFamily: "JetBrains Mono",
              }}
              domain={["dataMin - 100", "dataMax + 100"]}
            />
            <ChartTooltip
              content={<CustomChartTooltip accentColor={stroke} />}
              cursor={{ stroke, strokeWidth: 1.5, strokeDasharray: "4 4" }}
            />
            <Area
              type="monotone"
              dataKey="rating"
              stroke={stroke}
              strokeWidth={2.5}
              fillOpacity={1}
              fill={`url(#${gradientId})`}
              activeDot={{
                r: 6,
                fill: stroke,
                stroke: "#ffffff",
                strokeWidth: 2.5,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ContestHistoryTable({ history = [], platform = "Contest" }) {
  const enriched = useMemo(() => {
    if (!history || !history.length) return [];
    const withDeltas = history.map((entry, idx) => {
      const rating = Math.round(Number(entry.newRating ?? entry.rating ?? 0));
      const explicitOld =
        entry.oldRating != null ? Math.round(Number(entry.oldRating)) : null;
      const prevRating =
        idx > 0
          ? Math.round(
              Number(
                history[idx - 1].newRating ?? history[idx - 1].rating ?? 0,
              ),
            )
          : null;
      const base = explicitOld ?? prevRating;
      const delta = rating && base ? rating - base : null;
      return { ...entry, computedRating: rating, delta };
    });
    return withDeltas.reverse().slice(0, 15);
  }, [history]);

  if (!enriched.length) return null;

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-slate-900">
          {platform} Match Log
        </h3>
        <span className="font-mono text-xs text-slate-400">
          Recent {enriched.length}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[520px]">
          <thead>
            <tr className="bg-slate-50/90 border-b border-slate-200 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-6">Contest</th>
              <th className="py-3 px-4 text-right">Rank</th>
              <th className="py-3 px-4 text-right">Delta</th>
              <th className="py-3 px-6 text-right">Rating</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {enriched.map((entry, i) => (
              <tr key={i} className="hover:bg-indigo-50/40 transition-colors">
                <td className="py-3.5 px-6 text-sm font-medium text-slate-800">
                  {entry.contestName ||
                    entry.contest?.title ||
                    entry.contest ||
                    "Rated Round"}
                </td>
                <td className="py-3.5 px-4 font-mono text-xs text-slate-500 text-right tabular-nums">
                  {entry.rank ? `#${Number(entry.rank).toLocaleString()}` : "—"}
                </td>
                <td className="py-3.5 px-4 font-mono text-xs font-semibold text-right tabular-nums">
                  {entry.delta == null || entry.delta === 0 ? (
                    <span className="text-slate-400">—</span>
                  ) : entry.delta > 0 ? (
                    <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                      +{entry.delta}
                    </span>
                  ) : (
                    <span className="inline-block px-2 py-0.5 rounded-md bg-rose-50 text-rose-700">
                      {entry.delta}
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-6 font-mono text-sm font-bold text-indigo-600 text-right tabular-nums">
                  {entry.computedRating || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const HEATMAP_PALETTES = {
  indigo: [
    "bg-slate-100",
    "bg-indigo-200",
    "bg-indigo-400",
    "bg-indigo-600",
    "bg-indigo-800",
  ],
  emerald: [
    "bg-slate-100",
    "bg-emerald-200",
    "bg-emerald-400",
    "bg-emerald-600",
    "bg-emerald-800",
  ],
  amber: [
    "bg-slate-100",
    "bg-amber-200",
    "bg-amber-400",
    "bg-amber-500",
    "bg-amber-700",
  ],
  blue: [
    "bg-slate-100",
    "bg-blue-200",
    "bg-blue-400",
    "bg-blue-600",
    "bg-blue-800",
  ],
};

function toUtcDateKey(rawKey) {
  const key = String(rawKey || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return key;
  if (/^\d{9,10}$/.test(key)) {
    const d = new Date(parseInt(key, 10) * 1000);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  if (/^\d{13}$/.test(key)) {
    const d = new Date(parseInt(key, 10));
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  return null;
}

/**
 * Normalizes any calendar format into { "YYYY-MM-DD": count }:
 *   - Array of { date, count } (GitHub)
 *   - Object/Map with YYYY-MM-DD or Unix timestamp keys (LeetCode, Codeforces, Aggregated)
 *   - JSON stringified calendar
 */
function parseCalendarData(rawData) {
  if (!rawData) return {};

  let data = rawData;
  if (typeof rawData === "string") {
    try {
      data = JSON.parse(rawData);
    } catch {
      return {};
    }
  }

  if (Array.isArray(data)) {
    return data.reduce((acc, curr) => {
      const key = toUtcDateKey(curr?.date);
      const count = Number(curr?.count || 0);
      if (key && count > 0) acc[key] = (acc[key] || 0) + count;
      return acc;
    }, {});
  }

  if (data instanceof Map) {
    data = Object.fromEntries(data);
  }

  if (typeof data !== "object" || data === null) return {};

  const acc = {};
  for (const [rawKey, rawVal] of Object.entries(data)) {
    const key = toUtcDateKey(rawKey);
    const count = Number(rawVal || 0);
    if (key && count > 0) {
      acc[key] = (acc[key] || 0) + count;
    }
  }
  return acc;
}

function generateHeatmapGrid(dataDict) {
  const weeks = [];
  const now = new Date();
  const todayMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const startMs = todayMs - 364 * 86400000;

  const startDayOfWeek = new Date(startMs).getUTCDay();
  let cursorMs = startMs - startDayOfWeek * 86400000;

  while (cursorMs <= todayMs) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      if (cursorMs > todayMs) {
        week.push({ inRange: false });
      } else {
        const dStr = new Date(cursorMs).toISOString().slice(0, 10);
        week.push({
          date: dStr,
          count: Number(dataDict[dStr] || 0),
          inRange: cursorMs >= startMs && cursorMs <= todayMs,
        });
      }
      cursorMs += 86400000;
    }
    weeks.push(week);
  }
  return weeks;
}

function calculateStreakStats(dataDict) {
  const toDayNum = (dateStr) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };

  const dates = Object.keys(dataDict)
    .filter(
      (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number(dataDict[d] || 0) > 0,
    )
    .sort();

  if (!dates.length) {
    return { currentStreak: 0, longestStreak: 0, activeDays: 0 };
  }

  const now = new Date();
  const todayNum = Math.floor(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) /
      86400000,
  );
  const windowStartNum = todayNum - 364;

  // Count active days within the rolling 365-day window shown in the grid
  const activeDays = dates.filter((d) => {
    const n = toDayNum(d);
    return n >= windowStartNum && n <= todayNum;
  }).length;

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    if (toDayNum(dates[i]) - toDayNum(dates[i - 1]) === 1) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  const lastNum = toDayNum(dates[dates.length - 1]);
  let currentStreak = 0;
  if (todayNum - lastNum <= 1 && todayNum - lastNum >= -1) {
    currentStreak = 1;
    for (let i = dates.length - 2; i >= 0; i--) {
      if (toDayNum(dates[i + 1]) - toDayNum(dates[i]) === 1) {
        currentStreak++;
      } else {
        break;
      }
    }
  }

  return { currentStreak, longestStreak, activeDays };
}

function ActivityHeatmap({ rawData, title, variant = "indigo" }) {
  const dict = useMemo(() => parseCalendarData(rawData), [rawData]);
  const weeks = useMemo(() => generateHeatmapGrid(dict), [dict]);
  const { currentStreak, longestStreak, activeDays } = useMemo(
    () => calculateStreakStats(dict),
    [dict],
  );

  const [tooltip, setTooltip] = useState(null);
  const palette = HEATMAP_PALETTES[variant] || HEATMAP_PALETTES.indigo;

  const getColor = (count) => {
    if (count === 0) return palette[0];
    if (count <= 2) return palette[1];
    if (count <= 5) return palette[2];
    if (count <= 8) return palette[3];
    return palette[4];
  };

  const handleMouseMove = (e, day) => {
    if (!day.inRange) return;
    const x = Math.min(e.clientX + 14, window.innerWidth - 190);
    const y = Math.max(e.clientY - 56, 12);
    setTooltip({ day, x, y });
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900">
            {title}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Rolling 365-day submission cadence (UTC)
          </p>
        </div>

        <div className="flex items-center gap-5 font-mono text-xs">
          <div>
            <span className="text-slate-400 block text-[10px] uppercase">
              Active
            </span>
            <span className="text-slate-900 font-bold text-sm">
              {activeDays}d
            </span>
          </div>
          <div className="h-6 w-px bg-slate-200" />
          <div>
            <span className="text-slate-400 block text-[10px] uppercase">
              Current
            </span>
            <span className="text-emerald-600 font-bold text-sm">
              {currentStreak}d
            </span>
          </div>
          <div className="h-6 w-px bg-slate-200" />
          <div>
            <span className="text-slate-400 block text-[10px] uppercase">
              Best
            </span>
            <span className="text-indigo-600 font-bold text-sm">
              {longestStreak}d
            </span>
          </div>
        </div>
      </div>

      <div className="flex gap-[3px] overflow-x-auto pb-2 pt-1 scrollbar-hide">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-[3px]">
            {week.map((day, di) => (
              <div
                key={di}
                onMouseMove={(e) => handleMouseMove(e, day)}
                onMouseLeave={() => setTooltip(null)}
                className={`w-3 h-3 rounded-[3px] transition-transform duration-150 ${
                  day.inRange
                    ? `${getColor(day.count)} hover:ring-2 hover:ring-indigo-400 hover:scale-125 cursor-pointer`
                    : "bg-transparent"
                }`}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end gap-1.5 mt-3 font-mono text-[10px] text-slate-400">
        <span>Less</span>
        {palette.map((cls, idx) => (
          <span key={idx} className={`w-2.5 h-2.5 rounded-[2px] ${cls}`} />
        ))}
        <span>More</span>
      </div>

      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-lg text-xs"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="font-mono text-[10px] text-slate-400 uppercase">
            {new Date(`${tooltip.day.date}T00:00:00Z`).toLocaleDateString(
              "en-US",
              {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
                timeZone: "UTC",
              },
            )}
          </div>
          <div className="font-display font-bold text-sm text-slate-900 mt-0.5">
            <span className="text-indigo-600">{tooltip.day.count}</span>{" "}
            {tooltip.day.count === 1 ? "submission" : "submissions"}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CpDashboard() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState("Overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["cpStats", "me"],
    queryFn: () => cpApi.getMyStats().then((r) => r.data.data),
  });

  const syncMutation = useMutation({
    mutationFn: () => cpApi.sync(),
    onSuccess: (res) => {
      const msg = res?.data?.message || "Profiles synced successfully!";
      if (msg.toLowerCase().includes("warning")) {
        toast(msg, { icon: "⚠️" });
      } else {
        toast.success(msg);
      }
      queryClient.invalidateQueries({ queryKey: ["cpStats", "me"] });
    },
    onError: (err) => toast.error(err.response?.data?.message || "Sync failed"),
  });

  const handlesMutation = useMutation({
    mutationFn: (handles) => profileApi.saveCpHandles(handles),
    onSuccess: () => {
      toast.success("Handles updated — syncing profiles");
      setDrawerOpen(false);
      queryClient.invalidateQueries({ queryKey: ["cpStats", "me"] });
      queryClient.invalidateQueries({ queryKey: ["my-profile"] });
    },
    onError: (err) =>
      toast.error(err.response?.data?.message || "Failed to save handles"),
  });

  const handles = user?.cpHandles || {};
  const lc = stats?.leetcode || {};
  const cf = stats?.codeforces || {};
  const cc = stats?.codechef || {};
  const at = stats?.atcoder || {};
  const gh = stats?.github || {};

  const connectedCount = Object.values(handles).filter(
    (v) => typeof v === "string" && v.trim(),
  ).length;

  // Read aggregated.dailyActivity first; fallback merges LC + CF + GH calendars
  const unifiedCalendar = useMemo(() => {
    const aggMap = parseCalendarData(
      stats?.aggregated?.dailyActivity || stats?.aggregated?.calendar,
    );
    if (Object.keys(aggMap).length > 0) return aggMap;

    const merged = {};
    const sources = [
      parseCalendarData(lc.submissionCalendar),
      parseCalendarData(cf.submissionCalendar),
      parseCalendarData(gh.contributionCalendar || gh.calendar),
    ];
    for (const src of sources) {
      for (const [k, v] of Object.entries(src)) {
        merged[k] = (merged[k] || 0) + v;
      }
    }
    return merged;
  }, [
    stats?.aggregated?.dailyActivity,
    stats?.aggregated?.calendar,
    lc.submissionCalendar,
    cf.submissionCalendar,
    gh.contributionCalendar,
    gh.calendar,
  ]);

  const unifiedStreaks = useMemo(
    () => calculateStreakStats(unifiedCalendar),
    [unifiedCalendar],
  );
  const lcStreaks = useMemo(
    () => calculateStreakStats(parseCalendarData(lc.submissionCalendar)),
    [lc.submissionCalendar],
  );

  const overviewCurrentStreak = Math.max(
    Number(stats?.aggregated?.overallStreak || 0),
    unifiedStreaks.currentStreak,
  );
  const lcDisplayStreak = lc.streak || lcStreaks.currentStreak;
  const lcBestStreak = Math.max(
    Number(lc.longestStreak || 0),
    lcStreaks.longestStreak,
  );

  const tabBadges = {
    Overview: `${connectedCount}/5`,
    LeetCode: lc.totalSolved ? `${lc.totalSolved}` : null,
    Codeforces: cf.rating ? `${cf.rating}` : null,
    CodeChef: cc.currentRating ? `${cc.currentRating}` : null,
    AtCoder: at.rating ? `${at.rating}` : null,
    GitHub: gh.publicRepos != null ? `${gh.publicRepos}` : null,
  };

  const easy = lc.easySolved || 0;
  const med = lc.mediumSolved || 0;
  const hard = lc.hardSolved || 0;
  const lcTotal = easy + med + hard || 1;

  const cfTier = getRankTier(cf.rank || cf.rating, "codeforces");
  const atTier = getRankTier(at.rating, "atcoder");

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50/50 via-slate-50 to-slate-50 text-slate-900 font-sans pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6 animate-fade-in">
        {/* ── COMMAND BAR HEADER ── */}
        <header className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 font-mono text-[11px] font-semibold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                LIVE TELEMETRY
              </span>
              {user?.username && (
                <span className="font-mono text-xs text-slate-400">
                  @{user.username}
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Competitive Programming{" "}
              <span className="text-indigo-600">Command Center</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 hover:bg-slate-100 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-indigo-600" />
              Handles ({connectedCount}/5)
            </button>

            <button
              type="button"
              id="sync-profiles-btn"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-sm font-bold shadow-sm hover:shadow active:scale-95 disabled:opacity-50 transition-all cursor-pointer"
            >
              <span
                className={
                  syncMutation.isPending ? "animate-spin inline-block" : ""
                }
              >
                ↻
              </span>
              {syncMutation.isPending ? "Syncing..." : "Sync Now"}
            </button>
          </div>
        </header>

        {/* ── PLATFORM TELEMETRY SWITCHER ── */}
        <nav className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const badge = tabBadges[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                id={`cp-tab-${tab.id.toLowerCase()}`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-shrink-0 flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-sm font-display font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
                    : "bg-white border-slate-200 text-slate-600 hover:border-indigo-200 hover:text-slate-900 hover:bg-indigo-50/30"
                }`}
              >
                <span
                  className={`font-mono text-xs ${active ? "text-indigo-200" : tab.accent}`}
                >
                  {tab.short}
                </span>
                <span>{tab.id}</span>
                {badge && (
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono text-[11px] ${
                      active
                        ? "bg-white/20 text-white font-bold"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* ── LOADING SKELETON ── */}
        {isLoading ? (
          <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="h-32 bg-white border border-slate-200 rounded-2xl"
                />
              ))}
            </div>
            <div className="h-56 bg-white border border-slate-200 rounded-2xl" />
            <div className="h-72 bg-white border border-slate-200 rounded-2xl" />
          </div>
        ) : (
          <>
            {/* ══════════════ OVERVIEW TAB ══════════════ */}
            {activeTab === "Overview" && (
              <div className="space-y-6 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <KpiTile
                    label="Problems Solved"
                    value={(
                      stats?.aggregated?.totalProblems || 0
                    ).toLocaleString()}
                    subtext="Combined across connected judges"
                    accent="text-indigo-600"
                    delay={0}
                  />
                  <KpiTile
                    label="Contests Rated"
                    value={stats?.aggregated?.totalContests || 0}
                    subtext="LC + CF + CC + AtCoder"
                    accent="text-slate-900"
                    delay={60}
                  />
                  <KpiTile
                    label="Active Streak"
                    value={`${overviewCurrentStreak}d`}
                    subtext={`Best: ${unifiedStreaks.longestStreak}d · ${unifiedStreaks.activeDays} active days`}
                    accent="text-emerald-600"
                    delay={120}
                  />
                  <KpiTile
                    label="Peak CF Rating"
                    value={cf.maxRating || cf.rating || "—"}
                    subtext={
                      cf.rank
                        ? `Current: ${cf.rank}`
                        : "Connect Codeforces to track"
                    }
                    accent={cfTier.text}
                    delay={180}
                  />
                </div>

                {connectedCount === 0 && (
                  <div className="bg-indigo-50/80 border border-indigo-200 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        No handles connected yet
                      </h3>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Link your LeetCode, Codeforces, CodeChef, AtCoder, or
                        GitHub username to populate your dashboard.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(true)}
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-sm font-bold shadow-sm shrink-0 cursor-pointer"
                    >
                      + Connect Handles
                    </button>
                  </div>
                )}

                <ActivityHeatmap
                  rawData={unifiedCalendar}
                  title="Unified Coding Activity"
                  variant="indigo"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    {
                      tab: "LeetCode",
                      handle: handles.leetcode,
                      primary: lc.totalSolved
                        ? `${lc.totalSolved} Solved`
                        : "No data",
                      secondary: lc.contestRating
                        ? `Rating ${Math.round(lc.contestRating)}`
                        : `${easy}E · ${med}M · ${hard}H`,
                      dot: "bg-amber-500",
                    },
                    {
                      tab: "Codeforces",
                      handle: handles.codeforces,
                      primary: cf.rating ? `${cf.rating} Rating` : "No data",
                      secondary: cf.rank || "Unrated",
                      dot: "bg-blue-600",
                    },
                    {
                      tab: "CodeChef",
                      handle: handles.codechef,
                      primary: cc.currentRating
                        ? `${cc.currentRating} Rating`
                        : "No data",
                      secondary: cc.stars ? `${cc.stars} Division` : "Unrated",
                      dot: "bg-orange-500",
                    },
                    {
                      tab: "AtCoder",
                      handle: handles.atcoder,
                      primary: at.rating ? `${at.rating} Rating` : "No data",
                      secondary: at.rank
                        ? `Rank #${at.rank}`
                        : "Algorithm Track",
                      dot: "bg-cyan-600",
                    },
                    {
                      tab: "GitHub",
                      handle: handles.github,
                      primary:
                        gh.publicRepos != null
                          ? `${gh.publicRepos} Repos`
                          : "No data",
                      secondary: `${gh.totalStars || 0} ★ · ${gh.totalContributions || 0} contributions`,
                      dot: "bg-emerald-600",
                    },
                  ].map((item) => (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() =>
                        item.handle
                          ? setActiveTab(item.tab)
                          : setDrawerOpen(true)
                      }
                      className="text-left bg-white border border-slate-200/90 hover:border-indigo-300 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all group cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${item.dot}`}
                          />
                          <span className="font-display font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                            {item.tab}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-slate-400 group-hover:text-indigo-600 transition-colors">
                          {item.handle ? `@${item.handle}` : "Connect →"}
                        </span>
                      </div>
                      <div className="font-display text-2xl font-bold text-slate-900">
                        {item.primary}
                      </div>
                      <div className="font-mono text-xs text-slate-500 mt-1 capitalize">
                        {item.secondary}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ══════════════ LEETCODE TAB ══════════════ */}
            {activeTab === "LeetCode" &&
              (!handles.leetcode ? (
                <EmptyPlatformState
                  platform="LeetCode"
                  onConnect={() => setDrawerOpen(true)}
                />
              ) : (
                <div className="space-y-6 animate-fade-in">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <KpiTile
                      label="Total Solved"
                      value={lc.totalSolved || 0}
                      accent="text-indigo-600"
                      subtext={`@${handles.leetcode}`}
                    />
                    <KpiTile
                      label="Contest Rating"
                      value={
                        lc.contestRating ? Math.round(lc.contestRating) : "—"
                      }
                      accent="text-slate-900"
                      subtext={`${lc.attendedContestsCount || lc.contestHistory?.length || 0} contests`}
                      delay={60}
                    />
                    <KpiTile
                      label="Global Rank"
                      value={
                        lc.globalRanking
                          ? `#${lc.globalRanking.toLocaleString()}`
                          : "—"
                      }
                      accent="text-cyan-600"
                      delay={120}
                    />
                    <KpiTile
                      label="LC Streak"
                      value={`${lcDisplayStreak}d`}
                      subtext={
                        lcBestStreak
                          ? `Best: ${lcBestStreak}d`
                          : "Consecutive active days"
                      }
                      accent="text-emerald-600"
                      delay={180}
                    />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                      <div>
                        <h3 className="font-display text-lg font-bold text-slate-900">
                          Difficulty Split
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Problem distribution by tier
                        </p>
                      </div>

                      <div className="space-y-4 my-6">
                        {[
                          {
                            label: "Easy",
                            count: easy,
                            color: "bg-emerald-500",
                            text: "text-emerald-700",
                          },
                          {
                            label: "Medium",
                            count: med,
                            color: "bg-amber-500",
                            text: "text-amber-700",
                          },
                          {
                            label: "Hard",
                            count: hard,
                            color: "bg-rose-500",
                            text: "text-rose-700",
                          },
                        ].map((row) => {
                          const pct = ((row.count / lcTotal) * 100).toFixed(1);
                          return (
                            <div key={row.label} className="space-y-1.5">
                              <div className="flex justify-between font-mono text-xs">
                                <span className={`font-semibold ${row.text}`}>
                                  {row.label}
                                </span>
                                <span className="text-slate-800 font-semibold">
                                  {row.count}{" "}
                                  <span className="text-slate-400 font-normal">
                                    ({pct}%)
                                  </span>
                                </span>
                              </div>
                              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${row.color} rounded-full transition-all duration-700`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex justify-between font-mono text-xs text-slate-500">
                        <span>Hard-to-Easy Ratio</span>
                        <span className="text-slate-900 font-bold">
                          {easy > 0 ? (hard / easy).toFixed(2) : "0.00"}
                        </span>
                      </div>
                    </div>

                    <div className="lg:col-span-7">
                      <RatingTrajectoryChart
                        history={lc.contestHistory}
                        title="LeetCode Contest Rating"
                        stroke="#f59e0b"
                        gradientId="lcRatingGrad"
                      />
                    </div>
                  </div>

                  <ActivityHeatmap
                    rawData={lc.submissionCalendar}
                    title="LeetCode Submission Heatmap"
                    variant="amber"
                  />

                  <ContestHistoryTable
                    history={lc.contestHistory}
                    platform="LeetCode"
                  />
                </div>
              ))}

            {/* ══════════════ CODEFORCES TAB ══════════════ */}
            {activeTab === "Codeforces" &&
              (!handles.codeforces ? (
                <EmptyPlatformState
                  platform="Codeforces"
                  onConnect={() => setDrawerOpen(true)}
                />
              ) : (
                <div className="space-y-6 animate-fade-in">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <KpiTile
                      label="Current Rating"
                      value={cf.rating || "—"}
                      accent={cfTier.text}
                      subtext={`@${handles.codeforces}`}
                    />
                    <KpiTile
                      label="Max Rating"
                      value={cf.maxRating || "—"}
                      accent={
                        getRankTier(cf.maxRank || cf.maxRating, "codeforces")
                          .text
                      }
                      delay={60}
                    />
                    <KpiTile
                      label="Current Rank"
                      value={cf.rank || "Unrated"}
                      accent={`${cfTier.text} capitalize text-2xl sm:text-3xl`}
                      delay={120}
                    />
                    <KpiTile
                      label="Peak Rank"
                      value={cf.maxRank || "Unrated"}
                      accent={`${getRankTier(cf.maxRank || cf.maxRating, "codeforces").text} capitalize text-2xl sm:text-3xl`}
                      delay={180}
                    />
                  </div>

                  <RatingTrajectoryChart
                    history={cf.ratingHistory}
                    title="Codeforces Rating Trajectory"
                    stroke="#2563eb"
                    gradientId="cfRatingGrad"
                  />

                  <ActivityHeatmap
                    rawData={cf.submissionCalendar}
                    title="Codeforces Submission Heatmap"
                    variant="blue"
                  />

                  <ContestHistoryTable
                    history={cf.ratingHistory}
                    platform="Codeforces"
                  />
                </div>
              ))}

            {/* ══════════════ CODECHEF TAB ══════════════ */}
            {activeTab === "CodeChef" &&
              (!handles.codechef ? (
                <EmptyPlatformState
                  platform="CodeChef"
                  onConnect={() => setDrawerOpen(true)}
                />
              ) : (
                <div className="space-y-6 animate-fade-in">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <KpiTile
                      label="Current Rating"
                      value={cc.currentRating || "—"}
                      accent="text-orange-600"
                      subtext={`@${handles.codechef}`}
                    />
                    <KpiTile
                      label="Highest Rating"
                      value={cc.highestRating || "—"}
                      accent="text-indigo-600"
                      delay={60}
                    />
                    <KpiTile
                      label="Star Division"
                      value={cc.stars || "—"}
                      accent="text-amber-600"
                      delay={120}
                    />
                    <KpiTile
                      label="Global Rank"
                      value={
                        cc.globalRank
                          ? `#${Number(cc.globalRank).toLocaleString()}`
                          : "—"
                      }
                      subtext={
                        cc.countryRank
                          ? `Country: #${Number(cc.countryRank).toLocaleString()}`
                          : undefined
                      }
                      accent="text-slate-900"
                      delay={180}
                    />
                  </div>

                  <RatingTrajectoryChart
                    history={cc.ratingHistory || cc.contestHistory}
                    title="CodeChef Rating Trajectory"
                    stroke="#ea580c"
                    gradientId="ccRatingGrad"
                  />

                  <ContestHistoryTable
                    history={cc.ratingHistory || cc.contestHistory}
                    platform="CodeChef"
                  />
                </div>
              ))}

            {/* ══════════════ ATCODER TAB ══════════════ */}
            {activeTab === "AtCoder" &&
              (!handles.atcoder ? (
                <EmptyPlatformState
                  platform="AtCoder"
                  onConnect={() => setDrawerOpen(true)}
                />
              ) : (
                <div className="space-y-6 animate-fade-in">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <KpiTile
                      label="Algorithm Rating"
                      value={at.rating || "—"}
                      accent={atTier.text}
                      subtext={`@${handles.atcoder}`}
                    />
                    <KpiTile
                      label="Highest Rating"
                      value={at.maxRating || "—"}
                      accent={getRankTier(at.maxRating, "atcoder").text}
                      delay={60}
                    />
                    <KpiTile
                      label="Global Rank"
                      value={
                        at.rank ? `#${Number(at.rank).toLocaleString()}` : "—"
                      }
                      accent="text-slate-900"
                      delay={120}
                    />
                    <KpiTile
                      label="Rated Contests"
                      value={at.contests ?? at.ratingHistory?.length ?? 0}
                      accent="text-cyan-600"
                      delay={180}
                    />
                  </div>

                  <RatingTrajectoryChart
                    history={at.ratingHistory || at.contestHistory}
                    title="AtCoder Rating Trajectory"
                    stroke="#0891b2"
                    gradientId="acRatingGrad"
                  />

                  <ContestHistoryTable
                    history={at.ratingHistory || at.contestHistory}
                    platform="AtCoder"
                  />
                </div>
              ))}

            {/* ══════════════ GITHUB TAB ══════════════ */}
            {activeTab === "GitHub" &&
              (!handles.github ? (
                <EmptyPlatformState
                  platform="GitHub"
                  onConnect={() => setDrawerOpen(true)}
                />
              ) : (
                <div className="space-y-6 animate-fade-in">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <KpiTile
                      label="Public Repos"
                      value={gh.publicRepos ?? 0}
                      accent="text-slate-900"
                      subtext={`@${handles.github}`}
                    />
                    <KpiTile
                      label="Total Stars"
                      value={gh.totalStars ?? 0}
                      accent="text-amber-600"
                      delay={60}
                    />
                    <KpiTile
                      label="Contributions"
                      value={(gh.totalContributions || 0).toLocaleString()}
                      accent="text-emerald-600"
                      delay={120}
                    />
                    <KpiTile
                      label="Commit Streak"
                      value={`${gh.currentStreak || 0}d`}
                      accent="text-indigo-600"
                      delay={180}
                    />
                  </div>

                  {(gh.contributionCalendar || gh.calendar) && (
                    <ActivityHeatmap
                      rawData={gh.contributionCalendar || gh.calendar}
                      title="GitHub Contribution Graph"
                      variant="emerald"
                    />
                  )}

                  <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
                    <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
                      Language Footprint
                    </h3>
                    <p className="text-xs text-slate-400 mb-5">
                      Byte-weighted distribution across repositories
                    </p>

                    {gh.languages && Object.keys(gh.languages).length > 0 ? (
                      (() => {
                        const sorted = Object.entries(gh.languages)
                          .sort(([, a], [, b]) => b - a)
                          .slice(0, 8);
                        const totalBytes =
                          sorted.reduce((sum, [, b]) => sum + b, 0) || 1;
                        const barColors = [
                          "bg-indigo-600",
                          "bg-emerald-500",
                          "bg-amber-500",
                          "bg-blue-500",
                          "bg-violet-500",
                          "bg-rose-500",
                          "bg-cyan-500",
                          "bg-slate-400",
                        ];

                        return (
                          <div className="space-y-5">
                            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
                              {sorted.map(([lang, bytes], idx) => (
                                <div
                                  key={lang}
                                  title={`${lang}: ${((bytes / totalBytes) * 100).toFixed(1)}%`}
                                  className={`${barColors[idx % barColors.length]} h-full transition-all duration-500`}
                                  style={{
                                    width: `${(bytes / totalBytes) * 100}%`,
                                  }}
                                />
                              ))}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                              {sorted.map(([lang, bytes], idx) => (
                                <div
                                  key={lang}
                                  className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${barColors[idx % barColors.length]}`}
                                    />
                                    <span className="text-sm font-semibold text-slate-800 truncate">
                                      {lang}
                                    </span>
                                  </div>
                                  <span className="font-mono text-xs text-slate-500 shrink-0">
                                    {((bytes / totalBytes) * 100).toFixed(1)}%
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <p className="text-sm text-slate-500">
                        No repository language data available.
                      </p>
                    )}
                  </div>
                </div>
              ))}
          </>
        )}
      </div>

      <HandlesDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        handles={handles}
        onSave={handlesMutation.mutate}
        isSaving={handlesMutation.isPending}
      />
    </div>
  );
}
