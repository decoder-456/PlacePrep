import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { FaCheckCircle, FaArrowRight } from "react-icons/fa";
import { calculateProfileCompletion } from "../utils/profileCompletion";

export default function ProfileCompletionBar({ user, seniorProfile = null }) {
  const { percentage, completedCount, totalCount, missing } = useMemo(
    () => calculateProfileCompletion(user, seniorProfile),
    [user, seniorProfile],
  );

  const barColor =
    percentage === 100
      ? "from-emerald-500 to-teal-500"
      : percentage >= 60
        ? "from-indigo-500 to-violet-500"
        : "from-amber-500 to-orange-500";

  const badgeColor =
    percentage === 100
      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
      : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/25";

  return (
    <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            Profile Completion
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {completedCount} of {totalCount} milestones completed
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${badgeColor}`}
        >
          {percentage}%
        </span>
      </div>

      {/* Progress Track */}
      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-500`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Missing Milestones or Complete Banner */}
      {missing.length === 0 ? (
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400"></div>
      ) : (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            Complete next:
          </p>
          <div className="flex flex-wrap gap-2">
            {missing.slice(0, 4).map((item) => (
              <Link
                key={item.key}
                to={item.link}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <span>+ {item.label}</span>
                <FaArrowRight className="w-2.5 h-2.5 opacity-60" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
