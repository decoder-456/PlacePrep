import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { formatRelative } from '../utils/formatDate';
import toast from 'react-hot-toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import experienceApi from '../api/experienceApi';

const ExperienceCard = ({ experience, compact = false }) => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const upvoteMutation = useMutation({
    mutationFn: () => experienceApi.upvote(experience._id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['experiences'] });
    },
    onError: () => toast.error('Failed to upvote'),
  });

  const hasUpvoted = experience.upvotes?.some(
    (id) => (typeof id === 'string' ? id : id?._id) === user?._id
  );

  const roundTypeColors = {
    online: 'badge-brand',
    coding: 'badge-cyan',
    technical: 'badge-purple',
    hr: 'badge-emerald',
    managerial: 'badge-rose',
  };

  return (
    <div className="glass-card-hover p-5 animate-slide-up">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          {/* Company logo placeholder */}
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500/20 to-violet-500/20 border border-white/10 flex items-center justify-center text-lg font-bold text-brand-300 shrink-0">
            {experience.company?.[0]?.toUpperCase() || '?'}
          </div>
          <div>
            <h3 className="font-semibold text-white text-base leading-tight">{experience.company}</h3>
            <p className="text-sm text-gray-400">{experience.role} · {experience.year}</p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          {experience.packageOffered && (
            <span className="badge badge-emerald text-xs">₹{experience.packageOffered} LPA</span>
          )}
          {experience.isAnonymous && (
            <span className="badge badge-brand text-xs">Anonymous</span>
          )}
        </div>
      </div>

      {/* Round types */}
      {experience.rounds?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {experience.rounds.slice(0, 4).map((round, i) => (
            <span key={i} className={`badge text-xs ${roundTypeColors[round.type] || 'badge-brand'}`}>
              {round.name}
            </span>
          ))}
          {experience.rounds.length > 4 && (
            <span className="badge badge-brand text-xs">+{experience.rounds.length - 4}</span>
          )}
        </div>
      )}

      {/* Description */}
      {experience.description && !compact && (
        <p className="text-sm text-gray-400 whitespace-pre-wrap mb-3">{experience.description}</p>
      )}

      {/* General tips preview */}
      {experience.generalTips && !compact && (
        <p className="text-sm text-gray-400 line-clamp-2 mb-3">{experience.generalTips}</p>
      )}

      {/* Tags */}
      {experience.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-4">
          {experience.tags.slice(0, 5).map((tag) => (
            <span key={tag} className="text-xs text-gray-500 bg-white/5 px-2 py-0.5 rounded-full">
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-white/5">
        <div className="flex items-center gap-3 text-sm text-gray-500">
          {/* Author */}
          <span className="flex items-center gap-1">
            <span className="w-5 h-5 rounded-full bg-brand-500/30 flex items-center justify-center text-xs text-brand-300">
              {experience.isAnonymous ? '?' : experience.author?.name?.[0]?.toUpperCase() || '?'}
            </span>
            <span>{experience.isAnonymous ? 'Anonymous' : (experience.author?.name || 'Unknown')}</span>
          </span>
          <span>{formatRelative(experience.createdAt)}</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Views */}
          <span className="text-xs text-gray-600 flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            {experience.views || 0}
          </span>

          {/* Comments */}
          <span className="text-xs text-gray-500 flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            {experience.commentCount || experience.comments?.length || 0}
          </span>

          {/* Upvote */}
          <button
            id={`upvote-${experience._id}`}
            onClick={() => upvoteMutation.mutate()}
            disabled={upvoteMutation.isPending}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-all duration-200 ${
              hasUpvoted
                ? 'bg-brand-500/20 text-brand-300'
                : 'text-gray-500 hover:text-brand-400 hover:bg-brand-500/10'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill={hasUpvoted ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
            </svg>
            {experience.upvoteCount || experience.upvotes?.length || 0}
          </button>

          {/* View link */}
          <Link
            to={`/experiences/${experience._id}`}
            id={`view-exp-${experience._id}`}
            className="btn-ghost text-xs py-1 px-2"
          >
            Read →
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ExperienceCard;
