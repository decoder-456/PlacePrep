import React, { useState, useRef, useEffect, useMemo } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { useQuery } from "@tanstack/react-query";
import chatApi from "../api/chatApi";
import profileApi from "../api/profileApi";
import toast from "react-hot-toast";

const NAV_ITEMS = [
  { to: "/dashboard", icon: "⚡", label: "Dashboard" },
  { to: "/cp", icon: "📊", label: "CP Stats" },
  { to: "/contests", icon: "🏆", label: "Contests" },
  { to: "/feed", icon: "📖", label: "Experiences" },
  { to: "/compare", icon: "⚔️", label: "Compare" },
  { to: "/dashboard/problems", icon: "💻", label: "Company Problems" },
  { to: "/resume", icon: "📄", label: "AI Resume Builder" },
  { to: "/ai-advisor", icon: "🤖", label: "AI Advisor" },
  { to: "/chat", icon: "💬", label: "Messages" },
];

export default function Navbar() {
  const { user, logout, setUser } = useAuthStore();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const { data: conversations } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => chatApi.getConversations().then((r) => r.data.data),
    enabled: !!user,
    refetchInterval: 10000,
  });

  const unreadCount = useMemo(() => {
    if (!Array.isArray(conversations)) return 0;
    return conversations.reduce(
      (acc, curr) => acc + (curr.unreadCount || 0),
      0,
    );
  }, [conversations]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <>
      <header className="h-16 flex items-center justify-between px-6 bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-10">
        {/* Mobile: logo + hamburger */}
        <div className="flex items-center gap-3">
          <button
            className="md:hidden btn-ghost p-2"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation"
          >
            <span className="text-lg">☰</span>
          </button>
          <div className="md:hidden flex items-center gap-2">
            <div className="w-6 h-6 rounded-[6px] flex items-center justify-center bg-indigo-600">
              <span className="text-white font-display font-bold text-xs">
                P
              </span>
            </div>
            <span className="font-display font-bold text-slate-900 text-sm tracking-tight">
              PlacePrep
            </span>
          </div>
        </div>

        {/* Right side — Icons and user chip */}
        <div className="flex items-center gap-5 ml-auto">
          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              className="relative text-slate-500 hover:text-slate-900 transition-colors p-1 focus:outline-none"
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfileMenu(false);
              }}
            >
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-red-500 border-2 border-white rounded-full"></span>
              )}
            </button>
            {showNotifications && (
              <div className="absolute right-0 mt-3 w-72 bg-white rounded-xl shadow-lg border border-slate-200 p-4 z-50 animate-slide-up">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-semibold text-sm text-slate-900">
                    Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-medium">
                      {unreadCount} Unread Msg
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  <div className="p-3 bg-indigo-50/50 rounded-lg border border-indigo-100 hover:bg-indigo-50 transition-colors cursor-pointer">
                    <p className="text-xs text-slate-700">
                      <strong>Welcome to PlacePrep!</strong> Complete your
                      profile and sync your CP handles to get started.
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">Just now</p>
                  </div>
                  {unreadCount > 0 && (
                    <div
                      className="p-3 bg-white rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                      onClick={() => {
                        setShowNotifications(false);
                        navigate("/chat");
                      }}
                    >
                      <p className="text-xs text-slate-700">
                        <strong>
                          You have {unreadCount} unread message
                          {unreadCount > 1 ? "s" : ""}
                        </strong>
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Click to view in messages
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile */}
          <div className="relative" ref={profileRef}>
            {user && (
              <div
                className="flex items-center gap-3 cursor-pointer group"
                onClick={() => {
                  setShowProfileMenu(!showProfileMenu);
                  setShowNotifications(false);
                }}
              >
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-transparent group-hover:ring-indigo-100 transition-all"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-display font-semibold bg-indigo-100 text-indigo-700 ring-2 ring-transparent group-hover:ring-indigo-200 transition-all">
                    {user.name?.[0]?.toUpperCase() || "U"}
                  </div>
                )}
                <div className="hidden sm:flex flex-col items-start">
                  <span className="text-[13px] font-bold text-slate-900 leading-tight">
                    {user.name}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 capitalize leading-tight">
                    {user.role}
                  </span>
                </div>
              </div>
            )}

            {showProfileMenu && (
              <div className="absolute right-0 mt-3 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-50 animate-slide-up">
                <div className="px-4 py-2 mb-1 border-b border-slate-100 md:hidden">
                  <span className="text-[13px] font-bold text-slate-900 block">
                    {user?.name}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 capitalize block">
                    {user?.role}
                  </span>
                </div>
                <button
                  className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors flex items-center gap-3"
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate("/profile");
                  }}
                >
                  <span className="text-lg">👤</span>{" "}
                  <span className="font-medium">Edit Profile</span>
                </button>

                <div className="h-px bg-slate-100 my-1"></div>
                <button
                  className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-3 disabled:opacity-50"
                  onClick={(e) => {
                    e.preventDefault();
                    setLoggingOut(true);
                    try {
                      if (logout) logout();
                    } catch (err) {
                      console.error(err);
                    }
                    // Fallback to hard reload if navigate fails
                    setTimeout(() => {
                      window.location.href = "/login";
                    }, 50);
                    navigate("/login");
                  }}
                  disabled={loggingOut}
                >
                  <span className="text-lg">🚪</span>{" "}
                  <span className="font-medium">
                    {loggingOut ? "Logging out..." : "Logout"}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/40 z-30 md:hidden backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <nav
            className="fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-slate-200 z-40 md:hidden overflow-y-auto py-4 px-3 animate-slide-in-right"
            style={{ animationDirection: "reverse" }}
          >
            <div className="px-2 mb-5 flex items-center justify-between">
              <span className="font-display font-bold tracking-tight text-slate-900">
                PlacePrep
              </span>
              <button
                className="btn-ghost p-1"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                ✕
              </button>
            </div>
            {NAV_ITEMS.filter(
              (item) => !(user?.role === "senior" && item.to === "/compare"),
            ).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/dashboard"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `nav-item mb-0.5 ${isActive ? "nav-item-active" : ""}`
                }
              >
                <span>{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                {item.to === "/chat" && unreadCount > 0 && (
                  <span className="w-5 h-5 bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center rounded-full">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </>
      )}
    </>
  );
}
