import React, { useEffect } from "react";
import {
  FaTimes,
  FaDownload,
  FaExternalLinkAlt,
  FaFilePdf,
  FaFileWord,
} from "react-icons/fa";

export default function ResumeViewerModal({ isOpen, onClose, resume }) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !resume?.resumeUrl) return null;

  const isPdf =
    resume.resumeFileType === "application/pdf" ||
    /\.pdf(\?|$)/i.test(resume.resumeUrl) ||
    /\.pdf$/i.test(resume.resumeOriginalName || "");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[88vh] bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {isPdf ? (
              <FaFilePdf className="w-4 h-4 text-rose-500 shrink-0" />
            ) : (
              <FaFileWord className="w-4 h-4 text-blue-500 shrink-0" />
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                {resume.ownerName
                  ? `${resume.ownerName}'s Resume`
                  : "Resume Preview"}
              </h3>
              <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                {resume.resumeOriginalName || "resume.pdf"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={resume.resumeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
            >
              <FaExternalLinkAlt className="w-3 h-3" />
              <span className="hidden sm:inline">Open Tab</span>
            </a>
            <a
              href={resume.resumeUrl}
              download={resume.resumeOriginalName || "resume.pdf"}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
            >
              <FaDownload className="w-3 h-3" />
              <span className="hidden sm:inline">Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close resume preview"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <FaTimes className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 bg-slate-100 dark:bg-zinc-950 overflow-hidden">
          {isPdf ? (
            <iframe
              src={resume.resumeUrl}
              title={resume.resumeOriginalName || "Resume PDF"}
              className="w-full h-full border-0"
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
              <FaFileWord className="w-12 h-12 text-blue-500" />
              <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                Inline preview is available for PDF files.
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm">
                This resume is a Word document. Download it below to view its
                contents.
              </p>
              <a
                href={resume.resumeUrl}
                download={resume.resumeOriginalName || "resume.docx"}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Download Document
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
