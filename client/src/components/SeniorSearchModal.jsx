import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import profileApi from '../api/profileApi';
import { useAuthStore } from '../store/authStore';

const COMPANIES = ['Google', 'Amazon', 'Microsoft', 'Flipkart', 'Uber', 'Adobe', 'Goldman Sachs', 'DE Shaw', 'Sprinklr'];

export default function SeniorSearchModal({ onClose, onSelect }) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState({ company: '', role: '', year: '' });
  const { user } = useAuthStore();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading } = useQuery({
    queryKey: ['seniors', { search: debouncedSearch, ...filters }],
    queryFn: () =>
      profileApi.getSeniors({
        search: debouncedSearch || undefined,
        company: filters.company || undefined,
        role: filters.role || undefined,
        year: filters.year || undefined,
        limit: 10,
      }).then((res) => res.data.data),
  });

  const handleSelect = (seniorProfile) => {
    if (!seniorProfile.isMentoringOpen) return;
    onSelect(seniorProfile.user);
  };

  return (
    <div className="fixed inset-0 bg-slate-50/80 z-50 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
      <div className="card w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-slate-900">Start a Conversation</h2>
          <button onClick={onClose} className="btn-ghost p-1">✕</button>
        </div>

        <div className="p-4 border-b border-slate-200 space-y-3 bg-white">
          <input
            type="text"
            placeholder="Search by name..."
            className="input w-full"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            <select
              className="input text-sm py-1.5 min-w-[140px]"
              value={filters.company}
              onChange={(e) => setFilters(f => ({ ...f, company: e.target.value }))}
            >
              <option value="">All Companies</option>
              {COMPANIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input
              type="text"
              placeholder="Role (e.g. SDE)"
              className="input text-sm py-1.5 w-32"
              value={filters.role}
              onChange={(e) => setFilters(f => ({ ...f, role: e.target.value }))}
            />
            <input
              type="number"
              placeholder="Year"
              className="input text-sm py-1.5 w-24"
              value={filters.year}
              onChange={(e) => setFilters(f => ({ ...f, year: e.target.value }))}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="skeleton h-20 rounded-xl" />)}
            </div>
          ) : data?.length === 0 ? (
            <div className="text-center py-10 text-slate-500 font-mono text-sm">
              No seniors found matching your criteria.
            </div>
          ) : (
            data?.map((profile) => {
              if (profile.user?._id === user?._id) return null;

              const isAvailable = profile.isMentoringOpen;

              return (
                <div key={profile._id} className="card p-4 flex items-center justify-between gap-4 bg-white hover:border-slate-300 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    {profile.user?.avatar ? (
                      <img src={profile.user.avatar} alt="" className="w-12 h-12 rounded-xl object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center text-void font-display font-bold text-lg bg-gradient-to-br from-purple to-rose-400 shrink-0">
                        {profile.user?.name?.[0]?.toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-display font-medium text-slate-900 truncate">
                        {profile.user?.name}
                      </h3>
                      <p className="text-xs font-mono text-slate-600 truncate">
                        {profile.role} @ {profile.company} · {profile.joiningYear}
                      </p>
                      {!isAvailable && (
                        <span className="inline-block mt-1 text-[10px] uppercase tracking-wide font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
                          Not taking messages
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <button
                    onClick={() => handleSelect(profile)}
                    disabled={!isAvailable}
                    title={!isAvailable ? "Not currently available for mentoring" : ""}
                    className={`shrink-0 py-2 px-4 rounded-lg font-medium text-sm transition-all ${
                      isAvailable 
                        ? 'bg-indigo-600 text-void hover:bg-indigo-600-dim' 
                        : 'bg-slate-100 text-slate-500 cursor-not-allowed border border-slate-200'
                    }`}
                  >
                    Message
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
