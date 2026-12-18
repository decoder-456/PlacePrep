import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FaSearch,
  FaEdit,
  FaArrowLeft,
  FaMagic,
  FaCheckCircle,
  FaBuilding,
  FaChartBar,
} from 'react-icons/fa';
import toast from 'react-hot-toast';
import chatApi from '../api/chatApi';
import profileApi from '../api/profileApi';
import ChatWindow from '../components/ChatWindow';
import SeniorSearchModal from '../components/SeniorSearchModal';
import { useChatStore } from '../store/chatStore';
import { useAuthStore } from '../store/authStore';
import { formatRelative } from '../utils/formatDate';

const buildIcebreakers = (otherUser) => {
  const company = otherUser?.seniorProfile?.company || 'your company';
  const role = otherUser?.seniorProfile?.role || 'SDE';
  const firstName = otherUser?.name?.split(' ')[0] || 'there';

  return [
    `Hi ${firstName}! I'm targeting ${company} (${role}) and would love to ask a quick question about your interview prep.`,
    `Hey ${firstName}, how did you balance DSA practice with building projects before your ${company} interviews?`,
    `Hi ${firstName}! Could you share what topics or patterns were emphasized most during your ${company} rounds?`,
    `Hello ${firstName}, would you be open to giving quick feedback on my resume for ${role} roles?`,
  ];
};

const ChatPage = () => {
  const { userId: routeUserId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    conversations = [],
    setConversations,
    setActiveConversation,
    activeConversationId,
    isOnline,
  } = useChatStore();
  const { user } = useAuthStore();

  const [activeOtherUser, setActiveOtherUser] = useState(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'unread' | 'online'
  const [showPrompts, setShowPrompts] = useState(true);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(routeUserId));

  const initiatedRouteRef = useRef(null);
  const chatPaneRef = useRef(null);

  const selectConversation = useCallback(
    (conversationId, otherUser) => {
      setActiveConversation(conversationId);
      setActiveOtherUser(otherUser);
      setMobileShowChat(true);
    },
    [setActiveConversation]
  );

  // Start or resume a mentoring conversation with a senior
  const initiateConversation = useMutation({
    mutationFn: (seniorUserId) => chatApi.findOrCreateConversation(seniorUserId),
    onSuccess: (res) => {
      const conv = res.data.data;
      const list = conversations || [];
      if (!list.find((c) => c.conversationId === conv.conversationId)) {
        setConversations([conv, ...list]);
      }
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      selectConversation(conv.conversationId, conv.otherUser);
      setShowSearchModal(false);
      navigate(`/chat/${conv.otherUser._id}`, { replace: true });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Could not start conversation');
    },
  });

  // Load conversations
  const { data: convData, isLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await chatApi.getConversations();
      return res.data.data;
    },
    refetchInterval: 20000,
  });

  // Load featured available mentors for the empty welcome screen (students only)
  const { data: featuredSeniors = [] } = useQuery({
    queryKey: ['featured-mentors-chat'],
    queryFn: () =>
      profileApi
        .getSeniors({ mentoring: 'true', limit: 4 })
        .then((r) => r.data.data || []),
    enabled: user?.role === 'student',
  });

  useEffect(() => {
    if (convData) setConversations(convData);
  }, [convData, setConversations]);

  // Handle direct navigation to /chat/:userId (existing or brand-new chat)
  useEffect(() => {
    if (!routeUserId) return;

    const existing = (conversations || []).find(
      (c) => c.otherUser?._id === routeUserId
    );
    if (existing) {
      selectConversation(existing.conversationId, existing.otherUser);
      return;
    }

    if (
      !isLoading &&
      user?.role === 'student' &&
      initiatedRouteRef.current !== routeUserId
    ) {
      initiatedRouteRef.current = routeUserId;
      initiateConversation.mutate(routeUserId);
    }
  }, [routeUserId, conversations, isLoading, user?.role, selectConversation]);

  // Filtered conversations list
  const filteredConversations = useMemo(() => {
    return (conversations || []).filter((conv) => {
      const other = conv.otherUser || {};
      const company = other.seniorProfile?.company || '';
      const role = other.seniorProfile?.role || '';

      if (filterTab === 'unread' && !(conv.unreadCount > 0)) return false;
      if (filterTab === 'online' && !(isOnline(other._id) || other.isOnline)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          other.name?.toLowerCase().includes(q) ||
          company.toLowerCase().includes(q) ||
          role.toLowerCase().includes(q) ||
          conv.lastMessage?.content?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [conversations, filterTab, searchQuery, isOnline]);

  // Insert an icebreaker prompt directly into ChatWindow's message input
  const handleUseIcebreaker = (promptText) => {
    const inputEl = chatPaneRef.current?.querySelector(
      'input[type="text"], input:not([type]), textarea'
    );
    if (inputEl) {
      const proto =
        inputEl.tagName === 'TEXTAREA'
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      nativeSetter?.call(inputEl, promptText);
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      inputEl.focus();
      toast.success('Prompt added — press Send or edit it first!');
    } else {
      navigator.clipboard?.writeText(promptText);
      toast.success('Prompt copied! Paste it into the message box.');
    }
  };

  const totalUnread = useMemo(
    () => (conversations || []).reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  const activeSeniorMeta = activeOtherUser?.seniorProfile;
  const activeIsOnline = activeOtherUser
    ? isOnline(activeOtherUser._id) || Boolean(activeOtherUser.isOnline)
    : false;

  return (
    <div className="h-[calc(100vh-4rem)] -m-4 md:-m-6 flex overflow-hidden bg-slate-50 dark:bg-[#09090B]">
      {/* ── LEFT PANE: Conversations Sidebar ── */}
      <aside
        className={`
          w-full md:w-[340px] lg:w-[360px] shrink-0 flex flex-col
          bg-white dark:bg-[#111114] border-r border-slate-200 dark:border-zinc-800
          ${mobileShowChat && activeConversationId ? 'hidden md:flex' : 'flex'}
        `}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                Mentoring Chat
              </h1>
              {totalUnread > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-600 text-white">
                  {totalUnread}
                </span>
              )}
            </div>

            {user?.role === 'student' && (
              <button
                id="new-conversation-btn"
                type="button"
                onClick={() => setShowSearchModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-sm transition-all"
              >
                <FaEdit className="w-3.5 h-3.5" />
                <span>New Chat</span>
              </button>
            )}
          </div>

          {/* Search Input */}
          <div className="relative">
            <FaSearch className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search mentor, company, or message..."
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          {/* Filter Tabs */}
          <div className="flex gap-1 bg-slate-100 dark:bg-zinc-900 p-1 rounded-xl">
            {[
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread' },
              { id: 'online', label: 'Online' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`flex-1 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  filterTab === tab.id
                    ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Items */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800/70">
          {isLoading ? (
            <div className="p-3 space-y-2.5">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-16 rounded-xl bg-slate-100 dark:bg-zinc-900 animate-pulse"
                />
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-lg mx-auto">
                💬
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                {searchQuery || filterTab !== 'all'
                  ? 'No matching conversations'
                  : 'No messages yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                {user?.role === 'student'
                  ? 'Click "New Chat" above or pick a mentor on the right to start.'
                  : 'Students will reach out to you here for placement guidance.'}
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isActive = activeConversationId === conv.conversationId;
              const other = conv.otherUser || {};
              const seniorMeta = other.seniorProfile;
              const online = isOnline(other._id) || Boolean(other.isOnline);

              return (
                <button
                  key={conv.conversationId}
                  id={`conv-${conv.conversationId}`}
                  type="button"
                  onClick={() => selectConversation(conv.conversationId, other)}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors relative ${
                    isActive
                      ? 'bg-indigo-50/80 dark:bg-indigo-500/10 border-l-4 border-l-indigo-600'
                      : 'hover:bg-slate-50 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  {/* Avatar + Presence Dot */}
                  <div className="relative shrink-0">
                    {other.avatar ? (
                      <img
                        src={other.avatar}
                        alt={other.name}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-zinc-700"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold text-sm flex items-center justify-center">
                        {other.name?.[0]?.toUpperCase() || '?'}
                      </div>
                    )}
                    {online && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#111114]" />
                    )}
                  </div>

                  {/* Name, Company Badge & Last Message */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                        {other.name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {conv.lastMessage?.createdAt &&
                          formatRelative(conv.lastMessage.createdAt)}
                      </span>
                    </div>

                    {seniorMeta?.company && (
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300">
                          {seniorMeta.company}
                        </span>
                        {seniorMeta.role && (
                          <span className="text-[11px] text-slate-400 truncate">
                            {seniorMeta.role}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                        {conv.lastMessage?.content || 'Say hello to start mentoring...'}
                      </p>
                      {conv.unreadCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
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
      </aside>

      {/* ── RIGHT PANE: Active Chat or Mentor Discovery Empty State ── */}
      <section
        ref={chatPaneRef}
        className={`
          flex-1 flex flex-col min-w-0 overflow-hidden
          ${!mobileShowChat || !activeConversationId ? 'hidden md:flex' : 'flex'}
        `}
      >
        {activeConversationId && activeOtherUser ? (
          <>
            {/* Senior Mentor Context Ribbon */}
            <div className="bg-white dark:bg-[#111114] border-b border-slate-200 dark:border-zinc-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  className="md:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
                  aria-label="Back to conversations"
                >
                  <FaArrowLeft className="w-3.5 h-3.5" />
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                      {activeOtherUser.name}
                    </span>
                    {activeSeniorMeta?.company && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-200/70 dark:border-indigo-500/25">
                        <FaBuilding className="w-2.5 h-2.5" />
                        {activeSeniorMeta.company}
                        {activeSeniorMeta.joiningYear
                          ? ` '${String(activeSeniorMeta.joiningYear).slice(-2)}`
                          : ''}
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-mono ${
                        activeIsOnline ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    >
                      ● {activeIsOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                  {activeSeniorMeta?.role && (
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                      {activeSeniorMeta.role}
                      {activeSeniorMeta.skills?.length
                        ? ` · ${activeSeniorMeta.skills.slice(0, 3).join(', ')}`
                        : ''}
                    </p>
                  )}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex items-center gap-2">
                {user?.role === 'student' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowPrompts((p) => !p)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors"
                    >
                      <FaMagic className="w-3 h-3" />
                      <span>{showPrompts ? 'Hide Prompts' : 'Icebreakers'}</span>
                    </button>
                    <Link
                      to="/compare"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <FaChartBar className="w-3 h-3" />
                      <span className="hidden sm:inline">Compare Stats</span>
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* 1-Click Icebreaker Prompts Bar for Students */}
            {user?.role === 'student' && showPrompts && (
              <div className="bg-indigo-50/60 dark:bg-indigo-950/20 border-b border-indigo-100 dark:border-indigo-500/20 px-4 py-2 flex items-center gap-2 overflow-x-auto shrink-0">
                <span className="text-[10px] font-mono uppercase font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                  Quick Ask:
                </span>
                {buildIcebreakers(activeOtherUser).map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleUseIcebreaker(prompt)}
                    className="px-2.5 py-1 rounded-full text-[11px] bg-white dark:bg-zinc-900 border border-indigo-200/80 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap transition-colors shrink-0"
                  >
                    {prompt.length > 58 ? `${prompt.slice(0, 58)}…` : prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Existing Real-Time Socket ChatWindow */}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <ChatWindow
                conversationId={activeConversationId}
                otherUser={activeOtherUser}
              />
            </div>
          </>
        ) : (
          /* ── Empty State: Interactive Mentoring Hub ── */
          <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
            <div className="max-w-xl w-full space-y-6 text-center">
              <div className="space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center text-2xl mx-auto shadow-md shadow-indigo-500/20">
                  💬
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">
                  1-on-1 Senior Mentoring
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                  Connect directly with placed seniors for company-specific interview insights, resume feedback, and preparation strategy.
                </p>
              </div>

              {user?.role === 'student' && (
                <>
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShowSearchModal(true)}
                      className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-sm transition-all"
                    >
                      Browse All Available Seniors →
                    </button>
                  </div>

                  {/* Quick-Start Featured Mentors */}
                  {featuredSeniors.length > 0 && (
                    <div className="text-left space-y-2.5 pt-2">
                      <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 text-center">
                        Available Mentors · Click to Message
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {featuredSeniors.map((sp) => (
                          <div
                            key={sp._id}
                            className="p-3.5 rounded-2xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 hover:border-indigo-400 transition-colors flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                                {sp.user?.name?.[0]?.toUpperCase() || '?'}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1">
                                  <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 truncate">
                                    {sp.user?.name}
                                  </p>
                                  <FaCheckCircle className="w-3 h-3 text-emerald-500 shrink-0" />
                                </div>
                                <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 truncate">
                                  {sp.company} · {sp.role}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={initiateConversation.isPending}
                              onClick={() => initiateConversation.mutate(sp.user._id)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0 transition-colors"
                            >
                              Chat
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Senior Search Modal */}
      {showSearchModal && (
        <SeniorSearchModal
          onClose={() => setShowSearchModal(false)}
          onSelect={(seniorUser) => initiateConversation.mutate(seniorUser._id)}
        />
      )}
    </div>
  );
};

export default ChatPage;
