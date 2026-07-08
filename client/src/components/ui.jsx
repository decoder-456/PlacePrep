import React from 'react';

/**
 * RatingBadge — maps a numeric rating to the CF/LC tier color system.
 * This isn't decoration; the colors have real meaning in competitive programming.
 */
export const getRatingTier = (rating, platform = 'cf') => {
  if (!rating || rating === 0) return { label: 'Unrated', className: 'tier-gray', color: '#64748B' };
  if (platform === 'lc') {
    if (rating >= 2400) return { label: 'Guardian', className: 'tier-gold', color: '#4F46E5' };
    if (rating >= 2000) return { label: 'Knight', className: 'tier-violet', color: '#9B5DEB' };
    if (rating >= 1600) return { label: 'Expert', className: 'tier-blue', color: '#4A90D9' };
    if (rating >= 1200) return { label: 'Specialist', className: 'tier-cyan', color: '#1AA3C8' };
    return { label: 'Pupil', className: 'tier-green', color: '#1EAA5C' };
  }
  // Codeforces tiers
  if (rating >= 3000) return { label: 'Legendary GM', className: 'tier-gold', color: '#4F46E5' };
  if (rating >= 2600) return { label: 'Int. GM', className: 'tier-red', color: '#E03C3C' };
  if (rating >= 2400) return { label: 'Grandmaster', className: 'tier-red', color: '#E03C3C' };
  if (rating >= 2100) return { label: 'Master', className: 'tier-indigo', color: '#FF8C00' };
  if (rating >= 1900) return { label: 'Cand. Master', className: 'tier-violet', color: '#9B5DEB' };
  if (rating >= 1600) return { label: 'Expert', className: 'tier-blue', color: '#4A90D9' };
  if (rating >= 1400) return { label: 'Specialist', className: 'tier-cyan', color: '#1AA3C8' };
  if (rating >= 1200) return { label: 'Pupil', className: 'tier-green', color: '#1EAA5C' };
  return { label: 'Newbie', className: 'tier-gray', color: '#64748B' };
};

export const RatingBadge = ({ rating, platform = 'cf', showLabel = true }) => {
  const tier = getRatingTier(rating, platform);
  return (
    <span className={tier.className}>
      <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ backgroundColor: tier.color }} />
      <span className="font-data">{rating ?? '—'}</span>
      {showLabel && <span className="font-sans opacity-75">{tier.label}</span>}
    </span>
  );
};

export const StatCard = ({ label, value, unit, icon, trend, trendLabel, accent, delay = 0, sparkline = null }) => {
  const accentColor = accent || '#4F46E5';
  return (
    <div
      className="card p-5 animate-slide-up flex flex-col relative overflow-hidden group"
      style={{ animationDelay: `${delay}ms`, '--accent': accentColor }}
    >
      <div className="flex items-center gap-4 mb-4">
        {icon && (
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 text-white shadow-sm" style={{ background: accentColor }}>
            <span className="text-xl">{icon}</span>
          </div>
        )}
        <div className="flex flex-col">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{label}</span>
          <div className="flex items-baseline gap-1">
            <span className="font-display text-2xl font-bold text-slate-900 leading-none">
              {value ?? '—'}
            </span>
            {unit && <span className="text-slate-500 text-sm font-medium">{unit}</span>}
          </div>
        </div>
      </div>
      
      {trendLabel && (
        <div className="flex items-center gap-1.5 mt-auto z-10 relative">
          {trend !== undefined && (
            <span
              className="text-xs font-bold"
              style={{ color: trend >= 0 ? '#1EAA5C' : '#E03C3C' }}
            >
              {trend >= 0 ? '+' : ''}{trend}
            </span>
          )}
          <span className="text-xs text-slate-500 font-medium">{trendLabel}</span>
        </div>
      )}

      {/* Optional Sparkline (decorative SVG) */}
      {sparkline && (
        <div className="absolute bottom-0 left-0 right-0 h-12 opacity-40 translate-y-2 group-hover:translate-y-0 transition-transform pointer-events-none" style={{ color: accentColor }}>
          {sparkline}
        </div>
      )}
    </div>
  );
};

/**
 * ComparatorRow — a single metric row in the profile comparator.
 * Renders "you vs senior" side-by-side with a delta indicator.
 */
export const ComparatorRow = ({ label, myValue, seniorValue, unit = '', inverse = false }) => {
  const diff = (seniorValue || 0) - (myValue || 0);
  const isAhead = inverse ? diff < 0 : diff <= 0;
  const myFrac = Math.min((myValue || 0) / Math.max(seniorValue || 1, 1), 1);
  const seniorFrac = 1;

  return (
    <div className="flex flex-col gap-1.5 py-3 border-b border-slate-200 last:border-0">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500 font-sans">{label}</span>
        <span
          className="text-xs font-data"
          style={{ color: isAhead ? '#1EAA5C' : '#4F46E5' }}
        >
          {diff > 0 && !isAhead && `+${diff}${unit} to close`}
          {diff <= 0 && '✓ You lead'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-4 items-center">
        <div className="flex flex-col gap-1">
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full animate-rating-bar"
              style={{
                width: `${myFrac * 100}%`,
                background: 'linear-gradient(90deg, #4A90D9, #9B5DEB)',
              }}
            />
          </div>
          <span className="font-data text-sm text-slate-900">{myValue ?? '—'}{unit}</span>
        </div>
        <div className="flex flex-col gap-1">
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: '100%', background: 'linear-gradient(90deg, #4F46E5, #7C3AED)' }}
            />
          </div>
          <span className="font-data text-sm text-indigo-600">{seniorValue ?? '—'}{unit}</span>
        </div>
      </div>
    </div>
  );
};

/**
 * EmptyState — invitation to act, not an apology.
 */
export const EmptyState = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
    {icon && <div className="text-5xl mb-4 opacity-40">{icon}</div>}
    <h3 className="font-display text-lg text-slate-900 mb-2">{title}</h3>
    <p className="text-slate-500 text-sm max-w-sm mb-6">{description}</p>
    {action}
  </div>
);

/**
 * PageHeader — consistent page-level title treatment.
 */
export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
    <div>
      <h1 className="font-display text-2xl text-slate-900 font-semibold">{title}</h1>
      {subtitle && <p className="text-slate-500 text-sm mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2">{actions}</div>}
  </div>
);

/**
 * LoadingSpinner
 */
export const LoadingSpinner = ({ size = 'md', color = '#4F46E5' }) => {
  const sizes = { sm: 'w-4 h-4 border', md: 'w-8 h-8 border-2', lg: 'w-12 h-12 border-2' };
  return (
    <div
      className={`${sizes[size]} border-t-transparent rounded-full animate-spin`}
      style={{ borderColor: `${color}40`, borderTopColor: 'transparent', borderWidth: 2 }}
      role="status"
      aria-label="Loading"
    >
      <div
        className={`${sizes[size]} border-t-transparent rounded-full absolute inset-0`}
        style={{ borderTopColor: color, borderColor: 'transparent', borderWidth: 2 }}
      />
    </div>
  );
};
