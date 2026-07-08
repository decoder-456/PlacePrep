import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import cpApi from '../api/cpApi';
import profileApi from '../api/profileApi';
import HeatmapCalendar from '../components/HeatmapCalendar';
import { getRatingTier } from '../components/ui';

const GRADIENTS = {
  emerald: "from-emerald-400 to-teal-500 shadow-emerald-500/20",
  orange: "from-orange-400 to-rose-400 shadow-orange-500/20",
  indigo: "from-indigo-400 to-cyan-400 shadow-indigo-500/20",
  blue: "from-blue-500 to-indigo-500 shadow-blue-500/20",
  purple: "from-fuchsia-500 to-purple-600 shadow-purple-500/20",
};

function PremiumStatCard({ label, value, icon, gradient, delay = 0, trendLabel }) {
  return (
    <div 
      className="bg-white rounded-[24px] p-6 shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden group animate-slide-up hover:-translate-y-1 hover:shadow-xl transition-all duration-300"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${gradient} rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 opacity-10 group-hover:opacity-30 transition-opacity duration-500`}></div>
      <div className="flex justify-between items-start relative z-10 mb-4">
        <span className="text-slate-500 font-semibold text-sm">{label}</span>
        <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${gradient} text-white flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform duration-300`}>
          {icon}
        </div>
      </div>
      <div className="relative z-10">
        <h3 className="font-display font-bold text-4xl text-slate-900 tracking-tight">{value}</h3>
        {trendLabel && <p className="text-xs font-bold text-slate-400 mt-2">{trendLabel}</p>}
      </div>
    </div>
  );
}

function buildHeatmapData(cpStats) {
  if (!cpStats) return {};
  const merged = {};
  const addCalendar = (rawCalendar, platform) => {
    if (!rawCalendar) return;
    let calendar = rawCalendar;
    if (typeof calendar === 'string') {
      try { calendar = JSON.parse(calendar); } catch (e) { calendar = {}; }
    }
    const entries = calendar instanceof Map
      ? [...calendar.entries()]
      : Object.entries(calendar);
    entries.forEach(([dateOrTs, count]) => {
      let key = dateOrTs;
      // LeetCode stores timestamps in seconds
      if (/^\d{10}$/.test(String(dateOrTs))) {
        key = new Date(Number(dateOrTs) * 1000).toISOString().slice(0, 10);
      }
      if (!merged[key]) merged[key] = {};
      merged[key][platform] = (merged[key][platform] || 0) + (count || 0);
    });
  };

  addCalendar(cpStats.leetcode?.submissionCalendar, 'leetcode');
  let ghCalendar = cpStats.github?.contributionCalendar;
  if (typeof ghCalendar === 'string') {
    try { ghCalendar = JSON.parse(ghCalendar); } catch(e) { ghCalendar = []; }
  }
  if (Array.isArray(ghCalendar)) {
    addCalendar(ghCalendar.reduce((acc, d) => {
      acc[d.date] = d.count; return acc;
    }, {}), 'github');
  }

  let cfHistory = cpStats.codeforces?.ratingHistory;
  if (typeof cfHistory === 'string') {
    try { cfHistory = JSON.parse(cfHistory); } catch(e) { cfHistory = []; }
  }
  if (Array.isArray(cfHistory)) {
    cfHistory.forEach((entry) => {
      if (entry.date) {
        const key = new Date(entry.date).toISOString().slice(0, 10);
        if (!merged[key]) merged[key] = {};
        merged[key].codeforces = (merged[key].codeforces || 0) + 1;
      }
    });
  }
  
  return merged;
}



function ContestItem({ icon, title, time, actionText, url }) {
  return (
    <div className="flex items-center gap-4 py-4 border-b border-slate-100 last:border-0 group transition-all">
      <div className="w-12 h-12 flex items-center justify-center flex-shrink-0 bg-slate-50 rounded-2xl group-hover:bg-indigo-50 group-hover:text-indigo-600 group-hover:scale-110 transition-all duration-300">
        <span className="text-2xl font-bold">{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-bold text-slate-900 truncate group-hover:text-indigo-700 transition-colors">{title}</p>
        <p className="text-[12px] font-medium text-slate-500 truncate mt-0.5">{time}</p>
      </div>
      <a 
        href={url || '#'} 
        target="_blank" 
        rel="noreferrer"
        className="px-4 py-2 bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white text-[12px] font-bold rounded-xl transition-all duration-300 text-center shadow-sm"
      >
        {actionText}
      </a>
    </div>
  );
}





const calculateBestStreak = (heatmapData) => {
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
      if (diffDays === 1) {
        current++;
      } else {
        current = 1;
      }
    }
    best = Math.max(best, current);
    prevDate = date;
  }
  return best;
};

export default function Dashboard() {
  const { user, updateUser } = useAuthStore();

  const { data: cpStats, isLoading } = useQuery({
    queryKey: ['cpStats', 'me'],
    queryFn: () => cpApi.getMyStats().then((r) => r.data.data),
  });

  const heatmapData = useMemo(() => buildHeatmapData(cpStats), [cpStats]);
  const bestStreak = useMemo(() => calculateBestStreak(heatmapData), [heatmapData]);

  const totalProblems = cpStats?.aggregated?.totalProblems ?? 0;
  const currentStreak = cpStats?.aggregated?.overallStreak ?? 0;
  const totalContests = cpStats?.aggregated?.totalContests ?? 0;
  const lcRating = cpStats?.leetcode?.contestRating ?? 0;
  const cfRating = cpStats?.codeforces?.rating ?? 0;
  
  const lcTier = getRatingTier(lcRating, 'lc');
  const cfTier = getRatingTier(cfRating, 'cf');

  const { data: upcomingContests, isLoading: isLoadingContests } = useQuery({
    queryKey: ['upcomingContestsV2'],
    queryFn: async () => {
      try {
        let allContests = [];
        
        // Codeforces Contests
        try {
          const res = await fetch('https://codeforces.com/api/contest.list?gym=false');
          const data = await res.json();
          if (data.status === 'OK') {
            const cfContests = data.result
              .filter((c) => c.phase === 'BEFORE')
              .map((c) => {
                const date = new Date(c.startTimeSeconds * 1000);
                const diffDays = Math.ceil((date - new Date()) / (1000 * 60 * 60 * 24));
                const timeText = diffDays > 0 ? `In ${diffDays} days` : 'Today';
                return {
                  icon: '📊',
                  title: c.name,
                  time: `${timeText} · Codeforces`,
                  actionText: 'Register Now',
                  url: `https://codeforces.com/contest/${c.id}`,
                  dateTs: c.startTimeSeconds * 1000
                };
              });
            allContests = [...allContests, ...cfContests];
          }
        } catch (e) {}

        // LeetCode Contests
        try {
          const lcRes = await fetch('https://leetcode.com/graphql', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({query: '{ topTwoContests { title titleSlug startTime duration } }'})
          });
          const lcData = await lcRes.json();
          if (lcData?.data?.topTwoContests) {
            const lcContests = lcData.data.topTwoContests
              .filter(c => {
                const startTimeMs = c.startTime * 1000;
                const now = Date.now();
                const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
                return startTimeMs > now && startTimeMs < now + oneWeekMs;
              })
              .map(c => {
                const date = new Date(c.startTime * 1000);
                const diffDays = Math.ceil((date - new Date()) / (1000 * 60 * 60 * 24));
                const timeText = diffDays > 0 ? `In ${diffDays} days` : 'Today';
                return {
                  icon: '</>',
                  title: c.title,
                  time: `${timeText} · LeetCode`,
                  actionText: 'Register Now',
                  url: `https://leetcode.com/contest/${c.titleSlug}`,
                  dateTs: c.startTime * 1000
                };
            });
            allContests = [...allContests, ...lcContests];
          }
        } catch (e) {}

        return allContests
          .sort((a, b) => a.dateTs - b.dateTs)
          .slice(0, 3);
      } catch (e) {
        return [];
      }
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });



  const hasCpData = !!cpStats?.leetcode?.totalSolved || !!cpStats?.codeforces?.rating;

  return (
    <div className="max-w-[1200px] mx-auto animate-fade-in p-4 lg:p-8 pb-20">
      {/* ── Premium Hero Section ── */}
      <div className="relative w-full rounded-[40px] bg-slate-900 overflow-hidden mb-10 shadow-2xl">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[150%] bg-indigo-500 rounded-full mix-blend-screen filter blur-[100px] opacity-40 animate-pulse"></div>
        <div className="absolute -bottom-[20%] -right-[10%] w-[60%] h-[150%] bg-emerald-500 rounded-full mix-blend-screen filter blur-[120px] opacity-30"></div>
        
        <div className="relative z-10 px-8 py-12 md:px-12 md:py-16 flex flex-col md:flex-row items-center justify-between gap-10">
          <div className="text-center md:text-left">
            <h1 className="text-4xl md:text-5xl font-display font-black text-white tracking-tight mb-4 drop-shadow-lg">
              Good morning, <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-indigo-400">{user?.name?.split(' ')[0] ?? 'there'}</span> 👋
            </h1>
            <p className="text-slate-300 text-lg font-medium max-w-lg leading-relaxed">
              Let's keep your placement prep consistent and effective today.
            </p>
          </div>
          <Link to="/cp" className="group relative inline-flex items-center justify-center px-8 py-4 font-bold text-white transition-all duration-300 bg-white/10 border border-white/20 rounded-[20px] backdrop-blur-xl hover:bg-white/20 hover:scale-105 active:scale-95 shadow-[0_0_40px_-10px_rgba(255,255,255,0.2)] flex-shrink-0">
            View full CP stats <span className="ml-2 group-hover:translate-x-1 transition-transform">→</span>
          </Link>
        </div>
      </div>

      {/* Stat row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-10">
        <PremiumStatCard
          label="Problems Solved"
          value={isLoading ? '…' : totalProblems.toLocaleString()}
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
          }
          gradient={GRADIENTS.orange}
          delay={0}
        />
        <PremiumStatCard
          label="Best Streak"
          value={isLoading ? '…' : `${bestStreak}d`}
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" /></svg>
          }
          gradient={GRADIENTS.indigo}
          delay={100}
        />
        <PremiumStatCard
          label="LeetCode Rating"
          value={isLoading ? '…' : lcRating || '—'}
          icon={<span className="text-2xl">🏆</span>}
          gradient={GRADIENTS.emerald}
          trendLabel="Top 18.32%"
          delay={200}
        />
        <PremiumStatCard
          label="Codeforces Rating"
          value={isLoading ? '…' : cfRating || '—'}
          icon={<span className="text-2xl">📊</span>}
          gradient={GRADIENTS.blue}
          trendLabel={cfTier.label}
          delay={300}
        />
      </div>

      {/* Main Content Layout */}
      <div className="flex flex-col gap-8">
        
        {/* Unified Activity - Full Width */}
        <div className="bg-white rounded-[32px] p-8 shadow-xl shadow-slate-200/40 border border-slate-100 relative overflow-hidden animate-slide-up w-full" style={{ animationDelay: '200ms' }}>
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
          <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
            <div>
              <h2 className="font-display text-2xl text-slate-900 font-bold tracking-tight">Unified Activity</h2>
              <p className="text-sm font-medium text-slate-500 mt-1">
                LeetCode · Codeforces · GitHub · CodeChef — Last 365 days
              </p>
            </div>
          </div>
          {isLoading ? (
            <div className="h-40 skeleton rounded-2xl" />
          ) : (
            <div className="w-full overflow-x-auto pb-2">
              <HeatmapCalendar activityData={heatmapData} />
            </div>
          )}
        </div>

        {/* Lower Section - 2 Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Upcoming Contests */}
          <div className="bg-white rounded-[32px] p-8 shadow-xl shadow-slate-200/40 border border-slate-100 relative overflow-hidden animate-slide-up" style={{ animationDelay: '220ms' }}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-slate-900 font-bold">Upcoming Contests</h2>
              <Link to="/contests" className="text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors">View All</Link>
            </div>
            <div className="flex flex-col gap-2">
              {isLoadingContests ? (
                <div className="space-y-4">
                  <div className="h-16 skeleton rounded-2xl"></div>
                  <div className="h-16 skeleton rounded-2xl"></div>
                </div>
              ) : upcomingContests?.length > 0 ? (
                upcomingContests.map((item, i) => (
                  <ContestItem key={i} {...item} />
                ))
              ) : (
                <p className="text-sm font-medium text-slate-400 py-4 text-center">No upcoming contests found.</p>
              )}
            </div>
          </div>

          {/* Keep the streak going card */}
          <div className="rounded-[32px] p-8 animate-slide-up bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-xl shadow-orange-500/30 relative overflow-hidden" style={{ animationDelay: '270ms' }}>
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-rose-600/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4 pointer-events-none"></div>
            <div className="flex justify-between items-start mb-12 relative z-10">
              <div>
                <h3 className="font-display font-black text-3xl mb-3 tracking-tight">Keep the streak going! 🔥</h3>
                <p className="text-base text-orange-50/90 font-medium leading-relaxed max-w-sm">Consistency today, success tomorrow. Every problem solved brings you closer to your dream offer.</p>
              </div>
              <span className="text-6xl filter drop-shadow-lg transform hover:scale-110 transition-transform cursor-default hover:rotate-12 duration-300">🚀</span>
            </div>
            <div className="flex flex-col gap-3 relative z-10">
              <div className="flex justify-between items-center text-sm font-bold text-orange-50">
                <span>{currentStreak} days logged</span>
                <span>Next Milestone: {Math.max(45, currentStreak + 10)} days</span>
              </div>
              <div className="h-4 bg-black/20 rounded-full overflow-hidden backdrop-blur-sm p-0.5">
                <div className="h-full bg-emerald-400 rounded-full shadow-[0_0_15px_rgba(52,211,153,0.6)] relative" style={{ width: `${Math.min(100, (currentStreak / Math.max(45, currentStreak + 10)) * 100)}%` }}>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-shimmer"></div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
