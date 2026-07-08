import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import experienceApi from '../api/experienceApi';
import { useAuthStore } from '../store/authStore';
import { formatDate, formatRelative } from '../utils/formatDate';
import { useState } from 'react';
import toast from 'react-hot-toast';

const ROUND_TYPE_COLORS = {
  online: 'text-indigo-600 bg-indigo-50 border-indigo-200',
  coding: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/20',
  technical: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  hr: 'text-rose-400 bg-rose-400/10 border-rose-400/20',
  managerial: 'text-violet-400 bg-violet-400/10 border-violet-400/20',
};

const ExperienceDetail = () => {
  const { id } = useParams();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState('');

  const { data: experience, isLoading } = useQuery({
    queryKey: ['experience', id],
    queryFn: async () => {
      const res = await experienceApi.getById(id);
      return res.data.data;
    },
  });

  const commentMutation = useMutation({
    mutationFn: (text) => experienceApi.comment(id, text),
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['experience', id] });
      toast.success('Comment added!');
    },
    onError: () => toast.error('Failed to add comment'),
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="skeleton h-32 rounded-xl" />
        ))}
      </div>
    );
  }

  if (!experience) return <div className="text-center text-slate-500 py-20 font-mono">Experience not found</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in mb-10">
      {/* Header */}
      <div className="card p-6 md:p-8">
        <div className="flex items-start gap-4 flex-col sm:flex-row sm:items-center">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl font-display font-semibold text-void shadow-purple"
            style={{ background: 'linear-gradient(135deg, #4F46E5, #7C3AED)' }}
          >
            {experience.company?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1">
            <h1 className="text-3xl font-display font-semibold text-slate-900">{experience.company}</h1>
            <p className="text-slate-600 font-mono text-sm mt-1">{experience.role} · {experience.year}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {experience.packageOffered && (
                <span className="text-xs font-data px-2 py-0.5 rounded-md text-tier-green bg-tier-green/10 border border-tier-green/20">
                  ₹{experience.packageOffered} LPA
                </span>
              )}
              {experience.cgpaAtPlacement && (
                <span className="text-xs font-data px-2 py-0.5 rounded-md text-indigo-600 bg-indigo-50 border border-indigo-200">
                  CGPA: {experience.cgpaAtPlacement}
                </span>
              )}
              {experience.prepDuration && (
                <span className="text-xs font-mono px-2 py-0.5 rounded-md text-tier-blue bg-tier-blue/10 border border-tier-blue/20">
                  Prep: {experience.prepDuration}
                </span>
              )}
            </div>
          </div>
          <div className="text-left sm:text-right mt-4 sm:mt-0">
            <p className="text-xs font-mono text-slate-500">{formatDate(experience.createdAt)}</p>
            {!experience.isAnonymous && experience.author && (
              <p className="mt-1 font-medium text-slate-900 text-sm">{experience.author.name}</p>
            )}
          </div>
        </div>
      </div>

      {/* Description */}
      {experience.description && (
        <div className="card p-6 md:p-8">
          <h2 className="font-display text-xl font-semibold text-slate-900 mb-4">Experience Details</h2>
          <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{experience.description}</p>
        </div>
      )}

      {/* Rounds */}
      {experience.rounds?.length > 0 && (
        <div className="card p-6 md:p-8">
          <h2 className="font-display text-xl font-semibold text-slate-900 mb-6">Interview Rounds</h2>
          <div className="space-y-6">
            {experience.rounds.map((round, i) => (
              <div key={i} className="border-l-2 border-slate-200 pl-5 relative">
                <div className="absolute -left-[11px] top-0 w-5 h-5 rounded-full bg-slate-50 border-2 border-slate-200 flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-frost-dim" />
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-slate-900 font-display font-medium text-base">Round {i + 1}: {round.name}</span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border uppercase tracking-wide ${ROUND_TYPE_COLORS[round.type?.toLowerCase()] || 'text-slate-600 bg-slate-100 border-slate-200'}`}>
                    {round.type}
                  </span>
                </div>
                {round.questions?.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-mono text-slate-500 mb-2 uppercase tracking-wider">Questions asked</p>
                    <ul className="space-y-2">
                      {round.questions.map((q, qi) => (
                        <li key={qi} className="text-sm text-slate-600 flex items-start gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                          <span className="text-indigo-600 font-data shrink-0 mt-0.5">Q{qi + 1}.</span>
                          <span>{q}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {round.tips && (
                  <div className="mt-3 text-sm text-indigo-600-dim bg-indigo-600/5 border border-indigo-200 rounded-lg p-3">
                    <span className="font-mono text-xs uppercase tracking-wider mb-1 block">💡 Round Tip</span>
                    {round.tips}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* General Tips */}
      {experience.generalTips && (
        <div className="card p-6 md:p-8">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">General Tips & Advice</h2>
          <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">{experience.generalTips}</p>
        </div>
      )}

      {/* Resources used */}
      {experience.resourcesUsed?.length > 0 && (
        <div className="card p-6 md:p-8">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">Resources Used</h2>
          <div className="flex flex-wrap gap-2">
            {experience.resourcesUsed.map((r, i) => (
              <span key={i} className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600">
                {r}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Tags */}
      {experience.tags?.length > 0 && (
        <div className="flex flex-wrap gap-2 px-2">
          {experience.tags.map((tag) => (
            <span key={tag} className="text-xs font-mono text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full">
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Comments */}
      <div className="card p-6 md:p-8 mt-8">
        <h2 className="font-display text-lg font-semibold text-slate-900 mb-6">
          Comments ({experience.comments?.length || 0})
        </h2>

        {/* Add comment */}
        <div className="mb-8 flex gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-void font-display font-semibold text-sm shrink-0"
            style={{ background: 'linear-gradient(135deg, #4F46E5, #7C3AED)' }}
          >
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 flex gap-2">
            <input
              id="comment-input"
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add a comment..."
              className="input flex-1 py-2.5"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && commentText.trim()) {
                  commentMutation.mutate(commentText);
                }
              }}
            />
            <button
              id="comment-submit-btn"
              onClick={() => commentMutation.mutate(commentText)}
              disabled={!commentText.trim() || commentMutation.isPending}
              className="btn-primary py-2.5 px-6 disabled:opacity-50"
            >
              Post
            </button>
          </div>
        </div>

        {/* Comment list */}
        <div className="space-y-5">
          {experience.comments?.map((comment) => (
            <div key={comment._id} className="flex gap-3">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-void font-display font-semibold text-xs shrink-0"
                style={{ background: 'linear-gradient(135deg, #4A90D9, #9B5DEB)' }}
              >
                {comment.author?.name?.[0]?.toUpperCase() || '?'}
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-medium text-slate-900">{comment.author?.name || 'Anonymous'}</span>
                  <span className="text-[10px] font-mono text-slate-500">{formatRelative(comment.createdAt)}</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{comment.text}</p>
              </div>
            </div>
          ))}
          {!experience.comments?.length && (
            <p className="text-sm font-mono text-slate-500 text-center py-6">No comments yet. Be the first!</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExperienceDetail;
