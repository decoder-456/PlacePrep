import React, { useState } from "react";
import {
  FaHistory,
  FaTrash,
  FaSave,
  FaEdit,
  FaCheck,
  FaTimes,
  FaBuilding,
  FaFolderOpen,
} from "react-icons/fa";

export default function ResumeHistoryPanel({
  versions = [],
  activeVersionId = null,
  loading = false,
  saving = false,
  onSelect,
  onDelete,
  onRename,
  onSaveSnapshot,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const startRename = (version, e) => {
    e.stopPropagation();
    setEditingId(version._id);
    setDraftTitle(version.title || "");
  };

  const commitRename = async (id, e) => {
    e.stopPropagation();
    const cleaned = draftTitle.trim();
    if (!cleaned) {
      setEditingId(null);
      return;
    }
    await onRename?.(id, cleaned);
    setEditingId(null);
  };

  const handleDeleteClick = async (version, e) => {
    e.stopPropagation();
    if (!window.confirm(`Delete "${version.title || "this resume version"}"?`))
      return;
    setDeletingId(version._id);
    try {
      await onDelete?.(version._id);
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FaHistory className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            Saved Versions
          </h3>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400">
            {versions.length}
          </span>
        </div>

        <button
          type="button"
          onClick={onSaveSnapshot}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 transition-colors"
        >
          <FaSave className="w-3 h-3" />
          <span>{saving ? "Saving..." : "Save Snapshot"}</span>
        </button>
      </div>

      {/* Version List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-14 rounded-xl bg-slate-100 dark:bg-zinc-900 animate-pulse"
            />
          ))}
        </div>
      ) : versions.length === 0 ? (
        <div className="py-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/40">
          <FaFolderOpen className="w-5 h-5 text-slate-300 dark:text-zinc-700 mx-auto mb-1.5" />
          <p className="text-xs font-medium text-slate-600 dark:text-zinc-400">
            No saved versions yet
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Generated LaTeX resumes auto-save here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {versions.map((v) => {
            const isActive = activeVersionId === v._id;
            const isEditing = editingId === v._id;
            const score = Number(v.score || 0);
            const scoreCls =
              score >= 80
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                : score >= 60
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                  : "bg-slate-100 dark:bg-zinc-800 text-slate-500 border-slate-200 dark:border-zinc-700";

            return (
              <div
                key={v._id}
                onClick={() => !isEditing && onSelect?.(v._id)}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  isActive
                    ? "bg-indigo-50/70 dark:bg-indigo-500/10 border-indigo-500 shadow-xs"
                    : "bg-slate-50/60 dark:bg-zinc-900/50 border-slate-200/80 dark:border-zinc-800 hover:border-indigo-400/60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitRename(v._id, e);
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          autoFocus
                          className="w-full px-2 py-1 rounded-lg text-xs bg-white dark:bg-zinc-900 border border-indigo-400 text-slate-900 dark:text-zinc-100 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={(e) => commitRename(v._id, e)}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
                          aria-label="Save title"
                        >
                          <FaCheck className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(null);
                          }}
                          className="p-1.5 rounded-lg bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300"
                          aria-label="Cancel rename"
                        >
                          <FaTimes className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 truncate">
                        {v.title || "Resume Snapshot"}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {v.targetCompany && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                          <FaBuilding className="w-2.5 h-2.5" />
                          {v.targetCompany}
                        </span>
                      )}
                      {score > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${scoreCls}`}
                        >
                          ATS {score}
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-slate-400">
                        {formatDate(v.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Row Actions */}
                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Rename version"
                        onClick={(e) => startRename(v, e)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-zinc-800 transition-colors"
                      >
                        <FaEdit className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Delete version"
                        disabled={deletingId === v._id}
                        onClick={(e) => handleDeleteClick(v, e)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-50 transition-colors"
                      >
                        <FaTrash className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
