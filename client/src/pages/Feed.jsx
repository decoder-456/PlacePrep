import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import experienceApi from "../api/experienceApi";
import { formatRelative } from "../utils/formatDate";

const ROUND_BADGE = {
  online:
    "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
  coding: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
  technical:
    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  hr: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
  managerial:
    "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
};

const SORT_OPTIONS = [
  { id: "recent", label: "Latest" },
  { id: "popular", label: "Most Upvoted" },
  { id: "highest_ctc", label: "Highest CTC" },
];

export default function Feed() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("");
  const [roundType, setRoundType] = useState("all");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["experiences-feed", { search, company, roundType, sort, page }],
    queryFn: () =>
      experienceApi
        .getAll({
          search: search || undefined,
          company: company || undefined,
          roundType: roundType !== "all" ? roundType : undefined,
          sort,
          page,
          limit: 12,
        })
        .then((r) => r.data),
  });

  const upvoteMutation = useMutation({
    mutationFn: (id) => experienceApi.upvote(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["experiences-feed"] }),
    onError: () => toast.error("Log in to upvote experiences"),
  });

  const experiences = data?.data || [];
  const topCompanies = data?.facets?.topCompanies || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
            Verified Placement Stories · {pagination.total} Published
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-zinc-100 mt-1.5">
            Interview Experiences Feed
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
            Real round-by-round breakdowns, coding questions, and prep tips from
            placed seniors.
          </p>
        </div>

        {/* Sort Segmented Control */}
        <div className="flex bg-slate-100 dark:bg-zinc-900 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 self-start">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setSort(opt.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                sort === opt.id
                  ? "bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm"
                  : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter & Trending Companies Bar */}
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            className="md:col-span-6 px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-indigo-500"
            placeholder="Search by company, role, topic, or keyword..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <input
            className="md:col-span-3 px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-indigo-500"
            placeholder="Filter company..."
            value={company}
            onChange={(e) => {
              setCompany(e.target.value);
              setPage(1);
            }}
          />
          <select
            className="md:col-span-3 px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-indigo-500"
            value={roundType}
            onChange={(e) => {
              setRoundType(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Round Types</option>
            <option value="online">Online Assessment (OA)</option>
            <option value="coding">Coding Round</option>
            <option value="technical">Technical Interview</option>
            <option value="managerial">Managerial</option>
            <option value="hr">HR Round</option>
          </select>
        </div>

        {/* Trending Company Chips */}
        {topCompanies.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="text-[11px] font-mono text-slate-400 mr-1">
              Top Companies:
            </span>
            {company && (
              <button
                type="button"
                onClick={() => setCompany("")}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/10 text-rose-500"
              >
                ✕ Clear
              </button>
            )}
            {topCompanies.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => {
                  setCompany(c.name);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  company.toLowerCase() === c.name.toLowerCase()
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-indigo-400"
                }`}
              >
                {c.name}{" "}
                <span className="opacity-60 font-mono">({c.count})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Story Cards Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-60 rounded-2xl bg-slate-100 dark:bg-zinc-900 animate-pulse"
            />
          ))}
        </div>
      ) : experiences.length === 0 ? (
        <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
            No experiences match your filters.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing your search or selecting another company.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {experiences.map((exp) => (
            <article
              key={exp._id}
              className="group bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 hover:border-indigo-500/60 rounded-2xl p-5 flex flex-col justify-between transition-all"
            >
              <div>
                {/* Top Row: Company + CTC */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold text-base flex items-center justify-center shrink-0">
                      {exp.company?.[0]?.toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                        {exp.company}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                        {exp.role} · {exp.year}
                      </p>
                    </div>
                  </div>
                  {exp.packageOffered && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                      ₹{exp.packageOffered} LPA
                    </span>
                  )}
                </div>

                {/* Visual Interview Round Pipeline */}
                {exp.roundTypes?.length > 0 && (
                  <div className="flex items-center flex-wrap gap-1 mt-4">
                    {exp.roundTypes.slice(0, 5).map((type, idx) => (
                      <React.Fragment key={idx}>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${
                            ROUND_BADGE[type] ||
                            "bg-slate-100 dark:bg-zinc-800 text-slate-500 border-slate-200 dark:border-zinc-700"
                          }`}
                        >
                          {type}
                        </span>
                        {idx < Math.min(exp.roundTypes.length, 5) - 1 && (
                          <span className="text-slate-300 dark:text-zinc-700 text-xs">
                            →
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {/* Snippet */}
                <p className="text-xs text-slate-600 dark:text-zinc-400 line-clamp-3 mt-3 leading-relaxed">
                  {exp.description ||
                    exp.generalTips ||
                    "Read the full round-by-round interview experience and questions asked."}
                </p>

                {/* Meta Pills */}
                <div className="flex items-center flex-wrap gap-2 mt-3 text-[11px] font-mono text-slate-400">
                  {exp.cgpaAtPlacement && (
                    <span>CGPA {exp.cgpaAtPlacement}</span>
                  )}
                  <span>· {exp.readTimeMin || 2} min read</span>
                  <span>· {formatRelative(exp.createdAt)}</span>
                </div>
              </div>

              {/* Footer: Upvote, Comments, Read CTA */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => upvoteMutation.mutate(exp._id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                      exp.hasUpvoted
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-indigo-400"
                    }`}
                  >
                    ▲ {exp.upvoteCount || 0}
                  </button>
                  <span className="text-xs font-mono text-slate-400">
                    💬 {exp.commentCount || 0}
                  </span>
                </div>

                <Link
                  to={`/experiences/${exp._id}`}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform"
                >
                  Read Story →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-800 disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="text-xs font-mono text-slate-500">
            Page {pagination.page} of {pagination.pages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.pages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-800 disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
