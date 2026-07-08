import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';
import HeatmapCalendar from '../components/HeatmapCalendar';

// Use same demo data as Home
function generateDemoActivity() {
  const data = {};
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    if (Math.random() > 0.6) {
      data[key] = { leetcode: Math.floor(Math.random() * 5) + 1 };
    }
  }
  return data;
}
const DEMO_ACTIVITY = generateDemoActivity();

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, isLoading, error } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return toast.error('Fill all fields');

    try {
      await login(email, password);
      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left panel - Form */}
      <div className="w-full lg:w-[480px] flex flex-col justify-center px-8 sm:px-12 relative z-10 bg-white shadow-2xl">
        <Link to="/" className="absolute top-8 left-8 flex items-center gap-2 group">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-transform group-hover:scale-105 bg-indigo-600"
          >
            <span className="text-white font-display font-bold text-sm">P</span>
          </div>
          <span className="font-display font-semibold text-slate-900">PlaceHub</span>
        </Link>

        <div className="max-w-sm w-full mx-auto">
          <h1 className="text-3xl font-display font-semibold text-slate-900 mb-2">Welcome back</h1>
          <p className="text-slate-500 text-sm mb-8">
            Log in to continue your placement journey.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="section-label block mb-1.5" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="input py-3"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
              />
            </div>
            <div>
              <label className="section-label block mb-1.5" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="input py-3"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm font-mono text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full justify-center py-3.5 text-base mt-2"
            >
              {isLoading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-slate-500 text-sm">
            Don't have an account?{' '}
            <Link to="/register" className="text-indigo-600 hover:text-indigo-700 font-medium transition-colors">
              Create one
            </Link>
          </p>
        </div>
      </div>

      {/* Right panel - Decoration */}
      <div className="hidden lg:flex flex-1 flex-col items-center justify-center p-12 relative overflow-hidden bg-slate-50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(79,70,229,0.08)_0%,transparent_60%)]" />

        <div className="max-w-2xl w-full text-center relative z-10 animate-slide-up">
          <h2 className="font-display text-4xl font-semibold text-slate-900 mb-6">
            Keep your streak alive.
          </h2>
          <div className="card p-6 inline-block bg-white/80 backdrop-blur-sm border-slate-200 mx-auto shadow-2xl">
            <HeatmapCalendar activityData={DEMO_ACTIVITY} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
