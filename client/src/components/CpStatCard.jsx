import { getPlatformColor, getPlatformLabel, formatProblems } from '../utils/cpNormalizer';

const trendIcon = (value, baseline) => {
  if (!baseline) return null;
  const isUp = value >= baseline;
  return (
    <span className={isUp ? 'text-emerald-400' : 'text-rose-400'}>
      {isUp ? '↑' : '↓'}
    </span>
  );
};

const CpStatCard = ({
  platform,
  label,
  value,
  subValue,
  subLabel,
  baseline,
  icon,
  variant = 'default',
}) => {
  const platformColor = platform ? getPlatformColor(platform) : '#6366f1';
  const platformLabel = platform ? getPlatformLabel(platform) : '';

  return (
    <div
      className="glass-card p-4 relative overflow-hidden group transition-all duration-300 hover:scale-[1.02] cursor-default"
      style={{ borderColor: `${platformColor}20` }}
    >
      {/* Background glow */}
      <div
        className="absolute inset-0 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none"
        style={{ background: `radial-gradient(ellipse at top left, ${platformColor}, transparent 70%)` }}
      />

      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {icon && <span className="text-lg">{icon}</span>}
            {platform && (
              <span className="text-xs font-medium" style={{ color: platformColor }}>
                {platformLabel}
              </span>
            )}
          </div>
          {baseline !== undefined && trendIcon(value, baseline)}
        </div>

        {/* Main value */}
        <div className="mb-1">
          <span className="text-2xl font-bold text-white font-mono">
            {typeof value === 'number' ? formatProblems(value) : (value || '—')}
          </span>
        </div>

        {/* Label */}
        <p className="text-xs text-gray-400 font-medium">{label}</p>

        {/* Sub value */}
        {(subValue !== undefined || subLabel) && (
          <div className="mt-2 pt-2 border-t border-white/5 flex items-center justify-between">
            <span className="text-xs text-gray-500">{subLabel}</span>
            <span className="text-xs font-mono text-gray-300">
              {typeof subValue === 'number' ? formatProblems(subValue) : (subValue || '—')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export const CpStatGrid = ({ stats }) => {
  if (!stats) return null;

  const cards = [
    {
      platform: 'leetcode',
      label: 'LC Problems Solved',
      value: stats.leetcode?.totalSolved,
      subLabel: 'Contest Rating',
      subValue: stats.leetcode?.contestRating,
      icon: '⚡',
    },
    {
      platform: 'codeforces',
      label: 'CF Rating',
      value: stats.codeforces?.rating,
      subLabel: 'Problems Solved',
      subValue: stats.codeforces?.problemsSolved,
      icon: '🏆',
    },
    {
      platform: 'codechef',
      label: 'CC Rating',
      value: stats.codechef?.currentRating,
      subLabel: 'Stars',
      subValue: `${'⭐'.repeat(Math.min(stats.codechef?.stars || 0, 7))}`,
      icon: '🍳',
    },
    {
      platform: 'github',
      label: 'Contributions',
      value: stats.github?.totalContributions,
      subLabel: 'Current Streak',
      subValue: `${stats.github?.currentStreak || 0} days`,
      icon: '🐙',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <CpStatCard key={card.platform} {...card} />
      ))}
    </div>
  );
};

export default CpStatCard;
