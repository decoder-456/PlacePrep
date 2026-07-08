import { useState, useRef, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { useSocket } from '../hooks/useSocket';
import MessageBubble from './MessageBubble';
import { chatApi } from '../api/chatApi';
import toast from 'react-hot-toast';

function ArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

function OnlineDot() {
  return <span className="cw-online-dot" />;
}

const ChatWindow = ({ conversationId, otherUser }) => {
  const { user } = useAuthStore();
  const { getMessages, appendMessage, resetUnread, typingUsers, removeMessage, replaceMessage } = useChatStore();
  const { sendMessage, emitTypingStart, emitTypingStop, emitDeleteMessage } = useSocket();
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const textareaRef = useRef(null);
  const [isSending, setIsSending] = useState(false);

  const messages = getMessages(conversationId);
  const isOtherTyping = Object.keys(typingUsers[conversationId] || {}).some(
    (uid) => uid !== user?._id
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isOtherTyping]);

  useEffect(() => {
    if (!conversationId) return;
    setIsLoading(true);
    chatApi.getMessages(conversationId)
      .then((res) => {
        const { setMessages } = useChatStore.getState();
        setMessages(conversationId, res.data.data);
        resetUnread(conversationId);
      })
      .catch(() => toast.error('Failed to load messages'))
      .finally(() => setIsLoading(false));
  }, [conversationId]);

  const handleSend = async () => {
    if (!inputValue.trim() || isSending) return;

    const content = inputValue.trim();
    setInputValue('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setIsSending(true);
    emitTypingStop(otherUser?._id, conversationId);

    const optimistic = {
      _id: `temp_${Date.now()}`,
      conversationId,
      sender: user,
      receiver: otherUser,
      content,
      type: 'text',
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    appendMessage(conversationId, optimistic);

    sendMessage(
      { receiverId: otherUser?._id, content, type: 'text' },
      (response) => {
        setIsSending(false);
        if (response?.error) {
          toast.error(response.error);
        } else if (response?.message) {
          replaceMessage(conversationId, optimistic._id, response.message);
        }
      }
    );
  };

  const handleInputChange = (e) => {
    setInputValue(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
    if (otherUser?._id) {
      emitTypingStart(otherUser._id, conversationId);
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        emitTypingStop(otherUser._id, conversationId);
      }, 2000);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDelete = (messageId) => {
    emitDeleteMessage(messageId, otherUser?._id, (res) => {
      if (res?.error) {
        toast.error(res.error);
      } else {
        removeMessage(conversationId, messageId);
      }
    });
  };

  if (!conversationId || !otherUser) {
    return (
      <>
        <style>{cwStyles}</style>
        <div className="cw-empty-select">
          <div className="cw-empty-select-icon">💬</div>
          <p className="cw-empty-select-title">Select a conversation</p>
          <p className="cw-empty-select-sub">Or start a new chat with a senior</p>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{cwStyles}</style>
      <div className="cw-wrap">
        {/* Header */}
        <div className="cw-header">
          <div className="cw-header-left">
            {otherUser.avatar ? (
              <img src={otherUser.avatar} alt={otherUser.name} className="cw-avatar-img" />
            ) : (
              <div className="cw-avatar-fallback">
                {otherUser.name?.[0]?.toUpperCase()}
              </div>
            )}
            <div>
              <p className="cw-header-name">{otherUser.name}</p>
              <p className="cw-header-role">
                <OnlineDot /> {isOtherTyping ? 'typing...' : otherUser.role}
              </p>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="cw-messages">
          {isLoading ? (
            <div className="cw-loading">
              <div className="cw-loading-dot" style={{ animationDelay: '0ms' }} />
              <div className="cw-loading-dot" style={{ animationDelay: '150ms' }} />
              <div className="cw-loading-dot" style={{ animationDelay: '300ms' }} />
            </div>
          ) : messages.length === 0 ? (
            <div className="cw-no-messages">
              <div className="cw-no-messages-avatar">
                {otherUser.avatar ? (
                  <img src={otherUser.avatar} alt={otherUser.name} />
                ) : (
                  <span>{otherUser.name?.[0]?.toUpperCase()}</span>
                )}
              </div>
              <p className="cw-no-messages-name">{otherUser.name}</p>
              <p className="cw-no-messages-hint">Send a message to start the conversation</p>
            </div>
          ) : (
            messages.map((msg) => (
              <MessageBubble
                key={msg._id}
                message={msg}
                isOwn={msg.sender?._id === user?._id || msg.sender === user?._id}
                onDelete={() => handleDelete(msg._id)}
              />
            ))
          )}

          {/* Typing indicator */}
          {isOtherTyping && (
            <div className="cw-typing-row">
              <div className="cw-typing-avatar">
                {otherUser.name?.[0]?.toUpperCase()}
              </div>
              <div className="cw-typing-bubble">
                <span className="cw-typing-dot" style={{ animationDelay: '0ms' }} />
                <span className="cw-typing-dot" style={{ animationDelay: '150ms' }} />
                <span className="cw-typing-dot" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="cw-input-wrap">
          <div className="cw-input-row">
            <textarea
              ref={textareaRef}
              id="chat-input"
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${otherUser.name}...`}
              rows={1}
              className="cw-textarea"
            />
            <button
              id="send-message-btn"
              onClick={handleSend}
              disabled={!inputValue.trim() || isSending}
              className="cw-send-btn"
              aria-label="Send message"
            >
              <ArrowIcon />
            </button>
          </div>
          <p className="cw-hint">Enter to send · Shift+Enter for new line</p>
        </div>
      </div>
    </>
  );
};

const cwStyles = `
  /* ── ChatWindow Layout ── */
  .cw-wrap {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: #F8FAFC;
  }

  /* ── Header ── */
  .cw-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 20px;
    background: #fff;
    border-bottom: 1px solid #E8ECF4;
    flex-shrink: 0;
    box-shadow: 0 1px 4px rgba(0,0,0,0.04);
  }
  .cw-header-left {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .cw-avatar-img {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    object-fit: cover;
    border: 1.5px solid #E2E8F0;
  }
  .cw-avatar-fallback {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    background: linear-gradient(135deg, #4F46E5, #7C3AED);
    color: #fff;
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .cw-header-name {
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 15px;
    color: #0F172A;
    letter-spacing: -0.01em;
    margin: 0;
  }
  .cw-header-role {
    font-size: 12px;
    font-family: 'Inter', sans-serif;
    color: #64748B;
    margin: 2px 0 0 0;
    display: flex;
    align-items: center;
    gap: 5px;
    text-transform: capitalize;
  }
  .cw-online-dot {
    width: 7px;
    height: 7px;
    background: #10B981;
    border-radius: 50%;
    display: inline-block;
    animation: pulse-dot 1.8s ease-in-out infinite;
  }
  @keyframes pulse-dot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.5; transform: scale(0.8); }
  }

  /* ── Messages area ── */
  .cw-messages {
    flex: 1;
    overflow-y: auto;
    padding: 20px 20px 12px 20px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    background: #F8FAFC;
  }

  /* ── Loading ── */
  .cw-loading {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 40px;
  }
  .cw-loading-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #CBD5E1;
    animation: typing-bounce 1.2s ease-in-out infinite;
  }

  /* ── Empty (no messages) ── */
  .cw-no-messages {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px;
    gap: 10px;
  }
  .cw-no-messages-avatar {
    width: 60px;
    height: 60px;
    border-radius: 18px;
    background: linear-gradient(135deg, #4F46E5, #7C3AED);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 22px;
    margin-bottom: 4px;
    overflow: hidden;
  }
  .cw-no-messages-avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .cw-no-messages-name {
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 16px;
    color: #0F172A;
    margin: 0;
  }
  .cw-no-messages-hint {
    font-size: 13px;
    color: #94A3B8;
    font-family: 'Inter', sans-serif;
    margin: 0;
  }

  /* ── Typing indicator ── */
  .cw-typing-row {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    margin-top: 4px;
  }
  .cw-typing-avatar {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: linear-gradient(135deg, #4F46E5, #7C3AED);
    color: #fff;
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .cw-typing-bubble {
    background: #fff;
    border: 1px solid #E8ECF4;
    border-radius: 6px 16px 16px 16px;
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 4px;
    box-shadow: 0 1px 4px rgba(0,0,0,0.05);
  }
  .cw-typing-dot {
    display: inline-block;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #94A3B8;
    animation: typing-bounce 1.2s ease-in-out infinite;
  }
  @keyframes typing-bounce {
    0%, 80%, 100% { transform: translateY(0); opacity: 0.5; }
    40% { transform: translateY(-5px); opacity: 1; }
  }

  /* ── Message rows ── */
  .msg-row {
    display: flex;
    margin-bottom: 6px;
  }
  .msg-row--own { justify-content: flex-end; }
  .msg-row--other { justify-content: flex-start; }

  .msg-wrap {
    max-width: 72%;
    display: flex;
    flex-direction: column;
  }
  .msg-wrap--own { align-items: flex-end; }
  .msg-wrap--other { align-items: flex-start; }

  /* ── Bubbles ── */
  .msg-bubble {
    position: relative;
  }
  .msg-bubble--own {
    background: #EEF2FF;
    color: #3730A3;
    padding: 11px 16px;
    border-radius: 18px 18px 5px 18px;
    font-size: 14px;
    line-height: 1.6;
    font-family: 'Inter', sans-serif;
    box-shadow: 0 1px 3px rgba(79,70,229,0.08);
    word-break: break-word;
  }
  .msg-bubble--other {
    background: #fff;
    color: #1E293B;
    padding: 11px 16px;
    border-radius: 5px 18px 18px 18px;
    font-size: 14px;
    line-height: 1.6;
    font-family: 'Inter', sans-serif;
    border: 1px solid #E8ECF4;
    box-shadow: 0 1px 4px rgba(0,0,0,0.05);
    word-break: break-word;
  }

  /* ── Meta (time/status) ── */
  .msg-meta {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-top: 3px;
    padding: 0 4px;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .msg-row:hover .msg-meta { opacity: 1; }
  .msg-time {
    font-size: 10px;
    font-family: 'JetBrains Mono', monospace;
    color: #94A3B8;
  }
  .msg-status {
    font-size: 10px;
    font-family: 'JetBrains Mono', monospace;
    color: #94A3B8;
    letter-spacing: -1px;
  }
  .msg-status--read { color: #4F46E5; }
  .msg-delete-btn {
    background: none;
    border: none;
    color: #94A3B8;
    cursor: pointer;
    padding: 2px;
    margin-left: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
    transition: color 0.15s, background 0.15s;
  }
  .msg-delete-btn:hover {
    color: #EF4444;
    background: #FEE2E2;
  }

  /* ── Input ── */
  .cw-input-wrap {
    flex-shrink: 0;
    padding: 12px 16px 10px 16px;
    background: #fff;
    border-top: 1px solid #E8ECF4;
  }
  .cw-input-row {
    display: flex;
    align-items: center;
    gap: 10px;
    background: #F8FAFC;
    border: 1.5px solid #E2E8F0;
    border-radius: 16px;
    padding: 8px 8px 8px 16px;
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .cw-input-row:focus-within {
    border-color: #C7D2FE;
    box-shadow: 0 0 0 4px rgba(99,102,241,0.08);
    background: #fff;
  }
  .cw-textarea {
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
  .cw-textarea::placeholder { color: #94A3B8; }
  .cw-send-btn {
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
  .cw-send-btn:hover:not(:disabled) {
    transform: scale(1.06);
    box-shadow: 0 4px 14px rgba(79,70,229,0.4);
  }
  .cw-send-btn:disabled {
    opacity: 0.35;
    cursor: not-allowed;
    box-shadow: none;
  }
  .cw-hint {
    text-align: center;
    font-size: 10.5px;
    font-family: 'JetBrains Mono', monospace;
    color: #94A3B8;
    margin: 7px 0 0 0;
  }

  /* ── Select-conversation empty state ── */
  .cw-empty-select {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    background: #F8FAFC;
    height: 100%;
  }
  .cw-empty-select-icon {
    font-size: 36px;
    opacity: 0.35;
    margin-bottom: 4px;
  }
  .cw-empty-select-title {
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 16px;
    color: #0F172A;
    margin: 0;
  }
  .cw-empty-select-sub {
    font-size: 13px;
    color: #94A3B8;
    font-family: 'Inter', sans-serif;
    margin: 0;
  }
`;

export default ChatWindow;
