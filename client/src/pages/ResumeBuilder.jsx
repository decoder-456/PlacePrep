/**
 * client/src/pages/ResumeBuilder.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * AI LaTeX Resume Studio
 *  - Auto-fills & live-syncs from MongoDB Profile + CP Stats (all fields editable)
 *  - Import Existing Resume (PDF / DOCX) powered by pdf-parse, mammoth, and Gemini
 *  - Multi-step form + Target Company & Job Description
 *  - LangGraph SSE agent (max 3 ATS iterations) with ResumeVersion auto-save
 *  - Saved Version History panel (reload, manual snapshot, rename, delete)
 *  - One-click Open in Overleaf + Copy / .tex / .docx export
 *  - Raw LaTeX editor toggle (with Save to Version) + Post-Overleaf AI Refinement
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useState, useRef, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FaUser,
  FaPhone,
  FaEnvelope,
  FaLinkedin,
  FaGithub,
  FaHistory,
  FaSave,
  FaFileUpload,
} from "react-icons/fa";
import { SiLeetcode, SiCodeforces } from "react-icons/si";
import toast from "react-hot-toast";
import {
  buildResume,
  refineLatex,
  parseResume,
  getVersions,
  getVersionById,
  saveVersion,
  updateVersion,
  deleteVersion,
} from "../api/resumeAgentApi";
import cpApi from "../api/cpApi";
import profileApi from "../api/profileApi";
import { useAuthStore } from "../store/authStore";
import AiImproveButton from "../components/AiImproveButton";
import JdMatchModal from "../components/JdMatchModal";
import ResumeHistoryPanel from "../components/ResumeHistoryPanel";

const STEPS = [
  "Personal",
  "Education",
  "Experience",
  "Projects",
  "Skills",
  "Achievements",
  "Certifications",
];

const DEFAULT_PERSONAL = {
  name: "",
  phone: "",
  email: "",
  linkedin: "",
  github: "",
  leetcode: "",
  codeforces: "",
};

const DEFAULT_SKILLS = {
  languages: "",
  frameworks: "",
  tools: "",
  cs: "",
};

const inputCls =
  "w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all";
const labelCls =
  "block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1.5";

// Handles plain usernames ("decoder_45"), partial URLs ("codeforces.com/profile/decoder_45"), and full URLs
const formatProfileUrl = (handle, prefix, domain) => {
  if (!handle) return "";
  const trimmed = String(handle).trim().replace(/^@/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.toLowerCase().includes(domain)) return `https://${trimmed}`;
  return `${prefix}${trimmed}`;
};

function ScoreRing({ score, size = 112 }) {
  const r = (size - 14) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 80 ? "#10B981" : score >= 65 ? "#F59E0B" : "#EF4444";
  const label = score >= 80 ? "ATS Ready" : score >= 65 ? "Good" : "Needs Work";

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          className="text-slate-200 dark:text-zinc-800"
          strokeWidth="9"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-mono text-2xl font-bold leading-none"
          style={{ color }}
        >
          {score}
        </span>
        <span className="text-[10px] font-semibold mt-1" style={{ color }}>
          {label}
        </span>
      </div>
    </div>
  );
}

function InputWithIcon({ icon: Icon, label, value, onChange, placeholder }) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="relative">
        <Icon className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          className={`${inputCls} pl-9`}
          value={value || ""}
          onChange={onChange}
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}

export default function ResumeBuilder() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const hasPrefilledProfile = useRef(false);
  const hasPrefilledCp = useRef(false);

  const [activeStep, setActiveStep] = useState(0);
  const [targetCompany, setTargetCompany] = useState("");
  const [templateId, setTemplateId] = useState("classic");
  const [jobDescription, setJobDescription] = useState("");
  const [jdModalOpen, setJdModalOpen] = useState(false);
  const [isSyncingProfile, setIsSyncingProfile] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Structured resume form state
  const [personal, setPersonal] = useState(DEFAULT_PERSONAL);
  const [education, setEducation] = useState([]);
  const [experience, setExperience] = useState([]);
  const [projects, setProjects] = useState([]);
  const [skills, setSkills] = useState(DEFAULT_SKILLS);
  const [achievements, setAchievements] = useState([]);
  const [certifications, setCertifications] = useState([]);

  // Agent & output state
  const [isRunning, setIsRunning] = useState(false);
  const [agentLog, setAgentLog] = useState([]);
  const [scoreHistory, setScoreHistory] = useState([]);
  const [latex, setLatex] = useState("");
  const [isDone, setIsDone] = useState(false);
  const [copied, setCopied] = useState(false);

  // Post-Overleaf refinement & manual edit state
  const [editMode, setEditMode] = useState(false);
  const [changeRequest, setChangeRequest] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [savingRawLatex, setSavingRawLatex] = useState(false);

  // Saved ResumeVersion history state
  const [versions, setVersions] = useState([]);
  const [activeVersionId, setActiveVersionId] = useState(null);
  const [loadingVersions, setLoadingVersions] = useState(true);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [showHistory, setShowHistory] = useState(true);

  const logEndRef = useRef(null);
  const overleafFormRef = useRef(null);
  const importInputRef = useRef(null);

  const { data: cpStats } = useQuery({
    queryKey: ["cpStats", "me"],
    queryFn: () => cpApi.getMyStats().then((r) => r.data.data),
    enabled: !!user,
  });

  // Load saved ResumeVersion history on mount
  const fetchSavedVersions = useCallback(async () => {
    if (!user) return;
    setLoadingVersions(true);
    try {
      const list = await getVersions();
      setVersions(list);
    } catch (err) {
      console.error("Failed to load resume versions:", err);
    } finally {
      setLoadingVersions(false);
    }
  }, [user]);

  useEffect(() => {
    fetchSavedVersions();
  }, [fetchSavedVersions]);

  // Applies fresh profile + seniorProfile + CP stats into form state without blanking existing fields
  const applyProfileData = useCallback((u, seniorProf, cp, force = false) => {
    const ghHandle =
      u?.cpHandles?.github ||
      u?.github ||
      cp?.github?.username ||
      cp?.github?.handle;
    const lcHandle =
      u?.cpHandles?.leetcode ||
      u?.leetcode ||
      cp?.leetcode?.username ||
      cp?.leetcode?.handle;
    const cfHandle =
      u?.cpHandles?.codeforces || u?.codeforces || cp?.codeforces?.handle;

    const ghUrl = formatProfileUrl(
      ghHandle,
      "https://github.com/",
      "github.com",
    );
    const lcUrl = formatProfileUrl(
      lcHandle,
      "https://leetcode.com/u/",
      "leetcode.com",
    );
    const cfUrl = formatProfileUrl(
      cfHandle,
      "https://codeforces.com/profile/",
      "codeforces.com",
    );

    if (u || cp) {
      setPersonal((prev) => ({
        name: (force || !prev.name) && u?.name ? u.name : prev.name,
        phone: (force || !prev.phone) && u?.phone ? u.phone : prev.phone,
        email: (force || !prev.email) && u?.email ? u.email : prev.email,
        linkedin:
          (force || !prev.linkedin) && seniorProf?.linkedinUrl
            ? seniorProf.linkedinUrl
            : prev.linkedin,
        github: (force || !prev.github) && ghUrl ? ghUrl : prev.github,
        leetcode: (force || !prev.leetcode) && lcUrl ? lcUrl : prev.leetcode,
        codeforces:
          (force || !prev.codeforces) && cfUrl ? cfUrl : prev.codeforces,
      }));
    }

    if (u && (u.college || u.branch || u.cgpa)) {
      setEducation((prev) => {
        if (!force && prev.length > 0) return prev;
        const degreeParts = [];
        if (u.branch) degreeParts.push(`B.Tech in ${u.branch}`);
        if (u.cgpa) degreeParts.push(`CGPA: ${u.cgpa}`);
        const duration = u.graduationYear
          ? `${u.graduationYear - 4} -- ${u.graduationYear}`
          : "";

        return [
          {
            institution: u.college || "",
            location: "",
            degree: degreeParts.join(" | "),
            duration,
          },
        ];
      });
    }

    if (seniorProf?.skills?.length > 0) {
      setSkills((prev) => ({
        ...prev,
        frameworks:
          force || !prev.frameworks
            ? seniorProf.skills.join(", ")
            : prev.frameworks,
      }));
    }

    if (cp) {
      const autoAchievements = [];
      const totalSolved = cp.aggregated?.totalProblems || 0;
      const lcRating = Math.round(cp.leetcode?.contestRating || 0);
      const cfRating = cp.codeforces?.maxRating || cp.codeforces?.rating || 0;
      const cfRank = cp.codeforces?.maxRank || cp.codeforces?.rank || "";

      if (totalSolved > 0) {
        autoAchievements.push(
          `Competitive Programming: Solved ${totalSolved}+ DSA problems across LeetCode, Codeforces, and other platforms.`,
        );
      }
      if (lcRating > 0 || cfRating > 0) {
        const parts = [];
        if (lcRating > 0) parts.push(`LeetCode contest rating of ${lcRating}`);
        if (cfRating > 0) {
          parts.push(
            `Codeforces peak rating of ${cfRating}${cfRank ? ` (${cfRank})` : ""}`,
          );
        }
        autoAchievements.push(
          `Coding Profiles: Achieved ${parts.join(" and ")}.`,
        );
      }

      if (autoAchievements.length > 0) {
        setAchievements((prev) =>
          force || prev.length === 0 ? autoAchievements : prev,
        );
      }
    }
  }, []);

  // Initial auto-fill on mount (never overwrites user edits afterward)
  useEffect(() => {
    if (user && !hasPrefilledProfile.current) {
      applyProfileData(user, null, cpStats || null, false);
      hasPrefilledProfile.current = true;
    }
  }, [user, cpStats, applyProfileData]);

  // Initial CP stats auto-fill once cpStats loads (also fills any missing LC/CF URLs)
  useEffect(() => {
    if (cpStats && !hasPrefilledCp.current) {
      applyProfileData(user || null, null, cpStats, false);
      hasPrefilledCp.current = true;
    }
  }, [cpStats, user, applyProfileData]);

  // Live fetch from MongoDB when user clicks "Sync from Profile"
  const handleSyncFromProfile = async () => {
    setIsSyncingProfile(true);
    try {
      const [profileRes, cpRes] = await Promise.allSettled([
        profileApi.getMyProfile(),
        cpApi.getMyStats(),
      ]);

      const freshUser =
        profileRes.status === "fulfilled"
          ? profileRes.value.data?.data?.user
          : user;
      const freshSenior =
        profileRes.status === "fulfilled"
          ? profileRes.value.data?.data?.seniorProfile
          : null;
      const freshCp =
        cpRes.status === "fulfilled" ? cpRes.value.data?.data : cpStats;

      if (freshUser && setUser) setUser(freshUser);
      applyProfileData(freshUser, freshSenior, freshCp, true);
      toast.success("Synced latest profile & CP stats!");
    } catch {
      toast.error("Failed to sync from profile");
    } finally {
      setIsSyncingProfile(false);
    }
  };

  // Import existing PDF/DOCX resume and auto-fill form via Gemini parser
  const handleImportResume = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      toast.error("Please choose a PDF or .docx file.");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }

    setIsImporting(true);
    const loadingToast = toast.loading("Parsing your resume with AI...");

    try {
      const res = await parseResume(file);
      const parsed = res?.data;

      if (!parsed) {
        throw new Error("No structured data returned from parser");
      }

      // Lock out auto-prefill hooks so imported values are preserved
      hasPrefilledProfile.current = true;
      hasPrefilledCp.current = true;

      // Merge personal details (preserve existing CP/social links if absent in uploaded resume)
      setPersonal((prev) => ({
        name: parsed.personal?.name || prev.name,
        phone: parsed.personal?.phone || prev.phone,
        email: parsed.personal?.email || prev.email,
        linkedin: parsed.personal?.linkedin || prev.linkedin,
        github: parsed.personal?.github || prev.github,
        leetcode: parsed.personal?.leetcode || prev.leetcode,
        codeforces: parsed.personal?.codeforces || prev.codeforces,
      }));

      if (Array.isArray(parsed.education) && parsed.education.length > 0) {
        setEducation(parsed.education);
      }
      if (Array.isArray(parsed.experience)) {
        setExperience(
          parsed.experience.map((exp) => ({
            ...exp,
            bullets:
              Array.isArray(exp.bullets) && exp.bullets.length > 0
                ? exp.bullets
                : [""],
          })),
        );
      }
      if (Array.isArray(parsed.projects)) {
        setProjects(
          parsed.projects.map((proj) => ({
            ...proj,
            bullets:
              Array.isArray(proj.bullets) && proj.bullets.length > 0
                ? proj.bullets
                : [""],
          })),
        );
      }
      if (parsed.skills) {
        setSkills((prev) => ({
          languages: parsed.skills.languages || prev.languages,
          frameworks: parsed.skills.frameworks || prev.frameworks,
          tools: parsed.skills.tools || prev.tools,
          cs: parsed.skills.cs || prev.cs,
        }));
      }
      if (
        Array.isArray(parsed.achievements) &&
        parsed.achievements.length > 0
      ) {
        setAchievements(parsed.achievements);
      }
      if (Array.isArray(parsed.certifications)) {
        setCertifications(parsed.certifications);
      }

      // Detach from any previously loaded saved version so new imports save cleanly
      setActiveVersionId(null);
      setActiveStep(0);
      addLog({
        node: "parse_resume",
        message: `Imported "${file.name}" — ${parsed.projects?.length || 0} project(s), ${parsed.experience?.length || 0} experience item(s), and ${parsed.education?.length || 0} education entry(s) extracted.`,
      });

      toast.success(
        "Resume imported! Review the auto-filled steps and click Generate.",
        {
          id: loadingToast,
        },
      );
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || "Failed to parse resume";
      toast.error(msg, { id: loadingToast });
    } finally {
      setIsImporting(false);
      if (importInputRef.current) importInputRef.current.value = "";
    }
  };

  const addLog = useCallback((step) => {
    setAgentLog((prev) => [...prev, step]);
    setTimeout(
      () => logEndRef.current?.scrollIntoView({ behavior: "smooth" }),
      40,
    );
  }, []);

  const currentResumeData = {
    personal,
    education,
    experience,
    projects,
    skills,
    achievements,
    certifications,
  };

  const latestScore = scoreHistory[scoreHistory.length - 1];

  const handleBuild = async () => {
    if (!personal.name || !personal.email) {
      toast.error("Please enter your Name and Email first");
      return;
    }
    if (projects.length === 0) {
      toast.error("Add at least one project before generating");
      return;
    }

    setIsRunning(true);
    setIsDone(false);
    setEditMode(false);
    setAgentLog([]);
    setScoreHistory([]);
    setLatex("");

    try {
      await buildResume(
        currentResumeData,
        targetCompany,
        templateId,
        {
          onStep: (data) => addLog(data),
          onLatex: (data) => setLatex(data.latex),
          onScore: (data) => {
            setScoreHistory((prev) => [...prev, data]);
            addLog({
              node: "score_ats",
              message: `ATS Score: ${data.score}/100 (Iteration ${data.iteration + 1}/3)`,
            });
          },
          onDone: (data) => {
            if (data.latex) setLatex(data.latex);
            setIsDone(true);

            if (data.savedVersion) {
              setActiveVersionId(data.savedVersion._id);
              setVersions((prev) => [
                data.savedVersion,
                ...prev.filter((v) => v._id !== data.savedVersion._id),
              ]);
              addLog({
                node: "done",
                message: `Done! Final ATS Score: ${data.score}/100 — Auto-saved as "${data.savedVersion.title}".`,
              });
              toast.success("LaTeX resume generated & auto-saved!");
            } else {
              addLog({
                node: "done",
                message: `Done! Final ATS Score: ${data.score}/100 after ${data.totalIterations} iteration(s).`,
              });
              toast.success("LaTeX resume generated!");
            }
          },
          onError: (data) => {
            toast.error(data.message || "Agent failed");
            addLog({ node: "error", message: `Error: ${data.message}` });
          },
        },
        jobDescription,
      );
    } catch {
      toast.error("Failed to connect to Resume Agent");
    } finally {
      setIsRunning(false);
    }
  };

  // Reload a saved ResumeVersion into the form & LaTeX studio
  const handleSelectVersion = async (versionId) => {
    try {
      const full = await getVersionById(versionId);
      const savedData = full.userData || {};

      hasPrefilledProfile.current = true;
      hasPrefilledCp.current = true;

      setPersonal({ ...DEFAULT_PERSONAL, ...(savedData.personal || {}) });
      setEducation(
        Array.isArray(savedData.education) ? savedData.education : [],
      );
      setExperience(
        Array.isArray(savedData.experience)
          ? savedData.experience.map((exp) => ({
              ...exp,
              bullets: Array.isArray(exp.bullets) ? exp.bullets : [""],
            }))
          : [],
      );
      setProjects(
        Array.isArray(savedData.projects)
          ? savedData.projects.map((proj) => ({
              ...proj,
              bullets: Array.isArray(proj.bullets) ? proj.bullets : [""],
            }))
          : [],
      );
      setSkills({ ...DEFAULT_SKILLS, ...(savedData.skills || {}) });
      setAchievements(
        Array.isArray(savedData.achievements) ? savedData.achievements : [],
      );
      setCertifications(
        Array.isArray(savedData.certifications) ? savedData.certifications : [],
      );

      setTargetCompany(full.targetCompany || "");
      setTemplateId(full.templateId || "classic");
      setJobDescription(full.jobDescription || "");
      setLatex(full.latex || "");
      setIsDone(Boolean(full.latex));
      setEditMode(false);
      setActiveVersionId(full._id);

      setScoreHistory(
        full.score > 0
          ? [{ score: full.score, breakdown: {}, missingKeywords: [] }]
          : [],
      );
      setAgentLog([
        {
          node: "loaded",
          message: `Loaded saved version "${full.title}"${full.score ? ` (ATS Score: ${full.score}/100)` : ""}.`,
        },
      ]);

      toast.success(`Loaded "${full.title}"`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load version");
    }
  };

  // Manually save current form + LaTeX state as a new snapshot
  const handleSaveSnapshot = async () => {
    if (!personal.name && !latex) {
      toast.error("Fill in your details or generate a resume before saving");
      return;
    }

    setSavingSnapshot(true);
    try {
      const created = await saveVersion({
        userData: currentResumeData,
        latex,
        targetCompany,
        templateId,
        jobDescription,
        score: latestScore?.score || 0,
      });

      const summary = {
        _id: created._id,
        title: created.title,
        targetCompany: created.targetCompany || "",
        templateId: created.templateId || "classic",
        score: created.score || 0,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      };

      setActiveVersionId(created._id);
      setVersions((prev) => [
        summary,
        ...prev.filter((v) => v._id !== created._id),
      ]);
      toast.success(`Saved snapshot "${created.title}"`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save snapshot");
    } finally {
      setSavingSnapshot(false);
    }
  };

  // Save manual raw LaTeX edits back to the currently active version
  const handleSaveRawEdit = async () => {
    if (!activeVersionId || !latex) return;
    setSavingRawLatex(true);
    try {
      const updated = await updateVersion(activeVersionId, {
        latex,
        userData: currentResumeData,
        targetCompany,
        templateId,
        jobDescription,
      });
      setVersions((prev) =>
        prev.map((v) =>
          v._id === activeVersionId
            ? {
                ...v,
                targetCompany: updated.targetCompany || "",
                updatedAt: updated.updatedAt,
              }
            : v,
        ),
      );
      toast.success("Manual LaTeX edits saved to version!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save edits");
    } finally {
      setSavingRawLatex(false);
    }
  };

  // Rename a saved version
  const handleRenameVersion = async (id, newTitle) => {
    try {
      const updated = await updateVersion(id, { title: newTitle });
      setVersions((prev) =>
        prev.map((v) => (v._id === id ? { ...v, title: updated.title } : v)),
      );
      toast.success("Renamed version");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to rename version");
    }
  };

  // Delete a saved version
  const handleDeleteVersion = async (id) => {
    try {
      await deleteVersion(id);
      setVersions((prev) => prev.filter((v) => v._id !== id));
      if (activeVersionId === id) setActiveVersionId(null);
      toast.success("Version deleted");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete version");
    }
  };

  const handleRefine = async (e) => {
    e.preventDefault();
    if (!latex || !changeRequest.trim()) return;

    setIsRefining(true);
    try {
      const updated = await refineLatex(
        latex,
        changeRequest,
        jobDescription,
        activeVersionId,
        currentResumeData,
      );
      setLatex(updated);
      if (activeVersionId) {
        setVersions((prev) =>
          prev.map((v) =>
            v._id === activeVersionId
              ? { ...v, updatedAt: new Date().toISOString() }
              : v,
          ),
        );
      }
      addLog({
        node: "optimize_latex",
        message: `Applied custom edit: "${changeRequest.trim()}"`,
      });
      setChangeRequest("");
      toast.success(
        activeVersionId
          ? "LaTeX updated & saved! Re-open in Overleaf to verify."
          : "LaTeX updated! Re-open in Overleaf to verify.",
      );
    } catch (err) {
      toast.error(err.message || "Failed to apply changes");
    } finally {
      setIsRefining(false);
    }
  };

  const handleOpenOverleaf = () => {
    if (!latex) return;
    overleafFormRef.current?.submit();
  };

  const handleCopy = () => {
    if (!latex) return;
    navigator.clipboard.writeText(latex).then(() => {
      setCopied(true);
      toast.success("LaTeX copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleDownloadTex = () => {
    if (!latex) return;
    const blob = new Blob([latex], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(personal.name || "resume").replace(/\s+/g, "_")}.tex`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDocx = async () => {
    try {
      const { accessToken } = useAuthStore.getState();
      const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";
      const res = await fetch(`${API_BASE}/resume/agent/export-docx`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ userData: currentResumeData }),
      });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(personal.name || "resume").replace(/\s+/g, "_")}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to export DOCX");
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Hidden Overleaf Direct-Open Form */}
      <form
        ref={overleafFormRef}
        action="https://www.overleaf.com/docs"
        method="post"
        target="_blank"
        className="hidden"
      >
        <textarea name="snip" value={latex} readOnly />
      </form>

      {/* Hidden File Input for Importing Existing Resume (PDF / DOCX) */}
      <input
        ref={importInputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={handleImportResume}
      />

      {/* Top Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-zinc-100 mt-1.5">
            AI LaTeX Resume Builder
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
            Import an existing PDF/DOCX or sync from your profile → Paste Job
            Description → Generate LaTeX → Auto-saved to History.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            disabled={isImporting || isRunning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50 transition-colors"
          >
            <FaFileUpload className="w-3 h-3" />
            <span>{isImporting ? "Parsing..." : "Import Existing Resume"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              showHistory
                ? "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-400"
                : "border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800"
            }`}
          >
            <FaHistory className="w-3 h-3" />
            <span>History ({versions.length})</span>
          </button>
          <button
            type="button"
            onClick={handleSyncFromProfile}
            disabled={isSyncingProfile}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
          >
            {isSyncingProfile ? "Syncing..." : "↻ Sync from Profile"}
          </button>
          <button
            type="button"
            onClick={() => setJdModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
          >
            JD Keyword Check
          </button>
          <button
            type="button"
            onClick={handleBuild}
            disabled={isRunning || isImporting}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-sm disabled:opacity-60 transition-all"
          >
            {isRunning
              ? "Building (Max 3 Passes)..."
              : "✦ Generate LaTeX Resume"}
          </button>
        </div>
      </div>

      {/* Main Responsive 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (5/12): Target JD + Multi-Step Profile Form */}
        <div className="xl:col-span-5 bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-zinc-800 space-y-3 bg-slate-50/60 dark:bg-zinc-900/40">
            <div>
              <label className={labelCls}>Target Company / Role</label>
              <input
                className={inputCls}
                value={targetCompany}
                onChange={(e) => setTargetCompany(e.target.value)}
                placeholder="e.g. Google — Software Engineer Intern"
              />
            </div>
            <div>
              <label className={labelCls}>
                Job Description (Tailors keywords & bullets)
              </label>
              <textarea
                rows={3}
                className={`${inputCls} resize-y`}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the job description here so the agent aligns your summary, bullets, and skills..."
              />
            </div>
          </div>

          <div className="flex overflow-x-auto gap-1.5 p-3 border-b border-slate-200 dark:border-zinc-800">
            {STEPS.map((step, i) => (
              <button
                key={step}
                type="button"
                onClick={() => setActiveStep(i)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  activeStep === i
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
                }`}
              >
                {i + 1}. {step}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4 max-h-[540px] overflow-y-auto">
            {activeStep === 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputWithIcon
                  icon={FaUser}
                  label="Full Name *"
                  value={personal.name}
                  onChange={(e) =>
                    setPersonal({ ...personal, name: e.target.value })
                  }
                  placeholder="Raghav Kumar Jha"
                />
                <InputWithIcon
                  icon={FaPhone}
                  label="Phone"
                  value={personal.phone}
                  onChange={(e) =>
                    setPersonal({ ...personal, phone: e.target.value })
                  }
                  placeholder="+91 9876543210"
                />
                <InputWithIcon
                  icon={FaEnvelope}
                  label="Email *"
                  value={personal.email}
                  onChange={(e) =>
                    setPersonal({ ...personal, email: e.target.value })
                  }
                  placeholder="you@gmail.com"
                />
                <InputWithIcon
                  icon={FaLinkedin}
                  label="LinkedIn URL"
                  value={personal.linkedin}
                  onChange={(e) =>
                    setPersonal({ ...personal, linkedin: e.target.value })
                  }
                  placeholder="linkedin.com/in/..."
                />
                <InputWithIcon
                  icon={FaGithub}
                  label="GitHub URL"
                  value={personal.github}
                  onChange={(e) =>
                    setPersonal({ ...personal, github: e.target.value })
                  }
                  placeholder="github.com/..."
                />
                <InputWithIcon
                  icon={SiLeetcode}
                  label="LeetCode URL"
                  value={personal.leetcode}
                  onChange={(e) =>
                    setPersonal({ ...personal, leetcode: e.target.value })
                  }
                  placeholder="leetcode.com/u/..."
                />
                <InputWithIcon
                  icon={SiCodeforces}
                  label="Codeforces URL"
                  value={personal.codeforces}
                  onChange={(e) =>
                    setPersonal({ ...personal, codeforces: e.target.value })
                  }
                  placeholder="codeforces.com/profile/..."
                />
              </div>
            )}

            {activeStep === 1 && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-semibold">Education</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setEducation([
                        ...education,
                        {
                          institution: "",
                          location: "",
                          degree: "",
                          duration: "",
                        },
                      ])
                    }
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    + Add Education
                  </button>
                </div>
                {education.map((edu, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        className={inputCls}
                        value={edu.institution}
                        onChange={(e) => {
                          const n = [...education];
                          n[i] = { ...n[i], institution: e.target.value };
                          setEducation(n);
                        }}
                        placeholder="Institution"
                      />
                      <input
                        className={inputCls}
                        value={edu.location}
                        onChange={(e) => {
                          const n = [...education];
                          n[i] = { ...n[i], location: e.target.value };
                          setEducation(n);
                        }}
                        placeholder="City, State"
                      />
                      <input
                        className={inputCls}
                        value={edu.degree}
                        onChange={(e) => {
                          const n = [...education];
                          n[i] = { ...n[i], degree: e.target.value };
                          setEducation(n);
                        }}
                        placeholder="Degree | CGPA"
                      />
                      <input
                        className={inputCls}
                        value={edu.duration}
                        onChange={(e) => {
                          const n = [...education];
                          n[i] = { ...n[i], duration: e.target.value };
                          setEducation(n);
                        }}
                        placeholder="July 2024 -- Present"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEducation(education.filter((_, idx) => idx !== i))
                      }
                      className="text-xs text-rose-500 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeStep === 2 && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-semibold">
                    Experience (Optional)
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setExperience([
                        ...experience,
                        {
                          company: "",
                          role: "",
                          duration: "",
                          location: "",
                          bullets: [""],
                        },
                      ])
                    }
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    + Add Experience
                  </button>
                </div>
                {experience.map((exp, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        className={inputCls}
                        value={exp.company}
                        onChange={(e) => {
                          const n = [...experience];
                          n[i] = { ...n[i], company: e.target.value };
                          setExperience(n);
                        }}
                        placeholder="Company"
                      />
                      <input
                        className={inputCls}
                        value={exp.role}
                        onChange={(e) => {
                          const n = [...experience];
                          n[i] = { ...n[i], role: e.target.value };
                          setExperience(n);
                        }}
                        placeholder="Job Title"
                      />
                      <input
                        className={inputCls}
                        value={exp.duration}
                        onChange={(e) => {
                          const n = [...experience];
                          n[i] = { ...n[i], duration: e.target.value };
                          setExperience(n);
                        }}
                        placeholder="May 2026 -- Jul 2026"
                      />
                      <input
                        className={inputCls}
                        value={exp.location}
                        onChange={(e) => {
                          const n = [...experience];
                          n[i] = { ...n[i], location: e.target.value };
                          setExperience(n);
                        }}
                        placeholder="Location / Tech Used"
                      />
                    </div>
                    {(exp.bullets || []).map((b, j) => (
                      <div key={j} className="flex gap-1.5 items-center">
                        <input
                          className={inputCls}
                          value={b}
                          onChange={(e) => {
                            const n = [...experience];
                            const bullets = [...(n[i].bullets || [])];
                            bullets[j] = e.target.value;
                            n[i] = { ...n[i], bullets };
                            setExperience(n);
                          }}
                          placeholder="Quantified achievement bullet..."
                        />
                        <AiImproveButton
                          text={b}
                          section="experience"
                          targetCompany={targetCompany}
                          onImprove={(val) => {
                            const n = [...experience];
                            const bullets = [...(n[i].bullets || [])];
                            bullets[j] = val;
                            n[i] = { ...n[i], bullets };
                            setExperience(n);
                          }}
                        />
                      </div>
                    ))}
                    <div className="flex justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const n = [...experience];
                          n[i] = {
                            ...n[i],
                            bullets: [...(n[i].bullets || []), ""],
                          };
                          setExperience(n);
                        }}
                        className="text-xs text-indigo-500 hover:underline"
                      >
                        + Bullet
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExperience(
                            experience.filter((_, idx) => idx !== i),
                          )
                        }
                        className="text-xs text-rose-500 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeStep === 3 && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-semibold">Projects *</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setProjects([
                        ...projects,
                        {
                          name: "",
                          techStack: "",
                          link: "",
                          duration: "",
                          bullets: [""],
                        },
                      ])
                    }
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    + Add Project
                  </button>
                </div>
                {projects.map((proj, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        className={inputCls}
                        value={proj.name}
                        onChange={(e) => {
                          const n = [...projects];
                          n[i] = { ...n[i], name: e.target.value };
                          setProjects(n);
                        }}
                        placeholder="Project Name -- Short Description"
                      />
                      <input
                        className={inputCls}
                        value={proj.techStack}
                        onChange={(e) => {
                          const n = [...projects];
                          n[i] = { ...n[i], techStack: e.target.value };
                          setProjects(n);
                        }}
                        placeholder="React, Node.js, MongoDB..."
                      />
                      <input
                        className={inputCls}
                        value={proj.link}
                        onChange={(e) => {
                          const n = [...projects];
                          n[i] = { ...n[i], link: e.target.value };
                          setProjects(n);
                        }}
                        placeholder="GitHub / Live Demo URL"
                      />
                      <input
                        className={inputCls}
                        value={proj.duration}
                        onChange={(e) => {
                          const n = [...projects];
                          n[i] = { ...n[i], duration: e.target.value };
                          setProjects(n);
                        }}
                        placeholder="June 2026 -- Present"
                      />
                    </div>
                    {(proj.bullets || []).map((b, j) => (
                      <div key={j} className="flex gap-1.5 items-center">
                        <input
                          className={inputCls}
                          value={b}
                          onChange={(e) => {
                            const n = [...projects];
                            const bullets = [...(n[i].bullets || [])];
                            bullets[j] = e.target.value;
                            n[i] = { ...n[i], bullets };
                            setProjects(n);
                          }}
                          placeholder="Built X using Y, improving Z..."
                        />
                        <AiImproveButton
                          text={b}
                          section="project"
                          targetCompany={targetCompany}
                          onImprove={(val) => {
                            const n = [...projects];
                            const bullets = [...(n[i].bullets || [])];
                            bullets[j] = val;
                            n[i] = { ...n[i], bullets };
                            setProjects(n);
                          }}
                        />
                      </div>
                    ))}
                    <div className="flex justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const n = [...projects];
                          n[i] = {
                            ...n[i],
                            bullets: [...(n[i].bullets || []), ""],
                          };
                          setProjects(n);
                        }}
                        className="text-xs text-indigo-500 hover:underline"
                      >
                        + Bullet
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setProjects(projects.filter((_, idx) => idx !== i))
                        }
                        className="text-xs text-rose-500 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeStep === 4 && (
              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Programming Languages</label>
                  <input
                    className={inputCls}
                    value={skills.languages}
                    onChange={(e) =>
                      setSkills({ ...skills, languages: e.target.value })
                    }
                    placeholder="C++, Python, JavaScript, SQL"
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Web Technologies / Frameworks
                  </label>
                  <input
                    className={inputCls}
                    value={skills.frameworks}
                    onChange={(e) =>
                      setSkills({ ...skills, frameworks: e.target.value })
                    }
                    placeholder="HTML, CSS, React.js, Node.js, Express.js, MongoDB"
                  />
                </div>
                <div>
                  <label className={labelCls}>AI & Developer Tools</label>
                  <input
                    className={inputCls}
                    value={skills.tools}
                    onChange={(e) =>
                      setSkills({ ...skills, tools: e.target.value })
                    }
                    placeholder="Git, GitHub, VS Code, Postman, LangChain, LangGraph"
                  />
                </div>
                <div>
                  <label className={labelCls}>Core Computer Science</label>
                  <input
                    className={inputCls}
                    value={skills.cs}
                    onChange={(e) =>
                      setSkills({ ...skills, cs: e.target.value })
                    }
                    placeholder="DSA, OOP, DBMS, OS, Computer Networks, LLD"
                  />
                </div>
              </div>
            )}

            {activeStep === 5 && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-semibold">Achievements</h3>
                  <button
                    type="button"
                    onClick={() => setAchievements([...achievements, ""])}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    + Add Achievement
                  </button>
                </div>
                {achievements.map((a, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      className={inputCls}
                      value={a}
                      onChange={(e) => {
                        const n = [...achievements];
                        n[i] = e.target.value;
                        setAchievements(n);
                      }}
                      placeholder="e.g. Solved 1000+ DSA problems..."
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAchievements(
                          achievements.filter((_, idx) => idx !== i),
                        )
                      }
                      className="text-xs text-rose-500 px-2"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeStep === 6 && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-semibold">
                    Certifications (Optional)
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setCertifications([
                        ...certifications,
                        { name: "", issuer: "", year: "" },
                      ])
                    }
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    + Add Certification
                  </button>
                </div>
                {certifications.map((cert, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        className={inputCls}
                        value={cert.name}
                        onChange={(e) => {
                          const n = [...certifications];
                          n[i] = { ...n[i], name: e.target.value };
                          setCertifications(n);
                        }}
                        placeholder="Certification Name"
                      />
                      <input
                        className={inputCls}
                        value={cert.issuer}
                        onChange={(e) => {
                          const n = [...certifications];
                          n[i] = { ...n[i], issuer: e.target.value };
                          setCertifications(n);
                        }}
                        placeholder="Issuing Organization"
                      />
                      <input
                        className={inputCls}
                        value={cert.year}
                        onChange={(e) => {
                          const n = [...certifications];
                          n[i] = { ...n[i], year: e.target.value };
                          setCertifications(n);
                        }}
                        placeholder="Year (e.g. 2026)"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCertifications(
                          certifications.filter((_, idx) => idx !== i),
                        )
                      }
                      className="text-xs text-rose-500 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-between">
            <button
              type="button"
              disabled={activeStep === 0}
              onClick={() => setActiveStep((s) => s - 1)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-700 disabled:opacity-40"
            >
              ← Back
            </button>
            {activeStep < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveStep((s) => s + 1)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500"
              >
                Next →
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBuild}
                disabled={isRunning || isImporting}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 text-white disabled:opacity-50"
              >
                {isRunning ? "Building..." : "✦ Build Resume"}
              </button>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (7/12): Saved Versions, Live Pipeline, ATS Score & LaTeX Output */}
        <div className="xl:col-span-7 space-y-5">
          {/* Saved ResumeVersion History Panel */}
          {showHistory && (
            <ResumeHistoryPanel
              versions={versions}
              activeVersionId={activeVersionId}
              loading={loadingVersions}
              saving={savingSnapshot}
              onSelect={handleSelectVersion}
              onDelete={handleDeleteVersion}
              onRename={handleRenameVersion}
              onSaveSnapshot={handleSaveSnapshot}
            />
          )}

          {/* Live Agent Pipeline */}
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Agent Pipeline
              </h2>
              {(isRunning || isImporting) && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-500">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />{" "}
                  {isImporting ? "Parsing Resume" : "Running"}
                </span>
              )}
            </div>
            <div className="max-h-40 overflow-y-auto space-y-2">
              {agentLog.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-zinc-500 py-4 text-center">
                  Import an existing PDF/DOCX resume or review your pre-filled
                  details, then click <strong>Generate LaTeX Resume</strong>.
                </p>
              ) : (
                agentLog.map((s, idx) => (
                  <div
                    key={idx}
                    className="text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 text-slate-700 dark:text-zinc-300"
                  >
                    {s.message}
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>

          {/* ATS Score Ring & Breakdown */}
          {latestScore && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-6">
              <ScoreRing score={latestScore.score} />
              <div className="flex-1 w-full space-y-2.5">
                {Object.keys(latestScore.breakdown || {}).length > 0 ? (
                  Object.entries(latestScore.breakdown || {}).map(([k, v]) => (
                    <div key={k} className="flex items-center gap-3 text-xs">
                      <span className="w-24 capitalize text-slate-500 dark:text-zinc-400">
                        {k}
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, (v / 25) * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 w-10 text-right">
                        {v}/25
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Saved ATS score for this version. Re-run{" "}
                    <strong>Generate LaTeX Resume</strong> or{" "}
                    <strong>JD Keyword Check</strong> to refresh the full
                    category breakdown.
                  </p>
                )}

                {latestScore.missingKeywords?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {latestScore.missingKeywords.slice(0, 8).map((kw) => (
                      <span
                        key={kw}
                        className="px-2 py-0.5 text-[10px] font-mono rounded bg-rose-500/10 text-rose-500 border border-rose-500/20"
                      >
                        + {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Final LaTeX Output + Refinement */}
          {latex && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold">Final LaTeX Output</h2>
                  {activeVersionId && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      Synced
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {editMode && activeVersionId && (
                    <button
                      type="button"
                      onClick={handleSaveRawEdit}
                      disabled={savingRawLatex}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
                    >
                      <FaSave className="w-3 h-3" />
                      <span>{savingRawLatex ? "Saving..." : "Save Edits"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditMode((e) => !e)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800"
                  >
                    {editMode ? "View Code" : "Edit Raw LaTeX"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800"
                  >
                    {copied ? "Copied!" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTex}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800"
                  >
                    .tex
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadDocx}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800"
                  >
                    .docx
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenOverleaf}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                  >
                    Open in Overleaf ↗
                  </button>
                </div>
              </div>

              {editMode ? (
                <textarea
                  value={latex}
                  onChange={(e) => setLatex(e.target.value)}
                  rows={16}
                  className="w-full p-4 font-mono text-xs bg-[#0B0F19] text-slate-200 focus:outline-none resize-y"
                />
              ) : (
                <pre className="p-4 font-mono text-xs bg-[#0B0F19] text-slate-200 max-h-96 overflow-auto whitespace-pre">
                  <code>{latex}</code>
                </pre>
              )}

              {isDone && (
                <form
                  onSubmit={handleRefine}
                  className="p-4 bg-slate-50 dark:bg-zinc-900/60 border-t border-slate-200 dark:border-zinc-800 space-y-2"
                >
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    Checked on Overleaf? Request any changes here:
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      className={inputCls}
                      value={changeRequest}
                      onChange={(e) => setChangeRequest(e.target.value)}
                      placeholder='e.g. "Tighten spacing to fit 1 page", "Highlight LangGraph & Docker in Project 1"'
                    />
                    <button
                      type="submit"
                      disabled={isRefining || !changeRequest.trim()}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 shrink-0"
                    >
                      {isRefining ? "Updating..." : "Apply AI Edit"}
                    </button>
                  </div>
                </form>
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
    </div>
  );
}
