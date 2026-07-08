import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import api from '../api/axiosInstance';

const COMPANIES = [
  "Google", "Amazon", "Microsoft", "Meta", "Apple", "Uber", "LinkedIn", "Adobe",
  "Atlassian", "Goldman Sachs", "JP Morgan", "Oracle", "Samsung", "Flipkart",
  "Walmart", "TCS", "IBM", "Visa", "Nike"
];

const TIMEFRAMES = [
  { id: '30d', label: 'Last 30 days' },
  { id: '3m', label: '3 Months' },
  { id: '6m', label: '6 Months' },
  { id: '6m+', label: '6+ Months' },
  { id: 'all', label: 'All Time' }
];

export default function CompanyProblems() {
  const { user } = useAuthStore();
  
  const [company, setCompany] = useState("google");
  const [timeframe, setTimeframe] = useState("all");
  const [view, setView] = useState("table"); // "table" | "topics"
  const [topic, setTopic] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [unsolvedOnly, setUnsolvedOnly] = useState(false);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  
  const [data, setData] = useState(null);
  const [progress, setProgress] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => { setPage(1); }, [company, timeframe, topic, difficulty, search]);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const q = new URLSearchParams({
          timeframe,
          page,
          limit: 50
        });
        if (topic !== "all") q.set("topic", topic);
        if (difficulty !== "all") q.set("difficulty", difficulty);
        if (search) q.set("search", search);

        // We use authApi as our base client (it has baseURL + interceptors)
        const res = await api.get(`/problems/${company}?${q.toString()}`);
        if (active) setData(res.data);

        if (user && active) {
          const progRes = await api.get(`/problems/progress/${company}`);
          setProgress(progRes.data);
        }
      } catch (err) {
        if (active) setError(err.response?.data?.message || err.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    return () => { active = false; };
  }, [company, timeframe, topic, difficulty, search, page, user]);

  const toggleSolved = async (problem) => {
    if (!user) return alert("Please log in to track progress");
    const newVal = !progress[problem.id]?.solved;
    setProgress(p => ({ ...p, [problem.id]: { ...p[problem.id], solved: newVal } }));
    try {
      await api.post("/problems/progress/toggle", {
        company, problemId: problem.id, problemTitle: problem.title, solved: newVal,
      });
    } catch {
      setProgress(p => ({ ...p, [problem.id]: { ...p[problem.id], solved: !newVal } }));
    }
  };

  const toggleBookmark = async (problem) => {
    if (!user) return alert("Please log in to bookmark problems");
    const newVal = !progress[problem.id]?.bookmarked;
    setProgress(p => ({ ...p, [problem.id]: { ...p[problem.id], bookmarked: newVal } }));
    try {
      await api.post("/problems/progress/bookmark", {
        company, problemId: problem.id, problemTitle: problem.title, bookmarked: newVal,
      });
    } catch {
      setProgress(p => ({ ...p, [problem.id]: { ...p[problem.id], bookmarked: !newVal } }));
    }
  };

  const filteredProblems = data?.problems?.filter(p => {
    if (unsolvedOnly && progress[p.id]?.solved) return false;
    if (bookmarkedOnly && !progress[p.id]?.bookmarked) return false;
    return true;
  }) || [];

  const maxFreq = data ? Math.max(...data.problems.map(p => p.frequency), 1) : 1;
  const solvedCount = Object.values(progress).filter(p => p.solved).length;
  const totalCount = data?.totalProblems || 0;
  const progressPct = totalCount ? (solvedCount / totalCount * 100).toFixed(1) : 0;

  const renderTable = (problems) => (
    <div className="bg-white rounded-[16px] border border-slate-200 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold uppercase text-slate-400 tracking-wider">
              <th className="px-4 py-3 w10 text-center">☐</th>
              <th className="px-4 py-3 w-[52px]">#</th>
              <th className="px-4 py-3">Problem</th>
              <th className="px-4 py-3 w-[100px]">Difficulty</th>
              <th className="px-4 py-3 w-[120px]">Frequency</th>
              <th className="px-4 py-3 w-[80px]">Accept</th>
              <th className="px-4 py-3 w-[200px]">Topics</th>
              <th className="px-4 py-3 w10 text-center">🔖</th>
            </tr>
          </thead>
          <tbody>
            {problems.map((p, i) => {
              const isSolved = progress[p.id]?.solved;
              const isBookmarked = progress[p.id]?.bookmarked;
              return (
                <tr key={p.id} className={`border-b border-slate-100 hover:bg-indigo-50/30 transition-colors h-[52px] ${isSolved ? 'opacity-60' : ''}`}>
                  <td className="px-4 py-2 text-center align-middle">
                    <input
                      type="checkbox"
                      checked={!!isSolved}
                      onChange={() => toggleSolved(p)}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 accent-indigo-600 cursor-pointer"
                    />
                  </td>
                  <td className="px-4 py-2 font-mono text-[13px] text-slate-400 align-middle">
                    {p.id}
                  </td>
                  <td className="px-4 py-2 align-middle">
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`text-[14px] font-medium text-slate-900 hover:text-indigo-600 hover:underline inline-flex items-center gap-1 ${isSolved ? 'line-through text-slate-500' : ''}`}
                    >
                      {p.title}
                      <svg className="w-3 h-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </a>
                  </td>
                  <td className="px-4 py-2 align-middle">
                    <span className={`inline-block px-3 py-0.5 text-[12px] font-medium rounded-full ${
                      p.difficulty === 'Easy' ? 'bg-emerald-100 text-emerald-800' :
                      p.difficulty === 'Medium' ? 'bg-purple-100 text-purple-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {p.difficulty}
                    </span>
                  </td>
                  <td className="px-4 py-2 align-middle">
                    <div className="flex items-center gap-2">
                      <div className="w-[60px] h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${(p.frequency / maxFreq) * 100}%` }}
                        />
                      </div>
                      <span className="text-[12px] text-slate-600 w-8">{p.frequency.toFixed(0)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2 font-mono text-[13px] text-slate-600 align-middle">
                    {p.acceptance.toFixed(1)}%
                  </td>
                  <td className="px-4 py-2 align-middle">
                    <div className="flex flex-wrap gap-1.5">
                      {p.tags.slice(0, 2).map((t, idx) => (
                        <span key={idx} className="px-2.5 py-0.5 text-[12px] bg-slate-100 text-slate-600 rounded-full whitespace-nowrap">
                          {t}
                        </span>
                      ))}
                      {p.tags.length > 2 && (
                        <span className="px-2 py-0.5 text-[11px] font-medium bg-indigo-50 text-indigo-600 rounded-full">
                          +{p.tags.length - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-center align-middle">
                    <button
                      onClick={() => toggleBookmark(p)}
                      className="focus:outline-none transition-colors"
                    >
                      {isBookmarked ? (
                        <svg className="w-5 h-5 text-purple-500 fill-current" viewBox="0 0 24 24">
                          <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/>
                        </svg>
                      ) : (
                        <svg className="w-5 h-5 text-slate-300 hover:text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/>
                        </svg>
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      
      {/* COMPANY SELECTOR */}
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
        {COMPANIES.map(c => {
          const key = c.toLowerCase().replace(" ", "-");
          const isActive = company === key;
          const domain = c.replace(/\s+/g, "").toLowerCase() + ".com";
          return (
            <button
              key={c}
              onClick={() => { setCompany(key); setTimeframe("all"); setTopic("all"); }}
              className={`flex-shrink-0 flex items-center gap-2 px-5 py-2 border-[1.5px] rounded-full text-[14px] transition-all whitespace-nowrap ${
                isActive 
                  ? 'bg-indigo-50 border-indigo-600 text-indigo-600 font-semibold' 
                  : 'bg-white border-slate-200 text-slate-600 font-medium hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <img 
                src={`https://logo.clearbit.com/${domain}`} 
                alt="" 
                className="w-4 h-4 rounded-full object-cover bg-slate-100"
                onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
              />
              <div className="w-4 h-4 rounded-full bg-slate-200 text-[10px] font-bold text-slate-600 items-center justify-center hidden">
                {c[0]}
              </div>
              {c}
            </button>
          );
        })}
      </div>

      {/* TIMEFRAME TABS */}
      <div className="flex border-b-2 border-slate-200">
        {TIMEFRAMES.map(tf => (
          <button
            key={tf.id}
            onClick={() => setTimeframe(tf.id)}
            className={`px-6 py-3 text-[14px] transition-colors -mb-[2px] ${
              timeframe === tf.id
                ? 'text-indigo-600 border-b-2 border-indigo-600 font-semibold'
                : 'text-slate-400 font-medium hover:text-slate-600'
            }`}
          >
            {tf.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="flex gap-4">
            <div className="h-28 flex-1 bg-slate-200 rounded-[16px]"></div>
            <div className="h-28 flex-1 bg-slate-200 rounded-[16px]"></div>
            <div className="h-28 flex-1 bg-slate-200 rounded-[16px]"></div>
          </div>
          <div className="h-14 bg-slate-200 rounded-[12px]"></div>
          <div className="space-y-2 mt-8">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-[52px] bg-slate-200 rounded-[8px] w-full" style={{
                background: 'linear-gradient(90deg, #F1F5F9 25%, #E2E8F0 50%, #F1F5F9 75%)',
                backgroundSize: '400px 100%',
                animation: 'shimmer 1.5s infinite'
              }}></div>
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-500 rounded-[12px] p-5 flex flex-col items-center justify-center text-center gap-3">
          <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div className="text-red-800 font-medium">{error}</div>
          <button onClick={() => setPage(p => p)} className="px-4 py-2 border border-red-300 text-red-700 bg-white rounded-lg text-sm font-medium hover:bg-red-50">
            Retry
          </button>
        </div>
      ) : data?.problems?.length === 0 && !search && topic === 'all' && difficulty === 'all' ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mb-4">
            <svg className="w-10 h-10 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <h3 className="text-[18px] font-semibold text-slate-900 mb-1">No problems found</h3>
          <p className="text-[15px] text-slate-500 mb-6">Try selecting All Time or a different company.</p>
          <button 
            onClick={() => setTimeframe("all")}
            className="px-6 py-2.5 border-2 border-indigo-100 text-indigo-600 rounded-full font-medium hover:bg-indigo-50 transition-colors"
          >
            View All Time →
          </button>
        </div>
      ) : (
        <>
          {/* STATS ROW */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-[16px] p-5 flex flex-col justify-center">
              <div className="text-[28px] font-bold text-slate-900 leading-none mb-1">{data?.totalProblems || 0}</div>
              <div className="text-[13px] text-slate-400 font-medium">Problems</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-[16px] p-5 flex flex-col justify-center gap-1.5 text-[14px] font-medium">
              <div className="flex items-center gap-2 text-emerald-600">
                <div className="w-2 h-2 rounded-full bg-emerald-500"></div> Easy {data?.diffBreakdown?.Easy || 0}
              </div>
              <div className="flex items-center gap-2 text-purple-500">
                <div className="w-2 h-2 rounded-full bg-purple-500"></div> Medium {data?.diffBreakdown?.Medium || 0}
              </div>
              <div className="flex items-center gap-2 text-red-500">
                <div className="w-2 h-2 rounded-full bg-red-500"></div> Hard {data?.diffBreakdown?.Hard || 0}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-[16px] p-5 flex flex-col justify-center">
              <div className="text-[13px] text-slate-600 font-medium mb-1 line-clamp-2">Source: {data?.source}</div>
              <a href="https://github.com/snehasishroy/leetcode-companywise-interview-questions" target="_blank" rel="noopener noreferrer" className="text-[14px] text-indigo-600 font-medium hover:underline inline-flex items-center gap-1">
                ↗ View on GitHub
              </a>
            </div>
          </div>

          {/* PROGRESS BAR */}
          {user && (
            <div className="bg-white border border-slate-200 rounded-[12px] p-4 flex flex-col gap-2 shadow-sm">
              <div className="flex justify-between items-center text-[14px]">
                <div className="flex gap-2 items-center">
                  <span className="font-semibold text-slate-900">Your progress</span>
                  <span className="text-[13px] text-slate-400 font-medium">{solvedCount} / {totalCount} solved</span>
                </div>
                <span className="font-bold text-indigo-600">{progressPct}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-indigo-600 rounded-full transition-all duration-1000 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* FILTER BAR */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search problems..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-[10px] text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent placeholder-slate-400 shadow-sm"
              />
            </div>
            
            <div className="flex gap-3 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
              <select
                value={difficulty}
                onChange={e => setDifficulty(e.target.value)}
                className="px-4 py-2.5 bg-white border border-slate-200 rounded-[10px] text-[14px] font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm appearance-none pr-8 relative cursor-pointer"
                style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748B'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
              >
                <option value="all">Difficulty</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>

              <select
                value={topic}
                onChange={e => setTopic(e.target.value)}
                className="px-4 py-2.5 bg-white border border-slate-200 rounded-[10px] text-[14px] font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm appearance-none pr-8 relative cursor-pointer min-w-[120px]"
                style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748B'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
              >
                <option value="all">Topic</option>
                {data?.topics?.map(t => (
                  <option key={t.topic} value={t.topic}>{t.topic} ({t.count})</option>
                ))}
              </select>

              <div className="flex items-center bg-slate-100 p-1 rounded-[10px] shadow-inner shrink-0">
                <button
                  onClick={() => setView('table')}
                  className={`px-4 py-1.5 text-[13px] font-semibold rounded-[8px] transition-colors ${view === 'table' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Table
                </button>
                <button
                  onClick={() => setView('topics')}
                  className={`px-4 py-1.5 text-[13px] font-semibold rounded-[8px] transition-colors ${view === 'topics' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Topics
                </button>
              </div>
            </div>

            <div className="flex items-center gap-4 text-[13px] font-medium text-slate-600 shrink-0">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={unsolvedOnly} onChange={e => setUnsolvedOnly(e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 accent-indigo-600" />
                Unsolved
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={bookmarkedOnly} onChange={e => setBookmarkedOnly(e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 accent-indigo-600" />
                Bookmarked
              </label>
            </div>
          </div>

          {/* CONTENT AREA */}
          {filteredProblems.length === 0 ? (
            <div className="py-12 text-center text-slate-500">No problems match your filters.</div>
          ) : view === 'table' ? (
            <>
              {renderTable(filteredProblems)}
              {/* Pagination controls */}
              {data?.pagination?.pages > 1 && (
                <div className="flex items-center justify-between pt-4">
                  <div className="text-[13px] text-slate-500">
                    Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, data.pagination.total)} of {data.pagination.total} problems
                  </div>
                  <div className="flex gap-2">
                    <button
                      disabled={page === 1}
                      onClick={() => setPage(p => p - 1)}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      disabled={page === data.pagination.pages}
                      onClick={() => setPage(p => p + 1)}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {Object.entries(
                filteredProblems.reduce((acc, p) => {
                  const t = p.tags[0] || 'General';
                  if (!acc[t]) acc[t] = [];
                  acc[t].push(p);
                  return acc;
                }, {})
              ).sort((a, b) => b[1].length - a[1].length).map(([top, probs]) => (
                <TopicAccordion key={top} topic={top} count={probs.length} renderTable={() => renderTable(probs)} />
              ))}
            </div>
          )}
        </>
      )}

      {/* Inject shimmer keyframes since we don't have tailwind config access here */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes shimmer {
          0% { background-position: -400px 0; }
          100% { background-position: 400px 0; }
        }
      `}} />
    </div>
  );
}

function TopicAccordion({ topic, count, renderTable }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="bg-white rounded-[16px] border border-slate-200 overflow-hidden shadow-sm">
      <div 
        className="px-5 py-4 flex justify-between items-center cursor-pointer hover:bg-slate-50 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-3">
          <h4 className="text-[15px] font-semibold text-slate-900">{topic}</h4>
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[12px] font-medium">
            {count} problems
          </span>
        </div>
        <svg 
          className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} 
          fill="none" viewBox="0 0 24 24" stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
      {isOpen && (
        <div className="border-t border-slate-200 p-0">
          {renderTable()}
        </div>
      )}
    </div>
  );
}
