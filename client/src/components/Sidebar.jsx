import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { NavLink, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Code2,
  Trophy,
  BookOpen,
  ArrowLeftRight,
  Bot,
  Briefcase,
  FileText,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  X,
} from "lucide-react";
import useAuthStore from "../store/authStore";
import useChatStore from "../store/chatStore";
import profileApi from "../api/profileApi";
import { calculateProfileCompletion } from "../utils/profileCompletion";

const MINIMIZED_WIDTH = 72;
const DEFAULT_WIDTH = 256;
const MIN_EXPANDED_WIDTH = 200;
const MAX_EXPANDED_WIDTH = 320;
const SNAP_COLLAPSE_THRESHOLD = 140;

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/cp", label: "CP Analytics", icon: Code2 },
  { to: "/contests", label: "Contests", icon: Trophy },
  { to: "/feed", label: "Experiences", icon: BookOpen },
  { to: "/compare", label: "Compare", icon: ArrowLeftRight },
  { to: "/ai-advisor", label: "AI Advisor", icon: Bot, badge: "New" },
  { to: "/dashboard/problems", label: "Company Problems", icon: Briefcase },
  { to: "/resume", label: "AI Resume Builder", icon: FileText },
  { to: "/chat", label: "Messages", icon: MessageCircle, showUnread: true },
];

export default function Sidebar({ mobileOpen = false, onCloseMobile }) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const unreadCount = useChatStore((s) => s.unreadCount || 0);

  // Hydrate fresh user + seniorProfile from MongoDB so sidebar completion is always accurate
  const { data: profileData } = useQuery({
    queryKey: ["my-profile"],
    queryFn: async () => {
      const res = await profileApi.getMyProfile();
      const data = res.data?.data;
      if (data?.user && setUser) {
        setUser(data.user);
      }
      return data;
    },
    enabled: !!user,
    staleTime: 60 * 1000,
  });

  const { percentage, completedCount, totalCount, missing } = useMemo(
    () =>
      calculateProfileCompletion(
        user || profileData?.user,
        profileData?.seniorProfile || null,
      ),
    [user, profileData],
  );

  const nextStep = missing[0];
  const progressBarGradient =
    percentage === 100
      ? "from-emerald-400 to-teal-500"
      : percentage >= 60
        ? "from-violet-500 to-indigo-500"
        : "from-amber-400 to-orange-500";

  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("sidebar_collapsed") === "true";
  });
  const [width, setWidth] = useState(() => {
    const saved = Number(localStorage.getItem("sidebar_width"));
    return saved >= MIN_EXPANDED_WIDTH && saved <= MAX_EXPANDED_WIDTH
      ? saved
      : DEFAULT_WIDTH;
  });
  const [isDragging, setIsDragging] = useState(false);

  const sidebarRef = useRef(null);

  // Persist state
  useEffect(() => {
    localStorage.setItem("sidebar_collapsed", String(collapsed));
    if (!collapsed) localStorage.setItem("sidebar_width", String(width));
  }, [collapsed, width]);

  // Keyboard shortcut: Ctrl+B / Cmd+B to minimize/maximize
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Drag-to-slide resize logic
  const startDragging = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e) => {
      const nextX = e.clientX;
      if (nextX < SNAP_COLLAPSE_THRESHOLD) {
        setCollapsed(true);
      } else {
        setCollapsed(false);
        const clamped = Math.min(
          MAX_EXPANDED_WIDTH,
          Math.max(MIN_EXPANDED_WIDTH, nextX),
        );
        setWidth(clamped);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  const currentWidth = collapsed ? MINIMIZED_WIDTH : width;
  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        ref={sidebarRef}
        style={{ width: `${currentWidth}px` }}
        className={`
          fixed lg:sticky top-0 left-0 z-50 h-screen shrink-0
          bg-white dark:bg-[#111114] border-r border-zinc-200 dark:border-zinc-800
          flex flex-col select-none
          ${isDragging ? "transition-none" : "transition-[width,transform] duration-200 ease-out"}
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Brand Header */}
        <div className="h-16 px-3.5 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/80 shrink-0">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 overflow-hidden"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-sm shrink-0">
              P
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                    PlacePrep
                  </span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                </div>
                <p className="text-[11px] text-zinc-400 truncate">
                  Placement Community
                </p>
              </div>
            )}
          </Link>

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Floating Minimize / Maximize Button on Right Edge (Desktop) */}
        <button
          onClick={() => setCollapsed((c) => !c)}
          title={
            collapsed ? "Expand sidebar (Ctrl+B)" : "Minimize sidebar (Ctrl+B)"
          }
          className="
            hidden lg:flex items-center justify-center
            w-6 h-6 rounded-full bg-white dark:bg-zinc-900
            border border-zinc-200 dark:border-zinc-700 shadow-sm
            text-zinc-500 hover:text-violet-600 hover:border-violet-400
            absolute -right-3 top-5 z-30 transition-colors
          "
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Scrollable Navigation Links */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2.5 space-y-1 scrollbar-thin">
          {NAV_ITEMS.map(({ to, label, icon: Icon, badge, showUnread }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onCloseMobile}
              title={collapsed ? label : undefined}
              className={({ isActive }) => `
                group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                transition-all duration-150
                ${collapsed ? "justify-center px-0" : ""}
                ${
                  isActive
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/25"
                    : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100"
                }
              `}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />

              {!collapsed && <span className="truncate flex-1">{label}</span>}

              {!collapsed && badge && (
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300">
                  {badge}
                </span>
              )}

              {showUnread && unreadCount > 0 && (
                <span
                  className={`
                    min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold
                    flex items-center justify-center
                    ${collapsed ? "absolute top-1.5 right-2.5" : ""}
                  `}
                >
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom Profile Card */}
        <div className="p-3 border-t border-zinc-100 dark:border-zinc-800/80 shrink-0">
          {collapsed ? (
            <Link
              to="/profile"
              title={`${user?.name || "Profile"} — ${percentage}% complete (${completedCount}/${totalCount})`}
              className="relative w-10 h-10 mx-auto rounded-xl bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 font-semibold text-xs flex items-center justify-center hover:ring-2 hover:ring-violet-500/40 transition-all"
            >
              {initials}
              <span
                className={`absolute -bottom-1 -right-1 px-1 rounded text-[9px] font-mono font-bold text-white ${
                  percentage === 100 ? "bg-emerald-500" : "bg-violet-600"
                }`}
              >
                {percentage}%
              </span>
            </Link>
          ) : (
            <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 font-semibold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {user?.name || "Student"}
                  </p>
                  <p className="text-[11px] text-zinc-500 capitalize">
                    {user?.role || "student"}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-zinc-500">Profile completion</span>
                  <span
                    className={`font-semibold ${
                      percentage === 100
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-violet-600 dark:text-violet-400"
                    }`}
                  >
                    {percentage}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    style={{ width: `${percentage}%` }}
                    className={`h-full rounded-full bg-gradient-to-r ${progressBarGradient} transition-all duration-500`}
                  />
                </div>
                {nextStep && (
                  <Link
                    to={nextStep.link}
                    onClick={onCloseMobile}
                    className="block mt-1.5 text-[10px] text-zinc-500 hover:text-violet-600 dark:hover:text-violet-400 truncate transition-colors"
                  >
                    Next: {nextStep.label} →
                  </Link>
                )}
              </div>

              <Link
                to="/profile"
                onClick={onCloseMobile}
                className="block w-full text-center py-1.5 rounded-lg text-xs font-medium text-violet-600 dark:text-violet-400 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-violet-50 dark:hover:bg-zinc-700 transition-colors"
              >
                {percentage === 100 ? "View Profile" : "Complete Profile"}
              </Link>
            </div>
          )}
        </div>

        {/* Slidable Drag-Resize Handle on Right Border (Desktop) */}
        <div
          onMouseDown={startDragging}
          title="Drag to resize or slide to minimize"
          className={`
            hidden lg:block absolute top-0 right-0 w-1.5 h-full cursor-col-resize z-20
            transition-colors hover:bg-violet-500/40
            ${isDragging ? "bg-violet-500/60" : "bg-transparent"}
          `}
        />
      </aside>
    </>
  );
}
