import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import cpApi from '../api/cpApi';
import { Link } from 'react-router-dom';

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

const COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

function StatCard({ label, value, icon, gradient, delay = 0 }) {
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

export default function CodeforcesAnalytics() {
  const { data, isLoading } = useQuery({
    queryKey: ['cpStats', 'me'],
    queryFn: () => cpApi.getMyStats().then((r) => r.data.data),
  });

  const cf = data?.codeforces;

  const diffData = useMemo(() => {
    if (!cf?.diffHistogram) return [];
    return Object.entries(cf.diffHistogram)
      .map(([k, v]) => ({ name: k, value: v }))
      .sort((a, b) => (a.name === '3500+' ? 1 : b.name === '3500+' ? -1 : Number(a.name) - Number(b.name)));
  }, [cf?.diffHistogram]);

  const tagData = useMemo(() => {
    if (!cf?.tagBreakdown) return [];
    return cf.tagBreakdown.slice(0, 10).map(t => ({ name: t[0], value: t[1] }));
  }, [cf?.tagBreakdown]);

  const verdictData = useMemo(() => {
    if (!cf?.verdicts) return [];
    return Object.entries(cf.verdicts).map(([k, v]) => ({ name: k, value: v }));
  }, [cf?.verdicts]);

  const langData = useMemo(() => {
    if (!cf?.languages) return [];
    return Object.entries(cf.languages)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k, v]) => ({ name: k, value: v }));
  }, [cf?.languages]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (!cf || !cf.handle) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center">
        <h2 className="text-3xl font-display font-black mb-4">No Codeforces Data</h2>
        <p className="text-slate-500 mb-8">Please connect your Codeforces handle in the dashboard.</p>
        <Link to="/cp" className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold">Go to Dashboard</Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto pb-24 px-4 sm:px-6 lg:px-8 animate-fade-in font-sans space-y-10">
      
      {/* Header Profile Section */}
      <div className="relative w-full rounded-[40px] bg-slate-900 overflow-hidden shadow-2xl shadow-slate-900/40">
        <div className="absolute -top-[30%] -left-[10%] w-[60%] h-[150%] bg-blue-500 rounded-full mix-blend-screen filter blur-[120px] opacity-30 animate-pulse"></div>
        <div className="absolute -bottom-[20%] -right-[10%] w-[60%] h-[150%] bg-indigo-500 rounded-full mix-blend-screen filter blur-[140px] opacity-40"></div>
        
        <div className="relative z-10 px-8 py-16 flex flex-col md:flex-row items-center gap-8">
          {cf.avatar ? (
            <img src={cf.avatar} alt="CF Avatar" className="w-32 h-32 rounded-full border-4 border-white/20 shadow-2xl" />
          ) : (
            <div className="w-32 h-32 rounded-full bg-white/10 flex items-center justify-center text-4xl shadow-2xl">😎</div>
          )}
          <div className="text-center md:text-left text-white">
            <h1 className="text-5xl font-display font-black tracking-tight mb-2 drop-shadow-2xl">{cf.handle}</h1>
            <div className="flex flex-wrap gap-4 text-slate-300 font-medium">
              <span className="flex items-center gap-1">📍 {cf.country || 'Unknown Location'}</span>
              <span>•</span>
              <span className="capitalize">{cf.rank} ({cf.rating})</span>
              <span>•</span>
              <span className="capitalize">Max: {cf.maxRank} ({cf.maxRating})</span>
            </div>
          </div>
          <div className="md:ml-auto">
             <Link to="/cp" className="px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl font-bold text-white transition">← Back to Overview</Link>
          </div>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <StatCard label="Total Submissions" value={cf.totalSubmissions?.toLocaleString()} icon="📝" gradient={GRADIENTS.blue} />
        <StatCard label="Total Solved" value={cf.problemsSolved?.toLocaleString()} icon="✅" gradient={GRADIENTS.emerald} delay={100} />
        <StatCard label="Success Rate" value={`${cf.successRate?.toFixed(1) || 0}%`} icon="🎯" gradient={GRADIENTS.orange} delay={200} />
        <StatCard label="Avg Solved Rating" value={Math.round(cf.avgSolvedRating || 0)} icon="⚖️" gradient={GRADIENTS.indigo} delay={300} />
      </div>

      {/* AI Insights Section */}
      {cf.aiInsights && (
        <div className="bg-gradient-to-br from-indigo-50 to-white rounded-[32px] p-8 md:p-12 shadow-xl shadow-indigo-100/50 border border-indigo-100">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-2xl shadow-lg shadow-indigo-500/30">
              ✨
            </div>
            <div>
              <h2 className="text-3xl font-display font-black text-slate-900">AI Coach Insights</h2>
              <p className="text-slate-500 font-medium">Personalized feedback based on your Codeforces stats</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="bg-white rounded-[24px] p-6 shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">💪 Strongest Topics</h3>
                <div className="flex flex-wrap gap-2">
                  {cf.aiInsights.strongestTopics?.map(t => (
                    <span key={t} className="px-3 py-1.5 bg-emerald-50 text-emerald-700 font-bold text-sm rounded-lg border border-emerald-100">{t}</span>
                  ))}
                </div>
              </div>
              
              <div className="bg-white rounded-[24px] p-6 shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">🎯 Weakest Topics</h3>
                <div className="flex flex-wrap gap-2">
                  {cf.aiInsights.weakestTopics?.map(t => (
                    <span key={t} className="px-3 py-1.5 bg-rose-50 text-rose-700 font-bold text-sm rounded-lg border border-rose-100">{t}</span>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-white rounded-[24px] p-6 shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 mb-2">Practice Roadmap</h3>
                <p className="text-slate-600 font-medium leading-relaxed">{cf.aiInsights.practiceRoadmap}</p>
              </div>
              <div className="flex gap-4">
                <div className="flex-1 bg-white rounded-[24px] p-6 shadow-sm border border-slate-100 text-center">
                  <div className="text-slate-500 font-bold text-sm mb-1 uppercase tracking-wider">Readiness Score</div>
                  <div className="text-4xl font-black text-indigo-600">{cf.aiInsights.readinessScore}/100</div>
                </div>
                <div className="flex-1 bg-white rounded-[24px] p-6 shadow-sm border border-slate-100 text-center">
                  <div className="text-slate-500 font-bold text-sm mb-1 uppercase tracking-wider">Next Milestone</div>
                  <div className="text-xl font-bold text-slate-800 mt-2">{cf.aiInsights.nextMilestone}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Rating Chart */}
        <div className="bg-white/90 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-slate-200/40 border border-slate-100">
          <h3 className="font-display text-2xl font-black text-slate-900 mb-6 tracking-tight">Rating Trajectory</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cf.ratingHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRating" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="contest" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }} dy={12} minTickGap={30} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }} domain={['dataMin - 150', 'dataMax + 150']} />
                <Tooltip {...CHART_STYLE} cursor={{ stroke: '#4f46e5', strokeWidth: 1, strokeDasharray: '4 4' }} />
                <Area type="monotone" dataKey="rating" stroke="#4f46e5" strokeWidth={4} fillOpacity={1} fill="url(#colorRating)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Difficulty Chart */}
        <div className="bg-white/90 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-slate-200/40 border border-slate-100">
          <h3 className="font-display text-2xl font-black text-slate-900 mb-6 tracking-tight">Difficulty Breakdown</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={diffData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }} dy={12} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }} />
                <Tooltip {...CHART_STYLE} cursor={{ fill: '#f1f5f9' }} />
                <Bar dataKey="value" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tag Breakdown */}
        <div className="bg-white/90 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-slate-200/40 border border-slate-100">
          <h3 className="font-display text-2xl font-black text-slate-900 mb-6 tracking-tight">Top Tags</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tagData} layout="vertical" margin={{ top: 10, right: 10, left: 40, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 600 }} />
                <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }} />
                <Tooltip {...CHART_STYLE} cursor={{ fill: '#f1f5f9' }} />
                <Bar dataKey="value" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Verdicts & Languages */}
        <div className="bg-white/90 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-slate-200/40 border border-slate-100 flex flex-col md:flex-row gap-8">
          <div className="flex-1">
            <h3 className="font-display text-2xl font-black text-slate-900 mb-2 tracking-tight">Verdicts</h3>
            <div className="h-[200px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={verdictData} dataKey="value" cx="50%" cy="50%" innerRadius={60} outerRadius={80} stroke="none">
                    {verdictData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                  </Pie>
                  <Tooltip {...CHART_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-2 mt-4 justify-center">
              {verdictData.slice(0, 4).map((v, i) => (
                <div key={v.name} className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }}></span>
                  {v.name.replace(/_/g, ' ')}
                </div>
              ))}
            </div>
          </div>
          
          <div className="w-px bg-slate-200 hidden md:block"></div>

          <div className="flex-1">
            <h3 className="font-display text-2xl font-black text-slate-900 mb-2 tracking-tight">Languages</h3>
            <div className="h-[200px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={langData} dataKey="value" cx="50%" cy="50%" innerRadius={60} outerRadius={80} stroke="none">
                    {langData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[(index + 3) % COLORS.length]} />)}
                  </Pie>
                  <Tooltip {...CHART_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-2 mt-4 justify-center">
              {langData.slice(0, 3).map((l, i) => (
                <div key={l.name} className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[(i + 3) % COLORS.length] }}></span>
                  {l.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      
    </div>
  );
}
