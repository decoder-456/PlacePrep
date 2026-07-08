import { useState, useRef, useCallback } from 'react';
import { ragApi } from '../api/ragApi';
import { useAuthStore } from '../store/authStore';
import DOMPurify from 'dompurify';

const QUICK_PROMPTS = [
  'How to prepare for Google SWE interviews?',
  'What DSA topics are most important for FAANG?',
  'Review my profile and suggest improvements',
  'How long should I prepare for campus placements?',
  'Best resources for system design interviews?',
];

const RagChatBox = ({ companyFilter = '' }) => {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [sources, setSources] = useState([]);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const sendMessage = useCallback(async (message) => {
    if (!message.trim() || isStreaming) return;

    const userMsg = { role: 'user', content: message };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsStreaming(true);
    setSources([]);

    // Add empty assistant message that will be streamed into
    const assistantMsg = { role: 'assistant', content: '', isStreaming: true };
    setMessages((prev) => [...prev, assistantMsg]);

    try {
      const response = await ragApi.chatStream(message, companyFilter);

      if (!response.ok) {
        throw new Error('AI service unavailable. Please check your API configuration.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const dataStr = line.slice(6);
          if (!dataStr) continue;

          try {
            const data = JSON.parse(dataStr);

            if (data.type === 'sources') {
              setSources(data.sources || []);
            } else if (data.type === 'chunk') {
              setMessages((prev) => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg?.role === 'assistant') {
                  updated[updated.length - 1] = {
                    ...lastMsg,
                    content: lastMsg.content + data.content,
                  };
                }
                return updated;
              });
              scrollToBottom();
            } else if (data.type === 'done') {
              setMessages((prev) => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg?.role === 'assistant') {
                  updated[updated.length - 1] = { ...lastMsg, isStreaming: false };
                }
                return updated;
              });
            } else if (data.type === 'error') {
              throw new Error(data.message);
            }
          } catch {
            // Skip malformed SSE lines
          }
        }
      }
    } catch (err) {
      setMessages((prev) => {
        const updated = [...prev];
        const lastMsg = updated[updated.length - 1];
        if (lastMsg?.role === 'assistant') {
          updated[updated.length - 1] = {
            ...lastMsg,
            content: `❌ ${err.message || 'Failed to get response'}`,
            isError: true,
            isStreaming: false,
          };
        }
        return updated;
      });
    } finally {
      setIsStreaming(false);
      scrollToBottom();
    }
  }, [isStreaming, companyFilter]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-brand-gradient flex items-center justify-center mx-auto mb-4 shadow-glow">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold gradient-text mb-2">AI Career Advisor</h3>
              <p className="text-gray-400 text-sm max-w-sm">
                Ask me anything about placement preparation. I&apos;ll use real senior experiences to give you personalized advice.
              </p>
            </div>

            {/* Quick prompts */}
            <div className="w-full max-w-lg grid grid-cols-1 gap-2">
              {QUICK_PROMPTS.map((prompt, i) => (
                <button
                  key={i}
                  id={`quick-prompt-${i}`}
                  onClick={() => sendMessage(prompt)}
                  className="text-left text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/5 hover:border-brand-500/30 rounded-xl px-4 py-2.5 transition-all duration-200"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`flex gap-3 animate-slide-up ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                msg.role === 'user' ? 'bg-brand-gradient' : 'bg-violet-600'
              }`}>
                {msg.role === 'user' ? user?.name?.[0]?.toUpperCase() : '✦'}
              </div>
              <div className={`flex-1 max-w-2xl ${msg.role === 'user' ? 'flex justify-end' : ''}`}>
                <div className={`rounded-2xl px-4 py-3 text-sm ${
                  msg.role === 'user'
                    ? 'bg-brand-600 text-white rounded-br-sm'
                    : msg.isError
                    ? 'bg-rose-500/10 border border-rose-500/20 text-rose-300'
                    : 'bg-white/8 text-gray-100 rounded-bl-sm'
                }`}>
                  <div
                    className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap"
                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(msg.content) }}
                  />
                  {msg.isStreaming && (
                    <span className="inline-block w-2 h-4 bg-brand-400 animate-blink ml-1" />
                  )}
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Sources panel */}
      {sources.length > 0 && (
        <div className="px-4 py-2 border-t border-white/5 flex gap-2 overflow-x-auto scrollbar-hide">
          <span className="text-xs text-gray-500 shrink-0 self-center">Sources:</span>
          {sources.map((src, i) => (
            <span key={i} className="badge badge-brand text-xs shrink-0 py-1">
              {src.company} · {src.year}
            </span>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="shrink-0 p-4 border-t border-white/5">
        <div className="flex gap-3">
          <textarea
            id="rag-chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about placement preparation, specific companies, or get advice..."
            rows={1}
            disabled={isStreaming}
            className="input flex-1 resize-none text-sm py-3 disabled:opacity-60"
          />
          <button
            id="rag-send-btn"
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || isStreaming}
            className="btn-primary px-4 shrink-0 disabled:opacity-50 rounded-xl"
          >
            {isStreaming ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RagChatBox;
