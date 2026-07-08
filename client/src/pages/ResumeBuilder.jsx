import React, { useState, useRef, useCallback } from 'react';
import { FaUser, FaPhone, FaEnvelope, FaLinkedin, FaGithub } from 'react-icons/fa';
import { SiLeetcode, SiCodeforces } from 'react-icons/si';
import { buildResume, improveText, compareJd } from '../api/resumeAgentApi';
import toast from 'react-hot-toast';
import profileApi from '../api/profileApi';
import { useAuthStore } from '../store/authStore';
import AiImproveButton from '../components/AiImproveButton';
import JdMatchModal from '../components/JdMatchModal';


// ─── Icons ────────────────────────────────────────────────────────────────────
const SparkleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L13.5 9.5L21 11L13.5 12.5L12 20L10.5 12.5L3 11L10.5 9.5L12 2Z" />
  </svg>
);
const DownloadIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
);
const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
  </svg>
);
const PlusIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);
const TrashIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
  </svg>
);

// ─── ATS Score Ring ───────────────────────────────────────────────────────────
function ScoreRing({ score, size = 120 }) {
  const r = (size - 16) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 80 ? '#10B981' : score >= 65 ? '#F59E0B' : '#EF4444';
  const label = score >= 80 ? 'Excellent' : score >= 65 ? 'Good' : 'Needs Work';

  return (
    <div className="rb-score-ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F1F5F9" strokeWidth="10" />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 1s ease' }}
        />
      </svg>
      <div className="rb-score-ring-inner">
        <span className="rb-score-num" style={{ color }}>{score}</span>
        <span className="rb-score-label" style={{ color }}>{label}</span>
      </div>
    </div>
  );
}

// ─── Step Log Item ────────────────────────────────────────────────────────────
function StepItem({ step, isLatest }) {
  const nodeColors = {
    fill_template: '#4F46E5',
    score_ats: '#0EA5E9',
    optimize_latex: '#F59E0B',
  };
  const color = nodeColors[step.node] || '#6366F1';
  return (
    <div className={`rb-step-item ${isLatest ? 'rb-step-item--latest' : ''}`}>
      <div className="rb-step-dot" style={{ background: color }} />
      <p className="rb-step-text">{step.message}</p>
    </div>
  );
}

// ─── Dynamic List Field ───────────────────────────────────────────────────────
function DynamicList({ label, items, onChange, placeholder }) {
  const add = () => onChange([...items, '']);
  const update = (i, val) => { const n = [...items]; n[i] = val; onChange(n); };
  const remove = (i) => onChange(items.filter((_, idx) => idx !== i));
  return (
    <div className="rb-dynamic-list">
      <div className="rb-field-label">{label}</div>
      {items.map((item, i) => (
        <div key={i} className="rb-dynamic-row">
          <input
            className="rb-input rb-input--grow"
            value={item}
            onChange={e => update(i, e.target.value)}
            placeholder={placeholder}
          />
          <button type="button" className="rb-icon-btn rb-icon-btn--danger" onClick={() => remove(i)}>
            <TrashIcon />
          </button>
        </div>
      ))}
      <button type="button" className="rb-add-btn" onClick={add}>
        <PlusIcon /> Add {label}
      </button>
    </div>
  );
}

// ─── Form sections ────────────────────────────────────────────────────────────
const InputWithIcon = ({ icon: Icon, label, value, onChange, placeholder }) => (
  <div>
    <label className="rb-field-label">{label}</label>
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: '12px', display: 'flex', alignItems: 'center', pointerEvents: 'none', color: '#94A3B8' }}>
        <Icon size={16} />
      </div>
      <input 
        className="rb-input" 
        style={{ paddingLeft: '38px', width: '100%', boxSizing: 'border-box' }} 
        value={value || ''} 
        onChange={onChange} 
        placeholder={placeholder} 
      />
    </div>
  </div>
);

function PersonalSection({ data, onChange }) {
  const set = (k, v) => onChange({ ...data, [k]: v });

  return (
    <div className="rb-form-section">
      <h3 className="rb-section-title">Personal Info</h3>
      <div className="rb-grid-2">
        <InputWithIcon icon={FaUser} label="Full Name" value={data.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Priya Sharma" />
        <InputWithIcon icon={FaPhone} label="Phone" value={data.phone} onChange={e => set('phone', e.target.value)} placeholder="e.g. 9876543210" />
        <InputWithIcon icon={FaEnvelope} label="Email" value={data.email} onChange={e => set('email', e.target.value)} placeholder="priya@gmail.com" />
        <InputWithIcon icon={FaLinkedin} label="LinkedIn URL" value={data.linkedin} onChange={e => set('linkedin', e.target.value)} placeholder="linkedin.com/in/priya" />
        <InputWithIcon icon={FaGithub} label="GitHub URL" value={data.github} onChange={e => set('github', e.target.value)} placeholder="github.com/priya" />
        <InputWithIcon icon={SiLeetcode} label="LeetCode URL" value={data.leetcode} onChange={e => set('leetcode', e.target.value)} placeholder="leetcode.com/priya" />
        <InputWithIcon icon={SiCodeforces} label="Codeforces URL" value={data.codeforces} onChange={e => set('codeforces', e.target.value)} placeholder="codeforces.com/profile/priya" />
      </div>
    </div>
  );
}

function EducationSection({ data, onChange }) {
  const add = () => onChange([...data, { institution: '', location: '', degree: '', duration: '', cgpa: '' }]);
  const update = (i, k, v) => { const n = [...data]; n[i] = { ...n[i], [k]: v }; onChange(n); };
  const remove = (i) => onChange(data.filter((_, idx) => idx !== i));
  return (
    <div className="rb-form-section">
      <div className="rb-section-header">
        <h3 className="rb-section-title">Education</h3>
        <button type="button" className="rb-add-btn-sm" onClick={add}><PlusIcon /> Add</button>
      </div>
      {data.map((edu, i) => (
        <div key={i} className="rb-card-entry">
          <div className="rb-entry-header">
            <span className="rb-entry-num">#{i + 1}</span>
            <button type="button" className="rb-icon-btn rb-icon-btn--danger" onClick={() => remove(i)}><TrashIcon /></button>
          </div>
          <div className="rb-grid-2">
            <div><label className="rb-field-label">Institution</label><input className="rb-input" value={edu.institution} onChange={e => update(i, 'institution', e.target.value)} placeholder="NIT Jamshedpur" /></div>
            <div><label className="rb-field-label">Location</label><input className="rb-input" value={edu.location} onChange={e => update(i, 'location', e.target.value)} placeholder="Jharkhand, India" /></div>
            <div><label className="rb-field-label">Degree / Program</label><input className="rb-input" value={edu.degree} onChange={e => update(i, 'degree', e.target.value)} placeholder="B.Tech in CSE | CGPA: 8.74" /></div>
            <div><label className="rb-field-label">Duration</label><input className="rb-input" value={edu.duration} onChange={e => update(i, 'duration', e.target.value)} placeholder="July 2020 – July 2024" /></div>
          </div>
        </div>
      ))}
      {data.length === 0 && <p className="rb-empty-hint">Click "Add" to add your education.</p>}
    </div>
  );
}

function ExperienceSection({ data, onChange, targetCompany, saveToHistory }) {
  const add = () => onChange([...data, { company: '', role: '', duration: '', location: '', bullets: [''] }]);
  const update = (i, k, v) => { const n = [...data]; n[i] = { ...n[i], [k]: v }; onChange(n); };
  const updateBullet = (i, j, v) => { const n = [...data]; n[i].bullets[j] = v; onChange(n); };
  const addBullet = (i) => { const n = [...data]; n[i].bullets.push(''); onChange(n); };
  const removeBullet = (i, j) => { const n = [...data]; n[i].bullets = n[i].bullets.filter((_, k) => k !== j); onChange(n); };
  const remove = (i) => onChange(data.filter((_, idx) => idx !== i));
  return (
    <div className="rb-form-section">
      <div className="rb-section-header">
        <h3 className="rb-section-title">Experience</h3>
        <button type="button" className="rb-add-btn-sm" onClick={add}><PlusIcon /> Add</button>
      </div>
      {data.map((exp, i) => (
        <div key={i} className="rb-card-entry">
          <div className="rb-entry-header">
            <span className="rb-entry-num">#{i + 1}</span>
            <button type="button" className="rb-icon-btn rb-icon-btn--danger" onClick={() => remove(i)}><TrashIcon /></button>
          </div>
          <div className="rb-grid-2">
            <div><label className="rb-field-label">Company</label><input className="rb-input" value={exp.company} onChange={e => update(i, 'company', e.target.value)} placeholder="Google" /></div>
            <div><label className="rb-field-label">Role / Title</label><input className="rb-input" value={exp.role} onChange={e => update(i, 'role', e.target.value)} placeholder="SWE Intern" /></div>
            <div><label className="rb-field-label">Duration</label><input className="rb-input" value={exp.duration} onChange={e => update(i, 'duration', e.target.value)} placeholder="May 2023 – Aug 2023" /></div>
            <div><label className="rb-field-label">Location</label><input className="rb-input" value={exp.location} onChange={e => update(i, 'location', e.target.value)} placeholder="Bangalore, India" /></div>
          </div>
          <div className="rb-bullets-wrap">
            <label className="rb-field-label">Bullet Points</label>
            {exp.bullets.map((b, j) => (
              <div key={j} className="rb-dynamic-row">
                <input className="rb-input rb-input--grow" value={b} onChange={e => updateBullet(i, j, e.target.value)} placeholder="Developed X that improved Y by Z%" />
                <AiImproveButton text={b} section="experience" targetCompany={targetCompany} onImprove={newText => { saveToHistory(); updateBullet(i, j, newText); }} />
                <button type="button" className="rb-icon-btn rb-icon-btn--danger" onClick={() => removeBullet(i, j)}><TrashIcon /></button>
              </div>
            ))}
            <button type="button" className="rb-add-btn" onClick={() => addBullet(i)}><PlusIcon /> Add Bullet</button>
          </div>
        </div>
      ))}
      {data.length === 0 && <p className="rb-empty-hint">Optional — skip if fresher.</p>}
    </div>
  );
}

function ProjectsSection({ data, onChange, targetCompany, saveToHistory }) {
  const add = () => onChange([...data, { name: '', techStack: '', link: '', duration: '', bullets: [''] }]);
  const update = (i, k, v) => { const n = [...data]; n[i] = { ...n[i], [k]: v }; onChange(n); };
  const updateBullet = (i, j, v) => { const n = [...data]; n[i].bullets[j] = v; onChange(n); };
  const addBullet = (i) => { const n = [...data]; n[i].bullets.push(''); onChange(n); };
  const removeBullet = (i, j) => { const n = [...data]; n[i].bullets = n[i].bullets.filter((_, k) => k !== j); onChange(n); };
  const remove = (i) => onChange(data.filter((_, idx) => idx !== i));
  return (
    <div className="rb-form-section">
      <div className="rb-section-header">
        <h3 className="rb-section-title">Projects</h3>
        <button type="button" className="rb-add-btn-sm" onClick={add}><PlusIcon /> Add</button>
      </div>
      {data.map((proj, i) => (
        <div key={i} className="rb-card-entry">
          <div className="rb-entry-header">
            <span className="rb-entry-num">#{i + 1}</span>
            <button type="button" className="rb-icon-btn rb-icon-btn--danger" onClick={() => remove(i)}><TrashIcon /></button>
          </div>
          <div className="rb-grid-2">
            <div><label className="rb-field-label">Project Name</label><input className="rb-input" value={proj.name} onChange={e => update(i, 'name', e.target.value)} placeholder="PlaceHub" /></div>
            <div><label className="rb-field-label">Tech Stack</label><input className="rb-input" value={proj.techStack} onChange={e => update(i, 'techStack', e.target.value)} placeholder="React, Node.js, MongoDB" /></div>
            <div><label className="rb-field-label">Live Link (optional)</label><input className="rb-input" value={proj.link} onChange={e => update(i, 'link', e.target.value)} placeholder="https://..." /></div>
            <div><label className="rb-field-label">Duration</label><input className="rb-input" value={proj.duration} onChange={e => update(i, 'duration', e.target.value)} placeholder="Jan 2024 – Present" /></div>
          </div>
          <div className="rb-bullets-wrap">
            <label className="rb-field-label">Bullet Points</label>
            {proj.bullets.map((b, j) => (
              <div key={j} className="rb-dynamic-row">
                <input className="rb-input rb-input--grow" value={b} onChange={e => updateBullet(i, j, e.target.value)} placeholder="Built X using Y, resulting in Z" />
                <AiImproveButton text={b} section="project" targetCompany={targetCompany} onImprove={newText => { saveToHistory(); updateBullet(i, j, newText); }} />
                <button type="button" className="rb-icon-btn rb-icon-btn--danger" onClick={() => removeBullet(i, j)}><TrashIcon /></button>
              </div>
            ))}
            <button type="button" className="rb-add-btn" onClick={() => addBullet(i)}><PlusIcon /> Add Bullet</button>
          </div>
        </div>
      ))}
      {data.length === 0 && <p className="rb-empty-hint">Add at least 2-3 projects.</p>}
    </div>
  );
}

function SkillsSection({ data, onChange }) {
  const set = (k, v) => onChange({ ...data, [k]: v });
  return (
    <div className="rb-form-section">
      <h3 className="rb-section-title">Skills</h3>
      <div className="rb-grid-1">
        <div><label className="rb-field-label">Languages</label><input className="rb-input" value={data.languages || ''} onChange={e => set('languages', e.target.value)} placeholder="C++, Python, JavaScript, Java" /></div>
        <div><label className="rb-field-label">Frameworks / Libraries</label><input className="rb-input" value={data.frameworks || ''} onChange={e => set('frameworks', e.target.value)} placeholder="React, Node.js, Express, Django" /></div>
        <div><label className="rb-field-label">Tools & Platforms</label><input className="rb-input" value={data.tools || ''} onChange={e => set('tools', e.target.value)} placeholder="Git, Docker, AWS, MongoDB" /></div>
        <div><label className="rb-field-label">CS Fundamentals</label><input className="rb-input" value={data.cs || ''} onChange={e => set('cs', e.target.value)} placeholder="DSA, OOPS, OS, DBMS, Computer Networks" /></div>
      </div>
    </div>
  );
}

function AchievementsSection({ data, onChange }) {
  return (
    <div className="rb-form-section">
      <h3 className="rb-section-title">Achievements</h3>
      <DynamicList
        label="Achievement"
        items={data}
        onChange={onChange}
        placeholder="e.g. Rank 657 in Google Code Jam to I/O 2022 among 5000+ participants"
      />
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
const STEPS = ['Personal', 'Education', 'Experience', 'Projects', 'Skills', 'Achievements'];

export default function ResumeBuilder() {
  const { setUser } = useAuthStore();
  const [activeStep, setActiveStep] = useState(0);
  const [targetCompany, setTargetCompany] = useState('');
  const [templateId, setTemplateId] = useState('classic');
  const [jdModalOpen, setJdModalOpen] = useState(false);
  const [history, setHistory] = useState([]);

  // Form data
  const [personal, setPersonal] = useState({ name: '', phone: '', email: '', linkedin: '', github: '', leetcode: '', codeforces: '' });
  const [education, setEducation] = useState([]);
  const [experience, setExperience] = useState([]);
  const [projects, setProjects] = useState([]);
  const [skills, setSkills] = useState({ languages: '', frameworks: '', tools: '', cs: '' });
  const [achievements, setAchievements] = useState([]);

  const saveToHistory = () => {
    const currentState = { personal, education, experience, projects, skills, achievements };
    setHistory(prev => [...prev.slice(-19), JSON.parse(JSON.stringify(currentState))]);
  };

  const undo = () => {
    if (history.length > 0) {
      const prev = history[history.length - 1];
      setPersonal(prev.personal);
      setEducation(prev.education);
      setExperience(prev.experience);
      setProjects(prev.projects);
      setSkills(prev.skills);
      setAchievements(prev.achievements);
      setHistory(h => h.slice(0, -1));
      toast.success('Undid last modification');
    }
  };

  // Agent state
  const [isRunning, setIsRunning] = useState(false);
  const [agentLog, setAgentLog] = useState([]);
  const [latexHistory, setLatexHistory] = useState([]); // [{latex, iteration}]
  const [scoreHistory, setScoreHistory] = useState([]); // [{score, ...}]
  const [finalLatex, setFinalLatex] = useState('');
  const [finalScore, setFinalScore] = useState(null);
  const [isDone, setIsDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const logEndRef = useRef(null);

  const scrollLog = () => logEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  const addLog = useCallback((step) => {
    setAgentLog(prev => [...prev, step]);
    setTimeout(scrollLog, 50);
  }, []);

  const handleBuild = async () => {
    if (!personal.name || !personal.email) {
      toast.error('Please fill in at least your name and email');
      return;
    }
    if (projects.length === 0) {
      toast.error('Add at least one project');
      return;
    }

    const userData = { personal, education, experience, projects, skills, achievements };

    setIsRunning(true);
    setIsDone(false);
    setAgentLog([]);
    setLatexHistory([]);
    setScoreHistory([]);
    setFinalLatex('');
    setFinalScore(null);

    try {
      await buildResume(userData, targetCompany, templateId, {
        onStep: (data) => addLog(data),
        onLatex: (data) => setLatexHistory(prev => [...prev, data]),
        onScore: (data) => {
          setScoreHistory(prev => [...prev, data]);
          addLog({ node: 'score_ats', message: `✓ ATS Score: ${data.score}/100 (iteration ${data.iteration + 1})` });
        },
        onDone: (data) => {
          setFinalLatex(data.latex);
          setFinalScore(data.score);
          setIsDone(true);
          addLog({ node: 'fill_template', message: `🎉 Done! Final ATS Score: ${data.score}/100 after ${data.totalIterations + 1} iteration(s)` });
        },
        onError: (data) => {
          toast.error(data.message || 'Agent failed');
          addLog({ node: 'fill_template', message: `✗ Error: ${data.message}` });
        },
      });
    } catch (err) {
      toast.error('Failed to connect to agent');
    } finally {
      setIsRunning(false);
    }
  };

  const handleDownload = () => {
    if (!finalLatex) return;
    const blob = new Blob([finalLatex], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${personal.name.replace(/\s+/g, '_') || 'resume'}.tex`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    const dataStr = JSON.stringify(currentResumeData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${personal.name.replace(/\s+/g, '_') || 'resume'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDocx = async () => {
    try {
      const { accessToken } = useAuthStore.getState();
      const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';
      const res = await fetch(`${API_BASE}/resume/agent/export-docx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ userData: currentResumeData })
      });
      if (!res.ok) throw new Error('Failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${personal.name.replace(/\s+/g, '_') || 'resume'}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Failed to export DOCX');
    }
  };

  const handleCopy = () => {
    if (!finalLatex) return;
    navigator.clipboard.writeText(finalLatex).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };



  const latestScore = scoreHistory[scoreHistory.length - 1];
  const currentLatex = latexHistory[latexHistory.length - 1];

  const renderStep = () => {
    switch (activeStep) {
      case 0: return <PersonalSection data={personal} onChange={setPersonal} />;
      case 1: return <EducationSection data={education} onChange={setEducation} />;
      case 2: return <ExperienceSection data={experience} onChange={setExperience} targetCompany={targetCompany} saveToHistory={saveToHistory} />;
      case 3: return <ProjectsSection data={projects} onChange={setProjects} targetCompany={targetCompany} saveToHistory={saveToHistory} />;
      case 4: return <SkillsSection data={skills} onChange={setSkills} />;
      case 5: return <AchievementsSection data={achievements} onChange={setAchievements} />;
      default: return null;
    }
  };

  const currentResumeData = { personal, education, experience, projects, skills, achievements };



  return (
    <>
      <style>{styles}</style>
      <div className="rb-wrap">

        {/* ── Left: Form ── */}
        <div className="rb-left">
          {/* Header */}
          <div className="rb-left-header">
            <div className="rb-left-title-row">
              <span className="rb-sparkle"><SparkleIcon /></span>
              <h1 className="rb-title">AI Resume Builder</h1>
              {history.length > 0 && (
                <button 
                  onClick={undo}
                  className="rb-btn-secondary"
                  style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: '11px' }}
                  title="Undo last AI modification"
                >
                  ↩ Undo ({history.length})
                </button>
              )}
            </div>
            <p className="rb-subtitle">Fill in your details → Agent generates a LaTeX resume → ATS scored & optimized</p>

            <div className="rb-target-row">
              <label className="rb-field-label">Target Company</label>
              <input
                className="rb-input"
                value={targetCompany}
                onChange={e => setTargetCompany(e.target.value)}
                placeholder="e.g. Google, Amazon, Microsoft..."
              />
              <label className="rb-field-label" style={{ marginTop: '10px' }}>Template</label>
              <select className="rb-input" value={templateId} onChange={e => setTemplateId(e.target.value)}>
                <option value="classic">Classic (Jake Gutierrez)</option>
                <option value="modern">Modern</option>
                <option value="ats">ATS Optimized</option>
              </select>
              <button 
                type="button"
                className="rb-btn-secondary" 
                style={{ marginTop: '10px', width: '100%', justifyContent: 'center' }}
                onClick={() => setJdModalOpen(true)}
              >
                Match Job Description
              </button>
            </div>
          </div>

          {/* Step tabs */}
          <div className="rb-tabs">
            {STEPS.map((step, i) => (
              <button
                key={step}
                className={`rb-tab ${activeStep === i ? 'rb-tab--active' : ''}`}
                onClick={() => setActiveStep(i)}
              >
                <span className="rb-tab-num">{i + 1}</span>
                {step}
              </button>
            ))}
          </div>

          {/* Form body */}
          <div className="rb-form-body">
            {renderStep()}

            {/* Nav buttons */}
            <div className="rb-nav-btns">
              {activeStep > 0 && (
                <button className="rb-btn-secondary" onClick={() => setActiveStep(p => p - 1)}>← Back</button>
              )}
              {activeStep < STEPS.length - 1 ? (
                <button className="rb-btn-primary" onClick={() => setActiveStep(p => p + 1)} style={{ marginLeft: 'auto' }}>
                  Next →
                </button>
              ) : (
                <button
                  className="rb-btn-build"
                  onClick={handleBuild}
                  disabled={isRunning}
                  style={{ marginLeft: 'auto' }}
                >
                  {isRunning ? (
                    <><span className="rb-spinner" /> Building...</>
                  ) : (
                    <><SparkleIcon /> Build Resume with AI</>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── Right: Agent Output ── */}
        <div className="rb-right">
          {/* Agent Log */}
          <div className="rb-panel">
            <div className="rb-panel-header">
              <span className="rb-sparkle"><SparkleIcon /></span>
              <h2 className="rb-panel-title">Agent Progress</h2>
              {isRunning && <span className="rb-live-badge"><span className="rb-live-dot" />Live</span>}
            </div>
            <div className="rb-log-scroll">
              {agentLog.length === 0 ? (
                <div className="rb-log-empty">
                  <p>Agent steps will appear here once you click <strong>Build Resume with AI</strong>.</p>
                </div>
              ) : (
                agentLog.map((step, i) => (
                  <StepItem key={i} step={step} isLatest={i === agentLog.length - 1 && isRunning} />
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>

          {/* ATS Score */}
          {latestScore && (
            <div className="rb-panel rb-panel--score">
              <div className="rb-panel-header">
                <h2 className="rb-panel-title">ATS Score — Iteration {latestScore.iteration + 1}</h2>
              </div>
              <div className="rb-score-content">
                <ScoreRing score={latestScore.score} size={130} />
                <div className="rb-score-details">
                  {/* Breakdown bars */}
                  {latestScore.breakdown && Object.entries(latestScore.breakdown).map(([key, val]) => (
                    <div key={key} className="rb-bar-row">
                      <span className="rb-bar-label">{key}</span>
                      <div className="rb-bar-track">
                        <div className="rb-bar-fill" style={{ width: `${(val / 25) * 100}%` }} />
                      </div>
                      <span className="rb-bar-val">{val}/25</span>
                    </div>
                  ))}
                  {/* Missing keywords */}
                  {latestScore.missingKeywords?.length > 0 && (
                    <div className="rb-keywords">
                      <p className="rb-keywords-label">Missing Keywords</p>
                      <div className="rb-keywords-chips">
                        {latestScore.missingKeywords.slice(0, 8).map(k => (
                          <span key={k} className="rb-keyword-chip">{k}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Suggestions */}
              {latestScore.suggestions?.length > 0 && (
                <div className="rb-suggestions">
                  <p className="rb-suggestions-title">Suggestions</p>
                  {latestScore.suggestions.map((s, i) => (
                    <div key={i} className="rb-suggestion-card">
                      <span className="rb-suggestion-section">{s.section}</span>
                      <p className="rb-suggestion-fix">{s.fix || s.issue}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* LaTeX Output */}
          {currentLatex && (
            <div className="rb-panel rb-panel--latex">
              <div className="rb-panel-header">
                <h2 className="rb-panel-title">
                  LaTeX Output
                  {currentLatex.iteration > 0 && (
                    <span className="rb-iter-badge">Iteration {currentLatex.iteration + 1}</span>
                  )}
                </h2>
                <div className="rb-latex-actions">
                  <button className="rb-btn-icon" onClick={handleCopy} title="Copy LaTeX">
                    <CopyIcon /> {copied ? 'Copied!' : 'Copy'}
                  </button>
                  {isDone && (
                    <>
                      <button className="rb-btn-download" onClick={handleDownloadJson}>
                        <DownloadIcon /> JSON
                      </button>
                      <button className="rb-btn-download" onClick={handleDownloadDocx}>
                        <DownloadIcon /> DOCX
                      </button>
                      <button className="rb-btn-download" onClick={handleDownload}>
                        <DownloadIcon /> .tex
                      </button>
                    </>
                  )}
                </div>
              </div>
              <pre className="rb-latex-pre"><code>{currentLatex.latex}</code></pre>
              {isDone && (
                <div className="rb-overleaf-hint">
                  <div>
                    <span>💡</span>
                    <span>Open <a href="https://www.overleaf.com/project" target="_blank" rel="noopener noreferrer" className="rb-link">Overleaf</a>, create a new project, paste the LaTeX, and compile to PDF.</span>
                  </div>
                  <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #E2E8F0' }}>
                    <p style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                      Once compiled, you can upload the final PDF in your <strong>Profile &rarr; Resume Management</strong> section.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <JdMatchModal 
        isOpen={jdModalOpen} 
        onClose={() => setJdModalOpen(false)} 
        resumeData={currentResumeData} 
      />
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = `
  .rb-wrap {
    display: flex;
    height: calc(100vh - 4rem);
    margin: -1rem -1.5rem;
    overflow: hidden;
    background: #fff;
    border-radius: 32px;
    border: 1px solid #E8ECF4;
    box-shadow: 0 10px 40px -15px rgba(0,0,0,0.05);
    animation: rbFadeIn 0.3s ease;
  }
  @media (min-width: 768px) { .rb-wrap { margin: -1.5rem; } }
  @keyframes rbFadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; } }

  /* ── Left panel ── */
  .rb-left {
    width: 380px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background: #fff;
    border-right: 1px solid #E8ECF4;
    box-shadow: 2px 0 12px rgba(0,0,0,0.03);
    overflow: hidden;
  }
  .rb-left-header {
    padding: 18px 20px 14px;
    border-bottom: 1px solid #E8ECF4;
    flex-shrink: 0;
  }
  .rb-left-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }
  .rb-sparkle { color: #4F46E5; display: flex; align-items: center; }
  .rb-title {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 17px;
    font-weight: 700;
    color: #0F172A;
    letter-spacing: -0.02em;
    margin: 0;
  }
  .rb-subtitle {
    font-size: 12px;
    color: #64748B;
    font-family: 'Inter', sans-serif;
    margin: 0 0 12px 0;
    line-height: 1.5;
  }
  .rb-target-row { margin-top: 4px; }

  /* ── Step tabs ── */
  .rb-tabs {
    display: flex;
    overflow-x: auto;
    padding: 10px 16px;
    gap: 6px;
    border-bottom: 1px solid #E8ECF4;
    flex-shrink: 0;
  }
  .rb-tabs::-webkit-scrollbar { display: none; }
  .rb-tab {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    border-radius: 8px;
    border: 1px solid #E2E8F0;
    background: #F8FAFC;
    color: #64748B;
    font-size: 12px;
    font-family: 'Inter', sans-serif;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: all 0.13s;
  }
  .rb-tab:hover { background: #EEF2FF; border-color: #C7D2FE; color: #4338CA; }
  .rb-tab--active { background: #4F46E5; border-color: #4F46E5; color: #fff; }
  .rb-tab-num {
    width: 16px; height: 16px;
    border-radius: 4px;
    background: rgba(255,255,255,0.2);
    display: flex; align-items: center; justify-content: center;
    font-size: 10px; font-weight: 700;
  }
  .rb-tab--active .rb-tab-num { background: rgba(255,255,255,0.25); }

  /* ── Form body ── */
  .rb-form-body {
    flex: 1;
    overflow-y: auto;
    padding: 16px;
  }
  .rb-form-section { margin-bottom: 16px; }
  .rb-section-title {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 14px;
    font-weight: 700;
    color: #0F172A;
    margin: 0 0 12px 0;
  }
  .rb-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }
  .rb-section-header .rb-section-title { margin: 0; }
  .rb-field-label {
    display: block;
    font-size: 11.5px;
    font-family: 'Inter', sans-serif;
    font-weight: 600;
    color: #475569;
    margin-bottom: 4px;
    letter-spacing: 0.01em;
  }
  .rb-input {
    width: 100%;
    padding: 10px 14px;
    border-radius: 12px;
    border: 1px solid #E2E8F0;
    background: #F8FAFC;
    font-size: 13px;
    font-family: 'Inter', sans-serif;
    color: #0F172A;
    outline: none;
    transition: all 0.2s ease;
    box-sizing: border-box;
  }
  .rb-input:hover {
    background: #F1F5F9;
  }
  .rb-input:focus {
    border-color: #6366F1;
    box-shadow: 0 0 0 4px rgba(99,102,241,0.1);
    background: #fff;
  }
  .rb-input::placeholder { color: #94A3B8; }
  .rb-input--grow { flex: 1; }
  .rb-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .rb-grid-1 { display: grid; grid-template-columns: 1fr; gap: 10px; }

  /* ── Card entries ── */
  .rb-card-entry {
    background: #F8FAFC;
    border: 1px solid #E8ECF4;
    border-radius: 12px;
    padding: 12px;
    margin-bottom: 10px;
  }
  .rb-entry-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  .rb-entry-num {
    font-size: 11px;
    font-family: 'JetBrains Mono', monospace;
    color: #4F46E5;
    font-weight: 600;
  }
  .rb-bullets-wrap { margin-top: 10px; }

  /* ── Dynamic list ── */
  .rb-dynamic-list { display: flex; flex-direction: column; gap: 6px; }
  .rb-dynamic-row { display: flex; align-items: center; gap: 6px; }

  /* ── Buttons ── */
  .rb-add-btn {
    display: inline-flex; align-items: center; gap: 4px;
    font-size: 12px; font-family: 'Inter', sans-serif;
    color: #4F46E5; background: transparent; border: none; cursor: pointer;
    padding: 4px 0; font-weight: 600;
    transition: color 0.13s;
  }
  .rb-add-btn:hover { color: #3730A3; }
  .rb-add-btn-sm {
    display: inline-flex; align-items: center; gap: 4px;
    font-size: 12px; font-family: 'Inter', sans-serif;
    color: #4F46E5; background: #EEF2FF; border: 1px solid #C7D2FE;
    border-radius: 7px; padding: 4px 10px; cursor: pointer; font-weight: 600;
    transition: all 0.13s;
  }
  .rb-add-btn-sm:hover { background: #E0E7FF; }
  .rb-icon-btn {
    width: 28px; height: 28px; border-radius: 7px; border: none;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; transition: all 0.13s; flex-shrink: 0;
  }
  .rb-icon-btn--danger { background: #FEF2F2; color: #EF4444; }
  .rb-icon-btn--danger:hover { background: #EF4444; color: #fff; }

  .rb-empty-hint {
    font-size: 12px; color: #94A3B8; font-family: 'Inter', sans-serif;
    font-style: italic; margin: 4px 0 0 0;
  }

  .rb-nav-btns {
    display: flex; align-items: center; gap: 8px;
    margin-top: 16px; padding-top: 16px;
    border-top: 1px solid #E8ECF4;
  }
  .rb-btn-primary {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 9px 18px; border-radius: 10px;
    background: #4F46E5; color: #fff; border: none;
    font-size: 13px; font-family: 'Inter', sans-serif; font-weight: 600;
    cursor: pointer; transition: all 0.15s;
    box-shadow: 0 2px 8px rgba(79,70,229,0.25);
  }
  .rb-btn-primary:hover { background: #4338CA; transform: translateY(-1px); }
  .rb-btn-secondary {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 9px 16px; border-radius: 10px;
    background: #F8FAFC; color: #475569; border: 1.5px solid #E2E8F0;
    font-size: 13px; font-family: 'Inter', sans-serif; font-weight: 600;
    cursor: pointer; transition: all 0.15s;
  }
  .rb-btn-secondary:hover { background: #F1F5F9; }
  .rb-btn-build {
    display: inline-flex; align-items: center; gap: 7px;
    padding: 10px 20px; border-radius: 11px;
    background: linear-gradient(135deg, #4F46E5, #7C3AED);
    color: #fff; border: none;
    font-size: 13.5px; font-family: 'Space Grotesk', sans-serif; font-weight: 700;
    cursor: pointer; transition: all 0.15s;
    box-shadow: 0 4px 14px rgba(79,70,229,0.35);
  }
  .rb-btn-build:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(79,70,229,0.45); }
  .rb-btn-build:disabled { opacity: 0.6; cursor: not-allowed; }
  .rb-spinner {
    width: 14px; height: 14px; border-radius: 50%;
    border: 2px solid rgba(255,255,255,0.3);
    border-top-color: #fff;
    animation: rbSpin 0.7s linear infinite;
    display: inline-block;
  }
  @keyframes rbSpin { to { transform: rotate(360deg); } }

  /* ── Right panel ── */
  .rb-right {
    flex: 1;
    overflow-y: auto;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
    background: #F8FAFC;
  }
  .rb-panel {
    background: #fff;
    border: 1px solid #E8ECF4;
    border-radius: 24px;
    overflow: hidden;
    box-shadow: 0 4px 20px -10px rgba(0,0,0,0.05);
    flex-shrink: 0;
  }
  .rb-panel-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 14px 18px;
    border-bottom: 1px solid #E8ECF4;
    background: #FAFBFF;
  }
  .rb-panel-title {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 14px;
    font-weight: 700;
    color: #0F172A;
    margin: 0;
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .rb-live-badge {
    display: flex; align-items: center; gap: 5px;
    font-size: 11px; font-weight: 600; color: #059669;
    background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.25);
    padding: 3px 10px; border-radius: 999px;
    font-family: 'Inter', sans-serif;
  }
  .rb-live-dot {
    width: 6px; height: 6px; background: #10B981; border-radius: 50%;
    animation: rbPulse 1.6s ease-in-out infinite;
  }
  @keyframes rbPulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.5;transform:scale(0.8)} }

  /* ── Log ── */
  .rb-log-scroll {
    padding: 14px 18px;
    max-height: 240px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .rb-log-empty {
    font-size: 13px; color: #94A3B8; font-family: 'Inter', sans-serif;
    padding: 20px 0; text-align: center;
  }
  .rb-step-item {
    display: flex; align-items: flex-start; gap: 10px;
    padding: 8px 10px; border-radius: 8px; background: #F8FAFC;
    border: 1px solid #F1F5F9;
    transition: all 0.2s;
  }
  .rb-step-item--latest { background: #EEF2FF; border-color: #C7D2FE; }
  .rb-step-dot {
    width: 8px; height: 8px; border-radius: 50%;
    margin-top: 4px; flex-shrink: 0;
  }
  .rb-step-text {
    font-size: 12.5px; color: #334155;
    font-family: 'Inter', sans-serif; margin: 0; line-height: 1.5;
  }

  /* ── Score ── */
  .rb-panel--score .rb-panel-header { flex-shrink: 0; }
  .rb-score-content {
    display: flex; gap: 20px; padding: 16px 18px;
    align-items: flex-start; border-bottom: 1px solid #F1F5F9;
    flex-wrap: wrap;
  }
  .rb-score-ring-wrap { position: relative; flex-shrink: 0; }
  .rb-score-ring-inner {
    position: absolute; inset: 0;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
  }
  .rb-score-num {
    font-family: 'JetBrains Mono', monospace;
    font-size: 26px; font-weight: 700; line-height: 1;
  }
  .rb-score-label { font-size: 10px; font-family: 'Inter', sans-serif; font-weight: 600; margin-top: 2px; }

  .rb-score-details { flex: 1; display: flex; flex-direction: column; gap: 8px; min-width: 180px; }
  .rb-bar-row { display: flex; align-items: center; gap: 8px; }
  .rb-bar-label { font-size: 11px; font-family: 'Inter', sans-serif; color: #475569; width: 95px; flex-shrink: 0; text-transform: capitalize; }
  .rb-bar-track { flex: 1; height: 6px; border-radius: 3px; background: #F1F5F9; overflow: hidden; }
  .rb-bar-fill { height: 100%; border-radius: 3px; background: linear-gradient(90deg, #4F46E5, #7C3AED); transition: width 0.8s ease; }
  .rb-bar-val { font-size: 10px; font-family: 'JetBrains Mono', monospace; color: #94A3B8; width: 28px; text-align: right; flex-shrink: 0; }

  .rb-keywords { margin-top: 10px; }
  .rb-keywords-label { font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 5px; font-family: 'Inter', sans-serif; }
  .rb-keywords-chips { display: flex; flex-wrap: wrap; gap: 5px; }
  .rb-keyword-chip {
    font-size: 10.5px; font-family: 'JetBrains Mono', monospace;
    padding: 2px 8px; border-radius: 5px;
    background: rgba(239,68,68,0.08); border: 1px solid rgba(239,68,68,0.2); color: #DC2626;
  }

  .rb-suggestions { padding: 12px 18px; display: flex; flex-direction: column; gap: 8px; }
  .rb-suggestions-title { font-size: 12px; font-weight: 700; color: #0F172A; font-family: 'Space Grotesk', sans-serif; margin: 0 0 4px; }
  .rb-suggestion-card {
    padding: 10px 12px; border-radius: 9px;
    background: rgba(79,70,229,0.04); border: 1px solid rgba(79,70,229,0.12);
    border-left: 3px solid #4F46E5;
  }
  .rb-suggestion-section { font-size: 10px; font-family: 'JetBrains Mono', monospace; color: #4F46E5; font-weight: 600; text-transform: uppercase; }
  .rb-suggestion-fix { font-size: 12.5px; color: #334155; font-family: 'Inter', sans-serif; margin: 3px 0 0 0; line-height: 1.5; }

  /* ── LaTeX ── */
  .rb-panel--latex .rb-panel-header { align-items: center; }
  .rb-iter-badge {
    font-size: 10px; font-family: 'JetBrains Mono', monospace;
    padding: 2px 8px; border-radius: 5px;
    background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.3); color: #D97706;
  }
  .rb-latex-actions { display: flex; align-items: center; gap: 8px; margin-left: auto; }
  .rb-btn-icon {
    display: inline-flex; align-items: center; gap: 5px;
    font-size: 12px; font-family: 'Inter', sans-serif; font-weight: 600;
    padding: 5px 10px; border-radius: 8px;
    background: #F8FAFC; color: #475569; border: 1px solid #E2E8F0;
    cursor: pointer; transition: all 0.13s;
  }
  .rb-btn-icon:hover { background: #EEF2FF; color: #4338CA; border-color: #C7D2FE; }
  .rb-btn-download {
    display: inline-flex; align-items: center; gap: 5px;
    font-size: 12px; font-family: 'Inter', sans-serif; font-weight: 600;
    padding: 6px 12px; border-radius: 8px;
    background: linear-gradient(135deg, #4F46E5, #7C3AED);
    color: #fff; border: none; cursor: pointer; transition: all 0.15s;
    box-shadow: 0 2px 6px rgba(79,70,229,0.3);
  }
  .rb-btn-download:hover { transform: translateY(-1px); box-shadow: 0 4px 10px rgba(79,70,229,0.4); }
  .rb-latex-pre {
    background: #0F172A;
    color: #E2E8F0;
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    line-height: 1.6;
    padding: 16px 18px;
    margin: 0;
    overflow-x: auto;
    max-height: 400px;
    overflow-y: auto;
    white-space: pre;
  }
  .rb-overleaf-hint {
    display: flex; align-items: flex-start; gap: 8px;
    padding: 12px 18px;
    background: rgba(16,185,129,0.05);
    border-top: 1px solid rgba(16,185,129,0.15);
    font-size: 12.5px; font-family: 'Inter', sans-serif; color: #059669;
    line-height: 1.5;
  }
  .rb-link { color: #4F46E5; text-decoration: underline; font-weight: 600; }
`;
