import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import experienceApi from '../api/experienceApi';
import { useAuthStore } from '../store/authStore';
import { PageHeader, EmptyState } from '../components/ui';

const COMPANIES = ['Google', 'Amazon', 'Microsoft', 'Flipkart', 'Uber', 'Adobe', 'Goldman Sachs', 'DE Shaw', 'Sprinklr'];
const OFFER_TYPES = ['FTE', 'Intern', 'PPO'];

function ExperienceCard({ exp, onUpvote }) {
  const { user } = useAuthStore();
  const hasUpvoted = exp.upvotes?.includes(user?._id);

  return (
    <article className="card p-5 hover:border-slate-300 transition-all animate-slide-up">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-semibold text-void text-sm flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #4F46E5, #7C3AED)' }}
          >
            {exp.company?.[0]?.toUpperCase() || '?'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display font-semibold text-slate-900">{exp.company}</span>
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-md border"
                style={{
                  color: exp.offerType === 'fte' ? '#1EAA5C' : exp.offerType === 'intern' ? '#4A90D9' : '#9B5DEB',
                  borderColor: 'currentColor',
                  background: 'transparent',
                  opacity: 0.8,
                }}
              >
                {exp.offerType?.toUpperCase()}
              </span>
            </div>
            <p className="text-xs font-mono text-slate-500 mt-0.5">
              {exp.role} · {exp.year} · {exp.author?.name || 'Anonymous'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {exp.package && (
            <span className="text-sm font-data text-tier-green whitespace-nowrap">
              ₹{exp.package} LPA
            </span>
          )}
        </div>
      </div>

      {/* Tags */}
      {exp.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {exp.tags.map((tag) => (
            <span
              key={tag}
              className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-500"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Content */}
      {exp.description && (
        <p className="text-sm text-slate-600 leading-relaxed mb-4 whitespace-pre-wrap">
          {exp.description}
        </p>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-200">
        <button
          onClick={() => onUpvote(exp._id)}
          className={`flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg transition-all duration-150 ${
            hasUpvoted
              ? 'text-indigo-600 bg-indigo-50 border border-indigo-200'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
          }`}
          aria-label={hasUpvoted ? 'Remove upvote' : 'Upvote this experience'}
        >
          ↑ <span>{exp.upvotes?.length || 0}</span>
        </button>

        <Link
          to={`/experiences/${exp._id}`}
          className="text-xs font-mono text-indigo-600 hover:text-indigo-600-dim transition-colors"
        >
          Read full experience →
        </Link>
      </div>
    </article>
  );
}

function CreateExperienceModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    company: '', role: '', year: new Date().getFullYear(),
    offerType: 'fte', package: '', description: '', tags: '',
  });
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (data) => experienceApi.create({
      ...data,
      package: data.package ? Number(data.package) : undefined,
      tags: data.tags.split(',').map((t) => t.trim()).filter(Boolean),
    }),
    onSuccess: () => {
      toast.success('Experience shared!');
      qc.invalidateQueries(['experiences']);
      onCreated?.();
      onClose();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to share'),
  });

  return (
    <div className="fixed inset-0 bg-slate-50/80 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="card w-full max-w-xl p-6 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">Share your experience</h2>
          <button onClick={onClose} className="btn-ghost p-1 text-lg" aria-label="Close">✕</button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="section-label block mb-1.5" htmlFor="exp-company">Company</label>
              <input id="exp-company" className="input" placeholder="Google" value={form.company}
                onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))} />
            </div>
            <div>
              <label className="section-label block mb-1.5" htmlFor="exp-role">Role</label>
              <input id="exp-role" className="input" placeholder="SDE I" value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="section-label block mb-1.5" htmlFor="exp-year">Year</label>
              <input id="exp-year" className="input" type="number" value={form.year}
                onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))} />
            </div>
            <div>
              <label className="section-label block mb-1.5" htmlFor="exp-type">Type</label>
              <select id="exp-type" className="input" value={form.offerType}
                onChange={(e) => setForm((f) => ({ ...f, offerType: e.target.value }))}>
                <option value="fte">FTE</option>
                <option value="intern">Intern</option>
                <option value="ppo">PPO</option>
              </select>
            </div>
            <div>
              <label className="section-label block mb-1.5" htmlFor="exp-pkg">Package (LPA)</label>
              <input id="exp-pkg" className="input" type="number" placeholder="12" value={form.package}
                onChange={(e) => setForm((f) => ({ ...f, package: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="section-label block mb-1.5" htmlFor="exp-desc">Your experience</label>
            <textarea id="exp-desc" className="input min-h-[120px] resize-y" rows={5}
              placeholder="Describe the interview process, rounds, questions, tips..."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <div>
            <label className="section-label block mb-1.5" htmlFor="exp-tags">Tags (comma-separated)</label>
            <input id="exp-tags" className="input" placeholder="DSA, System Design, HR"
              value={form.tags} onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} />
          </div>
        </div>

        <div className="flex gap-3 mt-5">
          <button className="btn-secondary flex-1" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary flex-1"
            onClick={() => mutation.mutate(form)}
            disabled={mutation.isPending || !form.company || !form.description}
          >
            {mutation.isPending ? 'Sharing...' : 'Share experience'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Feed() {
  const [showModal, setShowModal] = useState(false);
  const [filters, setFilters] = useState({ company: '', offerType: '' });
  const qc = useQueryClient();
  const { user } = useAuthStore();

  const { data, isLoading } = useQuery({
    queryKey: ['experiences', filters],
    queryFn: () =>
      experienceApi.getAll({
        company: filters.company || undefined,
        offerType: filters.offerType || undefined,
        limit: 20,
      }).then((r) => r.data.data),
  });

  const upvoteMutation = useMutation({
    mutationFn: (id) => experienceApi.upvote(id),
    onSuccess: () => qc.invalidateQueries(['experiences']),
    onError: () => toast.error('Could not upvote. Try again.'),
  });

  const experiences = data || [];

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      <PageHeader
        title="Senior Experiences"
        subtitle="Real interview rounds, real questions. No coaching sales pitches."
        actions={
          user?.role === 'senior' && (
            <button className="btn-primary" onClick={() => setShowModal(true)} id="share-experience-btn">
              + Share your experience
            </button>
          )
        }
      />

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <select
          id="filter-company"
          className="input w-auto flex-shrink-0"
          value={filters.company}
          onChange={(e) => setFilters((f) => ({ ...f, company: e.target.value }))}
        >
          <option value="">All companies</option>
          {COMPANIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          id="filter-type"
          className="input w-auto flex-shrink-0"
          value={filters.offerType}
          onChange={(e) => setFilters((f) => ({ ...f, offerType: e.target.value }))}
        >
          <option value="">All types</option>
          {OFFER_TYPES.map((t) => <option key={t} value={t.toLowerCase()}>{t}</option>)}
        </select>
        {(filters.company || filters.offerType) && (
          <button
            className="btn-ghost text-xs text-slate-500"
            onClick={() => setFilters({ company: '', offerType: '' })}
          >
            Clear filters
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-40 skeleton rounded-2xl" />)}
        </div>
      ) : experiences.length === 0 ? (
        <EmptyState
          icon="📖"
          title="No experiences yet"
          description="Be the first to share your placement journey. Your story might be exactly what a junior needs to hear."
          action={
            user?.role === 'senior' && (
              <button className="btn-primary" onClick={() => setShowModal(true)}>
                Share the first experience →
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {experiences.map((exp, i) => (
            <ExperienceCard
              key={exp._id}
              exp={exp}
              onUpvote={(id) => upvoteMutation.mutate(id)}
            />
          ))}
        </div>
      )}

      {showModal && (
        <CreateExperienceModal onClose={() => setShowModal(false)} onCreated={() => qc.invalidateQueries(['experiences'])} />
      )}
    </div>
  );
}
