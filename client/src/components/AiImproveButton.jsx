import React, { useState } from 'react';
import { improveText } from '../api/resumeAgentApi';
import toast from 'react-hot-toast';

const SparkleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L13.5 9.5L21 11L13.5 12.5L12 20L10.5 12.5L3 11L10.5 9.5L12 2Z" />
  </svg>
);

export default function AiImproveButton({ text, section, targetCompany, onImprove }) {
  const [loading, setLoading] = useState(false);

  const handleImprove = async () => {
    if (!text || text.trim() === '') {
      toast.error('Please enter some text to improve');
      return;
    }
    setLoading(true);
    try {
      const res = await improveText(text, section, targetCompany);
      if (res.success) {
        onImprove(res.data);
        toast.success('Text improved!');
      } else {
        toast.error(res.message || 'Failed to improve text');
      }
    } catch (err) {
      toast.error('Error improving text');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleImprove}
      disabled={loading}
      title="Improve with AI"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '4px',
        padding: '6px 10px', borderRadius: '8px',
        background: 'linear-gradient(135deg, #4F46E5, #7C3AED)',
        color: '#fff', border: 'none', cursor: 'pointer',
        fontSize: '11px', fontWeight: 'bold', flexShrink: 0
      }}
    >
      {loading ? '...' : <SparkleIcon />}
    </button>
  );
}
