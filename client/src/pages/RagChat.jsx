import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import ragApi from '../api/ragApi';

const QUICK_PROMPTS = [
  'What should I focus on for Amazon?',
  'How to prepare for Google interviews?',
  'What Codeforces rating do top companies look for?',
  'How do seniors crack system design interviews?',
  'Best resources for competitive programming?',
  'How do I improve my LeetCode Hard solve rate?',
];

const NO_TOKEN_TIMEOUT_MS = 15_000;

// ─── Sparkle SVG ────────────────────────────────────────────────────────────
function SparkleIcon({ size = 16, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2L13.5 9.5L21 11L13.5 12.5L12 20L10.5 12.5L3 11L10.5 9.5L12 2Z" />
    </svg>
  );
}

// ─── Arrow Icon ──────────────────────────────────────────────────────────────
function ArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

// ─── Render markdown-like content ────────────────────────────────────────────
function RichContent({ content, isStreaming, isTimeout }) {
  const lines = content.split('\n');

  const renderLine = (line, i) => {
    // Bold heading: **text** or starts with **
    if (/^\*\*(.+)\*\*$/.test(line.trim())) {
      return (
        <p key={i} className="ai-msg-bold">
          {line.trim().replace(/\*\*/g, '')}
        </p>
      );
    }
    // Bullet point
    if (/^[-•*]\s/.test(line.trim())) {
      return (
        <li key={i} className="ai-msg-bullet">
          {line.trim().replace(/^[-•*]\s/, '')}
        </li>
      );
    }
    // Italic (source line)
    if (/^_(.+)_$/.test(line.trim()) || line.trim().startsWith('*Based on')) {
      return (
        <p key={i} className="ai-msg-source">
          {line.trim().replace(/^_|_$/g, '')}
        </p>
      );
    }
    if (line.trim() === '') return <br key={i} />;
    return <p key={i} className="ai-msg-text">{line}</p>;
  };

  // Group bullet lines inside <ul>
  const elements = [];
  let bulletGroup = [];

  lines.forEach((line, i) => {
    if (/^[-•*]\s/.test(line.trim())) {
      bulletGroup.push(
        <li key={i} className="ai-msg-bullet">
          {line.trim().replace(/^[-•*]\s/, '')}
        </li>
      );
    } else {
      if (bulletGroup.length > 0) {
        elements.push(<ul key={`ul-${i}`} className="ai-msg-list">{bulletGroup}</ul>);
        bulletGroup = [];
      }
      elements.push(renderLine(line, i));
    }
  });

  if (bulletGroup.length > 0) {
    elements.push(<ul key="ul-end" className="ai-msg-list">{bulletGroup}</ul>);
  }

  return (
    <div className="ai-msg-content">
      {elements}
      {isStreaming && !isTimeout && (
        <span className="ai-cursor" aria-hidden="true" />
      )}
      {isTimeout && (
        <span className="ai-timeout-note">⚠ Taking longer than expected…</span>
      )}
    </div>
  );
}

// ─── Source Chip ─────────────────────────────────────────────────────────────
function SourceChip({ source }) {
  if (!source.company && !source.author) return null;
  return (
    <span className="source-chip">
      ↗ {source.author || source.company}
      {source.company && source.author ? ` @ ${source.company}` : ''}
      {source.year ? ` (${source.year})` : ''}
    </span>
  );
}

// ─── Chat Message ─────────────────────────────────────────────────────────────
function ChatMessage({ role, content, sources, isStreaming, isTimeout }) {
  const isUser = role === 'user';

  return (
    <div className={`chat-row ${isUser ? 'chat-row--user' : 'chat-row--ai'}`}>
      {!isUser && (
        <div className="ai-avatar">
          <SparkleIcon size={14} color="#4F46E5" />
        </div>
      )}

      <div className={`chat-bubble-wrap ${isUser ? 'chat-bubble-wrap--user' : 'chat-bubble-wrap--ai'}`}>
        {isUser ? (
          <div className="user-bubble">{content}</div>
        ) : (
          <div className="ai-card">
            <RichContent content={content} isStreaming={isStreaming} isTimeout={isTimeout} />
          </div>
        )}

        {sources?.length > 0 && (
          <div className="source-chips">
            {sources.slice(0, 4).map((s, i) => (
              <SourceChip key={i} source={s} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Typing Dots ─────────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <div className="chat-row chat-row--ai">
      <div className="ai-avatar">
        <SparkleIcon size={14} color="#4F46E5" />
      </div>
      <div className="ai-card ai-card--typing">
        <span className="typing-dot" style={{ animationDelay: '0ms' }} />
        <span className="typing-dot" style={{ animationDelay: '150ms' }} />
        <span className="typing-dot" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  );
}

// ─── Empty State ─────────────────────────────────────────────────────────────
function EmptyState({ onPrompt }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <SparkleIcon size={28} color="#4F46E5" />
      </div>
      <h2 className="empty-title">PlacePrep AI Coach</h2>
      <p className="empty-sub">Ask me anything about placement prep — interviews, DSA, system design, or company-specific tips.</p>
      <div className="quick-prompts">
        {QUICK_PROMPTS.slice(0, 4).map((p) => (
          <button key={p} className="quick-prompt-btn" onClick={() => onPrompt(p)}>
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function RagChat() {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [companyFilter, setCompanyFilter] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const timeoutRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const sendMessage = useCallback(
    async (text) => {
      if (!text.trim() || isLoading) return;

      const userMsg = { role: 'user', content: text.trim() };
      setMessages((m) => [...m, userMsg]);
      setInput('');
      setIsLoading(true);

      const assistantMsgId = Date.now();
      let currentContent = '';
      let sources = [];
      let receivedFirstToken = false;

      setMessages((m) => [
        ...m,
        { id: assistantMsgId, role: 'assistant', content: '', sources: [], isStreaming: true, isTimeout: false },
      ]);

      timeoutRef.current = setTimeout(() => {
        if (!receivedFirstToken) {
          setMessages((m) =>
            m.map((msg) => (msg.id === assistantMsgId ? { ...msg, isTimeout: true } : msg))
          );
        }
      }, NO_TOKEN_TIMEOUT_MS);

      try {
        const res = await ragApi.chatStream(text.trim(), companyFilter);
        if (!res.ok) throw new Error(`Server error: ${res.status}`);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop();

          for (const event of events) {
            if (!event.trim()) continue;
            const lines = event.split('\n');
            let eventName = '';
            let dataStr = '';

            for (const line of lines) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr = line.slice(5).trim();
            }

            if (!dataStr) continue;

            try {
              const parsed = JSON.parse(dataStr);

              if (eventName === 'sources') {
                sources = Array.isArray(parsed) ? parsed : [];
                setMessages((m) =>
                  m.map((msg) => (msg.id === assistantMsgId ? { ...msg, sources } : msg))
                );
              } else if (eventName === 'token') {
                if (!receivedFirstToken) {
                  receivedFirstToken = true;
                  clearTimeout(timeoutRef.current);
                }
                currentContent += parsed.text || '';
                setMessages((m) =>
                  m.map((msg) =>
                    msg.id === assistantMsgId
                      ? { ...msg, content: currentContent, sources, isStreaming: true, isTimeout: false }
                      : msg
                  )
                );
              } else if (eventName === 'done') {
                clearTimeout(timeoutRef.current);
                setMessages((m) =>
                  m.map((msg) =>
                    msg.id === assistantMsgId
                      ? { ...msg, content: currentContent, sources, isStreaming: false, isTimeout: false }
                      : msg
                  )
                );
              } else if (eventName === 'error') {
                clearTimeout(timeoutRef.current);
                setMessages((m) =>
                  m.map((msg) =>
                    msg.id === assistantMsgId
                      ? { ...msg, content: parsed.message || 'Something went wrong. Please try again.', isStreaming: false, isTimeout: false }
                      : msg
                  )
                );
              }
            } catch {
              // Malformed JSON — skip
            }
          }
        }

        setMessages((m) =>
          m.map((msg) =>
            msg.id === assistantMsgId && msg.isStreaming ? { ...msg, isStreaming: false } : msg
          )
        );
      } catch (err) {
        clearTimeout(timeoutRef.current);
        const errorMessage = err.message.includes('401') || err.message.includes('Unauthorized') 
          ? 'Session expired. Please log out and log back in.'
          : err.message.includes('429') 
            ? 'Too many requests. Please slow down.'
            : 'Could not reach the AI advisor. Check your network or server logs.';

        setMessages((m) =>
          m.map((msg) =>
            msg.id === assistantMsgId
              ? { ...msg, content: errorMessage, isStreaming: false, isTimeout: false }
              : msg
          )
        );
      } finally {
        setIsLoading(false);
        inputRef.current?.focus();
      }
    },
    [isLoading, companyFilter]
  );

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  // Find the streaming message
  const streamingMsg = messages.find((m) => m.isStreaming);
  const showTyping = isLoading && !streamingMsg;

  return (
    <>
      <style>{`
        /* ── Layout ── */
        .ragchat-wrap {
          max-width: 760px;
          margin: 0 auto;
          height: calc(100vh - 8rem);
          display: flex;
          flex-direction: column;
          animation: fadeIn 0.3s ease;
        }

        /* ── Header ── */
        .ragchat-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 4px 16px 4px;
          flex-shrink: 0;
        }
        .ragchat-header-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .ragchat-header-icon {
          color: #4F46E5;
          display: flex;
          align-items: center;
        }
        .ragchat-title {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 17px;
          font-weight: 700;
          color: #0F172A;
          letter-spacing: -0.02em;
        }
        .live-badge {
          display: flex;
          align-items: center;
          gap: 6px;
          background: rgba(16,185,129,0.08);
          border: 1px solid rgba(16,185,129,0.25);
          color: #059669;
          font-size: 12px;
          font-weight: 600;
          padding: 5px 14px;
          border-radius: 999px;
          font-family: 'Inter', sans-serif;
        }
        .live-dot {
          width: 7px;
          height: 7px;
          background: #10B981;
          border-radius: 50%;
          animation: pulse-dot 1.8s ease-in-out infinite;
        }
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.8); }
        }

        /* ── Company filter ── */
        .company-filter-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .company-select {
          font-size: 12px;
          padding: 5px 10px;
          border-radius: 10px;
          border: 1px solid #E2E8F0;
          background: #fff;
          color: #475569;
          outline: none;
          cursor: pointer;
          transition: border-color 0.15s;
        }
        .company-select:focus {
          border-color: #4F46E5;
        }

        /* ── Scroll area ── */
        .ragchat-scroll {
          flex: 1;
          overflow-y: auto;
          padding: 24px 8px 8px 8px;
          display: flex;
          flex-direction: column;
          gap: 0;
          background: transparent;
        }

        /* ── Message rows ── */
        .chat-row {
          display: flex;
          align-items: flex-start;
          margin-bottom: 20px;
          gap: 12px;
        }
        .chat-row--user {
          justify-content: flex-end;
        }
        .chat-row--ai {
          justify-content: flex-start;
        }

        /* ── AI Avatar ── */
        .ai-avatar {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: rgba(79,70,229,0.1);
          border: 1px solid rgba(79,70,229,0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          margin-top: 2px;
        }

        /* ── Bubble wrappers ── */
        .chat-bubble-wrap {
          max-width: 78%;
        }
        .chat-bubble-wrap--user {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
        }
        .chat-bubble-wrap--ai {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
        }

        /* ── User bubble ── */
        .user-bubble {
          background: #EEF2FF;
          color: #3730A3;
          padding: 14px 18px;
          border-radius: 20px 20px 6px 20px;
          font-size: 14.5px;
          line-height: 1.6;
          font-family: 'Inter', sans-serif;
          box-shadow: 0 1px 4px rgba(79,70,229,0.08);
        }

        /* ── AI card ── */
        .ai-card {
          background: #fff;
          border: 1px solid #E8ECF4;
          border-radius: 6px 20px 20px 20px;
          padding: 16px 20px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.05);
        }
        .ai-card--typing {
          padding: 14px 20px;
          display: flex;
          align-items: center;
          gap: 5px;
          border-radius: 6px 20px 20px 20px;
        }

        /* ── AI rich content ── */
        .ai-msg-content {
          font-size: 14.5px;
          line-height: 1.65;
          color: #1E293B;
          font-family: 'Inter', sans-serif;
        }
        .ai-msg-bold {
          font-weight: 700;
          color: #0F172A;
          margin-bottom: 6px;
          font-size: 14.5px;
        }
        .ai-msg-text {
          color: #334155;
          margin-bottom: 4px;
        }
        .ai-msg-list {
          margin: 6px 0 8px 4px;
          padding: 0;
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .ai-msg-bullet {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          color: #334155;
          font-size: 14px;
        }
        .ai-msg-bullet::before {
          content: '•';
          color: #6366F1;
          font-size: 16px;
          line-height: 1.4;
          flex-shrink: 0;
        }
        .ai-msg-source {
          font-style: italic;
          color: #6366F1;
          margin-top: 10px;
          font-size: 13px;
        }
        .ai-cursor {
          display: inline-block;
          width: 2px;
          height: 14px;
          background: #4F46E5;
          margin-left: 2px;
          vertical-align: middle;
          animation: blink 1s step-end infinite;
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        .ai-timeout-note {
          display: block;
          margin-top: 6px;
          font-size: 12px;
          color: #F59E0B;
        }

        /* ── Typing dots ── */
        .typing-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #94A3B8;
          animation: typing-bounce 1.2s ease-in-out infinite;
        }
        @keyframes typing-bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.5; }
          40% { transform: translateY(-6px); opacity: 1; }
        }

        /* ── Source chips ── */
        .source-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 8px;
        }
        .source-chip {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          font-size: 11px;
          font-family: 'JetBrains Mono', monospace;
          padding: 3px 8px;
          border-radius: 6px;
          border: 1px solid rgba(79,70,229,0.15);
          background: rgba(240,165,0,0.07);
          color: #4F46E5;
          cursor: default;
        }

        /* ── Empty state ── */
        .empty-state {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 40px 24px;
          gap: 12px;
        }
        .empty-icon {
          width: 56px;
          height: 56px;
          border-radius: 18px;
          background: linear-gradient(135deg, rgba(79,70,229,0.12), rgba(124,58,237,0.08));
          border: 1px solid rgba(79,70,229,0.15);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 8px;
        }
        .empty-title {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 18px;
          font-weight: 700;
          color: #0F172A;
          letter-spacing: -0.02em;
          margin: 0;
        }
        .empty-sub {
          font-size: 13.5px;
          color: #64748B;
          max-width: 380px;
          line-height: 1.6;
          margin: 0;
        }
        .quick-prompts {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          justify-content: center;
          margin-top: 12px;
          max-width: 600px;
        }
        .quick-prompt-btn {
          font-size: 12.5px;
          font-family: 'Inter', sans-serif;
          padding: 7px 14px;
          border-radius: 10px;
          background: #fff;
          border: 1px solid #E2E8F0;
          color: #475569;
          cursor: pointer;
          transition: all 0.15s ease;
          text-align: left;
        }
        .quick-prompt-btn:hover {
          border-color: #C7D2FE;
          background: #EEF2FF;
          color: #4338CA;
          transform: translateY(-1px);
          box-shadow: 0 2px 8px rgba(79,70,229,0.1);
        }

        /* ── Input area ── */
        .ragchat-input-wrap {
          flex-shrink: 0;
          padding: 12px 4px 4px 4px;
        }
        .ragchat-input-row {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #fff;
          border: 1.5px solid #E2E8F0;
          border-radius: 16px;
          padding: 8px 8px 8px 18px;
          transition: border-color 0.2s, box-shadow 0.2s;
          box-shadow: 0 2px 12px rgba(0,0,0,0.04);
        }
        .ragchat-input-row:focus-within {
          border-color: #C7D2FE;
          box-shadow: 0 0 0 4px rgba(99,102,241,0.08), 0 2px 12px rgba(0,0,0,0.04);
        }
        .ragchat-textarea {
          flex: 1;
          border: none;
          outline: none;
          resize: none;
          font-family: 'Inter', sans-serif;
          font-size: 14px;
          color: #0F172A;
          background: transparent;
          min-height: 24px;
          max-height: 120px;
          line-height: 1.5;
        }
        .ragchat-textarea::placeholder {
          color: #94A3B8;
        }
        .ragchat-send-btn {
          width: 38px;
          height: 38px;
          border-radius: 10px;
          background: linear-gradient(135deg, #4F46E5, #7C3AED);
          border: none;
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: all 0.15s ease;
          box-shadow: 0 2px 8px rgba(79,70,229,0.3);
        }
        .ragchat-send-btn:hover:not(:disabled) {
          transform: scale(1.05);
          box-shadow: 0 4px 14px rgba(79,70,229,0.4);
        }
        .ragchat-send-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
          box-shadow: none;
        }
        .ragchat-hint {
          text-align: center;
          font-size: 11px;
          color: #94A3B8;
          font-family: 'JetBrains Mono', monospace;
          margin-top: 8px;
        }

        /* ── Inline quick prompts (when there are messages) ── */
        .inline-prompts {
          display: flex;
          gap: 6px;
          overflow-x: auto;
          padding: 8px 4px 0 4px;
          flex-shrink: 0;
        }
        .inline-prompts::-webkit-scrollbar { display: none; }
        .inline-prompt-btn {
          font-size: 11.5px;
          font-family: 'Inter', sans-serif;
          padding: 5px 12px;
          border-radius: 8px;
          background: #fff;
          border: 1px solid #E2E8F0;
          color: #64748B;
          cursor: pointer;
          white-space: nowrap;
          flex-shrink: 0;
          transition: all 0.15s;
        }
        .inline-prompt-btn:hover {
          border-color: #C7D2FE;
          color: #4338CA;
          background: #EEF2FF;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <div className="ragchat-wrap">
        {/* Header */}
        <div className="ragchat-header">
          <div className="ragchat-header-left">
            <span className="ragchat-header-icon">
              <SparkleIcon size={20} color="#4F46E5" />
            </span>
            <span className="ragchat-title">PlacePrep AI Coach</span>
          </div>

          <div className="company-filter-wrap">
            <select
              id="ai-company-filter"
              className="company-select"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              aria-label="Filter by company context"
            >
              <option value="">Any company</option>
              {['Google', 'Amazon', 'Microsoft', 'Flipkart', 'Uber', 'Adobe', 'Goldman Sachs'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="live-badge">
              <span className="live-dot" />
              Live
            </div>
          </div>
        </div>

        {/* Scroll area */}
        <div className="ragchat-scroll">
          {messages.length === 0 ? (
            <EmptyState onPrompt={sendMessage} />
          ) : (
            <>
              {messages.map((msg, i) => (
                <ChatMessage key={msg.id || i} {...msg} />
              ))}
              {showTyping && <TypingIndicator />}
              <div ref={bottomRef} />
            </>
          )}
          {messages.length === 0 && <div ref={bottomRef} />}
        </div>

        {/* Inline quick prompts when chatting */}
        {messages.length > 0 && !isLoading && (
          <div className="inline-prompts">
            {QUICK_PROMPTS.slice(0, 4).map((p) => (
              <button key={p} className="inline-prompt-btn" onClick={() => sendMessage(p)}>
                {p}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="ragchat-input-wrap">
          <div className="ragchat-input-row">
            <textarea
              ref={inputRef}
              id="ai-chat-input"
              className="ragchat-textarea"
              rows={1}
              placeholder="Ask anything about your placement prep..."
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
              }}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              aria-label="Message input"
            />
            <button
              id="ai-send-btn"
              className="ragchat-send-btn"
              onClick={() => sendMessage(input)}
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
            >
              <ArrowIcon />
            </button>
          </div>
          <p className="ragchat-hint">Enter to send · Shift+Enter for new line</p>
        </div>
      </div>
    </>
  );
}
