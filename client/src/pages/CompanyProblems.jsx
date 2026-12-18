import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useAuthStore } from "../store/authStore";
import api from "../api/axiosInstance";

const COMPANIES = [
  { name: "Google", domain: "google.com" },
  { name: "Amazon", domain: "amazon.com" },
  { name: "Microsoft", domain: "microsoft.com" },
  { name: "Meta", domain: "meta.com" },
  { name: "Apple", domain: "apple.com" },
  { name: "Uber", domain: "uber.com" },
  { name: "LinkedIn", domain: "linkedin.com" },
  { name: "Adobe", domain: "adobe.com" },
  { name: "Atlassian", domain: "atlassian.com" },
  { name: "Goldman Sachs", domain: "goldmansachs.com" },
  { name: "JP Morgan", domain: "jpmorganchase.com" },
  { name: "Oracle", domain: "oracle.com" },
  { name: "Samsung", domain: "samsung.com" },
  { name: "Flipkart", domain: "flipkart.com" },
  { name: "Walmart", domain: "walmart.com" },
  { name: "TCS", domain: "tcs.com" },
  { name: "IBM", domain: "ibm.com" },
  { name: "Visa", domain: "visa.com" },
  { name: "Nike", domain: "nike.com" },
];

const TIMEFRAMES = [
  { id: "30d", label: "Last 30 Days" },
  { id: "3m", label: "3 Months" },
  { id: "6m", label: "6 Months" },
  { id: "6m+", label: "6+ Months" },
  { id: "all", label: "All Time" },
];

const DIFFICULTIES = ["all", "Easy", "Medium", "Hard"];
const DIFF_RANK = { Easy: 1, Medium: 2, Hard: 3 };

export default function CompanyProblems() {
  const { user } = useAuthStore();

  const [company, setCompany] = useState("google");
  const [timeframe, setTimeframe] = useState("all");
  const [view, setView] = useState("table"); // 'table' | 'topics'
  const [topic, setTopic] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [unsolvedOnly, setUnsolvedOnly] = useState(false);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [sortBy, setSortBy] = useState({ key: "frequency", dir: "desc" });

  const [data, setData] = useState(null);
  const [progress, setProgress] = useState({});
  const [loading, setLoading] = useState(true);
  const [isRefetching, setIsRefetching] = useState(false);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "info") => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // 1. Debounce search input & batch page reset
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // 2. Fetch problems with AbortController
  useEffect(() => {
    const controller = new AbortController();
    const isInitialLoad = !data || data.company !== company;

    if (isInitialLoad) setLoading(true);
    else setIsRefetching(true);
    setError(null);

    const fetchProblems = async () => {
      try {
        const q = new URLSearchParams({ timeframe, page, limit: 50 });
        if (topic !== "all") q.set("topic", topic);
        if (difficulty !== "all") q.set("difficulty", difficulty);
        if (debouncedSearch) q.set("search", debouncedSearch);

        const res = await api.get(`/problems/${company}?${q.toString()}`, {
          signal: controller.signal,
        });
        setData(res.data);
      } catch (err) {
        if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
        setError(
          err.response?.data?.message ||
            err.message ||
            "Failed to load problems.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setIsRefetching(false);
        }
      }
    };

    fetchProblems();
    return () => controller.abort();
  }, [company, timeframe, topic, difficulty, debouncedSearch, page, retryTick]);

  // 3. Fetch user progress independently
  useEffect(() => {
    if (!user) {
      setProgress({});
      return;
    }
    const controller = new AbortController();
    api
      .get(`/problems/progress/${company}`, { signal: controller.signal })
      .then((res) => setProgress(res.data || {}))
      .catch((err) => {
        if (err.name !== "CanceledError" && err.code !== "ERR_CANCELED") {
          console.warn("Progress fetch failed:", err.message);
        }
      });
    return () => controller.abort();
  }, [company, user]);

  const handleCompanySelect = (key) => {
    if (key === company) return;
    setCompany(key);
    setTimeframe("all");
    setTopic("all");
    setDifficulty("all");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  };

  const handleTimeframeSelect = (tf) => {
    setTimeframe(tf);
    setPage(1);
  };

  const handleDifficultySelect = (diff) => {
    setDifficulty(diff);
    setPage(1);
  };

  const handleTopicSelect = (selectedTopic) => {
    setTopic(selectedTopic);
    setPage(1);
  };

  const handleSort = (key) => {
    setSortBy((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : {
            key,
            dir: key === "frequency" || key === "acceptance" ? "desc" : "asc",
          },
    );
  };

  const toggleSolved = async (problem) => {
    if (!user)
      return showToast("Log in to track your solved progress.", "warn");
    const newVal = !progress[problem.id]?.solved;
    setProgress((p) => ({
      ...p,
      [problem.id]: { ...p[problem.id], solved: newVal },
    }));
    try {
      await api.post("/problems/progress/toggle", {
        company,
        problemId: problem.id,
        problemTitle: problem.title,
        solved: newVal,
      });
    } catch {
      setProgress((p) => ({
        ...p,
        [problem.id]: { ...p[problem.id], solved: !newVal },
      }));
      showToast("Could not save progress. Please try again.", "error");
    }
  };

  const toggleBookmark = async (problem) => {
    if (!user) return showToast("Log in to bookmark problems.", "warn");
    const newVal = !progress[problem.id]?.bookmarked;
    setProgress((p) => ({
      ...p,
      [problem.id]: { ...p[problem.id], bookmarked: newVal },
    }));
    try {
      await api.post("/problems/progress/bookmark", {
        company,
        problemId: problem.id,
        problemTitle: problem.title,
        bookmarked: newVal,
      });
    } catch {
      setProgress((p) => ({
        ...p,
        [problem.id]: { ...p[problem.id], bookmarked: !newVal },
      }));
      showToast("Could not update bookmark. Please try again.", "error");
    }
  };

  const filteredProblems = useMemo(() => {
    const list = (data?.problems || []).filter((p) => {
      if (unsolvedOnly && progress[p.id]?.solved) return false;
      if (bookmarkedOnly && !progress[p.id]?.bookmarked) return false;
      return true;
    });

    const mult = sortBy.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortBy.key === "id") return (a.id - b.id) * mult;
      if (sortBy.key === "difficulty") {
        return (
          ((DIFF_RANK[a.difficulty] || 0) - (DIFF_RANK[b.difficulty] || 0)) *
          mult
        );
      }
      if (sortBy.key === "acceptance")
        return ((a.acceptance ?? 0) - (b.acceptance ?? 0)) * mult;
      return ((a.frequency ?? 0) - (b.frequency ?? 0)) * mult;
    });
  }, [data?.problems, progress, unsolvedOnly, bookmarkedOnly, sortBy]);

  const pickRandomProblem = () => {
    const pool = filteredProblems.filter((p) => !progress[p.id]?.solved);
    const source = pool.length > 0 ? pool : filteredProblems;
    if (source.length === 0)
      return showToast("No problems available to pick from.", "warn");
    const chosen = source[Math.floor(Math.random() * source.length)];
    window.open(chosen.url, "_blank", "noopener,noreferrer");
    showToast(`Opened #${chosen.id} ${chosen.title}`, "info");
  };

  const maxFreq = useMemo(() => {
    const probs = data?.problems || [];
    return probs.length
      ? Math.max(...probs.map((p) => p.frequency ?? 0), 1)
      : 1;
  }, [data?.problems]);

  const totalCount = data?.totalProblems || 0;
  const solvedCount = useMemo(
    () => Object.values(progress).filter((p) => p?.solved).length,
    [progress],
  );
  const progressPct = totalCount
    ? Math.min(100, (solvedCount / totalCount) * 100).toFixed(1)
    : "0.0";

  const easyCount = data?.diffBreakdown?.Easy || 0;
  const medCount = data?.diffBreakdown?.Medium || 0;
  const hardCount = data?.diffBreakdown?.Hard || 0;
  const diffTotal = easyCount + medCount + hardCount || 1;

  const hasActiveFilters =
    topic !== "all" ||
    difficulty !== "all" ||
    search !== "" ||
    unsolvedOnly ||
    bookmarkedOnly;

  const clearAllFilters = () => {
    setTopic("all");
    setDifficulty("all");
    setSearch("");
    setDebouncedSearch("");
    setUnsolvedOnly(false);
    setBookmarkedOnly(false);
    setPage(1);
  };

  const SortIcon = ({ colKey }) => {
    const active = sortBy.key === colKey;
    return (
      <span
        className={`ml-1 inline-block text-[10px] ${
          active
            ? "text-indigo-600 dark:text-indigo-400"
            : "text-slate-300 dark:text-slate-600"
        }`}
      >
        {active ? (sortBy.dir === "asc" ? "▲" : "▼") : "⇅"}
      </span>
    );
  };

  const renderTable = (problems) => (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider select-none">
              <th className="px-4 py-3.5 w-12 text-center">Done</th>
              <th
                onClick={() => handleSort("id")}
                className="px-3 py-3.5 w-16 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                #<SortIcon colKey="id" />
              </th>
              <th className="px-4 py-3.5">Problem</th>
              <th
                onClick={() => handleSort("difficulty")}
                className="px-4 py-3.5 w-28 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                Difficulty
                <SortIcon colKey="difficulty" />
              </th>
              <th
                onClick={() => handleSort("frequency")}
                className="px-4 py-3.5 w-36 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                Frequency
                <SortIcon colKey="frequency" />
              </th>
              <th
                onClick={() => handleSort("acceptance")}
                className="px-4 py-3.5 w-24 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                Accept
                <SortIcon colKey="acceptance" />
              </th>
              <th className="px-4 py-3.5 w-56">Topics</th>
              <th className="px-4 py-3.5 w-12 text-center">Save</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {problems.map((p) => {
              const isSolved = !!progress[p.id]?.solved;
              const isBookmarked = !!progress[p.id]?.bookmarked;
              const freq = p.frequency ?? 0;
              const acc = p.acceptance ?? 0;
              const tags = p.tags || [];

              return (
                <tr
                  key={p.id}
                  className={`group transition-colors hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10 ${
                    isSolved
                      ? "bg-slate-50/50 dark:bg-slate-800/30"
                      : "bg-white dark:bg-slate-900"
                  }`}
                >
                  <td className="px-4 py-3 text-center align-middle">
                    <button
                      type="button"
                      onClick={() => toggleSolved(p)}
                      aria-label={
                        isSolved ? "Mark as unsolved" : "Mark as solved"
                      }
                      className={`w-5 h-5 rounded-md border flex items-center justify-center mx-auto transition-all cursor-pointer ${
                        isSolved
                          ? "bg-emerald-500 border-emerald-500 text-white shadow-sm"
                          : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-indigo-400 dark:hover:border-indigo-400"
                      }`}
                    >
                      {isSolved && (
                        <svg
                          className="w-3.5 h-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={3}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      )}
                    </button>
                  </td>

                  <td className="px-3 py-3 font-mono text-[13px] text-slate-400 dark:text-slate-500 align-middle">
                    {p.id}
                  </td>

                  <td className="px-4 py-3 align-middle">
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                        isSolved
                          ? "line-through text-slate-400 dark:text-slate-500 hover:text-indigo-500 dark:hover:text-indigo-400"
                          : "text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400"
                      }`}
                    >
                      <span>{p.title}</span>
                      <svg
                        className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                        />
                      </svg>
                    </a>
                  </td>

                  <td className="px-4 py-3 align-middle">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 text-[12px] font-semibold rounded-full ring-1 ring-inset ${
                        p.difficulty === "Easy"
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20"
                          : p.difficulty === "Medium"
                            ? "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20"
                            : "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-400 dark:ring-rose-500/20"
                      }`}
                    >
                      {p.difficulty}
                    </span>
                  </td>

                  <td className="px-4 py-3 align-middle">
                    <div className="flex items-center gap-2.5">
                      <div className="w-20 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(100, (freq / maxFreq) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="text-[12px] font-medium text-slate-600 dark:text-slate-300 tabular-nums w-9">
                        {freq.toFixed(0)}%
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-3 font-mono text-[13px] text-slate-600 dark:text-slate-300 tabular-nums align-middle">
                    {acc.toFixed(1)}%
                  </td>

                  <td className="px-4 py-3 align-middle">
                    <div className="flex flex-wrap gap-1.5">
                      {tags.slice(0, 2).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => handleTopicSelect(t)}
                          title={`Filter by ${t}`}
                          className="px-2.5 py-0.5 text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 hover:text-indigo-700 dark:hover:text-indigo-300 rounded-full whitespace-nowrap transition-colors cursor-pointer"
                        >
                          {t}
                        </button>
                      ))}
                      {tags.length > 2 && (
                        <span
                          title={tags.slice(2).join(", ")}
                          className="px-2 py-0.5 text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 rounded-full"
                        >
                          +{tags.length - 2}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3 text-center align-middle">
                    <button
                      type="button"
                      onClick={() => toggleBookmark(p)}
                      aria-label={
                        isBookmarked ? "Remove bookmark" : "Bookmark problem"
                      }
                      className="p-1 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors cursor-pointer"
                    >
                      {isBookmarked ? (
                        <svg
                          className="w-5 h-5 text-amber-500 dark:text-amber-400 fill-current"
                          viewBox="0 0 24 24"
                        >
                          <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z" />
                        </svg>
                      ) : (
                        <svg
                          className="w-5 h-5 text-slate-300 dark:text-slate-600 hover:text-amber-500 dark:hover:text-amber-400"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
                          />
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

  const totalPages = data?.pagination?.pages || 1;
  const pageNumbers = useMemo(() => {
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, start + 4);
    const adjustedStart = Math.max(1, end - 4);
    return Array.from(
      { length: end - adjustedStart + 1 },
      (_, i) => adjustedStart + i,
    );
  }, [page, totalPages]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 text-slate-900 dark:text-slate-100">
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2.5 ${
            toast.type === "error"
              ? "bg-rose-600 text-white"
              : toast.type === "warn"
                ? "bg-amber-500 text-white"
                : "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* COMPANY SELECTOR */}
      <div className="relative">
        <div
          className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-hide"
          style={{ scrollbarWidth: "none" }}
        >
          {COMPANIES.map((c) => {
            const key = c.name.toLowerCase().replace(/\s+/g, "-");
            const isActive = company === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleCompanySelect(key)}
                className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-full text-[13px] transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 dark:bg-indigo-500 text-white font-semibold shadow-md shadow-indigo-600/20 dark:shadow-indigo-500/20 scale-[1.02]"
                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-medium hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:bg-indigo-50/40 dark:hover:bg-slate-800"
                }`}
              >
                <img
                  src={`https://www.google.com/s2/favicons?domain=${c.domain}&sz=64`}
                  alt=""
                  className="w-4 h-4 rounded-sm object-contain bg-white p-0.5"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    e.currentTarget.nextElementSibling.style.display = "flex";
                  }}
                />
                <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 items-center justify-center hidden">
                  {c.name[0]}
                </span>
                {c.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* TIMEFRAME TABS & RANDOM PICKER */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-1">
        <div className="flex gap-1 overflow-x-auto scrollbar-hide">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => handleTimeframeSelect(tf.id)}
              className={`px-4 py-2.5 text-[14px] transition-colors relative whitespace-nowrap cursor-pointer ${
                timeframe === tf.id
                  ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                  : "text-slate-500 dark:text-slate-400 font-medium hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              {tf.label}
              {timeframe === tf.id && (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-indigo-600 dark:bg-indigo-400 rounded-full" />
              )}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={pickRandomProblem}
          disabled={loading || filteredProblems.length === 0}
          className="mb-1.5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-500 dark:to-violet-500 text-white text-[13px] font-semibold shadow-sm hover:shadow-md hover:brightness-105 active:scale-95 transition-all disabled:opacity-40 cursor-pointer"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Pick Random
        </button>
      </div>

      {/* MAIN CONTENT STATES */}
      {loading ? (
        <div className="space-y-5 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-28 bg-slate-200/80 dark:bg-slate-800 rounded-2xl" />
            <div className="h-28 bg-slate-200/80 dark:bg-slate-800 rounded-2xl" />
            <div className="h-28 bg-slate-200/80 dark:bg-slate-800 rounded-2xl" />
          </div>
          <div className="h-12 bg-slate-200/80 dark:bg-slate-800 rounded-xl" />
          <div className="space-y-2">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="h-14 bg-slate-100 dark:bg-slate-800/60 rounded-xl w-full"
              />
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <svg
              className="w-6 h-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <div className="text-rose-900 dark:text-rose-200 font-semibold text-base">
            Couldn&apos;t load problems
          </div>
          <div className="text-rose-700 dark:text-rose-300 text-sm max-w-md">
            {error}
          </div>
          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="mt-1 px-5 py-2 bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : (
        <div
          className={`space-y-5 transition-opacity duration-200 ${isRefetching ? "opacity-60 pointer-events-none" : "opacity-100"}`}
        >
          {/* STATS ROW */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Total Questions
              </div>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {totalCount}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400 capitalize">
                  at {company.replace("-", " ")}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-emerald-600 dark:text-emerald-400">
                  Easy {easyCount}
                </span>
                <span className="text-amber-600 dark:text-amber-400">
                  Medium {medCount}
                </span>
                <span className="text-rose-600 dark:text-rose-400">
                  Hard {hardCount}
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                <div
                  style={{ width: `${(easyCount / diffTotal) * 100}%` }}
                  className="bg-emerald-500 h-full"
                />
                <div
                  style={{ width: `${(medCount / diffTotal) * 100}%` }}
                  className="bg-amber-400 h-full"
                />
                <div
                  style={{ width: `${(hardCount / diffTotal) * 100}%` }}
                  className="bg-rose-500 h-full"
                />
              </div>
              <div className="text-[12px] text-slate-400 dark:text-slate-500">
                Click any difficulty pill below to filter
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {user ? "Your Progress" : "Dataset Source"}
              </div>
              {user ? (
                <div className="space-y-2 mt-2">
                  <div className="flex justify-between items-baseline">
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {solvedCount} / {totalCount} solved
                    </span>
                    <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-700"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-2">
                  <div className="text-[13px] text-slate-600 dark:text-slate-400 line-clamp-1 mb-1">
                    {data?.source}
                  </div>
                  <a
                    href="https://github.com/snehasishroy/leetcode-companywise-interview-questions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                  >
                    View dataset on GitHub ↗
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* FILTER BAR */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex flex-col lg:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <svg
                  className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  type="text"
                  placeholder="Search by title or problem #..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-[14px] text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Topic Select */}
              <select
                value={topic}
                onChange={(e) => handleTopicSelect(e.target.value)}
                className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-[13px] font-medium text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer min-w-[170px]"
              >
                <option value="all">
                  All Topics ({data?.topics?.length || 0})
                </option>
                {data?.topics?.map((t) => (
                  <option key={t.topic} value={t.topic}>
                    {t.topic} ({t.count})
                  </option>
                ))}
              </select>

              {/* View Switcher */}
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setView("table")}
                  className={`px-4 py-1.5 text-[13px] font-semibold rounded-lg transition-all cursor-pointer ${
                    view === "table"
                      ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setView("topics")}
                  className={`px-4 py-1.5 text-[13px] font-semibold rounded-lg transition-all cursor-pointer ${
                    view === "topics"
                      ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  By Topic
                </button>
              </div>
            </div>

            {/* Bottom Filter Row: Difficulty Pills + Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {DIFFICULTIES.map((d) => {
                  const active = difficulty === d;
                  const activeStyle =
                    d === "Easy"
                      ? "bg-emerald-600 dark:bg-emerald-500 text-white"
                      : d === "Medium"
                        ? "bg-amber-500 text-white"
                        : d === "Hard"
                          ? "bg-rose-600 dark:bg-rose-500 text-white"
                          : "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900";
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleDifficultySelect(d)}
                      className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${
                        active
                          ? activeStyle
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      {d === "all" ? "All Levels" : d}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={unsolvedOnly}
                    onChange={(e) => setUnsolvedOnly(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 accent-indigo-600 dark:accent-indigo-500"
                  />
                  Unsolved only
                </label>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={bookmarkedOnly}
                    onChange={(e) => setBookmarkedOnly(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 accent-indigo-600 dark:accent-indigo-500"
                  />
                  Bookmarked
                </label>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-semibold text-xs underline underline-offset-2 cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* TABLE OR TOPICS VIEW */}
          {filteredProblems.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl py-16 px-4 text-center">
              <div className="text-slate-900 dark:text-slate-100 font-semibold text-base mb-1">
                No matching problems
              </div>
              <p className="text-slate-500 dark:text-slate-400 text-sm mb-5">
                Try clearing your filters or switching to All Time.
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white text-sm font-semibold cursor-pointer"
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleTimeframeSelect("all")}
                  className="px-5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-500/40 text-indigo-600 dark:text-indigo-400 text-sm font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-500/10 cursor-pointer"
                >
                  View All Time →
                </button>
              )}
            </div>
          ) : view === "table" ? (
            <>
              {renderTable(filteredProblems)}

              {/* NUMBERED PAGINATION */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                  <div className="text-[13px] text-slate-500 dark:text-slate-400">
                    Showing{" "}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {(page - 1) * 50 + 1}
                    </span>
                    –
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {Math.min(page * 50, data?.pagination?.total || 0)}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {data?.pagination?.total || 0}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    {pageNumbers.map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setPage(num)}
                        className={`w-9 h-9 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                          num === page
                            ? "bg-indigo-600 dark:bg-indigo-500 text-white shadow-sm"
                            : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={page === totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {Object.entries(
                filteredProblems.reduce((acc, p) => {
                  const primary = p.tags?.[0] || "General";
                  if (!acc[primary]) acc[primary] = [];
                  acc[primary].push(p);
                  return acc;
                }, {}),
              )
                .sort((a, b) => b[1].length - a[1].length)
                .map(([top, probs], index) => {
                  const topicSolved = probs.filter(
                    (p) => progress[p.id]?.solved,
                  ).length;
                  return (
                    <TopicAccordion
                      key={top}
                      topic={top}
                      count={probs.length}
                      solved={topicSolved}
                      defaultOpen={index === 0}
                      renderTable={() => renderTable(probs)}
                    />
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TopicAccordion({
  topic,
  count,
  solved,
  defaultOpen = false,
  renderTable,
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const pct = count ? Math.round((solved / count) * 100) : 0;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-sm">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="w-full px-5 py-4 flex justify-between items-center hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-3">
          <h4 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            {topic}
          </h4>
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[12px] font-semibold">
            {count}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-24 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {solved}/{count}
            </span>
          </div>
          <svg
            className={`w-5 h-5 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-slate-200 dark:border-slate-800">
          {renderTable()}
        </div>
      )}
    </div>
  );
}
