import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "./store/authStore";

// Pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Feed from "./pages/Feed";
import ExperienceDetail from "./pages/ExperienceDetail";
import Seniors from "./pages/Seniors";
import SeniorProfile from "./pages/SeniorProfile";
import ProfileComparator from "./pages/ProfileComparator";
import ResumeBuilder from "./pages/ResumeBuilder";
import CpDashboard from "./pages/CpDashboard";
import Profile from "./pages/Profile";
import Contests from "./pages/Contests";
import ChatPage from "./pages/ChatPage";
import RagChat from "./pages/RagChat";
import CompanyProblems from "./pages/CompanyProblems";

// Layout wrapper
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

const ProtectedLayout = ({ children }) => {
  const { user, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div
            className="w-10 h-10 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-4"
            style={{
              borderColor: "rgba(79,70,229,0.2)",
              borderTopColor: "#4F46E5",
            }}
          />
          <p className="text-xs font-mono text-slate-500">
            Loading PlacePrep...
          </p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar />
        <main className="flex-1 p-4 md:p-6 overflow-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
};

const PublicRoute = ({ children }) => {
  const { user } = useAuthStore();
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
};

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    fetch(`${API_BASE}/profile/log-error`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: error.message,
        stack: error.stack,
        info: errorInfo.componentStack,
      }),
    }).catch((e) => console.error(e));
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-10 text-red-600">
          <h1 className="text-2xl font-bold mb-4">Dashboard crashed!</h1>
          <p className="font-mono text-sm whitespace-pre-wrap">
            {this.state.error?.message}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [serverWaking, setServerWaking] = useState(false);

  // Silently wake up Render backend as soon as the Static Site loads
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    // Only show the subtle indicator if backend takes > 3s (cold start)
    const slowTimer = setTimeout(() => {
      if (active) setServerWaking(true);
    }, 3000);

    fetch(`${API_BASE}/health`, { signal: controller.signal })
      .catch(() => {})
      .finally(() => {
        clearTimeout(slowTimer);
        if (active) setServerWaking(false);
      });

    return () => {
      active = false;
      clearTimeout(slowTimer);
      controller.abort();
    };
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Home />} />
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          }
        />
        <Route path="/auth/callback" element={<Login isCallback />} />

        {/* Protected routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedLayout>
              <ErrorBoundary>
                <Dashboard />
              </ErrorBoundary>
            </ProtectedLayout>
          }
        />
        <Route
          path="/feed"
          element={
            <ProtectedLayout>
              <Feed />
            </ProtectedLayout>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedLayout>
              <Profile />
            </ProtectedLayout>
          }
        />
        <Route
          path="/experiences/:id"
          element={
            <ProtectedLayout>
              <ExperienceDetail />
            </ProtectedLayout>
          }
        />
        <Route
          path="/seniors"
          element={
            <ProtectedLayout>
              <Seniors />
            </ProtectedLayout>
          }
        />
        <Route
          path="/seniors/:id"
          element={
            <ProtectedLayout>
              <SeniorProfile />
            </ProtectedLayout>
          }
        />
        <Route
          path="/compare"
          element={
            <ProtectedLayout>
              <ProfileComparator />
            </ProtectedLayout>
          }
        />
        <Route
          path="/resume"
          element={
            <ProtectedLayout>
              <ResumeBuilder />
            </ProtectedLayout>
          }
        />
        <Route
          path="/cp"
          element={
            <ProtectedLayout>
              <CpDashboard />
            </ProtectedLayout>
          }
        />
        <Route
          path="/contests"
          element={
            <ProtectedLayout>
              <Contests />
            </ProtectedLayout>
          }
        />
        <Route
          path="/chat"
          element={
            <ProtectedLayout>
              <ChatPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/chat/:userId"
          element={
            <ProtectedLayout>
              <ChatPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/ai-advisor"
          element={
            <ProtectedLayout>
              <RagChat />
            </ProtectedLayout>
          }
        />
        <Route
          path="/dashboard/problems"
          element={
            <ProtectedLayout>
              <CompanyProblems />
            </ProtectedLayout>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {serverWaking && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900/95 text-white text-xs font-medium shadow-lg border border-slate-700">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span>Waking up server… this takes ~30s on first visit</span>
        </div>
      )}
    </BrowserRouter>
  );
}

export default App;
