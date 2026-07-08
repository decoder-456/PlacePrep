import React, { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { PageHeader } from '../components/ui';
import profileApi from '../api/profileApi';
import toast from 'react-hot-toast';
export default function Profile() {
  const { user, setUser } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    college: user?.college || '',
    branch: user?.branch || '',
    graduationYear: user?.graduationYear || '',
    cgpa: user?.cgpa || ''
  });
  const [loading, setLoading] = useState(false);


  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await profileApi.updateMe(formData);
      if (res.data.success) {
        setUser(res.data.data.user);
        setIsEditing(false);
      }
    } catch (err) {
      console.error('Failed to update profile', err);
    } finally {
      setLoading(false);
    }
  };



  return (
    <div className="max-w-[800px] mx-auto animate-fade-in p-2 md:p-4">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal information and account settings."
      />

      <div className="bg-white rounded-[32px] p-8 md:p-10 shadow-xl shadow-slate-200/40 border border-slate-100 relative overflow-hidden mt-6">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-orange-500/10 to-rose-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none"></div>
        
        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 mb-10 pb-10 border-b border-slate-100 relative z-10">
          <div className="relative group">
            <div className="absolute inset-0 bg-gradient-to-br from-orange-500 to-rose-600 rounded-full blur opacity-20 group-hover:opacity-40 transition-opacity duration-300"></div>
            {user?.avatar ? (
              <img src={user.avatar} alt="Avatar" className="relative w-28 h-28 rounded-full object-cover shadow-xl ring-4 ring-white" />
            ) : (
              <div className="relative w-28 h-28 rounded-full flex items-center justify-center text-4xl font-display font-black bg-gradient-to-br from-orange-500 to-rose-600 text-white shadow-xl ring-4 ring-white">
                {user?.name?.[0]?.toUpperCase() || 'U'}
              </div>
            )}
          </div>
          <div className="text-center md:text-left mt-2 md:mt-0">
            <h2 className="text-3xl font-display font-black text-slate-900 tracking-tight mb-2">{user?.name}</h2>
            <p className="text-slate-500 font-medium mb-4 text-[15px]">{user?.email}</p>
            <span className="bg-orange-50 text-orange-600 text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wide border border-orange-100 shadow-sm">
              {user?.role}
            </span>
          </div>
        </div>

        {isEditing ? (
          <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl relative z-10 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">Full Name</label>
                <input type="text" name="name" value={formData.name} onChange={handleChange} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 hover:bg-slate-100/50 transition-all outline-none font-medium text-slate-900" required />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">College / University</label>
                <input type="text" name="college" value={formData.college} onChange={handleChange} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 hover:bg-slate-100/50 transition-all outline-none font-medium text-slate-900" />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">Branch</label>
                <input type="text" name="branch" value={formData.branch} onChange={handleChange} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 hover:bg-slate-100/50 transition-all outline-none font-medium text-slate-900" />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">Graduation Year</label>
                <input type="number" name="graduationYear" value={formData.graduationYear} onChange={handleChange} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 hover:bg-slate-100/50 transition-all outline-none font-medium text-slate-900" />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">CGPA</label>
                <input type="number" step="0.01" name="cgpa" value={formData.cgpa} onChange={handleChange} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 hover:bg-slate-100/50 transition-all outline-none font-medium text-slate-900" />
              </div>

            </div>
            <div className="pt-6 flex flex-wrap gap-4">
              <button type="submit" disabled={loading} className="px-8 py-3.5 bg-orange-500 text-white font-bold rounded-2xl hover:bg-orange-600 transition-all shadow-lg shadow-orange-500/30 hover:shadow-orange-500/40 disabled:opacity-50 hover:-translate-y-0.5">
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
              <button type="button" onClick={() => setIsEditing(false)} className="px-8 py-3.5 bg-slate-100 text-slate-700 font-bold rounded-2xl hover:bg-slate-200 transition-colors">
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-8 relative z-10 animate-fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-8 gap-x-12">
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">College</p>
                <p className="font-bold text-slate-900 text-[15px]">{user?.college || 'Not specified'}</p>
              </div>
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Branch</p>
                <p className="font-bold text-slate-900 text-[15px]">{user?.branch || 'Not specified'}</p>
              </div>
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Graduation Year</p>
                <p className="font-bold text-slate-900 text-[15px]">{user?.graduationYear || 'Not specified'}</p>
              </div>
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">CGPA</p>
                <p className="font-bold text-slate-900 text-[15px]">{user?.cgpa || 'Not specified'}</p>
              </div>

            </div>
            
            <div className="pt-6 border-t border-slate-100">
              <button 
                onClick={() => setIsEditing(true)}
                className="px-8 py-3.5 bg-orange-50 text-orange-600 font-bold rounded-2xl hover:bg-orange-100 transition-colors shadow-sm"
              >
                Edit Profile
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
