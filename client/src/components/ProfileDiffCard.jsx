const getColor = (gap, seniorValue) => {
  if (seniorValue === 0) return 'text-gray-400';
  const pct = gap / (seniorValue || 1);
  if (pct <= 0) return 'text-emerald-400'; // Ahead or equal
  if (pct <= 0.2) return 'text-indigo-600-400'; // Within 20%
  return 'text-rose-400'; // Far behind
};

const getBarWidth = (myVal, seniorVal) => {
  if (!seniorVal) return 100;
  return Math.min(100, Math.round((myVal / seniorVal) * 100));
};

const MetricRow = ({ label, myValue, seniorValue }) => {
  const gap = (seniorValue || 0) - (myValue || 0);
  const color = getColor(gap, seniorValue);
  const barWidth = getBarWidth(myValue || 0, seniorValue || 1);

  return (
    <div className="grid grid-cols-3 items-center gap-3 py-3 border-b border-white/5 last:border-0">
      <span className="text-sm text-gray-300 font-medium">{label}</span>
      <div className="col-span-2 flex items-center gap-3">
        <span className={`text-sm font-mono font-bold min-w-[60px] text-right ${color}`}>
          {myValue?.toLocaleString() || '0'}
        </span>
        <div className="flex-1 progress-bar">
          <div
            className={`progress-fill ${
              gap <= 0 ? 'bg-emerald-500' : gap / (seniorValue || 1) <= 0.2 ? 'bg-indigo-600-500' : 'bg-rose-500/70'
            }`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
        <span className="text-sm font-mono text-gray-400 min-w-[60px]">
          {seniorValue?.toLocaleString() || '0'}
        </span>
      </div>
    </div>
  );
};

const ProfileDiffCard = ({ diff }) => {
  if (!diff) return null;

  const { leetcode, codeforces, overall, senior } = diff;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Senior info banner */}
      <div className="glass-card p-4 flex items-center gap-3">
        {senior.avatar ? (
          <img src={senior.avatar} alt={senior.name} className="w-10 h-10 rounded-full object-cover border border-brand-500/30" />
        ) : (
          <div className="w-10 h-10 rounded-full bg-brand-gradient flex items-center justify-center text-white font-bold">
            {senior.name?.[0]?.toUpperCase()}
          </div>
        )}
        <div>
          <p className="font-semibold text-white">{senior.name}</p>
          <p className="text-sm text-brand-300">{senior.company} · {senior.role}</p>
        </div>
        {senior.package && (
          <span className="ml-auto badge badge-emerald">₹{senior.package} LPA</span>
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-gray-500 px-1">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Ahead of senior</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-600-500 inline-block" /> Within 20%</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500 inline-block" /> Needs work</span>
      </div>

      {/* LeetCode section */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-indigo-600-400 font-semibold">LeetCode</span>
        </div>
        <div className="grid grid-cols-3 text-xs text-gray-500 mb-1 gap-3">
          <span>Metric</span>
          <div className="col-span-2 flex justify-between">
            <span>Me</span><span></span><span>Senior</span>
          </div>
        </div>
        <MetricRow label="Total Solved" myValue={leetcode.mySolved} seniorValue={leetcode.seniorSolved} />
        <MetricRow label="Easy" myValue={leetcode.myEasy} seniorValue={leetcode.seniorEasy} />
        <MetricRow label="Medium" myValue={leetcode.myMedium} seniorValue={leetcode.seniorMedium} />
        <MetricRow label="Hard" myValue={leetcode.myHard} seniorValue={leetcode.seniorHard} />
        <MetricRow label="Contest Rating" myValue={leetcode.myRating} seniorValue={leetcode.seniorRating} />
        <MetricRow label="Contests" myValue={leetcode.myContests} seniorValue={leetcode.seniorContests} />
      </div>

      {/* Codeforces section */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-blue-400 font-semibold">Codeforces</span>
          <span className="text-xs text-gray-500">{codeforces.myRank} → {codeforces.seniorRank}</span>
        </div>
        <MetricRow label="Rating" myValue={codeforces.myRating} seniorValue={codeforces.seniorRating} />
        <MetricRow label="Problems Solved" myValue={codeforces.mySolved} seniorValue={codeforces.seniorSolved} />
        <MetricRow label="Contests" myValue={codeforces.myContests} seniorValue={codeforces.seniorContests} />
      </div>

      {/* Overall analysis */}
      <div className="glass-card p-5">
        <h3 className="font-semibold text-white mb-4">Overall Analysis</h3>
        <MetricRow label="Total Problems" myValue={overall.myTotal} seniorValue={overall.seniorTotal} />
        <MetricRow label="Total Contests" myValue={overall.myContests} seniorValue={overall.seniorContests} />
        <MetricRow label="Coding Streak" myValue={overall.myStreak} seniorValue={overall.seniorStreak} />

        {overall.areasToImprove?.length > 0 && (
          <div className="mt-4 p-3 bg-indigo-600-500/10 border border-indigo-600-500/20 rounded-xl">
            <p className="text-xs font-semibold text-indigo-600-400 mb-2">Areas to Improve</p>
            <ul className="space-y-1">
              {overall.areasToImprove.map((area, i) => (
                <li key={i} className="text-xs text-gray-300 flex items-center gap-2">
                  <span className="text-indigo-600-400">→</span>{area}
                </li>
              ))}
            </ul>
          </div>
        )}

        {overall.estimatedTimeToMatch && (
          <div className="mt-3 p-3 bg-brand-500/10 border border-brand-500/20 rounded-xl">
            <p className="text-xs font-semibold text-brand-300 mb-1">Estimated Time to Match</p>
            <p className="text-sm text-white">{overall.estimatedTimeToMatch}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfileDiffCard;
