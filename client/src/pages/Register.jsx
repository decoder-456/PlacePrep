import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
  });
  const { register, isLoading, error } = useAuthStore();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, email, password, role } = formData;
    if (!name || !email || !password) return toast.error('Fill all fields');
    if (password.length < 8) return toast.error('Password must be at least 8 characters');

    try {
      await register({ name, email, password, role });
      toast.success('Account created successfully!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Registration failed');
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

        <div className="max-w-sm w-full mx-auto pt-16 lg:pt-0">
          <h1 className="text-3xl font-display font-semibold text-slate-900 mb-2">Create account</h1>
          <p className="text-slate-500 text-sm mb-8">
            Join the community of students and seniors.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="section-label block mb-1.5" htmlFor="name">Full Name</label>
              <input
                id="name"
                name="name"
                type="text"
                className="input py-3"
                value={formData.name}
                onChange={handleChange}
                placeholder="Priya Sharma"
              />
            </div>
            <div>
              <label className="section-label block mb-1.5" htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                className="input py-3"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@college.edu"
              />
            </div>
            <div>
              <label className="section-label block mb-1.5" htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                className="input py-3"
                value={formData.password}
                onChange={handleChange}
                placeholder="At least 8 characters"
              />
            </div>

            <div>
              <label className="section-label block mb-2">I am a...</label>
              <div className="grid grid-cols-2 gap-3">
                <label className={`
                  flex items-center justify-center p-3 rounded-xl border cursor-pointer transition-all duration-150
                  ${formData.role === 'student'
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-700 font-medium'
                    : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-900'}
                `}>
                  <input
                    type="radio"
                    name="role"
                    value="student"
                    checked={formData.role === 'student'}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  <span>Student</span>
                </label>
                <label className={`
                  flex items-center justify-center p-3 rounded-xl border cursor-pointer transition-all duration-150
                  ${formData.role === 'senior'
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-700 font-medium'
                    : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-900'}
                `}>
                  <input
                    type="radio"
                    name="role"
                    value="senior"
                    checked={formData.role === 'senior'}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  <span>Placed Senior</span>
                </label>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm font-mono text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full justify-center py-3.5 text-base mt-4"
            >
              {isLoading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-slate-500 text-sm pb-8 lg:pb-0">
            Already have an account?{' '}
            <Link to="/login" className="text-indigo-600 hover:text-indigo-700 font-medium transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      {/* Right panel - Decoration */}
      <div className="hidden lg:flex flex-1 flex-col items-center justify-center p-12 relative overflow-hidden bg-slate-50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(79,70,229,0.08)_0%,transparent_60%)]" />

        <div className="max-w-lg w-full text-center relative z-10 animate-slide-up">
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center text-4xl mx-auto mb-8 bg-indigo-100 text-indigo-600 border border-indigo-200"
          >
            🎓
          </div>
          <h2 className="font-display text-4xl font-semibold text-slate-900 mb-4 leading-tight">
            Join the definitive<br />placement community.
          </h2>
          <p className="text-slate-600 text-lg">
            Compare stats, read real interview stories, and build a resume that gets shortlisted.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
