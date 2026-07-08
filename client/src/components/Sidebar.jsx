import React, { useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useQuery } from '@tanstack/react-query';
import chatApi from '../api/chatApi';

const NAV_ITEMS = [
  { to: '/dashboard', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
  ), label: 'Dashboard' },
  { to: '/cp', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
  ), label: 'CP Stats' },

  { to: '/contests', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
  ), label: 'Contests' },
  { to: '/feed', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
  ), label: 'Experiences' },
  { to: '/compare', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" /></svg>
  ), label: 'Compare' },
  { to: '/seniors', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" /></svg>
  ), label: 'Senior Hub' },
  { to: '/ai-advisor', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
  ), label: 'AI Advisor', badge: 'New' },
  { to: '/dashboard/problems', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
  ), label: 'Company Problems' },
  { to: '/resume', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
  ), label: 'AI Resume Builder' },
  { to: '/chat', icon: (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
  ), label: 'Messages' },
];

export default function Sidebar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const { data: conversations } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => chatApi.getConversations().then(r => r.data.data),
    enabled: !!user,
    refetchInterval: 10000,
  });

  const unreadCount = useMemo(() => {
    if (!Array.isArray(conversations)) return 0;
    return conversations.reduce((acc, curr) => acc + (curr.unreadCount || 0), 0);
  }, [conversations]);

  const profileCompletion = useMemo(() => {
    if (!user) return 0;
    const fieldsToCheck = ['name', 'email', 'college', 'branch', 'graduationYear', 'cgpa'];
    let completed = 0;
    fieldsToCheck.forEach(field => {
      if (user[field] && String(user[field]).trim() !== '') {
        completed++;
      }
    });
    return Math.round((completed / fieldsToCheck.length) * 100);
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside
      className="hidden md:flex flex-col w-[260px] h-screen sticky top-0 bg-white/70 backdrop-blur-2xl border-r border-white shadow-[10px_0_40px_-15px_rgba(0,0,0,0.05)] z-20 overflow-hidden"
      aria-label="Main navigation"
    >
      {/* Logo */}
      <div className="px-5 py-5 flex-shrink-0">
        <NavLink to="/dashboard" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-[14px] flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-indigo-600 to-purple-600 shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform">
            <span className="text-white font-display font-bold text-[18px]">P</span>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-slate-900 text-[17px] tracking-tight leading-none block">PlacePrep</span>
              <svg className="w-[18px] h-[18px] text-emerald-500" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="text-[11px] font-mono text-slate-500 font-medium mt-1">
              Placement Community
            </div>
          </div>
        </NavLink>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-2 px-3 space-y-1.5 scrollbar-hide">
        {NAV_ITEMS.filter(item => !(user?.role === 'senior' && item.to === '/compare')).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-3 rounded-[16px] font-bold transition-all duration-300 text-[13px] ${
                isActive 
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/20 translate-x-1' 
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 hover:translate-x-1'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className={`flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`}>
                  {item.icon}
                </div>
                <span className="flex-1">{item.label}</span>
                {item.badge && (
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    isActive ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'
                  }`}>
                    {item.badge}
                  </span>
                )}
                {item.to === '/chat' && unreadCount > 0 && (
                  <span className={`w-5 h-5 text-[11px] font-bold flex items-center justify-center rounded-full ${
                    isActive ? 'bg-white/20 text-white' : 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                  }`}>
                    {unreadCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User footer profile card */}
      <div className="flex-shrink-0 p-4 mb-2">
        {user && (
          <div className="bg-gradient-to-br from-indigo-50/50 to-purple-50/50 rounded-[24px] p-5 flex flex-col gap-4 border border-indigo-100/50 shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/40 rounded-full blur-xl -translate-y-1/2 translate-x-1/2"></div>
            <div className="flex items-center gap-3 relative z-10">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-11 h-11 rounded-full object-cover shadow-sm ring-2 ring-white"
                />
              ) : (
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[15px] font-display font-black bg-white text-indigo-600 shadow-sm ring-2 ring-white"
                >
                  {user.name?.[0]?.toUpperCase() || 'U'}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold text-slate-900 truncate leading-tight mb-0.5">{user.name}</p>
                <p className="text-[11px] font-semibold text-slate-500 truncate capitalize leading-tight">{user.role}</p>
              </div>
            </div>
            
            <div className="flex flex-col gap-1.5 relative z-10">
              <div className="flex justify-between items-center text-[10px] font-bold">
                <span className="text-slate-500">Profile completion</span>
                <span className="text-indigo-600">{profileCompletion}%</span>
              </div>
              <div className="h-2 bg-white rounded-full overflow-hidden shadow-inner">
                <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-400 rounded-full" style={{ width: `${profileCompletion}%` }}></div>
              </div>
            </div>

            <button
              onClick={() => navigate('/profile')}
              className="w-full py-2.5 bg-white hover:bg-indigo-600 text-indigo-600 hover:text-white font-bold text-[12px] rounded-[14px] transition-all duration-300 text-center shadow-sm hover:shadow-md hover:shadow-indigo-500/20 relative z-10"
            >
              View Profile
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
