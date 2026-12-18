import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * HeatmapCalendar — Unified 365-day activity heatmap across
 * LeetCode, Codeforces, GitHub, and CodeChef.
 *
 * Accepts either:
 *   1. Multi-platform map: { "YYYY-MM-DD": { leetcode: 3, github: 2 } }
 *   2. Flat count map:     { "YYYY-MM-DD": 5 }
 *   3. Unix timestamp map: { "1797465600": 5 } (or JSON string)
 */

const DAYS_TO_SHOW = 365;
const WEEKS = Math.ceil(DAYS_TO_SHOW / 7);

const PLATFORM_COLORS = {
  leetcode: "#4F46E5",
  codeforces: "#4A90D9",
  github: "#1EAA5C",
  codechef: "#9B5DEB",
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function toDateKey(rawKey) {
  const key = String(rawKey || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return key;
  if (/^\d{10}$/.test(key)) {
    return new Date(parseInt(key, 10) * 1000).toISOString().slice(0, 10);
  }
  if (/^\d{13}$/.test(key)) {
    return new Date(parseInt(key, 10)).toISOString().slice(0, 10);
  }
  return null;
}

function normalizeActivityData(rawData, defaultPlatform = "leetcode") {
  if (!rawData) return {};

  let input = rawData;
  if (typeof rawData === "string") {
    try {
      input = JSON.parse(rawData);
    } catch {
      return {};
    }
  }

  if (input instanceof Map) {
    input = Object.fromEntries(input);
  }

  if (typeof input !== "object" || Array.isArray(input)) return {};

  const normalized = {};

  for (const [rawKey, value] of Object.entries(input)) {
    const dateKey = toDateKey(rawKey);
    if (!dateKey || value == null) continue;

    if (!normalized[dateKey]) normalized[dateKey] = {};

    if (typeof value === "number" || typeof value === "string") {
      const count = Number(value) || 0;
      if (count > 0) {
        normalized[dateKey][defaultPlatform] =
          (normalized[dateKey][defaultPlatform] || 0) + count;
      }
    } else if (typeof value === "object") {
      for (const [platform, rawCount] of Object.entries(value)) {
        const count = Number(rawCount) || 0;
        if (count > 0) {
          normalized[dateKey][platform] =
            (normalized[dateKey][platform] || 0) + count;
        }
      }
    }
  }

  return normalized;
}

function buildDayGrid(normalizedData = {}) {
  const now = new Date();
  const todayUtcMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  const days = [];
  for (let i = DAYS_TO_SHOW - 1; i >= 0; i--) {
    const d = new Date(todayUtcMs - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const sources = normalizedData[key] || {};
    const total = Object.values(sources).reduce(
      (sum, v) => sum + (Number(v) || 0),
      0,
    );
    days.push({ date: d, key, sources, total });
  }
  return days;
}

function getIntensity(total) {
  if (total === 0) return 0;
  if (total <= 2) return 1;
  if (total <= 5) return 2;
  if (total <= 10) return 3;
  return 4;
}

function getCellColor(day) {
  if (day.total === 0) return null;
  const activePlatforms = Object.keys(day.sources).filter(
    (k) => (Number(day.sources[k]) || 0) > 0,
  );
  if (activePlatforms.length === 1) {
    return PLATFORM_COLORS[activePlatforms[0]] || "#4F46E5";
  }
  return "#4F46E5";
}

function getOpacity(total) {
  const intensities = [0, 0.35, 0.55, 0.78, 1.0];
  return intensities[getIntensity(total)];
}

function getMonthLabels(days) {
  const labels = [];
  let lastMonth = -1;
  days.forEach((day, i) => {
    const week = Math.floor(i / 7);
    const month = day.date.getUTCMonth();
    if (month !== lastMonth) {
      labels.push({ week, label: MONTHS[month] });
      lastMonth = month;
    }
  });
  return labels;
}

const Tooltip = ({ day, x, y }) => {
  if (!day) return null;
  const hasSources = day.total > 0;
  return (
    <div
      className="fixed z-50 pointer-events-none"
      style={{
        left: Math.min(x + 12, window.innerWidth - 190),
        top: Math.max(y - 12, 8),
      }}
    >
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl p-3 text-xs shadow-lg min-w-[165px]">
        <p className="font-mono text-slate-900 dark:text-zinc-100 mb-1.5 font-semibold">
          {day.date.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })}
        </p>
        {hasSources ? (
          <>
            <p className="text-slate-600 dark:text-zinc-300 mb-1.5 font-data">
              {day.total} {day.total === 1 ? "submission" : "submissions"}
            </p>
            {Object.entries(day.sources)
              .filter(([, v]) => (Number(v) || 0) > 0)
              .map(([platform, count]) => (
                <div key={platform} className="flex items-center gap-2 mt-1">
                  <span
                    className="inline-block w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: PLATFORM_COLORS[platform] || "#4F46E5",
                    }}
                  />
                  <span className="capitalize text-slate-500 dark:text-zinc-400">
                    {platform}
                  </span>
                  <span className="ml-auto font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {count}
                  </span>
                </div>
              ))}
          </>
        ) : (
          <p className="text-slate-500 dark:text-zinc-400">No activity</p>
        )}
      </div>
    </div>
  );
};

export default function HeatmapCalendar({
  activityData = {},
  defaultPlatform = "leetcode",
  className = "",
}) {
  const normalizedData = useMemo(
    () => normalizeActivityData(activityData, defaultPlatform),
    [activityData, defaultPlatform],
  );

  const days = useMemo(() => buildDayGrid(normalizedData), [normalizedData]);
  const monthLabels = useMemo(() => getMonthLabels(days), [days]);

  const [tooltip, setTooltip] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [visibleWeeks, setVisibleWeeks] = useState(0);
  const containerRef = useRef(null);

  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (prefersReduced) {
      setVisibleWeeks(WEEKS);
      return;
    }
    let frame;
    const totalDuration = 700;
    const start = performance.now();
    const animate = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / totalDuration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVisibleWeeks(Math.ceil(eased * WEEKS));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [prefersReduced]);

  const weeks = useMemo(() => {
    const cols = [];
    for (let w = 0; w < WEEKS; w++) {
      cols.push(days.slice(w * 7, w * 7 + 7));
    }
    return cols;
  }, [days]);

  const handleMouseMove = (e, day) => {
    setTooltip(day);
    setTooltipPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <div className={className} ref={containerRef}>
      <div className="relative overflow-x-auto pb-1">
        {/* Month labels */}
        <div className="flex mb-1" style={{ gap: "2px" }}>
          {weeks.map((_, wi) => {
            const label = monthLabels.find((m) => m.week === wi);
            return (
              <div
                key={wi}
                className="flex-shrink-0 text-[10px] font-mono text-slate-500 dark:text-zinc-400"
                style={{ width: 11 }}
              >
                {label?.label || ""}
              </div>
            );
          })}
        </div>

        {/* Grid */}
        <div className="flex" style={{ gap: "2px" }}>
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col" style={{ gap: "2px" }}>
              {week.map((day) => {
                const color = getCellColor(day);
                const opacity = getOpacity(day.total);
                const isVisible = wi < visibleWeeks;

                return (
                  <div
                    key={day.key}
                    className={`heatmap-cell ${
                      day.total === 0 ? "bg-slate-100 dark:bg-zinc-800/80" : ""
                    }`}
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 2,
                      backgroundColor: color || undefined,
                      opacity: isVisible ? (day.total === 0 ? 1 : opacity) : 0,
                      transition: prefersReduced
                        ? "none"
                        : `opacity 0.15s ease ${wi * 3}ms`,
                    }}
                    onMouseMove={(e) => handleMouseMove(e, day)}
                    onMouseLeave={() => setTooltip(null)}
                    title={`${day.key}: ${day.total} submissions`}
                    role="img"
                    aria-label={`${day.key}: ${day.total} submissions`}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Platform legend */}
        <div className="flex items-center gap-4 mt-3 flex-wrap">
          {Object.entries(PLATFORM_COLORS).map(([platform, color]) => (
            <div key={platform} className="flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: color }}
              />
              <span className="text-[11px] font-mono capitalize text-slate-500 dark:text-zinc-400">
                {platform}
              </span>
            </div>
          ))}
          <div className="ml-auto flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-zinc-400">
            <span>Less</span>
            {[0.2, 0.4, 0.6, 0.8, 1].map((op, i) => (
              <span
                key={i}
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  backgroundColor: "#4F46E5",
                  opacity: op,
                  display: "inline-block",
                }}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>

      {tooltip && <Tooltip day={tooltip} x={tooltipPos.x} y={tooltipPos.y} />}
    </div>
  );
}
