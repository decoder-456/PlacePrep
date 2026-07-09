import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip as ChartTooltip,
  ResponsiveContainer, CartesianGrid,
} from 'recharts';
import cpApi from '../api/cpApi';
import profileApi from '../api/profileApi';
import { useAuthStore } from '../store/authStore';
import { Link } from 'react-router-dom';

const TABS = ['Overview', 'LeetCode', 'Codeforces', 'CodeChef', 'AtCoder', 'GitHub'];

// Premium gradients for stats and badges
const GRADIENTS = {
  indigo: 'from-indigo-500 to-violet-500',
  emerald: 'from-emerald-400 to-teal-500',
  orange: 'from-orange-400 to-rose-400',
  blue: 'from-blue-400 to-cyan-500',
  purple: 'from-fuchsia-500 to-purple-600',
};

const CHART_STYLE = {
  style: { fontFamily: '"Space Grotesk", sans-serif', fontSize: 12, fontWeight: 600, color: '#1e293b' },
  wrapperStyle: { 
    backgroundColor: 'rgba(255, 255, 255, 0.85)', 
    backdropFilter: 'blur(16px)',
    border: '1px solid rgba(255, 255, 255, 0.4)', 
    borderRadius: 16, 
    padding: '12px 16px',
    boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.1), 0 8px 16px -6px rgba(0, 0, 0, 0.05)'
  },
};

// Premium Stat Card component specifically designed for this page
function PremiumStatCard({ label, value, icon, gradient, delay = 0 }) {
  return (
    <div 
      className="relative overflow-hidden rounded-[24px] p-[1px] group animate-slide-up transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-200/50"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-20 group-hover:opacity-50 transition-opacity duration-500 rounded-[24px]`}></div>
      <div className="relative h-full bg-white/90 backdrop-blur-2xl border border-white/60 rounded-[23px] p-6 shadow-sm transition-all duration-300">
        <div className="flex justify-between items-start mb-4">
          <div className="text-slate-500 font-medium tracking-wide text-sm">{label}</div>
          <div className={`w-11 h-11 rounded-[14px] bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-lg shadow-current/30 transform group-hover:scale-110 transition-transform duration-300`}>
            {icon}
          </div>
        </div>
        <div className="text-4xl font-display font-black text-slate-900 tracking-tight">
          {value ?? '—'}
        </div>
      </div>
    </div>
  );
}

function HandlesForm({ handles, onSave, isSaving }) {
  const [form, setForm] = useState(handles || {});
  const fields = [
    { key: 'leetcode', label: 'LeetCode', placeholder: 'your_username', color: 'from-yellow-400 to-indigo-500' },
    { key: 'codeforces', label: 'Codeforces', placeholder: 'handle123', color: 'from-blue-500 to-indigo-600' },
    { key: 'codechef', label: 'CodeChef', placeholder: 'chef_user', color: 'from-purple-600 to-purple-800' },
    { key: 'atcoder', label: 'AtCoder', placeholder: 'atcoder_user', color: 'from-slate-700 to-slate-900' },
    { key: 'github', label: 'GitHub', placeholder: 'githubuser', color: 'from-emerald-500 to-teal-600' },
  ];
  return (
    <div className="bg-white/70 backdrop-blur-3xl border border-white/80 rounded-[32px] p-8 sm:p-10 shadow-2xl shadow-slate-200/50 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
      
      <h3 className="font-display text-2xl text-slate-900 font-black mb-8 tracking-tight">Connect Platforms</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 relative z-10">
        {fields.map(({ key, label, placeholder, color }) => (
          <div key={key} className="group flex flex-col gap-2">
            <label className="flex items-center text-sm font-bold text-slate-700">
              <span className={`inline-block w-2.5 h-2.5 rounded-full bg-gradient-to-r ${color} mr-2 shadow-sm`}></span>
              {label}
            </label>
            <input
              id={`handle-${key}`}
              className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-4 py-3.5 text-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500/60 transition-all duration-300 font-medium placeholder:text-slate-400 placeholder:font-normal hover:bg-white shadow-sm"
              placeholder={placeholder}
              value={form[key] || ''}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
            />
          </div>
        ))}
      </div>
      <button
        className="relative overflow-hidden w-full sm:w-auto px-10 py-4 bg-slate-900 text-white rounded-xl font-bold tracking-wide transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/20 active:translate-y-0 disabled:opacity-70 disabled:hover:translate-y-0 z-10"
        onClick={() => onSave(form)}
        disabled={isSaving}
        id="save-handles-btn"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 opacity-0 hover:opacity-100 transition-opacity duration-500"></div>
        <span className="relative z-10 flex items-center justify-center gap-2">
          {isSaving ? (
            <>
              <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Saving...
            </>
          ) : 'Save Connections'}
        </span>
      </button>
    </div>
  );
}

const ProfileNotConnected = ({ platform, onGoToOverview }) => (
  <div className="py-24 flex flex-col items-center justify-center text-center animate-fade-in bg-white/60 backdrop-blur-2xl border border-white/80 rounded-[40px] shadow-2xl shadow-slate-200/40 mt-8">
    <div className="w-24 h-24 mb-6 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 rounded-[24px] flex items-center justify-center text-4xl shadow-inner border border-white">
      🔗
    </div>
    <h3 className="text-3xl font-display font-black text-slate-900 mb-4 tracking-tight">Connect {platform}</h3>
    <p className="text-slate-500 font-medium max-w-sm leading-relaxed mb-8 text-lg">
      Add your {platform} handle in the Overview tab to unlock your statistics and visualizations.
    </p>
    <button 
      onClick={onGoToOverview}
      className="px-8 py-3.5 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all duration-300 hover:shadow-lg hover:shadow-slate-900/20 hover:-translate-y-0.5"
    >
      Go to Overview
    </button>
  </div>
);

function PremiumContestHistory({ history = [], platform = 'Contests' }) {
  if (!history || !history.length) return null;
  return (
    <div className="bg-white/80 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-slate-200/40 border border-slate-100/80 mt-8 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-[60px] -translate-y-1/2 -translate-x-1/2 pointer-events-none"></div>
      <h3 className="font-display text-2xl font-black text-slate-900 mb-6 tracking-tight">{platform} History</h3>
      <div className="overflow-x-auto scrollbar-hide">
        <table className="w-full text-left border-collapse min-w-[500px]">
          <thead>
            <tr className="border-b-2 border-slate-100">
              <th className="pb-4 pt-2 px-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Contest Name</th>
              <th className="pb-4 pt-2 px-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-right">Rating</th>
              <th className="pb-4 pt-2 px-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-right">Rank</th>
            </tr>
          </thead>
          <tbody>
            {history.slice().reverse().slice(0, 15).map((entry, i) => (
              <tr key={i} className="group border-b border-slate-100 last:border-0 hover:bg-slate-50/80 transition-colors">
                <td className="py-4 px-4 text-sm font-semibold text-slate-700 group-hover:text-slate-900 transition-colors">
                  {entry.contestName || entry.contest?.title || entry.contest || 'Unknown Contest'}
                </td>
                <td className="py-4 px-4 text-sm font-data text-right font-bold text-indigo-600">
                  {Math.round(entry.newRating || entry.rating) || '—'}
                </td>
                <td className="py-4 px-4 text-sm font-data text-right font-semibold text-slate-500">
                  #{entry.rank?.toLocaleString() || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const HEATMAP_COLORS = {
  emerald: ['bg-slate-100', 'bg-emerald-200', 'bg-emerald-400', 'bg-emerald-600', 'bg-emerald-800'],
  indigo: ['bg-slate-100', 'bg-indigo-200', 'bg-indigo-400', 'bg-indigo-600', 'bg-indigo-800'],
  blue: ['bg-slate-100', 'bg-blue-200', 'bg-blue-400', 'bg-blue-600', 'bg-blue-800'],
};

function parseCalendarData(data, format) {
  if (!data) return {};
  if (format === 'github') {
    return data.reduce((acc, curr) => {
      acc[curr.date] = curr.count;
      return acc;
    }, {});
  }
  if (format === 'leetcode') {
    const acc = {};
    for (const [timestamp, count] of Object.entries(data)) {
      if (/^\d{10}$/.test(timestamp)) {
        const date = new Date(parseInt(timestamp, 10) * 1000).toISOString().split('T')[0];
        acc[date] = (acc[date] || 0) + count;
      }
    }
    return acc;
  }
  if (format === 'aggregated') {
    return data;
  }
  return {};
}

const generateHeatmapGrid = (dataDict) => {
  const weeks = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - 364);

  const firstDay = new Date(start);
  firstDay.setDate(firstDay.getDate() - firstDay.getDay());

  const tempDate = new Date(firstDay);
  while (tempDate <= today) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      if (tempDate > today) {
        week.push({ inRange: false });
      } else {
        const dStr = new Date(tempDate.getTime() - tempDate.getTimezoneOffset() * 60000).toISOString().split('T')[0];
        week.push({
          date: dStr,
          count: dataDict[dStr] || 0,
          inRange: tempDate >= start && tempDate <= today
        });
      }
      tempDate.setDate(tempDate.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
};

const calculateStreakStats = (dataDict) => {
  const dates = Object.keys(dataDict).filter(d => dataDict[d] > 0).sort();
  const activeDays = dates.length;
  if (!activeDays) return { currentStreak: 0, longestStreak: 0, activeDays: 0 };

  let longestStreak = 0;
  let tempStreak = 0;
  let prevDate = null;

  for (const date of dates) {
    if (!prevDate) {
      tempStreak = 1;
    } else {
      const d1 = new Date(prevDate);
      const d2 = new Date(date);
      const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
      if (diff === 1) {
        tempStreak++;
      } else {
        tempStreak = 1;
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);
    prevDate = date;
  }

  let currentStreak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().split('T')[0];
  
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = new Date(yesterday.getTime() - yesterday.getTimezoneOffset() * 60000).toISOString().split('T')[0];

  let isAlive = dataDict[todayStr] > 0 || dataDict[yesterdayStr] > 0;
  if (isAlive) {
    const tempDate = dataDict[todayStr] > 0 ? new Date(today) : new Date(yesterday);
    while (true) {
      const dStr = new Date(tempDate.getTime() - tempDate.getTimezoneOffset() * 60000).toISOString().split('T')[0];
      if (dataDict[dStr] > 0) {
        currentStreak++;
        tempDate.setDate(tempDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  return { currentStreak, longestStreak, activeDays };
};

function PremiumHeatmap({ rawData, format, title, colorBase }) {
  const dict = parseCalendarData(rawData, format);
  const weeks = generateHeatmapGrid(dict);
  const { currentStreak, longestStreak, activeDays } = calculateStreakStats(dict);
  
  const [tooltip, setTooltip] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const getColor = (count) => {
    const palette = HEATMAP_COLORS[colorBase] || HEATMAP_COLORS.indigo;
    if (count === 0) return palette[0];
    if (count <= 2) return palette[1];
    if (count <= 5) return palette[2];
    if (count <= 8) return palette[3];
    return palette[4];
  };

  const handleMouseMove = (e, day) => {
    if (day.inRange) {
      setTooltip(day);
      setTooltipPos({ x: e.clientX, y: e.clientY });
    }
  };

  return (
    <div className="bg-white/90 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-slate-200/40 border border-slate-100 mt-8 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-[60px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
      
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4 relative z-10">
        <h3 className="font-display text-2xl font-black text-slate-900 tracking-tight">{title}</h3>
        <div className="flex gap-4 sm:gap-8 text-sm">
          <div className="flex flex-col items-end">
            <span className="text-slate-400 font-bold uppercase tracking-wider text-xs mb-1">Active Days</span>
            <span className="font-black text-slate-700 text-lg">{activeDays}</span>
          </div>
          <div className="w-px h-10 bg-slate-200 hidden sm:block"></div>
          <div className="flex flex-col items-end">
            <span className="text-slate-400 font-bold uppercase tracking-wider text-xs mb-1">Current Streak</span>
            <span className="font-black text-emerald-600 text-lg">{currentStreak} <span className="text-xs font-medium">days</span></span>
          </div>
          <div className="w-px h-10 bg-slate-200 hidden sm:block"></div>
          <div className="flex flex-col items-end">
            <span className="text-slate-400 font-bold uppercase tracking-wider text-xs mb-1">Max Streak</span>
            <span className="font-black text-indigo-500 text-lg">{longestStreak} <span className="text-xs font-medium">days</span></span>
          </div>
        </div>
      </div>

      <div className="flex gap-[3px] overflow-x-auto pb-6 pt-2 scrollbar-hide relative z-10">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-[3px]">
            {week.map((day, di) => (
              <div 
                key={di} 
                className={`w-3 h-3 rounded-[3px] ${day.inRange ? getColor(day.count) : 'bg-transparent'} transition-all duration-200 ${day.inRange && 'hover:ring-2 hover:ring-indigo-400 hover:ring-offset-1 hover:scale-[1.1] cursor-pointer'}`}
                onMouseMove={(e) => handleMouseMove(e, day)}
                onMouseLeave={() => setTooltip(null)}
              />
            ))}
          </div>
        ))}
      </div>

      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none animate-fade-in"
          style={{ left: tooltipPos.x + 15, top: tooltipPos.y - 10 }}
        >
          <div className="bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-[14px] p-4 text-xs shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] min-w-[150px] text-white">
            <p className="font-mono text-slate-400 mb-2 uppercase tracking-widest text-[10px] font-bold">
              {new Date(tooltip.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
            <p className="font-display font-black text-lg flex items-center gap-2.5">
              <span className={`inline-block w-2.5 h-2.5 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.8)]`}></span>
              {tooltip.count} <span className="text-sm font-medium text-slate-300">submissions</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CpDashboard() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('Overview');
  const queryClient = useQueryClient();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['cpStats', 'me'],
    queryFn: () => cpApi.getMyStats().then((r) => r.data.data),
  });

  const syncMutation = useMutation({
    mutationFn: () => cpApi.sync(),
    onSuccess: () => {
      toast.success('Profiles synced successfully!', { icon: '✨' });
      queryClient.invalidateQueries(['cpStats', 'me']);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Sync failed'),
  });

  const handlesMutation = useMutation({
    mutationFn: (handles) => profileApi.saveCpHandles(handles),
    onSuccess: () => {
      toast.success('Handles connected! We will sync your data shortly.', { icon: '🔗' });
      queryClient.invalidateQueries(['cpStats', 'me']);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save handles'),
  });

  const lc = stats?.leetcode || {};
  const cf = stats?.codeforces || {};
  const cc = stats?.codechef || {};
  const at = stats?.atcoder || {};
  const gh = stats?.github || {};

  const activeHistory = activeTab === 'Codeforces' ? cf.ratingHistory : lc.contestHistory;
  const ratingHistory = (activeHistory || []).map((e, idx) => {
    let rawName = e.contestName || e.contest?.title || e.contest;
    if (typeof rawName !== 'string') rawName = `Contest ${idx + 1}`;
    return {
      name: rawName.length > 20 ? rawName.slice(0, 20) + '...' : rawName,
      rating: e.newRating || e.rating || 0,
    };
  }).slice(-20);

  const difficultyData = [
    { name: 'Easy', value: lc.easySolved || 0 },
    { name: 'Medium', value: lc.mediumSolved || 0 },
    { name: 'Hard', value: lc.hardSolved || 0 },
  ];

  return (
    <div className="max-w-6xl mx-auto pb-24 px-4 sm:px-6 lg:px-8 animate-fade-in font-sans">
      
      {/* ── Premium Hero Section ── */}
      <div className="relative w-full rounded-[40px] bg-slate-900 overflow-hidden mb-12 shadow-2xl shadow-slate-900/40">
        {/* Dynamic Abstract Background */}
        <div className="absolute -top-[30%] -left-[10%] w-[60%] h-[150%] bg-indigo-500 rounded-full mix-blend-screen filter blur-[120px] opacity-40 animate-pulse"></div>
        <div className="absolute -bottom-[20%] -right-[10%] w-[60%] h-[150%] bg-emerald-500 rounded-full mix-blend-screen filter blur-[140px] opacity-30"></div>
        <div className="absolute top-[10%] left-[50%] w-[40%] h-[100%] bg-violet-500 rounded-full mix-blend-screen filter blur-[100px] opacity-30"></div>
        
        {/* Glass Overlay Grid */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wNykiLz48L3N2Zz4=')] opacity-50 mix-blend-overlay"></div>

        <div className="relative z-10 px-8 py-20 md:px-14 md:py-24 flex flex-col md:flex-row items-center justify-between gap-12">
          <div className="text-center md:text-left">
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/10 border border-white/20 backdrop-blur-md mb-8 shadow-[0_4px_24px_-8px_rgba(255,255,255,0.2)] hover:bg-white/15 transition-colors cursor-default">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_rgba(52,211,153,0.8)]"></span>
              <span className="text-xs font-bold text-white uppercase tracking-[0.2em]">Live Sync Active</span>
            </div>
            <h1 className="text-5xl md:text-7xl font-display font-black text-white tracking-tight mb-6 drop-shadow-2xl">
              Coding <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 drop-shadow-sm">Genius</span>
            </h1>
            <p className="text-slate-300 text-lg md:text-xl font-medium max-w-lg leading-relaxed">
              Your aggregated competitive programming prowess, beautifully visualized across all major platforms.
            </p>
          </div>
          
          <button
            className="group relative inline-flex items-center justify-center px-10 py-5 font-bold text-white transition-all duration-300 bg-white/10 border border-white/20 rounded-[24px] backdrop-blur-xl hover:bg-white/20 hover:scale-[1.03] active:scale-[0.97] shadow-[0_0_40px_-10px_rgba(255,255,255,0.2)] hover:shadow-[0_0_60px_-15px_rgba(255,255,255,0.5)] flex-shrink-0"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            id="sync-profiles-btn"
          >
            <span className={`mr-4 text-2xl transition-transform duration-700 ${syncMutation.isPending ? 'animate-spin' : 'group-hover:rotate-180'}`}>
              ↻
            </span>
            <span className="text-lg tracking-wide">{syncMutation.isPending ? 'Synchronizing...' : 'Sync Data Now'}</span>
          </button>
        </div>
      </div>

      {/* ── Animated Floating Tabs ── */}
      <div className="flex justify-center mb-12 sticky top-[70px] z-30 px-2">
        <div className="flex gap-1.5 bg-white/80 backdrop-blur-2xl border border-white/80 rounded-full p-2 shadow-2xl shadow-slate-200/50 overflow-x-auto scrollbar-hide max-w-full">
          {TABS.map((tab) => (
            <button
              key={tab}
              id={`cp-tab-${tab.toLowerCase()}`}
              className={`relative px-6 py-3 rounded-full text-sm font-bold whitespace-nowrap transition-all duration-300 flex-shrink-0 z-10 ${
                activeTab === tab
                  ? 'text-white'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {activeTab === tab && (
                <div className="absolute inset-0 bg-slate-900 rounded-full shadow-lg shadow-slate-900/30 -z-10 animate-fade-in"></div>
              )}
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tab Content ── */}
      <div className="relative z-10">
        {activeTab === 'Overview' && (
          <div className="space-y-10 animate-slide-up">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
              <PremiumStatCard 
                label="Total Problems" 
                value={(stats?.aggregated?.totalProblems || 0).toLocaleString()} 
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                }
                gradient={GRADIENTS.indigo}
                delay={0}
              />
              <PremiumStatCard 
                label="Total Contests" 
                value={stats?.aggregated?.totalContests || 0} 
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                }
                gradient={GRADIENTS.emerald}
                delay={100}
              />
              <PremiumStatCard 
                label="Overall Streak" 
                value={`${stats?.aggregated?.overallStreak || 0}d`}
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
                  </svg>
                }
                gradient={GRADIENTS.indigo}
                delay={200}
              />
              <PremiumStatCard 
                label="Active Platforms" 
                value={[lc.totalSolved, cf.rating, cc.currentRating, at.rating, gh.publicRepos !== undefined ? true : false].filter(Boolean).length} 
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                }
                gradient={GRADIENTS.purple}
                delay={300}
              />
            </div>
            
            <HandlesForm
              handles={user?.cpHandles}
              onSave={handlesMutation.mutate}
              isSaving={handlesMutation.isPending}
            />
          </div>
        )}

        {activeTab === 'LeetCode' && (
          !user?.cpHandles?.leetcode ? (
            <ProfileNotConnected platform="LeetCode" onGoToOverview={() => setActiveTab('Overview')} />
          ) : (
          <div className="space-y-10 animate-slide-up">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8">
              <PremiumStatCard label="Solved" value={lc.totalSolved || 0} icon="🎯" gradient={GRADIENTS.indigo} />
              <PremiumStatCard label="Rating" value={lc.contestRating || '—'} icon="🏆" gradient={GRADIENTS.blue} delay={100} />
              <PremiumStatCard label="Global Rank" value={lc.globalRanking ? `#${lc.globalRanking.toLocaleString()}` : '—'} icon="🌍" gradient={GRADIENTS.indigo} delay={200} />
              <PremiumStatCard label="Streak" value={`${lc.streak || 0}d`} icon="🔥" gradient={GRADIENTS.emerald} delay={300} />
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-10">
              {/* Apple Health Style Difficulty Chart */}
              <div className="bg-white/90 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-slate-200/40 border border-slate-100 relative overflow-hidden transition-all duration-300 hover:shadow-slate-200/60">
                <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-500/10 rounded-full blur-[60px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                <h3 className="font-display text-2xl font-black text-slate-900 mb-8 tracking-tight">Difficulty Breakdown</h3>
                <div className="h-[250px] w-full mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={difficultyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorDifficulty" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f97316" stopOpacity={0.7}/>
                          <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 13, fontWeight: 700, fontFamily: 'Space Grotesk' }} dy={12} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }} />
                      <ChartTooltip {...CHART_STYLE} cursor={{ stroke: '#f97316', strokeWidth: 2, strokeDasharray: '5 5' }} />
                      <Area type="monotone" dataKey="value" stroke="#f97316" strokeWidth={4} fillOpacity={1} fill="url(#colorDifficulty)" activeDot={{ r: 8, strokeWidth: 0, fill: '#f97316', style: { filter: 'drop-shadow(0px 4px 6px rgba(249, 115, 22, 0.4))' } }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
              
              {/* LeetCode Badges or Info */}
              <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-[32px] p-10 shadow-2xl shadow-slate-900/30 text-white relative overflow-hidden transition-transform duration-300 hover:-translate-y-1">
                <div className="absolute top-0 right-0 w-full h-full bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wNykiLz48L3N2Zz4=')] opacity-40 mix-blend-overlay"></div>
                <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-indigo-500/20 rounded-full blur-[80px]"></div>
                
                <h3 className="font-display text-2xl font-black mb-10 relative z-10 text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-purple-500">LeetCode Insights</h3>
                
                <div className="space-y-8 relative z-10">
                  <div className="flex justify-between items-center pb-5 border-b border-slate-700/60">
                    <span className="text-slate-400 font-bold tracking-wide">Acceptance Rate</span>
                    <span className="font-display text-3xl font-black text-white">45.2%</span>
                  </div>
                  <div className="flex justify-between items-center pb-5 border-b border-slate-700/60">
                    <span className="text-slate-400 font-bold tracking-wide">Submissions</span>
                    <span className="font-display text-3xl font-black text-white">1,248</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-bold tracking-wide">Contests Attended</span>
                    <span className="font-display text-3xl font-black text-white">{lc.contestHistory?.length || 0}</span>
                  </div>
                </div>
              </div>
            </div>

            <PremiumHeatmap rawData={lc.submissionCalendar} format="leetcode" title="LeetCode Activity Heatmap" colorBase="indigo" />

            <PremiumContestHistory history={lc.contestHistory || []} platform="LeetCode" />
          </div>
          )
        )}

        {activeTab === 'Codeforces' && (
          !user?.cpHandles?.codeforces ? (
            <ProfileNotConnected platform="Codeforces" onGoToOverview={() => setActiveTab('Overview')} />
          ) : (
          <div className="space-y-10 animate-slide-up">
            <div className="flex justify-between items-center bg-indigo-50/50 p-6 rounded-[24px] border border-indigo-100">
              <div>
                <h3 className="text-xl font-display font-black text-indigo-900 mb-1">Codeforces Analytics</h3>
                <p className="text-indigo-600/80 text-sm font-medium">Explore deeper insights, topic analysis, and AI coaching for Codeforces.</p>
              </div>
              <Link to="/cp/codeforces" className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all hover:-translate-y-0.5 whitespace-nowrap">
                View Full Analytics →
              </Link>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8">
              <PremiumStatCard label="Rating" value={cf.rating || '—'} icon="⭐️" gradient={GRADIENTS.blue} />
              <PremiumStatCard label="Max Rating" value={cf.maxRating || '—'} icon="🚀" gradient={GRADIENTS.purple} delay={100} />
              <PremiumStatCard label="Rank" value={cf.rank || '—'} icon="👑" gradient={GRADIENTS.emerald} delay={200} />
              <PremiumStatCard label="Max Rank" value={cf.maxRank || '—'} icon="🏆" gradient={GRADIENTS.indigo} delay={300} />
            </div>

            <div className="bg-white/90 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-slate-200/40 border border-slate-100">
              <h3 className="font-display text-2xl font-black text-slate-900 mb-10 tracking-tight">Rating Trajectory</h3>
              <div className="h-[350px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={ratingHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorRating" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }} dy={12} minTickGap={30} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }} domain={['dataMin - 150', 'dataMax + 150']} />
                    <ChartTooltip {...CHART_STYLE} cursor={{ stroke: '#4f46e5', strokeWidth: 1, strokeDasharray: '4 4' }} />
                    <Area type="monotone" dataKey="rating" stroke="#4f46e5" strokeWidth={4} fillOpacity={1} fill="url(#colorRating)" activeDot={{ r: 8, fill: '#4f46e5', stroke: '#fff', strokeWidth: 3, style: { filter: 'drop-shadow(0px 4px 6px rgba(79, 70, 229, 0.5))' } }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            
            <PremiumContestHistory history={cf.ratingHistory || []} platform="Codeforces" />
          </div>
          )
        )}

        {activeTab === 'GitHub' && (
          !user?.cpHandles?.github ? (
            <ProfileNotConnected platform="GitHub" onGoToOverview={() => setActiveTab('Overview')} />
          ) : (
          <div className="space-y-10 animate-slide-up">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8">
              <PremiumStatCard label="Public Repos" value={gh.publicRepos || 0} icon="📦" gradient={GRADIENTS.emerald} />
              <PremiumStatCard label="Total Stars" value={gh.totalStars || 0} icon="⭐" gradient={GRADIENTS.indigo} delay={100} />
              <PremiumStatCard label="Contributions" value={gh.totalContributions || 0} icon="📈" gradient={GRADIENTS.blue} delay={200} />
              <PremiumStatCard label="Current Streak" value={`${gh.currentStreak || 0}d`} icon="🔥" gradient={GRADIENTS.indigo} delay={300} />
            </div>

            <div className="bg-white/90 backdrop-blur-xl rounded-[32px] p-10 shadow-2xl shadow-slate-200/40 border border-slate-100 relative overflow-hidden">
              <div className="absolute bottom-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-[80px] translate-y-1/3 translate-x-1/3 pointer-events-none"></div>
              <h3 className="font-display text-2xl font-black text-slate-900 mb-8 tracking-tight">Top Languages</h3>
              <div className="flex flex-wrap gap-4 relative z-10">
                {gh.languages && Object.keys(gh.languages).length > 0 ? (
                  Object.entries(gh.languages)
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 8)
                    .map(([lang, bytes]) => (
                      <div key={lang} className="px-5 py-3 bg-white border border-slate-200/80 rounded-2xl flex items-center gap-3 shadow-[0_4px_12px_rgb(0,0,0,0.03)] hover:shadow-[0_4px_12px_rgb(0,0,0,0.08)] hover:-translate-y-0.5 transition-all duration-200">
                        <span className="font-bold text-slate-700 text-lg">{lang}</span>
                        <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                          {(bytes / 1024).toFixed(1)} KB
                        </span>
                      </div>
                    ))
                ) : (
                  <p className="text-slate-500 font-medium">No language data found.</p>
                )}
              </div>
            </div>
          </div>
          )
        )}

        {(activeTab === 'CodeChef' || activeTab === 'AtCoder') && (
          !user?.cpHandles?.[activeTab.toLowerCase()] ? (
            <ProfileNotConnected platform={activeTab} onGoToOverview={() => setActiveTab('Overview')} />
          ) : (
          <div className="py-24 flex flex-col items-center justify-center text-center animate-fade-in bg-white/60 backdrop-blur-2xl border border-white/80 rounded-[40px] shadow-2xl shadow-slate-200/30 mt-8">
            <div className="w-24 h-24 mb-6 bg-gradient-to-br from-indigo-50 to-indigo-100 text-indigo-500 rounded-[24px] flex items-center justify-center text-4xl shadow-inner border border-white">
              🚧
            </div>
            <h3 className="text-3xl font-display font-black text-slate-900 mb-4 tracking-tight">Premium View Under Construction</h3>
            <p className="text-slate-500 font-medium max-w-sm leading-relaxed text-lg">
              We are working hard to bring the same breathtaking UI to the {activeTab} dashboard. Stay tuned!
            </p>
          </div>
          )
        )}
      </div>
    </div>
  );
}