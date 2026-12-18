import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Sparkles,
  Send,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  Building2,
  BookOpen,
  Code2,
  Layers,
  Target,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Terminal,
  PanelLeft,
  Plus,
  MessageSquare,
  Pencil,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/authStore";
import ragApi from "../api/ragApi";

const COMPANIES = [
  "Google",
  "Amazon",
  "Microsoft",
  "Flipkart",
  "Uber",
  "Adobe",
  "Goldman Sachs",
];

const STARTER_CARDS = [
  {
    icon: Building2,
    tag: "Company Strategy",
    prompt: "What should I focus on to crack Amazon SDE interviews?",
    color:
      "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10",
  },
  {
    icon: Code2,
    tag: "DSA & CP",
    prompt: "What LeetCode & Codeforces rating do top tech companies expect?",
    color:
      "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10",
  },
  {
    icon: Layers,
    tag: "System Design",
    prompt: "How do seniors prepare for LLD and System Design rounds?",
    color:
      "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10",
  },
  {
    icon: Target,
    tag: "Roadmap",
    prompt:
      "Create a 4-week placement preparation plan tailored to my profile.",
    color:
      "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-500/10",
  },
];

const FOLLOWUP_PROMPTS = [
  "Break that down week by week in a table",
  "What mistakes do candidates usually make here?",
  "Which exact DSA topics should I drill first?",
  "Recommend specific resources seniors used",
];

const NO_TOKEN_TIMEOUT_MS = 22_000;

// ─── Inline Markdown Formatter (**bold**, *italic*, `code`, [link](url)) ─────
function renderInline(text) {
  if (!text) return null;

  const tokenRegex =
    /(\*\*[^*]+?\*\*|`[^`]+?`|\[[^\]]+?\]\(https?:\/\/[^\s)]+\)|\*[^*\n]+?\*)/g;
  const parts = String(text).split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong
          key={idx}
          className="font-semibold text-slate-900 dark:text-zinc-100"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md font-mono text-[12.5px] bg-slate-100 dark:bg-zinc-800 text-indigo-700 dark:text-indigo-300 border border-slate-200/80 dark:border-zinc-700"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 dark:text-indigo-400 underline decoration-indigo-400/50 hover:decoration-indigo-500 font-medium"
        >
          {linkMatch[1]}
        </a>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-700 dark:text-zinc-300">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

// ─── Code Block with Copy Button ──────────────────────────────────────────────
function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-[#0B0F19]">
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900/90 border-b border-zinc-800 text-[11px] font-mono text-zinc-400">
        <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
          <Terminal className="w-3 h-3 text-indigo-400" />
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors"
        >
          {copied ? (
            <Check className="w-3 h-3 text-emerald-400" />
          ) : (
            <Copy className="w-3 h-3" />
          )}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

// ─── Zero-Dependency Structured Markdown Renderer ─────────────────────────────
function MarkdownRenderer({ content, isStreaming, isTimeout }) {
  const lines = String(content || "")
    .replace(/\r\n/g, "\n")
    .split("\n");
  const blocks = [];
  let i = 0;

  const isTableRow = (line) => /^\s*\|.+\|\s*$/.test(line);
  const isTableSep = (line) => /^\s*\|[\s:-]+(\|[\s:-]+)+\|?\s*$/.test(line);
  const parseTableRow = (line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Fenced code block
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) i++;
      blocks.push(
        <CodeBlock
          code="{codeLines.join('\n')}"
          key="{`code-${i}`}"
          language="{language}"
        />,
      );
      continue;
    }

    // 2. Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(
        <hr
          key={`hr-${i}`}
          className="my-4 border-slate-200/80 dark:border-zinc-800"
        />,
      );
      i++;
      continue;
    }

    // 3. Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2]
        .replace(/\*\*$/g, "")
        .replace(/^\*\*/g, "");
      const cls =
        level <= 2
          ? "text-[15.5px] font-bold text-slate-900 dark:text-zinc-100 mt-4 mb-2 pb-1.5 border-b border-slate-100 dark:border-zinc-800/80 first:mt-0"
          : "text-[14px] font-bold text-indigo-700 dark:text-indigo-400 mt-4 mb-1.5 first:mt-0 flex items-center gap-1.5";
      blocks.push(
        <h3 key={`h-${i}`} className={cls}>
          {renderInline(headingText)}
        </h3>,
      );
      i++;
      continue;
    }

    // 4. Markdown Table
    if (isTableRow(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const headers = parseTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`table-${i}`}
          className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
            <thead className="bg-slate-50 dark:bg-zinc-900/90 text-slate-700 dark:text-zinc-300">
              <tr>
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3.5 py-2.5 font-semibold border-b border-slate-200 dark:border-zinc-800 whitespace-nowrap"
                  >
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="bg-white dark:bg-[#111114] hover:bg-slate-50/70 dark:hover:bg-zinc-900/40"
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3.5 py-2.5 text-slate-700 dark:text-zinc-300 align-top"
                    >
                      {renderInline(row[cIdx] || "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // 5. Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={`quote-${i}`}
          className="my-3 pl-3.5 pr-3 py-2 rounded-r-xl border-l-3 border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 text-[13.5px] text-slate-700 dark:text-zinc-300 space-y-1"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{renderInline(ql)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // 6. Unordered bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        const isNested = /^\s{2,}[-*•]\s+/.test(lines[i]);
        const itemText = lines[i].trim().replace(/^[-*•]\s+/, "");
        items.push({ text: itemText, isNested });
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2 space-y-1.5">
          {items.map((item, idx) => (
            <li
              key={idx}
              className={`flex items-start gap-2.5 text-[14px] leading-relaxed text-slate-700 dark:text-zinc-300 ${
                item.isNested ? "ml-5 text-[13.5px]" : ""
              }`}
            >
              <span
                className={`mt-2 rounded-full shrink-0 ${
                  item.isNested
                    ? "w-1.5 h-1.5 border border-indigo-400"
                    : "w-1.5 h-1.5 bg-indigo-500"
                }`}
              />
              <span className="flex-1">{renderInline(item.text)}</span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // 7. Ordered numbered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const m = lines[i].trim().match(/^(\d+)[.)]\s+(.*)$/);
        if (m) items.push({ num: m[1], text: m[2] });
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-2.5 space-y-2">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-[14px] leading-relaxed text-slate-700 dark:text-zinc-300"
            >
              <span className="w-5 h-5 mt-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                {item.num}
              </span>
              <span className="flex-1">{renderInline(item.text)}</span>
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // 8. Standard paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !(
        isTableRow(lines[i]) &&
        i + 1 < lines.length &&
        isTableSep(lines[i + 1])
      )
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    blocks.push(
      <p
        key={`p-${i}`}
        className="my-2 first:mt-0 last:mb-0 text-[14px] leading-[1.7] text-slate-700 dark:text-zinc-300"
      >
        {renderInline(paraLines.join(" "))}
      </p>,
    );
  }

  return (
    <div className="space-y-1">
      {blocks}
      {isStreaming && !isTimeout && (
        <span
          className="inline-block w-2 h-4 ml-1 align-middle rounded-xs bg-indigo-500 animate-pulse"
          aria-hidden="true"
        />
      )}
      {isTimeout && (
        <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Taking longer than expected — still waiting for Gemini…</span>
        </div>
      )}
    </div>
  );
}

// ─── Grounded Senior Sources Tray ─────────────────────────────────────────────
function SourcesTray({ sources = [] }) {
  const [expanded, setExpanded] = useState(true);
  const validSources = sources.filter((s) => s.company || s.author);
  if (validSources.length === 0) return null;

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800/90">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
      >
        <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
        <span>
          Grounded in {validSources.length} Senior{" "}
          {validSources.length === 1 ? "Experience" : "Experiences"}
        </span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" />
        )}
      </button>

      {expanded && (
        <div className="mt-2 flex flex-wrap gap-2">
          {validSources.slice(0, 5).map((s, idx) => (
            <div
              key={idx}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-300"
            >
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                {s.company || "Experience"}
              </span>
              {s.role && (
                <span className="text-slate-400 dark:text-zinc-500">
                  · {s.role}
                </span>
              )}
              {s.year && (
                <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                  {s.year}
                </span>
              )}
              {s.author && (
                <span className="text-slate-500 dark:text-zinc-400 text-[11px]">
                  ({s.author})
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Single Chat Message ──────────────────────────────────────────────────────
function ChatMessage({ message, onRetry }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const isWaitingForFirstToken =
    !isUser && message.isStreaming && !message.content;

  const handleCopy = () => {
    if (!message.content) return;
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] sm:max-w-[75%] px-4 py-3 rounded-2xl rounded-br-md bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-[14px] leading-relaxed shadow-sm shadow-indigo-500/20">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/30 flex items-center justify-center shrink-0 mt-0.5">
        <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
      </div>

      <div className="flex-1 min-w-0 max-w-[92%]">
        <div
          className={`rounded-2xl rounded-tl-md border px-4 sm:px-5 py-4 shadow-xs transition-colors ${
            message.isError
              ? "bg-rose-50/70 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30"
              : "bg-white dark:bg-[#111114] border-slate-200/90 dark:border-zinc-800"
          }`}
        >
          {isWaitingForFirstToken ? (
            <div className="flex items-center gap-2.5 py-0.5 text-xs font-medium text-slate-500 dark:text-zinc-400">
              <span className="flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:300ms]" />
              </span>
              <span>Searching senior experiences & preparing your advice…</span>
            </div>
          ) : (
            <MarkdownRenderer
              content={message.content}
              isStreaming={message.isStreaming}
              isTimeout={message.isTimeout}
            />
          )}

          {!isWaitingForFirstToken && <SourcesTray sources={message.sources} />}
        </div>

        {!message.isStreaming && message.content && (
          <div className="flex items-center gap-3 mt-1.5 pl-1">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-colors"
            >
              {copied ? (
                <Check className="w-3 h-3 text-emerald-500" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copied ? "Copied" : "Copy answer"}</span>
            </button>

            {message.isError && message.retryPrompt && (
              <button
                type="button"
                onClick={() => onRetry?.(message.retryPrompt)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Persistent Chat Sessions Sidebar ─────────────────────────────────────────
function SessionSidebar({
  sessions,
  activeSessionId,
  loading,
  isBusy,
  onNewChat,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onCloseMobile,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState("");

  const startRename = (s, e) => {
    e.stopPropagation();
    setEditingId(s._id);
    setDraftTitle(s.title || "");
  };

  const commitRename = async (id, e) => {
    e.stopPropagation();
    const cleaned = draftTitle.trim();
    setEditingId(null);
    if (!cleaned) return;
    await onRenameSession(id, cleaned);
  };

  const formatShortDate = (iso) => {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
      <div className="p-3 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onNewChat}
          disabled={isBusy}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-xs disabled:opacity-50 transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Chat</span>
        </button>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
            aria-label="Close history"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="px-3 pt-2.5 pb-1 flex items-center justify-between">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
          Recent Chats ({sessions.length})
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {loading ? (
          <div className="space-y-2 p-1">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-11 rounded-xl bg-slate-100 dark:bg-zinc-900 animate-pulse"
              />
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-10 px-3 text-center">
            <MessageSquare className="w-5 h-5 text-slate-300 dark:text-zinc-700 mx-auto mb-2" />
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Your conversations will auto-save here.
            </p>
          </div>
        ) : (
          sessions.map((s) => {
            const isActive = activeSessionId === s._id;
            const isEditing = editingId === s._id;

            return (
              <div
                key={s._id}
                onClick={() => !isEditing && !isBusy && onSelectSession(s._id)}
                className={`group rounded-xl px-2.5 py-2 cursor-pointer border transition-all ${
                  isActive
                    ? "bg-indigo-50/80 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/40"
                    : "bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-zinc-900/70"
                }`}
              >
                {isEditing ? (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename(s._id, e);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      autoFocus
                      className="w-full px-2 py-1 rounded-lg text-xs bg-white dark:bg-zinc-900 border border-indigo-400 text-slate-900 dark:text-zinc-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={(e) => commitRename(s._id, e)}
                      className="p-1 rounded-md bg-emerald-600 text-white"
                      aria-label="Save"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold truncate ${
                          isActive
                            ? "text-indigo-700 dark:text-indigo-300"
                            : "text-slate-700 dark:text-zinc-200"
                        }`}
                      >
                        {s.title || "New Coaching Session"}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {s.companyFilter && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-indigo-100/70 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 truncate max-w-[90px]">
                            {s.companyFilter}
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-slate-400">
                          {formatShortDate(s.updatedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        title="Rename"
                        onClick={(e) => startRename(s, e)}
                        className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-zinc-800"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(s._id);
                        }}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ─── Empty Welcome State ──────────────────────────────────────────────────────
function EmptyState({ user, companyFilter, onPrompt }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-10">
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25 mb-4">
        <Sparkles className="w-7 h-7" />
      </div>

      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
        PlacePrep AI Coach
      </h2>
      <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md mt-1.5 leading-relaxed">
        Multi-turn placement coaching grounded in senior experiences and
        tailored to your
        {user?.branch ? ` ${user.branch}` : ""} profile
        {companyFilter ? ` — filtered for ${companyFilter}` : ""}.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl mt-7">
        {STARTER_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.prompt}
              type="button"
              onClick={() => onPrompt(card.prompt)}
              className="group text-left p-4 rounded-2xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 hover:border-indigo-400 dark:hover:border-indigo-500/60 hover:shadow-md hover:shadow-indigo-500/5 transition-all"
            >
              <div className="flex items-center gap-2 mb-2">
                <span className={`p-1.5 rounded-lg ${card.color}`}>
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  {card.tag}
                </span>
              </div>
              <p className="text-xs sm:text-[13.5px] font-medium text-slate-700 dark:text-zinc-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 leading-snug transition-colors">
                {card.prompt}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function RagChat() {
  const { user } = useAuthStore();

  // Persistent session state
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Active thread state
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [companyFilter, setCompanyFilter] = useState("");

  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const timeoutRef = useRef(null);

  const fetchSessions = useCallback(async () => {
    if (!user) return;
    setLoadingSessions(true);
    try {
      const list = await ragApi.getSessions();
      setSessions(list);
    } catch (err) {
      console.error("Failed to load RAG sessions:", err);
    } finally {
      setLoadingSessions(false);
    }
  }, [user]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const handleNewChat = () => {
    if (isLoading) return;
    setActiveSessionId(null);
    setMessages([]);
    setMobileDrawerOpen(false);
    inputRef.current?.focus();
  };

  const handleSelectSession = async (id) => {
    if (isLoading || id === activeSessionId) {
      setMobileDrawerOpen(false);
      return;
    }

    setLoadingThread(true);
    try {
      const full = await ragApi.getSessionById(id);
      setActiveSessionId(full._id);
      setCompanyFilter(full.companyFilter || "");
      setMessages(
        (full.messages || []).map((m, idx) => ({
          id: m._id || `${full._id}-${idx}`,
          role: m.role,
          content: m.content,
          sources: m.sources || [],
          isStreaming: false,
          isTimeout: false,
          isError: false,
        })),
      );
      setMobileDrawerOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load conversation");
    } finally {
      setLoadingThread(false);
    }
  };

  const handleRenameSession = async (id, newTitle) => {
    try {
      const updated = await ragApi.renameSession(id, newTitle);
      setSessions((prev) =>
        prev.map((s) => (s._id === id ? { ...s, title: updated.title } : s)),
      );
    } catch {
      toast.error("Failed to rename conversation");
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await ragApi.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s._id !== id));
      if (activeSessionId === id) {
        setActiveSessionId(null);
        setMessages([]);
      }
      toast.success("Conversation deleted");
    } catch {
      toast.error("Failed to delete conversation");
    }
  };

  const sendMessage = useCallback(
    async (rawText) => {
      const text = rawText.trim();
      if (!text || isLoading) return;

      const userMsg = { id: `u-${Date.now()}`, role: "user", content: text };
      const assistantMsgId = `a-${Date.now() + 1}`;

      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: assistantMsgId,
          role: "assistant",
          content: "",
          sources: [],
          isStreaming: true,
          isTimeout: false,
          isError: false,
        },
      ]);

      setInput("");
      if (inputRef.current) inputRef.current.style.height = "auto";
      setIsLoading(true);

      let currentContent = "";
      let sources = [];
      let receivedFirstToken = false;

      clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        if (!receivedFirstToken) {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId ? { ...msg, isTimeout: true } : msg,
            ),
          );
        }
      }, NO_TOKEN_TIMEOUT_MS);

      try {
        const res = await ragApi.chatStream(
          text,
          companyFilter,
          activeSessionId,
        );
        if (!res.ok) throw new Error(`Server error: ${res.status}`);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop();

          for (const event of events) {
            if (!event.trim()) continue;
            const lines = event.split("\n");
            let eventName = "";
            let dataStr = "";

            for (const line of lines) {
              if (line.startsWith("event:")) eventName = line.slice(6).trim();
              else if (line.startsWith("data:")) dataStr = line.slice(5).trim();
            }

            if (!dataStr) continue;

            try {
              const parsed = JSON.parse(dataStr);

              if (eventName === "session" && parsed?._id) {
                setActiveSessionId(parsed._id);
                setSessions((prev) => [
                  {
                    _id: parsed._id,
                    title: parsed.title,
                    companyFilter: parsed.companyFilter || "",
                    updatedAt: parsed.updatedAt || new Date().toISOString(),
                  },
                  ...prev.filter((s) => s._id !== parsed._id),
                ]);
              } else if (eventName === "sources") {
                sources = Array.isArray(parsed) ? parsed : [];
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantMsgId ? { ...msg, sources } : msg,
                  ),
                );
              } else if (eventName === "token") {
                if (!receivedFirstToken) {
                  receivedFirstToken = true;
                  clearTimeout(timeoutRef.current);
                }
                currentContent += parsed.text || "";
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantMsgId
                      ? {
                          ...msg,
                          content: currentContent,
                          sources,
                          isStreaming: true,
                          isTimeout: false,
                        }
                      : msg,
                  ),
                );
              } else if (eventName === "done") {
                clearTimeout(timeoutRef.current);
                if (parsed?.sessionId) {
                  setSessions((prev) => {
                    const target = prev.find((s) => s._id === parsed.sessionId);
                    if (!target) return prev;
                    return [
                      {
                        ...target,
                        updatedAt: parsed.updatedAt || new Date().toISOString(),
                      },
                      ...prev.filter((s) => s._id !== parsed.sessionId),
                    ];
                  });
                }
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantMsgId
                      ? {
                          ...msg,
                          content: currentContent,
                          sources,
                          isStreaming: false,
                          isTimeout: false,
                        }
                      : msg,
                  ),
                );
              } else if (eventName === "error") {
                clearTimeout(timeoutRef.current);
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantMsgId
                      ? {
                          ...msg,
                          content:
                            parsed.message ||
                            "Something went wrong while generating your response.",
                          isStreaming: false,
                          isTimeout: false,
                          isError: true,
                          retryPrompt: text,
                        }
                      : msg,
                  ),
                );
              }
            } catch {
              // Skip malformed chunk
            }
          }
        }

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId && msg.isStreaming
              ? { ...msg, isStreaming: false }
              : msg,
          ),
        );
      } catch (err) {
        clearTimeout(timeoutRef.current);
        const errorMessage =
          err.message.includes("401") || err.message.includes("Unauthorized")
            ? "Session expired. Please log out and log back in."
            : err.message.includes("429")
              ? "Too many requests. Please wait a moment and try again."
              : "Could not reach the AI advisor. Check your network or server logs.";

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  content: errorMessage,
                  isStreaming: false,
                  isTimeout: false,
                  isError: true,
                  retryPrompt: text,
                }
              : msg,
          ),
        );
      } finally {
        setIsLoading(false);
        inputRef.current?.focus();
      }
    },
    [isLoading, companyFilter, activeSessionId],
  );

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto h-[calc(100vh-5.5rem)] flex gap-4 px-3 sm:px-5 pt-2 pb-3 relative">
      {/* Desktop Persistent History Sidebar */}
      {showSidebar && (
        <aside className="hidden lg:block w-64 shrink-0 h-full">
          <SessionSidebar
            sessions={sessions}
            activeSessionId={activeSessionId}
            loading={loadingSessions}
            isBusy={isLoading}
            onNewChat={handleNewChat}
            onSelectSession={handleSelectSession}
            onRenameSession={handleRenameSession}
            onDeleteSession={handleDeleteSession}
          />
        </aside>
      )}

      {/* Mobile Slide-Over History Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full p-3">
            <SessionSidebar
              sessions={sessions}
              activeSessionId={activeSessionId}
              loading={loadingSessions}
              isBusy={isLoading}
              onNewChat={handleNewChat}
              onSelectSession={handleSelectSession}
              onRenameSession={handleRenameSession}
              onDeleteSession={handleDeleteSession}
              onCloseMobile={() => setMobileDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Chat Workspace */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl px-4 py-3 shadow-xs shrink-0">
          <div className="flex items-center gap-2.5">
            {/* Sidebar Toggle (Desktop & Mobile) */}
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) setMobileDrawerOpen(true);
                else setShowSidebar((v) => !v);
              }}
              title="Toggle chat history"
              className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
            >
              <PanelLeft className="w-4 h-4" />
            </button>

            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-zinc-100 leading-none">
                  PlacePrep AI Coach
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Memory On
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Multi-turn RAG
                {user?.cgpa ? ` · CGPA ${user.cgpa}` : ""}
                {user?.branch ? ` · ${user.branch}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <select
                id="ai-company-filter"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                aria-label="Filter by company context"
                className="pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">All Companies</option>
                {COMPANIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleNewChat}
                disabled={isLoading}
                title="Start new conversation"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Chat</span>
              </button>
            )}
          </div>
        </div>

        {/* Chat Thread */}
        <div className="flex-1 overflow-y-auto py-5 px-1 space-y-5">
          {loadingThread ? (
            <div className="space-y-4 py-6 max-w-2xl mx-auto">
              <div className="h-12 w-2/3 ml-auto rounded-2xl bg-slate-100 dark:bg-zinc-900 animate-pulse" />
              <div className="h-32 w-5/6 rounded-2xl bg-slate-100 dark:bg-zinc-900 animate-pulse" />
              <div className="h-12 w-1/2 ml-auto rounded-2xl bg-slate-100 dark:bg-zinc-900 animate-pulse" />
            </div>
          ) : messages.length === 0 ? (
            <EmptyState
              user={user}
              companyFilter={companyFilter}
              onPrompt={sendMessage}
            />
          ) : (
            messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                onRetry={(prompt) => sendMessage(prompt)}
              />
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Quick Follow-Up Chips */}
        {messages.length > 0 && !isLoading && (
          <div className="flex items-center gap-2 overflow-x-auto pb-2 shrink-0 scrollbar-none">
            {FOLLOWUP_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => sendMessage(p)}
                className="px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors shrink-0"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <div className="shrink-0 pt-1">
          <div className="flex items-end gap-2 bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 rounded-2xl p-2 pl-4 shadow-sm transition-all">
            <textarea
              ref={inputRef}
              id="ai-chat-input"
              rows={1}
              placeholder={
                messages.length > 0
                  ? "Ask a follow-up question..."
                  : companyFilter
                    ? `Ask anything about ${companyFilter} placements...`
                    : "Ask about company rounds, DSA prep, system design, or your roadmap..."
              }
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 130)}px`;
              }}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              aria-label="Message input"
              className="flex-1 bg-transparent border-0 outline-none resize-none text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 py-1.5 max-h-[130px] leading-relaxed"
            />
            <button
              id="ai-send-btn"
              type="button"
              onClick={() => sendMessage(input)}
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white flex items-center justify-center shrink-0 shadow-sm shadow-indigo-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-center text-[11px] font-mono text-slate-400 dark:text-zinc-500 mt-1.5">
            Enter to send · Shift+Enter for new line
          </p>
        </div>
      </div>
    </div>
  );
}
