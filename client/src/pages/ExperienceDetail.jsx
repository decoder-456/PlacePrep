import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import experienceApi from "../api/experienceApi";
import { useAuthStore } from "../store/authStore";
import { formatDate, formatRelative } from "../utils/formatDate";

const ROUND_TYPE_COLORS = {
  online:
    "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
  coding: "text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20",
  technical:
    "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  hr: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
  managerial:
    "text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20",
};

export default function ExperienceDetail() {
  const { id } = useParams();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState("");
  const [collapsedRounds, setCollapsedRounds] = useState({});

  const { data: experience, isLoading } = useQuery({
    queryKey: ["experience", id],
    queryFn: async () => {
      const res = await experienceApi.getById(id);
      return res.data.data;
    },
  });

  const upvoteMutation = useMutation({
    mutationFn: () => experienceApi.upvote(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["experience", id] }),
    onError: () => toast.error("Log in to upvote"),
  });

  const commentMutation = useMutation({
    mutationFn: (text) => experienceApi.comment(id, text),
    onSuccess: () => {
      setCommentText("");
      queryClient.invalidateQueries({ queryKey: ["experience", id] });
      toast.success("Comment posted!");
    },
    onError: () => toast.error("Failed to add comment"),
  });

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Story link copied!");
  };

  if (isLoading) {
    return (
      <div className="p-6 max-w-6xl mx-auto space-y-4">
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            className="h-36 rounded-2xl bg-slate-100 dark:bg-zinc-900 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!experience) {
    return (
      <div className="text-center py-20 space-y-3">
        <p className="text-sm font-mono text-slate-500">Experience not found</p>
        <Link
          to="/feed"
          className="text-xs font-semibold text-indigo-500 hover:underline"
        >
          ← Back to Experiences Feed
        </Link>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5 mb-12">
      {/* Top Breadcrumb & Actions */}
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/feed"
          className="text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-indigo-500 transition-colors"
        >
          ← Back to Feed
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => upvoteMutation.mutate()}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold border transition-colors ${
              experience.hasUpvoted
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white dark:bg-[#111114] border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:border-indigo-400"
            }`}
          >
            ▲ Upvote (
            {experience.upvoteCount ?? experience.upvotes?.length ?? 0})
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:border-indigo-400"
          >
            Share Link
          </button>
        </div>
      </div>

      {/* Hero Header Card */}
      <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold text-3xl flex items-center justify-center shrink-0">
            {experience.company?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-100">
              {experience.company}
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-500 dark:text-zinc-400 mt-1">
              {experience.role} · Class of {experience.year} ·{" "}
              {experience.readTimeMin || 2} min read · {experience.views || 0}{" "}
              views
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {experience.packageOffered && (
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  ₹{experience.packageOffered} LPA
                </span>
              )}
              {experience.cgpaAtPlacement && (
                <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  CGPA: {experience.cgpaAtPlacement}
                </span>
              )}
              {experience.prepDuration && (
                <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                  Prep: {experience.prepDuration}
                </span>
              )}
            </div>
          </div>
          <div className="sm:text-right text-xs">
            <p className="font-mono text-slate-400">
              {formatDate(experience.createdAt)}
            </p>
            <p className="font-semibold text-slate-900 dark:text-zinc-100 mt-1">
              {experience.isAnonymous || !experience.author
                ? "Anonymous Senior"
                : experience.author.name}
            </p>
          </div>
        </div>
      </div>

      {/* 2-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* MAIN STORY (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {experience.description && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 mb-3">
                Overview
              </h2>
              <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                {experience.description}
              </p>
            </div>
          )}

          {/* Interactive Round-by-Round Timeline */}
          {experience.rounds?.length > 0 && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 mb-5">
                Interview Rounds ({experience.rounds.length})
              </h2>
              <div className="space-y-4">
                {experience.rounds.map((round, i) => {
                  const isCollapsed = Boolean(collapsedRounds[i]);
                  return (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedRounds((prev) => ({
                            ...prev,
                            [i]: !prev[i],
                          }))
                        }
                        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-100/60 dark:hover:bg-zinc-800/50 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-xs font-mono font-bold flex items-center justify-center">
                            {i + 1}
                          </span>
                          <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                            {round.name || `Round ${i + 1}`}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded border uppercase ${
                              ROUND_TYPE_COLORS[round.type?.toLowerCase()] ||
                              "text-slate-500 bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700"
                            }`}
                          >
                            {round.type}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400 font-mono">
                          {isCollapsed ? "+ Show" : "− Hide"}
                        </span>
                      </button>

                      {!isCollapsed && (
                        <div className="px-4 pb-4 pt-1 space-y-3 border-t border-slate-200/70 dark:border-zinc-800">
                          {round.questions?.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-[11px] font-mono uppercase text-slate-400 pt-2">
                                Questions Asked
                              </p>
                              {round.questions.map((q, qi) => (
                                <div
                                  key={qi}
                                  className="text-sm text-slate-700 dark:text-zinc-300 flex items-start gap-2.5 bg-white dark:bg-[#111114] p-3 rounded-lg border border-slate-200 dark:border-zinc-800"
                                >
                                  <span className="text-indigo-500 font-mono text-xs font-bold mt-0.5 shrink-0">
                                    Q{qi + 1}.
                                  </span>
                                  <span>{q}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {round.tips && (
                            <div className="text-xs sm:text-sm text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 rounded-lg p-3">
                              <span className="font-mono text-[10px] uppercase font-bold block mb-1">
                                💡 Round Tip
                              </span>
                              {round.tips}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* General Tips */}
          {experience.generalTips && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 mb-3">
                General Tips & Advice
              </h2>
              <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                {experience.generalTips}
              </p>
            </div>
          )}

          {/* Comments Section */}
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 mb-5">
              Discussion ({experience.comments?.length || 0})
            </h2>

            <div className="flex gap-2.5 mb-6">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && commentText.trim())
                    commentMutation.mutate(commentText);
                }}
                placeholder="Ask a follow-up question..."
                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                disabled={!commentText.trim() || commentMutation.isPending}
                onClick={() => commentMutation.mutate(commentText)}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
              >
                Post
              </button>
            </div>

            <div className="space-y-4">
              {experience.comments?.map((c) => (
                <div key={c._id} className="flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-500 font-bold text-xs flex items-center justify-center shrink-0">
                    {c.author?.name?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div className="flex-1 bg-slate-50 dark:bg-zinc-900/70 border border-slate-200/70 dark:border-zinc-800 rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                        {c.author?.name || "Anonymous"}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {formatRelative(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
                      {c.text}
                    </p>
                  </div>
                </div>
              ))}
              {!experience.comments?.length && (
                <p className="text-xs font-mono text-slate-400 text-center py-4">
                  No comments yet. Ask the first question!
                </p>
              )}
            </div>
          </div>
        </div>

        {/* STICKY SIDEBAR (4 cols) */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          {experience.resourcesUsed?.length > 0 && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mb-3">
                Resources Used
              </h3>
              <div className="flex flex-wrap gap-2">
                {experience.resourcesUsed.map((r, i) => (
                  <span
                    key={i}
                    className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300"
                  >
                    {r}
                  </span>
                ))}
              </div>
            </div>
          )}

          {experience.tags?.length > 0 && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mb-3">
                Topics
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {experience.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs font-mono px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {experience.relatedExperiences?.length > 0 && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mb-3">
                More from {experience.company}
              </h3>
              <div className="space-y-2.5">
                {experience.relatedExperiences.map((rel) => (
                  <Link
                    key={rel._id}
                    to={`/experiences/${rel._id}`}
                    className="block p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 hover:border-indigo-400 transition-colors"
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                      {rel.role}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                      {rel.year}{" "}
                      {rel.packageOffered ? `· ₹${rel.packageOffered} LPA` : ""}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
