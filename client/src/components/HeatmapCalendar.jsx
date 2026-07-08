import React, { useEffect, useRef, useState } from 'react';

/**
 * HeatmapCalendar — THE signature element of PlaceHub.
 * Merges activity from LeetCode + Codeforces + GitHub + CodeChef
 * into one unified daily calendar view.
 *
 * Motion: cells fill in left-to-right on mount (~800ms).
 * Respects prefers-reduced-motion.
 */

const DAYS_TO_SHOW = 365;
const WEEKS = Math.ceil(DAYS_TO_SHOW / 7);

const PLATFORM_COLORS = {
  leetcode: '#4F46E5',
  codeforces: '#4A90D9',
  github: '#1EAA5C',
  codechef: '#9B5DEB',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildDayGrid(activityData = {}) {
  const today = new Date();
  const days = [];
  for (let i = DAYS_TO_SHOW - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const sources = activityData[key] || {};
    const total = Object.values(sources).reduce((s, v) => s + (v || 0), 0);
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
  if (day.total === 0) return '#F1F5F9';
  const sources = Object.keys(day.sources).filter((k) => (day.sources[k] || 0) > 0);
  if (sources.length === 1) {
    return PLATFORM_COLORS[sources[0]] || '#4F46E5';
  }
  // Multi-platform day — purple/ember gradient indicator
  return '#4F46E5';
}

function getOpacity(total) {
  const intensities = [0, 0.3, 0.5, 0.75, 1.0];
  return intensities[getIntensity(total)];
}

function getMonthLabels(days) {
  const labels = [];
  let lastMonth = -1;
  days.forEach((day, i) => {
    const week = Math.floor(i / 7);
    const month = day.date.getMonth();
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
      style={{ left: x + 12, top: y - 8 }}
    >
      <div className="bg-slate-100 border border-slate-200 rounded-xl p-3 text-xs shadow-card min-w-[160px]">
        <p className="font-mono text-slate-900 mb-2">
          {day.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
        </p>
        {hasSources ? (
          <>
            <p className="text-slate-600 mb-1.5 font-data">{day.total} total contributions</p>
            {Object.entries(day.sources)
              .filter(([, v]) => v > 0)
              .map(([platform, count]) => (
                <div key={platform} className="flex items-center gap-2 mt-1">
                  <span
                    className="inline-block w-2 h-2 rounded-full"
                    style={{ backgroundColor: PLATFORM_COLORS[platform] }}
                  />
                  <span className="capitalize text-slate-500">{platform}</span>
                  <span className="ml-auto font-data text-slate-900">{count}</span>
                </div>
              ))}
          </>
        ) : (
          <p className="text-slate-500">No activity</p>
        )}
      </div>
    </div>
  );
};

export default function HeatmapCalendar({ activityData = {}, className = '' }) {
  const days = buildDayGrid(activityData);
  const monthLabels = getMonthLabels(days);

  const [tooltip, setTooltip] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [visibleWeeks, setVisibleWeeks] = useState(0);
  const containerRef = useRef(null);

  // Check for reduced motion preference
  const prefersReduced = typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Orchestrated fill animation — left to right, week by week
  useEffect(() => {
    if (prefersReduced) {
      setVisibleWeeks(WEEKS);
      return;
    }
    let frame;
    const totalDuration = 800;
    const start = performance.now();
    const animate = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / totalDuration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setVisibleWeeks(Math.ceil(eased * WEEKS));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [prefersReduced]);

  // Weeks: columns, days within week: rows
  const weeks = [];
  for (let w = 0; w < WEEKS; w++) {
    weeks.push(days.slice(w * 7, w * 7 + 7));
  }

  const handleMouseMove = (e, day) => {
    setTooltip(day);
    setTooltipPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <div className={`${className}`} ref={containerRef}>
      {/* Month labels */}
      <div className="relative overflow-x-auto">
        <div className="flex mb-1" style={{ gap: '2px' }}>
          {weeks.map((_, wi) => {
            const label = monthLabels.find((m) => m.week === wi);
            return (
              <div
                key={wi}
                className="flex-shrink-0 text-[10px] font-mono text-slate-500"
                style={{ width: 11 }}
              >
                {label?.label || ''}
              </div>
            );
          })}
        </div>

        {/* Grid */}
        <div className="flex" style={{ gap: '2px' }}>
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col" style={{ gap: '2px' }}>
              {week.map((day) => {
                const color = getCellColor(day);
                const opacity = getOpacity(day.total);
                const isVisible = wi < visibleWeeks;

                return (
                  <div
                    key={day.key}
                    className="heatmap-cell"
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 2,
                      backgroundColor: day.total === 0 ? '#F1F5F9' : color,
                      opacity: isVisible ? (day.total === 0 ? 1 : opacity) : 0,
                      transition: prefersReduced
                        ? 'none'
                        : `opacity 0.15s ease ${wi * 3}ms`,
                    }}
                    onMouseMove={(e) => handleMouseMove(e, day)}
                    onMouseLeave={() => setTooltip(null)}
                    title={`${day.key}: ${day.total} contributions`}
                    role="img"
                    aria-label={`${day.key}: ${day.total} contributions`}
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
              <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: color }} />
              <span className="text-[11px] font-mono capitalize text-slate-500">{platform}</span>
            </div>
          ))}
          <div className="ml-auto flex items-center gap-1 text-[10px] font-mono text-slate-500">
            <span>Less</span>
            {[0.15, 0.35, 0.55, 0.75, 1].map((op, i) => (
              <span
                key={i}
                style={{
                  width: 10, height: 10, borderRadius: 2,
                  backgroundColor: '#4F46E5',
                  opacity: op,
                  display: 'inline-block',
                }}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>

      {tooltip && (
        <Tooltip day={tooltip} x={tooltipPos.x} y={tooltipPos.y} />
      )}
    </div>
  );
}
