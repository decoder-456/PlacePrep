import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FaFilePdf, FaFileWord, FaEye, FaLock } from "react-icons/fa";
import profileApi from "../api/profileApi";
import cpApi from "../api/cpApi";
import experienceApi from "../api/experienceApi";
import { RatingLineChart, DifficultyBarChart } from "../components/RatingChart";
import ResumeViewerModal from "../components/ResumeViewerModal";

const formatFileSize = (bytes = 0) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const SeniorProfile = () => {
  const { id } = useParams();
  const [resumeOpen, setResumeOpen] = useState(false);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["senior", id],
    queryFn: async () => {
      const res = await profileApi.getSeniorById(id);
      return res.data.data;
    },
  });

  const { data: cpStats } = useQuery({
    queryKey: ["cp-stats", profile?.user?._id],
    queryFn: async () => {
      const res = await cpApi.getUserStats(profile.user._id);
      return res.data.data;
    },
    enabled: !!profile?.user?._id,
  });

  const { data: experiences } = useQuery({
    queryKey: ["experiences", "senior", profile?.user?._id],
    queryFn: async () => {
      const res = await experienceApi.getAll({ limit: 5 });
      return res.data.data.filter((e) => e.author?._id === profile?.user?._id);
    },
    enabled: !!profile?.user?._id,
  });

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="skeleton h-32 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center text-slate-500 py-20 font-mono">
        Profile not found
      </div>
    );
  }

  const user = profile.user || {};
  const hasPublicResume = Boolean(user.isResumePublic && user.resumeUrl);
  const hasPrivateResume = Boolean(user.hasResume && !user.isResumePublic);
  const isPdfResume =
    user.resumeFileType === "application/pdf" ||
    /\.pdf(\?|$)/i.test(user.resumeUrl || "") ||
    /\.pdf$/i.test(user.resumeOriginalName || "");

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in mb-10">
      {/* Hero */}
      <div className="card p-6 md:p-8">
        <div className="flex items-start gap-6 flex-col sm:flex-row">
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={user.name}
              className="w-24 h-24 rounded-2xl object-cover ring-2 ring-indigo-600/30"
            />
          ) : (
            <div
              className="w-24 h-24 rounded-2xl flex items-center justify-center text-void font-display font-bold text-3xl shadow-purple shrink-0"
              style={{
                background: "linear-gradient(135deg, #4F46E5, #7C3AED)",
              }}
            >
              {user.name?.[0]?.toUpperCase()}
            </div>
          )}
          <div className="flex-1">
            <div className="flex items-center gap-3 flex-wrap mb-1">
              <h1 className="text-3xl font-display font-semibold text-slate-900">
                {user.name}
              </h1>
              {profile.isMentoringOpen && (
                <span className="text-xs font-mono px-2 py-0.5 rounded-md text-tier-green bg-tier-green/10 border border-tier-green/20 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-tier-green rounded-full animate-pulse-slow" />
                  Mentoring
                </span>
              )}
            </div>
            <p className="text-indigo-600 font-display font-medium text-lg mt-1">
              {profile.company}
            </p>
            <p className="text-slate-600 font-mono text-sm">
              {profile.role} · {profile.joiningYear}
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              <span className="text-xs font-mono px-2 py-0.5 rounded-md text-tier-blue bg-tier-blue/10 border border-tier-blue/20">
                {profile.offerType?.toUpperCase()}
              </span>
              {profile.package && (
                <span className="text-xs font-data px-2 py-0.5 rounded-md text-tier-green bg-tier-green/10 border border-tier-green/20">
                  ₹{profile.package} LPA
                </span>
              )}
              {user.cgpa && (
                <span className="text-xs font-data px-2 py-0.5 rounded-md text-indigo-600 bg-indigo-50 border border-indigo-200">
                  CGPA: {user.cgpa}
                </span>
              )}
              {user.college && (
                <span className="text-xs font-mono px-2 py-0.5 rounded-md text-slate-600 bg-slate-50 border border-slate-200">
                  {user.college}
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-row sm:flex-col flex-wrap gap-3 shrink-0 w-full sm:w-auto mt-4 sm:mt-0">
            <Link
              to={`/chat/${user._id}`}
              id="message-senior-btn"
              className="btn-primary flex-1 sm:flex-none sm:w-auto text-center justify-center py-2.5"
            >
              Message
            </Link>
            <Link
              to={`/compare?senior=${profile._id}`}
              id="compare-senior-btn"
              className="btn-secondary flex-1 sm:flex-none sm:w-auto text-center justify-center py-2.5"
            >
              Compare
            </Link>
            {hasPublicResume && (
              <button
                type="button"
                id="view-resume-btn"
                onClick={() => setResumeOpen(true)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-colors"
              >
                <FaEye className="w-3.5 h-3.5" />
                <span>View Resume</span>
              </button>
            )}
          </div>
        </div>

        {/* Bio */}
        {profile.bio && (
          <p className="text-slate-600 text-sm mt-6 leading-relaxed border-t border-slate-200 pt-6">
            {profile.bio}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Skills, Resume & Links */}
        <div className="space-y-6">
          {profile.skills?.length > 0 && (
            <div className="card p-5">
              <h3 className="section-label mb-3 block">Skills</h3>
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="text-[11px] font-mono bg-slate-50 text-slate-600 border border-slate-200 px-2.5 py-1 rounded-md"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Public Resume Preview Card */}
          {hasPublicResume && (
            <button
              type="button"
              onClick={() => setResumeOpen(true)}
              className="card p-5 w-full text-left flex items-center gap-3 border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                {isPdfResume ? (
                  <FaFilePdf className="w-5 h-5 text-rose-500" />
                ) : (
                  <FaFileWord className="w-5 h-5 text-blue-500" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors">
                  Public Resume
                </p>
                <p className="text-[11px] font-mono text-slate-500 truncate">
                  {user.resumeOriginalName || "resume.pdf"}
                  {user.resumeFileSize
                    ? ` · ${formatFileSize(user.resumeFileSize)}`
                    : ""}
                </p>
              </div>
              <span className="ml-auto text-emerald-600 group-hover:translate-x-1 transition-transform">
                →
              </span>
            </button>
          )}

          {/* Private Resume Indicator */}
          {hasPrivateResume && (
            <div className="card p-5 flex items-center gap-3 bg-slate-50/70 border-dashed">
              <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <FaLock className="w-4 h-4 text-slate-400" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-700">
                  Resume is Private
                </p>
                <p className="text-[11px] text-slate-500">
                  This senior has not made their resume public yet.
                </p>
              </div>
            </div>
          )}

          {profile.linkedinUrl && (
            <a
              href={profile.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              id="linkedin-link"
              className="card p-5 flex items-center gap-3 hover:border-tier-blue hover:bg-tier-blue/5 transition-all group"
            >
              <span className="text-tier-blue text-xl group-hover:scale-110 transition-transform">
                💼
              </span>
              <span className="text-sm font-medium text-slate-900 group-hover:text-tier-blue transition-colors">
                LinkedIn Profile
              </span>
              <span className="ml-auto text-slate-500 group-hover:translate-x-1 transition-transform">
                →
              </span>
            </a>
          )}
        </div>

        {/* Right: CP Stats & Experiences */}
        <div className="lg:col-span-2 space-y-6">
          {cpStats ? (
            <>
              <div className="card p-5">
                <h3 className="section-label mb-4 block">LeetCode Stats</h3>
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-center">
                    <p className="text-2xl font-data font-semibold text-indigo-600">
                      {cpStats.leetcode?.totalSolved || 0}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1 uppercase tracking-wider">
                      Solved
                    </p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-center">
                    <p className="text-2xl font-data font-semibold text-slate-900">
                      {cpStats.leetcode?.contestRating || 0}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1 uppercase tracking-wider">
                      Rating
                    </p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-center">
                    <p className="text-2xl font-data font-semibold text-tier-green">
                      {cpStats.leetcode?.streak || 0}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1 uppercase tracking-wider">
                      Streak
                    </p>
                  </div>
                </div>
                <div className="h-32">
                  <DifficultyBarChart
                    easy={cpStats.leetcode?.easySolved}
                    medium={cpStats.leetcode?.mediumSolved}
                    hard={cpStats.leetcode?.hardSolved}
                  />
                </div>
              </div>

              <div className="card p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-label block">Codeforces History</h3>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded text-tier-blue bg-tier-blue/10 border border-tier-blue/20">
                    {cpStats.codeforces?.rank || "Unrated"}
                  </span>
                </div>
                <div className="h-40">
                  <RatingLineChart
                    data={cpStats.codeforces?.ratingHistory || []}
                    color="#4A90D9"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="card p-8 flex items-center justify-center border-dashed">
              <div className="text-center">
                <span className="text-2xl mb-2 block opacity-50">📊</span>
                <p className="text-slate-500 text-sm font-mono">
                  CP stats not synced for this user yet
                </p>
              </div>
            </div>
          )}

          {/* Their experiences */}
          {experiences?.length > 0 && (
            <div className="card p-5">
              <h3 className="section-label mb-4 block">Shared Experiences</h3>
              <div className="space-y-3">
                {experiences.map((exp) => (
                  <Link
                    key={exp._id}
                    to={`/experiences/${exp._id}`}
                    id={`senior-exp-${exp._id}`}
                    className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all group"
                  >
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center font-display font-semibold text-void shrink-0"
                      style={{
                        background: "linear-gradient(135deg, #4F46E5, #7C3AED)",
                      }}
                    >
                      {exp.company?.[0]}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900 group-hover:text-indigo-600 transition-colors">
                        {exp.company} — {exp.role}
                      </p>
                      <p className="text-xs font-mono text-slate-500 mt-0.5 mb-1.5">
                        {exp.year}
                      </p>
                      {exp.description && (
                        <p className="text-xs text-slate-500 whitespace-pre-wrap leading-relaxed mt-2">
                          {exp.description}
                        </p>
                      )}
                    </div>
                    <span className="text-slate-500 group-hover:translate-x-1 transition-transform">
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inline Resume Preview Modal */}
      {hasPublicResume && (
        <ResumeViewerModal
          isOpen={resumeOpen}
          onClose={() => setResumeOpen(false)}
          resume={{
            ownerName: user.name,
            resumeUrl: user.resumeUrl,
            resumeOriginalName: user.resumeOriginalName,
            resumeFileType: user.resumeFileType,
          }}
        />
      )}
    </div>
  );
};

export default SeniorProfile;
