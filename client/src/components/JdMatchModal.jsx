import React, { useState } from 'react';
import { compareJd } from '../api/resumeAgentApi';
import toast from 'react-hot-toast';

export default function JdMatchModal({ isOpen, onClose, resumeData }) {
  const [jd, setJd] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleCompare = async () => {
    if (!jd.trim()) {
      toast.error('Please enter a Job Description');
      return;
    }
    setLoading(true);
    try {
      const res = await compareJd(resumeData, jd);
      if (res.success) {
        setResult(res.data);
      } else {
        toast.error(res.message || 'Failed to compare');
      }
    } catch (err) {
      toast.error('Error comparing JD');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>JD Matcher</h2>
          <button onClick={onClose} style={closeBtnStyle}>✕</button>
        </div>
        
        <div style={contentStyle}>
          {!result ? (
            <>
              <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '10px' }}>
                Paste the Job Description below to see how well your current resume data matches.
              </p>
              <textarea
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                placeholder="Paste Job Description here..."
                style={textareaStyle}
              />
              <button onClick={handleCompare} disabled={loading} style={compareBtnStyle}>
                {loading ? 'Analyzing...' : 'Compare Resume vs JD'}
              </button>
            </>
          ) : (
            <div style={resultStyle}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0, fontSize: '16px' }}>Match Score: <span style={{ color: result.matchPercentage >= 75 ? '#10B981' : '#F59E0B' }}>{result.matchPercentage}%</span></h3>
                <span style={{ fontSize: '12px', fontWeight: 'bold', padding: '4px 8px', borderRadius: '4px', background: '#EEF2FF', color: '#4F46E5' }}>
                  Readiness: {result.interviewReadiness}
                </span>
              </div>
              
              <p style={{ fontSize: '14px', marginTop: '15px' }}>{result.summary}</p>
              
              {result.missingKeywords && result.missingKeywords.length > 0 && (
                <div style={{ marginTop: '15px' }}>
                  <h4 style={{ margin: '0 0 8px 0', fontSize: '14px' }}>Missing Keywords</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {result.missingKeywords.map(k => (
                      <span key={k} style={keywordStyle}>{k}</span>
                    ))}
                  </div>
                </div>
              )}

              {result.suggestions && result.suggestions.length > 0 && (
                <div style={{ marginTop: '15px' }}>
                  <h4 style={{ margin: '0 0 8px 0', fontSize: '14px' }}>Suggestions</h4>
                  <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: '#475569' }}>
                    {result.suggestions.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}

              <button onClick={() => setResult(null)} style={{ ...compareBtnStyle, marginTop: '20px', background: '#F8FAFC', color: '#475569', border: '1px solid #E2E8F0' }}>
                Try Another JD
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const overlayStyle = {
  position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.4)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
};
const modalStyle = {
  background: '#fff', width: '90%', maxWidth: '500px', borderRadius: '16px',
  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', display: 'flex', flexDirection: 'column',
  maxHeight: '90vh'
};
const headerStyle = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  padding: '16px 20px', borderBottom: '1px solid #E2E8F0'
};
const closeBtnStyle = {
  background: 'transparent', border: 'none', fontSize: '16px', cursor: 'pointer', color: '#94A3B8'
};
const contentStyle = {
  padding: '20px', overflowY: 'auto'
};
const textareaStyle = {
  width: '100%', height: '150px', padding: '12px', borderRadius: '8px',
  border: '1px solid #E2E8F0', fontSize: '13px', fontFamily: 'Inter', resize: 'vertical',
  marginBottom: '15px', boxSizing: 'border-box'
};
const compareBtnStyle = {
  width: '100%', padding: '10px', borderRadius: '8px', background: '#4F46E5',
  color: '#fff', border: 'none', fontSize: '14px', fontWeight: 600, cursor: 'pointer'
};
const resultStyle = {
  display: 'flex', flexDirection: 'column'
};
const keywordStyle = {
  fontSize: '11px', padding: '3px 8px', borderRadius: '6px',
  background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA'
};
