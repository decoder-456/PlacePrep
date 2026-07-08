import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '../components/ui';

function ContestCard({ contest }) {
  const date = new Date(contest.dateTs);
  const diffTime = date.getTime() - Date.now();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  const isToday = diffDays <= 0;
  const timeText = isToday 
    ? 'Starts Today' 
    : diffDays === 1 
      ? 'Tomorrow' 
      : `In ${diffDays} days`;

  const formattedDate = date.toLocaleString('en-US', { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric', 
    hour: 'numeric', 
    minute: '2-digit' 
  });

  const platformColor = contest.platform === 'LeetCode' 
    ? 'text-purple-500 bg-purple-50' 
    : 'text-blue-600 bg-blue-50';

  return (
    <div className="bg-white rounded-[32px] p-6 shadow-xl shadow-slate-200/40 border border-slate-100 relative overflow-hidden group hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-200/60 transition-all duration-300">
      <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 opacity-20 pointer-events-none transition-opacity duration-300 group-hover:opacity-40 ${contest.platform === 'LeetCode' ? 'bg-purple-400' : 'bg-blue-400'}`}></div>
      <div className="flex items-start gap-5 relative z-10">
        <div className={`w-14 h-14 rounded-[20px] flex items-center justify-center flex-shrink-0 text-3xl shadow-sm ${platformColor} group-hover:scale-110 transition-transform duration-300`}>
          {contest.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-4 mb-2">
            <h3 className="font-display font-bold text-slate-900 text-lg truncate group-hover:text-indigo-600 transition-colors" title={contest.title}>
              {contest.title}
            </h3>
            <span className={`text-[10px] font-bold px-3 py-1 rounded-full whitespace-nowrap shadow-sm ${isToday ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {timeText}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500 mb-6">
            <span className="font-bold text-slate-700">{contest.platform}</span>
            <span>•</span>
            <span>{formattedDate}</span>
            {contest.duration && (
              <>
                <span>•</span>
                <span>{contest.duration}</span>
              </>
            )}
          </div>
          <div className="flex justify-end">
            <a 
              href={contest.url} 
              target="_blank" 
              rel="noreferrer"
              className="px-6 py-2.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white text-[13px] font-bold rounded-xl transition-all duration-300 text-center inline-block shadow-sm hover:shadow-md hover:shadow-indigo-500/30"
            >
              {contest.actionText}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Contests() {
  const [filter, setFilter] = useState('All');

  const { data: contests, isLoading } = useQuery({
    queryKey: ['allUpcomingContestsV2'],
    queryFn: async () => {
      try {
        let allContests = [];
        
        // Fetch Codeforces Contests
        try {
          const res = await fetch('https://codeforces.com/api/contest.list?gym=false');
          const data = await res.json();
          if (data.status === 'OK') {
            const cfContests = data.result
              .filter((c) => c.phase === 'BEFORE')
              .map((c) => {
                return {
                  platform: 'Codeforces',
                  icon: '📊',
                  title: c.name,
                  actionText: 'Register Now',
                  url: `https://codeforces.com/contest/${c.id}`,
                  dateTs: c.startTimeSeconds * 1000,
                  duration: `${Math.floor(c.durationSeconds / 3600)}h ${(c.durationSeconds % 3600) / 60}m`
                };
              });
            allContests = [...allContests, ...cfContests];
          }
        } catch(e) {
          console.error('Failed to fetch Codeforces contests', e);
        }

        // Fetch Leetcode Contests
        try {
          const lcRes = await fetch('https://leetcode.com/graphql', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({query: '{ topTwoContests { title titleSlug startTime duration } }'})
          });
          const lcData = await lcRes.json();
          if (lcData?.data?.topTwoContests) {
            const lcContests = lcData.data.topTwoContests
              .filter(c => {
                const startTimeMs = c.startTime * 1000;
                const now = Date.now();
                const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
                return startTimeMs > now && startTimeMs < now + oneWeekMs;
              })
              .map(c => {
                return {
                  platform: 'LeetCode',
                  icon: '</>',
                  title: c.title,
                  actionText: 'Register Now',
                  url: `https://leetcode.com/contest/${c.titleSlug}`,
                  dateTs: c.startTime * 1000,
                  duration: '1h 30m' // LC contests are typically 1.5 hrs
                };
            });
            allContests = [...allContests, ...lcContests];
          }
        } catch(e) {
          console.error('Failed to fetch Leetcode contests', e);
        }

        return allContests.sort((a, b) => a.dateTs - b.dateTs);
      } catch (e) {
        return [];
      }
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const filteredContests = (contests || []).filter(c => filter === 'All' || c.platform === filter);

  return (
    <div className="max-w-[1000px] mx-auto animate-fade-in p-2 md:p-4">
      <PageHeader
        title="Upcoming Contests"
        subtitle="Track and register for upcoming competitive programming contests."
      />

      {/* Filters */}
      <div className="flex gap-3 mb-8">
        {['All', 'LeetCode', 'Codeforces'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-5 py-2.5 rounded-2xl text-[13px] font-bold transition-all duration-300 shadow-sm ${
              filter === f 
                ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-indigo-500/20 translate-y-[-2px]' 
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-slate-50 p-6 h-[160px] skeleton rounded-[32px] border border-slate-100" />
          ))}
        </div>
      ) : filteredContests.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredContests.map((contest, i) => (
            <ContestCard key={i} contest={contest} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-[32px] p-12 shadow-xl shadow-slate-200/40 border border-slate-100 text-center flex flex-col items-center justify-center animate-fade-in">
          <span className="text-5xl mb-6 opacity-50 filter drop-shadow-sm">🏆</span>
          <h3 className="font-display font-black text-slate-900 text-2xl mb-2 tracking-tight">No upcoming contests</h3>
          <p className="text-base text-slate-500 font-medium max-w-sm">There are no upcoming {filter !== 'All' ? filter : ''} contests at the moment. Check back later.</p>
        </div>
      )}
    </div>
  );
}
