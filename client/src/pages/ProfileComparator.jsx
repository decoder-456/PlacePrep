import React, { useState, useMemo, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FaFileAlt, FaLock } from "react-icons/fa";
import profileApi from "../api/profileApi";
import cpApi from "../api/cpApi";
import { useAuthStore } from "../store/authStore";
import ResumeViewerModal from "../components/ResumeViewerModal";

const OFFER_TYPES = [
  { id: "all", label: "All Types" },
  { id: "fte", label: "FTE" },
  { id: "intern", label: "Intern" },
  { id: "ppo", label: "PPO" },
];

function ReadinessRing({ score = 0 }) {
  const size = 96;
  const r = (size - 12) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 80 ? "#10B981" : score >= 55 ? "#F59E0B" : "#6366F1";

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          className="text-slate-200 dark:text-zinc-800"
          strokeWidth="8"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-mono text-xl font-bold leading-none"
          style={{ color }}
        >
          {score}%
        </span>
        <span className="text-[10px] font-medium text-slate-500 dark:text-zinc-400 mt-0.5">
          Match
        </span>
      </div>
    </div>
  );
}

function MetricComparisonRow({ label, myValue, seniorValue, unit = "" }) {
  const my = Number(myValue || 0);
  const sr = Number(seniorValue || 0);
  const max = Math.max(my, sr, 1);
  const myPct = Math.round((my / max) * 100);
  const srPct = Math.round((sr / max) * 100);
  const isAhead = my >= sr;
  const diff = Number((sr - my).toFixed(2));

  return (
    <div className="py-3.5 border-b border-slate-100 dark:border-zinc-800/80 last:border-0">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
          {label}
        </span>
        <span
          className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md border ${
            isAhead
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
              : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
          }`}
        >
          {isAhead ? "✓ You Lead" : `+${diff}${unit} to close`}
        </span>
      </div>

      <div className="space-y-2">
        {/* You */}
        <div className="flex items-center gap-3">
          <span className="w-12 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
            You
          </span>
          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-500"
              style={{ width: `${myPct}%` }}
            />
          </div>
          <span className="w-16 text-right font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
            {my.toLocaleString()}
            {unit}
          </span>
        </div>

        {/* Senior */}
        <div className="flex items-center gap-3">
          <span className="w-12 text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
            Senior
          </span>
          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-500"
              style={{ width: `${srPct}%` }}
            />
          </div>
          <span className="w-16 text-right font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            {sr.toLocaleString()}
            {unit}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ProfileComparator() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedSeniorId = searchParams.get("senior");
  const autoSelectedRef = useRef(false);

  // Filter & selection state
  const [searchQ, setSearchQ] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [offerFilter, setOfferFilter] = useState("all");
  const [expertiseFilter, setExpertiseFilter] = useState("");
  const [selectedSenior, setSelectedSenior] = useState(null);
  const [resumeOpen, setResumeOpen] = useState(false);

  // Fetch seniors with backend filters
  const { data: seniors = [], isLoading: loadingSeniors } = useQuery({
    queryKey: [
      "seniors-compare",
      { companyFilter, offerFilter, expertiseFilter, searchQ },
    ],
    queryFn: () =>
      profileApi
        .getSeniors({
          limit: 30,
          company: companyFilter || undefined,
          offerType: offerFilter !== "all" ? offerFilter : undefined,
          expertise: expertiseFilter || undefined,
          search: searchQ || undefined,
        })
        .then((r) => r.data.data || []),
  });

  // Fallback direct fetch if navigated via /compare?senior=<id> and not in the first page
  const { data: directSenior } = useQuery({
    queryKey: ["senior-direct-compare", preselectedSeniorId],
    queryFn: () =>
      profileApi.getSeniorById(preselectedSeniorId).then((r) => r.data.data),
    enabled: Boolean(preselectedSeniorId && !autoSelectedRef.current),
  });

  // Auto-select senior once from URL query param (?senior=...)
  useEffect(() => {
    if (!preselectedSeniorId || autoSelectedRef.current) return;

    const match = seniors.find(
      (s) =>
        s._id === preselectedSeniorId || s.user?._id === preselectedSeniorId,
    );
    if (match) {
      setSelectedSenior(match);
      autoSelectedRef.current = true;
    } else if (directSenior) {
      setSelectedSenior(directSenior);
      autoSelectedRef.current = true;
    }
  }, [preselectedSeniorId, seniors, directSenior]);

  // Fetch my CP stats
  const { data: myStats } = useQuery({
    queryKey: ["cpStats", "me"],
    queryFn: () => cpApi.getMyStats().then((r) => r.data.data),
  });

  // Fetch comparison diff
  const { data: compareData, isLoading: loadingCompare } = useQuery({
    queryKey: ["compare", selectedSenior?.user?._id],
    queryFn: () =>
      profileApi
        .compareWithSenior(selectedSenior.user._id)
        .then((r) => r.data.data),
    enabled: !!selectedSenior?.user?._id,
  });

  // Quick-select company pills derived from loaded seniors
  const quickCompanies = useMemo(() => {
    const set = new Set(seniors.map((s) => s.company).filter(Boolean));
    return Array.from(set).slice(0, 6);
  }, [seniors]);

  const handleSelectSenior = (senior) => {
    setResumeOpen(false);
    setSelectedSenior(senior);
  };

  const hasPublicResume = Boolean(
    compareData?.senior?.isResumePublic && compareData?.senior?.resumeUrl,
  );
  const hasPrivateResume = Boolean(
    selectedSenior?.user?.hasResume && !compareData?.senior?.isResumePublic,
  );

  const inputCls =
    "w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 transition-colors";

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
            Benchmark & Gap Analysis
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-zinc-100 mt-1.5">
            Profile Comparator
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
            Filter placed seniors by company, experience type, or expertise to
            see where you lead and where to work hard.
          </p>
        </div>
        {myStats?.aggregated && (
          <div className="flex items-center gap-4 text-xs font-mono bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 shrink-0">
            <div>
              <p className="text-slate-400 text-[10px]">YOUR TOTAL</p>
              <p className="font-bold text-slate-900 dark:text-zinc-100">
                {myStats.aggregated.totalProblems || 0} solved
              </p>
            </div>
            <div className="h-6 w-px bg-slate-200 dark:bg-zinc-800" />
            <div>
              <p className="text-slate-400 text-[10px]">STREAK</p>
              <p className="font-bold text-emerald-500">
                {myStats.aggregated.overallStreak || 0}d
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT (4 cols): Filterable Senior Directory */}
        <div className="lg:col-span-4 bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Filter Seniors
          </h2>

          {/* Search */}
          <input
            className={inputCls}
            placeholder="Search name, company, or role..."
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />

          {/* Company + Expertise Filters */}
          <div className="grid grid-cols-2 gap-2">
            <input
              className={inputCls}
              placeholder="Company (e.g. Google)"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
            />
            <input
              className={inputCls}
              placeholder="Expertise (e.g. DSA, MERN)"
              value={expertiseFilter}
              onChange={(e) => setExpertiseFilter(e.target.value)}
            />
          </div>

          {/* Experience / Offer Type Pills */}
          <div className="flex flex-wrap gap-1.5">
            {OFFER_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setOfferFilter(t.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  offerFilter === t.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Quick Company Chips */}
          {quickCompanies.length > 0 && !companyFilter && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {quickCompanies.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCompanyFilter(c)}
                  className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-500/20 hover:bg-indigo-100 dark:hover:bg-indigo-500/20"
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {/* Senior List */}
          <div className="space-y-2 max-h-[540px] overflow-y-auto pt-2 border-t border-slate-100 dark:border-zinc-800">
            {loadingSeniors ? (
              <p className="text-xs text-slate-400 text-center py-8">
                Loading seniors...
              </p>
            ) : seniors.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs font-medium text-slate-500">
                  No seniors match these filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQ("");
                    setCompanyFilter("");
                    setExpertiseFilter("");
                    setOfferFilter("all");
                  }}
                  className="text-xs text-indigo-500 hover:underline mt-1"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              seniors.map((s) => {
                const isSelected = selectedSenior?._id === s._id;
                const seniorHasPublicResume = Boolean(
                  s.user?.isResumePublic && s.user?.resumeUrl,
                );

                return (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => handleSelectSenior(s)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      isSelected
                        ? "bg-indigo-50/70 dark:bg-indigo-500/10 border-indigo-500 shadow-sm"
                        : "bg-slate-50/50 dark:bg-zinc-900/50 border-slate-200/70 dark:border-zinc-800 hover:border-indigo-400/60"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {s.user?.name?.[0]?.toUpperCase() || "?"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 truncate">
                            {s.user?.name}
                          </p>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 shrink-0">
                            {s.company}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                            {s.role} · {(s.offerType || "FTE").toUpperCase()} ·{" "}
                            {s.joiningYear}
                          </p>
                          {seniorHasPublicResume && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded shrink-0">
                              <FaFileAlt className="w-2.5 h-2.5" />
                              Resume
                            </span>
                          )}
                        </div>
                        {s.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {s.skills.slice(0, 3).map((sk) => (
                              <span
                                key={sk}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300"
                              >
                                {sk}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT (8 cols): Comparison Dashboard */}
        <div className="lg:col-span-8 space-y-5">
          {!selectedSenior ? (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xl mx-auto mb-3">
                ⚔️
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                Select a Senior to Compare
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto mt-1">
                Filter by your target company, offer type, or expertise on the
                left to unlock your personalized readiness score, strengths, and
                improvement plan.
              </p>
            </div>
          ) : loadingCompare || !compareData ? (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 text-center text-xs text-slate-400">
              Analyzing your stats against {selectedSenior.user?.name}...
            </div>
          ) : (
            <>
              {/* Readiness Summary Card */}
              <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <ReadinessRing score={compareData.overall?.readinessScore} />
                  <div>
                    <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                      {user?.name} vs {compareData.senior.name} (
                      {compareData.senior.company})
                    </p>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                      {compareData.overall?.estimatedTimeToMatch}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                      {compareData.senior.role} ·{" "}
                      {(compareData.senior.offerType || "FTE").toUpperCase()}
                      {compareData.senior.package
                        ? ` · ₹${compareData.senior.package} LPA`
                        : ""}
                    </p>
                  </div>
                </div>

                {/* Action Buttons: View Resume + Message Senior */}
                <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 shrink-0">
                  {hasPublicResume ? (
                    <button
                      type="button"
                      onClick={() => setResumeOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                    >
                      <FaFileAlt className="w-3 h-3" />
                      <span>View Resume</span>
                    </button>
                  ) : hasPrivateResume ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400">
                      <FaLock className="w-3 h-3" />
                      <span>Resume Private</span>
                    </span>
                  ) : null}

                  {compareData.senior.isMentoringOpen && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/chat/${compareData.senior.userId}`)
                      }
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0 transition-colors"
                    >
                      Message Senior →
                    </button>
                  )}
                </div>
              </div>

              {/* Strengths vs. Work Hard Insights */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Already Strong */}
                <div className="bg-white dark:bg-[#111114] border border-emerald-500/30 rounded-2xl p-5">
                  <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mb-3">
                    ✓ Where You Are Already Strong
                  </h3>
                  {compareData.overall?.strengths?.length > 0 ? (
                    <div className="space-y-2.5">
                      {compareData.overall.strengths.map((st, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/15"
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                            {st.metric}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5">
                            {st.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Keep syncing your handles—your strengths will highlight
                      here as you close gaps.
                    </p>
                  )}
                </div>

                {/* Where to Work Hard */}
                <div className="bg-white dark:bg-[#111114] border border-amber-500/30 rounded-2xl p-5">
                  <h3 className="text-sm font-bold text-amber-600 dark:text-amber-400 mb-3">
                    ⚡ Where You Need to Work Hard
                  </h3>
                  {compareData.overall?.areasToImprove?.length > 0 ? (
                    <div className="space-y-2.5">
                      {compareData.overall.areasToImprove.map((area, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/15"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                              {area.metric}
                            </p>
                            <span
                              className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                area.priority === "High"
                                  ? "bg-rose-500/15 text-rose-500"
                                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              {area.gap}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-1">
                            {area.action}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-500 font-medium">
                      No major gaps detected—you match or exceed this senior
                      across core metrics!
                    </p>
                  )}
                </div>
              </div>

              {/* Detailed Metric Bars */}
              <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mb-2">
                  Detailed Metric Breakdown
                </h3>
                <MetricComparisonRow
                  label="LeetCode Problems Solved"
                  myValue={compareData.leetcode?.mySolved}
                  seniorValue={compareData.leetcode?.seniorSolved}
                />
                <MetricComparisonRow
                  label="LeetCode Contest Rating"
                  myValue={compareData.leetcode?.myRating}
                  seniorValue={compareData.leetcode?.seniorRating}
                />
                <MetricComparisonRow
                  label="LeetCode Hard Problems"
                  myValue={compareData.leetcode?.myHard}
                  seniorValue={compareData.leetcode?.seniorHard}
                />
                <MetricComparisonRow
                  label="Codeforces Rating"
                  myValue={compareData.codeforces?.myRating}
                  seniorValue={compareData.codeforces?.seniorRating}
                />
                <MetricComparisonRow
                  label="Codeforces Problems Solved"
                  myValue={compareData.codeforces?.mySolved}
                  seniorValue={compareData.codeforces?.seniorSolved}
                />
                <MetricComparisonRow
                  label="Total Problems (All Platforms)"
                  myValue={compareData.overall?.myTotal}
                  seniorValue={compareData.overall?.seniorTotal}
                />
                {(compareData.academics?.myCgpa > 0 ||
                  compareData.academics?.seniorCgpa > 0) && (
                  <MetricComparisonRow
                    label="Academic CGPA"
                    myValue={compareData.academics?.myCgpa}
                    seniorValue={compareData.academics?.seniorCgpa}
                  />
                )}
              </div>

              {/* Senior Expertise / Tech Stack */}
              {compareData.senior.skills?.length > 0 && (
                <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mb-2.5">
                    {compareData.senior.name}'s Core Expertise & Skills
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {compareData.senior.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Public Resume Preview Modal */}
              {hasPublicResume && (
                <ResumeViewerModal
                  isOpen={resumeOpen}
                  onClose={() => setResumeOpen(false)}
                  resume={{
                    ownerName: compareData.senior.name,
                    resumeUrl: compareData.senior.resumeUrl,
                    resumeOriginalName: compareData.senior.resumeOriginalName,
                    resumeFileType: compareData.senior.resumeFileType,
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
