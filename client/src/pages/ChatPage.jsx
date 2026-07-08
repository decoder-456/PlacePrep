import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import chatApi from '../api/chatApi';
import ChatWindow from '../components/ChatWindow';
import SeniorSearchModal from '../components/SeniorSearchModal';
import { useChatStore } from '../store/chatStore';
import { useAuthStore } from '../store/authStore';
import { formatRelative } from '../utils/formatDate';
import profileApi from '../api/profileApi';
import toast from 'react-hot-toast';

function ComposeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

const ChatPage = () => {
  const { userId: routeUserId } = useParams();
  const navigate = useNavigate();
  const { conversations, setConversations, setActiveConversation, activeConversationId, isOnline } = useChatStore();
  const { user } = useAuthStore();
  const [activeOtherUser, setActiveOtherUser] = useState(null);
  const [showSearchModal, setShowSearchModal] = useState(false);

  const initiateConversation = useMutation({
    mutationFn: (seniorId) => chatApi.findOrCreateConversation(seniorId),
    onSuccess: (res) => {
      const conv = res.data.data;
      if (!conversations.find((c) => c.conversationId === conv.conversationId)) {
        setConversations([conv, ...conversations]);
      }
      selectConversation(conv.conversationId, conv.otherUser);
      setShowSearchModal(false);
      navigate(`/chat/${conv.otherUser._id}`, { replace: true });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not start conversation'),
  });

  const { data: convData, isLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await chatApi.getConversations();
      return res.data.data;
    },
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (convData) setConversations(convData);
  }, [convData]);

  useEffect(() => {
    if (!routeUserId) return;
    const existing = conversations.find((c) => c.otherUser?._id === routeUserId);
    if (existing) {
      selectConversation(existing.conversationId, existing.otherUser);
    }
  }, [routeUserId, conversations]);

  const selectConversation = (conversationId, otherUser) => {
    setActiveConversation(conversationId);
    setActiveOtherUser(otherUser);
  };

  return (
    <>
      <style>{pageStyles}</style>
      <div className="cp-wrap">
        {/* ── Sidebar ── */}
        <div className="cp-sidebar">
          {/* Sidebar header */}
          <div className="cp-sidebar-header">
            <h2 className="cp-sidebar-title">Messages</h2>
            {user?.role === 'student' && (
              <button
                id="new-conversation-btn"
                onClick={() => setShowSearchModal(true)}
                className="cp-compose-btn"
                title="New Conversation"
                aria-label="New Conversation"
              >
                <ComposeIcon />
              </button>
            )}
          </div>

          {/* Conversation list */}
          <div className="cp-conv-list">
            {isLoading ? (
              <div className="cp-skeletons">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="cp-skeleton" />
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="cp-empty">
                <div className="cp-empty-icon">💬</div>
                <p className="cp-empty-title">No messages yet</p>
                <p className="cp-empty-sub">
                  {user?.role === 'student'
                    ? 'Click the compose button to start chatting with a senior.'
                    : 'Students will reach out to you here.'}
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = activeConversationId === conv.conversationId;
                const online = isOnline(conv.otherUser?._id);
                return (
                  <button
                    key={conv.conversationId}
                    id={`conv-${conv.conversationId}`}
                    onClick={() => selectConversation(conv.conversationId, conv.otherUser)}
                    className={`cp-conv-item ${isActive ? 'cp-conv-item--active' : ''}`}
                  >
                    {/* Avatar */}
                    <div className="cp-conv-avatar-wrap">
                      {conv.otherUser?.avatar ? (
                        <img src={conv.otherUser.avatar} alt={conv.otherUser.name} className="cp-conv-avatar-img" />
                      ) : (
                        <div className="cp-conv-avatar-fallback">
                          {conv.otherUser?.name?.[0]?.toUpperCase()}
                        </div>
                      )}
                      {online && <span className="cp-online-dot" />}
                    </div>

                    {/* Info */}
                    <div className="cp-conv-info">
                      <div className="cp-conv-row1">
                        <span className="cp-conv-name">{conv.otherUser?.name}</span>
                        <span className="cp-conv-time">
                          {conv.lastMessage?.createdAt && formatRelative(conv.lastMessage.createdAt)}
                        </span>
                      </div>
                      <div className="cp-conv-row2">
                        <p className="cp-conv-preview">
                          {conv.lastMessage?.content?.slice(0, 38) || 'Start a conversation'}
                          {conv.lastMessage?.content?.length > 38 ? '…' : ''}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="cp-unread-badge">
                            {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ── Chat area ── */}
        <div className="cp-chat-area">
          <ChatWindow conversationId={activeConversationId} otherUser={activeOtherUser} />
        </div>

        {showSearchModal && (
          <SeniorSearchModal
            onClose={() => setShowSearchModal(false)}
            onSelect={(seniorUser) => initiateConversation.mutate(seniorUser._id)}
          />
        )}
      </div>
    </>
  );
};

const pageStyles = `
  /* ── Page layout ── */
  .cp-wrap {
    height: calc(100vh - 4rem);
    display: flex;
    margin: -1rem -1.5rem;
    animation: fadeIn 0.3s ease;
    overflow: hidden;
    background: #F8FAFC;
  }
  @media (min-width: 768px) {
    .cp-wrap { margin: -1.5rem; }
  }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(4px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* ── Sidebar ── */
  .cp-sidebar {
    width: 300px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background: #fff;
    border-right: 1px solid #E8ECF4;
    box-shadow: 2px 0 12px rgba(0,0,0,0.03);
    z-index: 10;
  }

  /* ── Sidebar header ── */
  .cp-sidebar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 18px 14px 18px;
    border-bottom: 1px solid #E8ECF4;
    flex-shrink: 0;
  }
  .cp-sidebar-title {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 17px;
    font-weight: 700;
    color: #0F172A;
    letter-spacing: -0.02em;
    margin: 0;
  }
  .cp-compose-btn {
    width: 32px;
    height: 32px;
    border-radius: 9px;
    background: linear-gradient(135deg, #4F46E5, #7C3AED);
    border: none;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.15s;
    box-shadow: 0 2px 6px rgba(79,70,229,0.25);
  }
  .cp-compose-btn:hover {
    transform: scale(1.06);
    box-shadow: 0 4px 12px rgba(79,70,229,0.35);
  }

  /* ── Conv list ── */
  .cp-conv-list {
    flex: 1;
    overflow-y: auto;
  }
  .cp-conv-list::-webkit-scrollbar { width: 4px; }
  .cp-conv-list::-webkit-scrollbar-thumb { background: #E2E8F0; border-radius: 2px; }

  /* ── Skeletons ── */
  .cp-skeletons { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
  .cp-skeleton {
    height: 64px;
    border-radius: 12px;
    background: linear-gradient(90deg, #F1F5F9 0%, #E2E8F0 50%, #F1F5F9 100%);
    background-size: 400px 100%;
    animation: shimmer 1.4s linear infinite;
  }
  @keyframes shimmer {
    from { background-position: -400px 0; }
    to { background-position: 400px 0; }
  }

  /* ── Empty state ── */
  .cp-empty {
    padding: 40px 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    text-align: center;
  }
  .cp-empty-icon { font-size: 32px; opacity: 0.3; margin-bottom: 4px; }
  .cp-empty-title {
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 14px;
    color: #0F172A;
    margin: 0;
  }
  .cp-empty-sub {
    font-size: 12px;
    color: #94A3B8;
    font-family: 'Inter', sans-serif;
    margin: 0;
    line-height: 1.5;
  }

  /* ── Conv item ── */
  .cp-conv-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border: none;
    background: transparent;
    cursor: pointer;
    text-align: left;
    transition: background 0.13s;
    border-bottom: 1px solid #F1F5F9;
    position: relative;
  }
  .cp-conv-item:hover { background: #F8FAFC; }
  .cp-conv-item--active {
    background: #EEF2FF !important;
    border-left: 3px solid #4F46E5;
    padding-left: 13px;
  }

  /* ── Avatar ── */
  .cp-conv-avatar-wrap { position: relative; flex-shrink: 0; }
  .cp-conv-avatar-img {
    width: 44px;
    height: 44px;
    border-radius: 13px;
    object-fit: cover;
    border: 1.5px solid #E2E8F0;
  }
  .cp-conv-avatar-fallback {
    width: 44px;
    height: 44px;
    border-radius: 13px;
    background: linear-gradient(135deg, #4F46E5, #7C3AED);
    color: #fff;
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .cp-online-dot {
    position: absolute;
    bottom: -2px;
    right: -2px;
    width: 11px;
    height: 11px;
    background: #10B981;
    border-radius: 50%;
    border: 2px solid #fff;
  }

  /* ── Conv info ── */
  .cp-conv-info { flex: 1; min-width: 0; }
  .cp-conv-row1 {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 3px;
  }
  .cp-conv-name {
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 600;
    font-size: 13.5px;
    color: #0F172A;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 130px;
  }
  .cp-conv-time {
    font-size: 10px;
    font-family: 'JetBrains Mono', monospace;
    color: #94A3B8;
    flex-shrink: 0;
    margin-left: 6px;
  }
  .cp-conv-row2 {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .cp-conv-preview {
    font-size: 12px;
    color: #64748B;
    font-family: 'Inter', sans-serif;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin: 0;
    flex: 1;
  }
  .cp-unread-badge {
    min-width: 18px;
    height: 18px;
    background: #4F46E5;
    color: #fff;
    border-radius: 999px;
    font-size: 9.5px;
    font-family: 'JetBrains Mono', monospace;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 4px;
    flex-shrink: 0;
  }

  /* ── Chat area ── */
  .cp-chat-area {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-width: 0;
  }
`;

export default ChatPage;
