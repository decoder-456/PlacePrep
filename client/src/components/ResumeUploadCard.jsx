import React, { useState, useRef } from "react";
import toast from "react-hot-toast";
import {
  FaUpload,
  FaFilePdf,
  FaFileWord,
  FaEye,
  FaTrash,
  FaGlobe,
  FaLock,
} from "react-icons/fa";
import profileApi from "../api/profileApi";
import { useAuthStore } from "../store/authStore";
import ResumeViewerModal from "./ResumeViewerModal";

const formatFileSize = (bytes = 0) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function ResumeUploadCard() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const fileInputRef = useRef(null);

  const [uploading, setUploading] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const hasResume = Boolean(user?.resumeUrl);
  const isPublic = Boolean(user?.isResumePublic);
  const isPdf =
    user?.resumeFileType === "application/pdf" ||
    /\.pdf$/i.test(user?.resumeOriginalName || "");

  const processUpload = async (file) => {
    if (!file) return;

    const allowedExt = /\.(pdf|doc|docx)$/i.test(file.name);
    if (!allowedExt) {
      toast.error("Please upload a PDF, DOC, or DOCX file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be 5 MB or less.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", file);
    formData.append("isResumePublic", String(isPublic));

    setUploading(true);
    try {
      const res = await profileApi.uploadMyResume(formData);
      const resumeData = res.data.data;
      setUser({ ...user, ...resumeData });
      toast.success("Resume uploaded!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to upload resume");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleToggleVisibility = async () => {
    if (!hasResume) {
      toast.error("Upload a resume first to make it public.");
      return;
    }
    setToggling(true);
    try {
      const nextValue = !isPublic;
      await profileApi.toggleResumeVisibility(nextValue);
      setUser({ ...user, isResumePublic: nextValue });
      toast.success(
        nextValue
          ? "Resume is now public — juniors can view it."
          : "Resume set to private.",
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update visibility");
    } finally {
      setToggling(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete your uploaded resume?")) return;
    setDeleting(true);
    try {
      await profileApi.deleteMyResume();
      setUser({
        ...user,
        resumeUrl: "",
        resumeOriginalName: "",
        resumeFileSize: 0,
        resumeFileType: "",
        resumeUploadDate: null,
        isResumePublic: false,
      });
      toast.success("Resume deleted.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete resume");
    } finally {
      setDeleting(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    processUpload(file);
  };

  return (
    <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
      {/* Header + Public Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
            Resume Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Upload your latest PDF/DOCX resume and choose whether juniors can
            view it.
          </p>
        </div>

        {/* Visibility Switch */}
        <button
          type="button"
          onClick={handleToggleVisibility}
          disabled={!hasResume || toggling}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 ${
            isPublic
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
              : "bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:bg-slate-200/70 dark:hover:bg-zinc-800"
          }`}
        >
          {isPublic ? (
            <FaGlobe className="w-3.5 h-3.5" />
          ) : (
            <FaLock className="w-3.5 h-3.5" />
          )}
          <span>
            {toggling
              ? "Saving..."
              : isPublic
                ? "Public (Visible to Juniors)"
                : "Private"}
          </span>
        </button>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(e) => processUpload(e.target.files?.[0])}
      />

      {/* Uploaded File Card OR Drag-and-Drop Zone */}
      {hasResume ? (
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center shrink-0">
              {isPdf ? (
                <FaFilePdf className="w-5 h-5 text-rose-500" />
              ) : (
                <FaFileWord className="w-5 h-5 text-blue-500" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                {user.resumeOriginalName || "resume.pdf"}
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                {formatFileSize(user.resumeFileSize)}
                {user.resumeUploadDate
                  ? ` · Uploaded ${new Date(user.resumeUploadDate).toLocaleDateString()}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
            >
              <FaEye className="w-3 h-3" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
            >
              <FaUpload className="w-3 h-3" />
              <span>{uploading ? "Uploading..." : "Replace"}</span>
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-500 border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 transition-colors"
            >
              <FaTrash className="w-3 h-3" />
              <span>{deleting ? "Removing..." : "Delete"}</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`p-8 rounded-xl border-2 border-dashed text-center cursor-pointer transition-colors ${
            dragActive
              ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/10"
              : "border-slate-300 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/40 hover:border-indigo-400"
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-3">
            <FaUpload className="w-4 h-4" />
          </div>
          <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
            {uploading
              ? "Uploading your resume..."
              : "Click to upload or drag & drop"}
          </p>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            PDF (recommended for inline preview), DOC, or DOCX · Max 5 MB
          </p>
        </div>
      )}

      <ResumeViewerModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        resume={{
          ownerName: user?.name,
          resumeUrl: user?.resumeUrl,
          resumeOriginalName: user?.resumeOriginalName,
          resumeFileType: user?.resumeFileType,
        }}
      />
    </div>
  );
}
