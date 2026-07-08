import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import profileApi from '../api/profileApi';
import cpApi from '../api/cpApi';
import { useAuthStore } from '../store/authStore';
import { PageHeader, EmptyState, RatingBadge, getRatingTier } from '../components/ui';

function GapBar({ label, myValue, seniorValue, unit = '', higherIsBetter = true }) {
  const my = myValue || 0;
  const senior = seniorValue || 0;
  const max = Math.max(my, senior, 1);
  const myPct = (my / max) * 100;
  const seniorPct = (senior / max) * 100;
  const isAhead = higherIsBetter ? my >= senior : my <= senior;
  const diff = higherIsBetter ? senior - my : my - senior;

  return (
    <div className="py-4 border-b border-slate-200 last:border-0">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-mono text-slate-500">{label}</span>
        <span
          className="text-xs font-data px-2 py-0.5 rounded-md"
          style={{
            color: isAhead ? '#1EAA5C' : '#4F46E5',
            background: isAhead ? 'rgba(30,170,92,0.1)' : 'rgba(240,165,0,0.1)',
            border: `1px solid ${isAhead ? 'rgba(30,170,92,0.2)' : 'rgba(79,70,229,0.15)'}`,
          }}
        >
          {isAhead ? '✓ You lead' : `+${diff}${unit} to close`}
        </span>
      </div>

      {/* You bar */}
      <div className="mb-2">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-mono text-tier-blue">You</span>
          <span className="font-data text-sm text-slate-900">{my.toLocaleString()}{unit}</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full animate-rating-bar"
            style={{
              width: `${myPct}%`,
              background: 'linear-gradient(90deg, #4A90D9, #9B5DEB)',
            }}
          />
        </div>
      </div>

      {/* Senior bar */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-mono text-indigo-600">Senior</span>
          <span className="font-data text-sm text-indigo-600">{senior.toLocaleString()}{unit}</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: `${seniorPct}%`,
              background: 'linear-gradient(90deg, #4F46E5, #7C3AED)',
            }}
          />
        </div>
      </div>
    </div>
  );
}

function SeniorPickerCard({ senior, onSelect, isSelected }) {
  const user = senior.user || {};
  return (
    <button
      onClick={() => onSelect(senior)}
      className={`card p-4 text-left w-full transition-all duration-150 cursor-pointer ${
        isSelected ? 'card-active' : ''
      }`}
      aria-pressed={isSelected}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-semibold text-void flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #4F46E5, #7C3AED)' }}
        >
          {user.name?.[0]?.toUpperCase() || '?'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-slate-900 text-sm">{user.name}</span>
            <span className="text-[11px] font-mono text-indigo-600 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
              {senior.company}
            </span>
          </div>
          <p className="text-xs font-mono text-slate-500 mt-0.5 truncate">
            {senior.role} · {senior.offerType?.toUpperCase()} · {senior.joiningYear}
          </p>
          {senior.package && (
            <p className="text-xs font-data text-tier-green mt-0.5">₹{senior.package} LPA</p>
          )}
        </div>
      </div>
    </button>
  );
}

export default function ProfileComparator() {
  const { user } = useAuthStore();
  const [selectedSenior, setSelectedSenior] = useState(null);
  const [searchQ, setSearchQ] = useState('');

  const { data: seniorsData } = useQuery({
    queryKey: ['seniors', { limit: 20 }],
    queryFn: () => profileApi.getSeniors({ limit: 20 }).then((r) => r.data.data),
  });

  const { data: myStats } = useQuery({
    queryKey: ['cpStats', 'me'],
    queryFn: () => cpApi.getMyStats().then((r) => r.data.data),
  });

  const { data: compareData } = useQuery({
    queryKey: ['compare', selectedSenior?._id],
    queryFn: () =>
      profileApi.compareWithSenior(selectedSenior.user._id).then((r) => r.data.data),
    enabled: !!selectedSenior,
  });

  const seniors = seniorsData || [];
  const filtered = seniors.filter((s) => {
    if (!searchQ) return true;
    const q = searchQ.toLowerCase();
    return (
      s.company?.toLowerCase().includes(q) ||
      s.user?.name?.toLowerCase().includes(q) ||
      s.role?.toLowerCase().includes(q)
    );
  });

  const lcTierMe = getRatingTier(myStats?.leetcode?.contestRating, 'lc');
  const cfTierMe = getRatingTier(myStats?.codeforces?.rating, 'cf');

  return (
    <div className="max-w-6xl mx-auto animate-fade-in">
      <PageHeader
        title="Compare with a Senior"
        subtitle="See the gap. Understand the path. Not to discourage — to focus."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: senior picker */}
        <div className="lg:col-span-1 space-y-3">
          <div className="card p-4">
            <label htmlFor="senior-search" className="section-label block mb-2">
              Find a senior
            </label>
            <input
              id="senior-search"
              className="input mb-3"
              placeholder="Company, name, or role..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
            />
            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {filtered.length === 0 ? (
                <EmptyState
                  icon="🔍"
                  title="No seniors found"
                  description="Try a different company or name."
                />
              ) : (
                filtered.map((s) => (
                  <SeniorPickerCard
                    key={s._id}
                    senior={s}
                    onSelect={setSelectedSenior}
                    isSelected={selectedSenior?._id === s._id}
                  />
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: comparator */}
        <div className="lg:col-span-2">
          {!selectedSenior ? (
            <div className="card h-full min-h-[400px] flex items-center justify-center">
              <EmptyState
                icon="⚔️"
                title="Select a senior to compare"
                description="Pick someone who placed at a company you're targeting. The comparison will show you exactly what to work on."
              />
            </div>
          ) : (
            <div className="space-y-4 animate-slide-up">
              {/* Header */}
              <div className="card p-5">
                <div className="grid grid-cols-2 gap-4">
                  {/* You */}
                  <div className="text-center p-4 rounded-xl bg-slate-50">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center font-display font-semibold text-void text-xl mx-auto mb-3"
                      style={{ background: 'linear-gradient(135deg, #4A90D9, #9B5DEB)' }}
                    >
                      {user?.name?.[0]?.toUpperCase()}
                    </div>
                    <p className="font-display font-semibold text-slate-900">{user?.name}</p>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">You</p>
                    <div className="flex items-center justify-center gap-1 mt-2 flex-wrap">
                      <RatingBadge rating={myStats?.leetcode?.contestRating} platform="lc" />
                    </div>
                  </div>

                  {/* Senior */}
                  <div className="text-center p-4 rounded-xl bg-slate-50">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center font-display font-semibold text-void text-xl mx-auto mb-3"
                      style={{ background: 'linear-gradient(135deg, #4F46E5, #7C3AED)' }}
                    >
                      {selectedSenior.user?.name?.[0]?.toUpperCase()}
                    </div>
                    <p className="font-display font-semibold text-slate-900">{selectedSenior.user?.name}</p>
                    <p className="text-xs font-mono text-indigo-600 mt-0.5">
                      {selectedSenior.company} · {selectedSenior.joiningYear}
                    </p>
                    <div className="flex items-center justify-center gap-1 mt-2 flex-wrap">
                      {selectedSenior.package && (
                        <span className="text-xs font-data text-tier-green">
                          ₹{selectedSenior.package} LPA
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Gap visualization */}
              {compareData ? (
                <div className="card p-5">
                  <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">Metric Comparison</h3>
                  <p className="text-xs text-slate-500 mb-4 font-mono">
                    Bars show your value vs the senior's. Amber = your target.
                  </p>
                  <GapBar
                    label="LeetCode problems solved"
                    myValue={compareData.leetcode?.mySolved}
                    seniorValue={compareData.leetcode?.seniorSolved}
                  />
                  <GapBar
                    label="LeetCode rating"
                    myValue={compareData.leetcode?.myRating}
                    seniorValue={compareData.leetcode?.seniorRating}
                  />
                  <GapBar
                    label="Hard problems solved"
                    myValue={compareData.leetcode?.myHard}
                    seniorValue={compareData.leetcode?.seniorHard}
                  />
                  <GapBar
                    label="Codeforces rating"
                    myValue={compareData.codeforces?.myRating}
                    seniorValue={compareData.codeforces?.seniorRating}
                  />
                  <GapBar
                    label="Total problems (all platforms)"
                    myValue={compareData.overall?.myTotal}
                    seniorValue={compareData.overall?.seniorTotal}
                  />

                  {/* Path to close the gap */}
                  {compareData.overall?.areasToImprove?.length > 0 && (
                    <div className="mt-5 pt-4 border-t border-slate-200">
                      <p className="section-label mb-3">Areas to focus on</p>
                      <div className="space-y-2">
                        {compareData.overall.areasToImprove.map((area, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <span
                              className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-semibold flex-shrink-0"
                              style={{ background: 'rgba(240,165,0,0.15)', color: '#4F46E5', border: '1px solid rgba(240,165,0,0.25)' }}
                            >
                              {i + 1}
                            </span>
                            <span className="text-sm text-slate-600">{area}</span>
                          </div>
                        ))}
                      </div>
                      {compareData.overall?.estimatedTimeToMatch && (
                        <div className="mt-4 p-3 rounded-xl bg-indigo-600/5 border border-indigo-600/15">
                          <p className="text-xs font-mono text-slate-500">Estimated time to close the gap</p>
                          <p className="text-sm font-medium text-indigo-600 mt-0.5">
                            {compareData.overall.estimatedTimeToMatch}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="card p-5">
                  <div className="h-40 skeleton rounded-xl" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
