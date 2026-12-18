import React, { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  FaBriefcase,
  FaLinkedin,
  FaCheckCircle,
  FaTimesCircle,
  FaExternalLinkAlt,
} from "react-icons/fa";
import { useAuthStore } from "../store/authStore";
import { PageHeader } from "../components/ui";
import profileApi from "../api/profileApi";
import ResumeUploadCard from "../components/ResumeUploadCard";
import ProfileCompletionBar from "../components/ProfileCompletionBar";

const OFFER_TYPE_OPTIONS = [
  { value: "fte", label: "Full-Time (FTE)" },
  { value: "intern", label: "Internship" },
  { value: "ppo", label: "PPO" },
];

const formatOfferLabel = (val) => {
  const match = OFFER_TYPE_OPTIONS.find(
    (opt) => opt.value === String(val || "").toLowerCase(),
  );
  return match
    ? match.label
    : val
      ? String(val).toUpperCase()
      : "Not specified";
};

const normalizeUrl = (raw) => {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const buildSeniorFormState = (sp) => ({
  company: sp?.company || "",
  role: sp?.role || "",
  offerType: sp?.offerType ? String(sp.offerType).toLowerCase() : "fte",
  package: sp?.package ?? "",
  joiningYear: sp?.joiningYear ?? "",
  linkedinUrl: sp?.linkedinUrl || "",
  skills: Array.isArray(sp?.skills) ? sp.skills.join(", ") : "",
  bio: sp?.bio || "",
  isMentoringOpen: Boolean(sp?.isMentoringOpen),
});

export default function Profile() {
  const queryClient = useQueryClient();
  const { user, setUser } = useAuthStore();

  const [seniorProfile, setSeniorProfile] = useState(null);

  // Personal profile edit state
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || "",
    college: user?.college || "",
    branch: user?.branch || "",
    graduationYear: user?.graduationYear || "",
    cgpa: user?.cgpa || "",
  });

  // Senior placement & mentoring edit state
  const [isEditingSenior, setIsEditingSenior] = useState(false);
  const [savingSenior, setSavingSenior] = useState(false);
  const [togglingMentoring, setTogglingMentoring] = useState(false);
  const [seniorForm, setSeniorForm] = useState(() =>
    buildSeniorFormState(null),
  );

  const isSenior = user?.role === "senior";

  // Fetch fresh user + seniorProfile data from MongoDB on mount
  useEffect(() => {
    let active = true;
    const loadFreshProfile = async () => {
      try {
        const res = await profileApi.getMyProfile();
        const freshUser = res.data?.data?.user;
        const freshSenior = res.data?.data?.seniorProfile || null;

        if (active && freshUser) {
          setUser(freshUser);
        }
        if (active) {
          setSeniorProfile(freshSenior);
          setSeniorForm(buildSeniorFormState(freshSenior));
        }
        if (active && freshUser) {
          queryClient.setQueryData(["my-profile"], {
            user: freshUser,
            seniorProfile: freshSenior,
          });
        }
      } catch (err) {
        console.error("Failed to refresh profile", err);
      }
    };
    loadFreshProfile();
    return () => {
      active = false;
    };
  }, [setUser, queryClient]);

  // Keep personal form fields synced when not mid-edit
  useEffect(() => {
    if (!isEditing && user) {
      setFormData({
        name: user.name || "",
        college: user.college || "",
        branch: user.branch || "",
        graduationYear: user.graduationYear ?? "",
        cgpa: user.cgpa ?? "",
      });
    }
  }, [user, isEditing]);

  // Keep senior form fields synced when not mid-edit
  useEffect(() => {
    if (!isEditingSenior && seniorProfile) {
      setSeniorForm(buildSeniorFormState(seniorProfile));
    }
  }, [seniorProfile, isEditingSenior]);

  const syncProfileCache = (updatedUser, updatedSenior) => {
    if (updatedUser) setUser(updatedUser);
    if (updatedSenior !== undefined) setSeniorProfile(updatedSenior);
    queryClient.setQueryData(["my-profile"], {
      user: updatedUser || user,
      seniorProfile:
        updatedSenior !== undefined ? updatedSenior : seniorProfile,
    });
    queryClient.invalidateQueries({ queryKey: ["my-profile"] });
  };

  // ── Personal Info Handlers ──────────────────────────────────────────────────
  const handleOpenEdit = () => {
    setFormData({
      name: user?.name || "",
      college: user?.college || "",
      branch: user?.branch || "",
      graduationYear: user?.graduationYear ?? "",
      cgpa: user?.cgpa ?? "",
    });
    setIsEditing(true);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...formData,
        graduationYear:
          formData.graduationYear === ""
            ? null
            : Number(formData.graduationYear),
        cgpa: formData.cgpa === "" ? null : Number(formData.cgpa),
      };

      const res = await profileApi.updateMe(payload);
      if (res.data.success) {
        syncProfileCache(res.data.data.user, res.data.data.seniorProfile);
        setIsEditing(false);
        toast.success("Profile updated successfully!");
      }
    } catch (err) {
      console.error("Failed to update profile", err);
      toast.error(err.response?.data?.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  // ── Senior Placement & Mentoring Handlers ───────────────────────────────────
  const handleOpenSeniorEdit = () => {
    setSeniorForm(buildSeniorFormState(seniorProfile));
    setIsEditingSenior(true);
  };

  const handleSeniorChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSeniorForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSeniorSubmit = async (e) => {
    e.preventDefault();
    setSavingSenior(true);
    try {
      const parsedSkills = seniorForm.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        company: seniorForm.company.trim(),
        role: seniorForm.role.trim(),
        offerType: seniorForm.offerType || "fte",
        package:
          seniorForm.package === "" || seniorForm.package === null
            ? null
            : Number(seniorForm.package),
        joiningYear:
          seniorForm.joiningYear === "" || seniorForm.joiningYear === null
            ? null
            : Number(seniorForm.joiningYear),
        linkedinUrl: normalizeUrl(seniorForm.linkedinUrl),
        skills: parsedSkills,
        bio: seniorForm.bio.trim(),
        isMentoringOpen: Boolean(seniorForm.isMentoringOpen),
      };

      const res = await profileApi.updateMe(payload);
      if (res.data.success) {
        syncProfileCache(res.data.data.user, res.data.data.seniorProfile);
        setIsEditingSenior(false);
        toast.success("Placement & mentoring details saved!");
      }
    } catch (err) {
      console.error("Failed to update senior profile", err);
      toast.error(
        err.response?.data?.message || "Failed to update senior details",
      );
    } finally {
      setSavingSenior(false);
    }
  };

  const handleQuickToggleMentoring = async () => {
    setTogglingMentoring(true);
    try {
      const nextStatus = !Boolean(seniorProfile?.isMentoringOpen);
      const res = await profileApi.updateMe({ isMentoringOpen: nextStatus });
      if (res.data.success) {
        syncProfileCache(res.data.data.user, res.data.data.seniorProfile);
        setSeniorForm((prev) => ({ ...prev, isMentoringOpen: nextStatus }));
        toast.success(
          nextStatus
            ? "Mentoring enabled — students can message you!"
            : "Mentoring paused.",
        );
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to update mentoring status",
      );
    } finally {
      setTogglingMentoring(false);
    }
  };

  const inputCls =
    "w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 hover:bg-slate-100/50 transition-all outline-none font-medium text-slate-900";
  const labelCls =
    "block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide";

  return (
    <div className="max-w-[800px] mx-auto animate-fade-in p-2 md:p-4 space-y-6 pb-10">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal information, resume visibility, and account settings."
      />

      {/* Live Profile Completion Bar */}
      <ProfileCompletionBar user={user} seniorProfile={seniorProfile} />

      {/* Personal Profile Info Card */}
      <div className="bg-white rounded-[32px] p-8 md:p-10 shadow-xl shadow-slate-200/40 border border-slate-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-orange-500/10 to-rose-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />

        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 mb-10 pb-10 border-b border-slate-100 relative z-10">
          <div className="relative group">
            <div className="absolute inset-0 bg-gradient-to-br from-orange-500 to-rose-600 rounded-full blur opacity-20 group-hover:opacity-40 transition-opacity duration-300" />
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt="Avatar"
                className="relative w-28 h-28 rounded-full object-cover shadow-xl ring-4 ring-white"
              />
            ) : (
              <div className="relative w-28 h-28 rounded-full flex items-center justify-center text-4xl font-display font-black bg-gradient-to-br from-orange-500 to-rose-600 text-white shadow-xl ring-4 ring-white">
                {user?.name?.[0]?.toUpperCase() || "U"}
              </div>
            )}
          </div>

          <div className="text-center md:text-left mt-2 md:mt-0">
            <h2 className="text-3xl font-display font-black text-slate-900 tracking-tight mb-2">
              {user?.name}
            </h2>
            <p className="text-slate-500 font-medium mb-4 text-[15px]">
              {user?.email}
            </p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="bg-orange-50 text-orange-600 text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wide border border-orange-100 shadow-sm">
                {user?.role}
              </span>
              {isSenior && seniorProfile?.company && (
                <span className="bg-indigo-50 text-indigo-600 text-xs font-bold px-4 py-1.5 rounded-full border border-indigo-100 shadow-sm">
                  {seniorProfile.company}
                  {seniorProfile.role ? ` · ${seniorProfile.role}` : ""}
                </span>
              )}
            </div>
          </div>
        </div>

        {isEditing ? (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 max-w-2xl relative z-10 animate-fade-in"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className={labelCls}>Full Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>College / University</label>
                <input
                  type="text"
                  name="college"
                  value={formData.college}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Branch</label>
                <input
                  type="text"
                  name="branch"
                  value={formData.branch}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Graduation Year</label>
                <input
                  type="number"
                  name="graduationYear"
                  value={formData.graduationYear}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>CGPA</label>
                <input
                  type="number"
                  step="0.01"
                  name="cgpa"
                  value={formData.cgpa}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-6 flex flex-wrap gap-4">
              <button
                type="submit"
                disabled={loading}
                className="px-8 py-3.5 bg-orange-500 text-white font-bold rounded-2xl hover:bg-orange-600 transition-all shadow-lg shadow-orange-500/30 hover:shadow-orange-500/40 disabled:opacity-50 hover:-translate-y-0.5"
              >
                {loading ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-8 py-3.5 bg-slate-100 text-slate-700 font-bold rounded-2xl hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-8 relative z-10 animate-fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-8 gap-x-12">
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  College
                </p>
                <p className="font-bold text-slate-900 text-[15px]">
                  {user?.college || "Not specified"}
                </p>
              </div>
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Branch
                </p>
                <p className="font-bold text-slate-900 text-[15px]">
                  {user?.branch || "Not specified"}
                </p>
              </div>
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Graduation Year
                </p>
                <p className="font-bold text-slate-900 text-[15px]">
                  {user?.graduationYear || "Not specified"}
                </p>
              </div>
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  CGPA
                </p>
                <p className="font-bold text-slate-900 text-[15px]">
                  {user?.cgpa || "Not specified"}
                </p>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-100">
              <button
                type="button"
                onClick={handleOpenEdit}
                className="px-8 py-3.5 bg-orange-50 text-orange-600 font-bold rounded-2xl hover:bg-orange-100 transition-colors shadow-sm"
              >
                Edit Profile
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Senior Placement & Mentoring Card (Senior Role Only) */}
      {isSenior && (
        <div className="bg-white rounded-[32px] p-8 md:p-10 shadow-xl shadow-slate-200/40 border border-slate-100 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <FaBriefcase className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-black text-slate-900 tracking-tight">
                  Placement & Mentoring Details
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shown to juniors in the Senior Hub, Profile Comparator, and
                  Mentoring Chat.
                </p>
              </div>
            </div>

            {/* Instant Mentoring Status Toggle */}
            <button
              type="button"
              onClick={handleQuickToggleMentoring}
              disabled={togglingMentoring}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-50 shrink-0 ${
                seniorProfile?.isMentoringOpen
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                  : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70"
              }`}
            >
              {seniorProfile?.isMentoringOpen ? (
                <FaCheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <FaTimesCircle className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>
                {togglingMentoring
                  ? "Updating..."
                  : seniorProfile?.isMentoringOpen
                    ? "Mentoring Open"
                    : "Mentoring Paused"}
              </span>
            </button>
          </div>

          {isEditingSenior ? (
            <form
              onSubmit={handleSeniorSubmit}
              className="space-y-6 animate-fade-in"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className={labelCls}>Placed Company *</label>
                  <input
                    type="text"
                    name="company"
                    value={seniorForm.company}
                    onChange={handleSeniorChange}
                    placeholder="e.g. Google, Amazon, Microsoft"
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>Job Role *</label>
                  <input
                    type="text"
                    name="role"
                    value={seniorForm.role}
                    onChange={handleSeniorChange}
                    placeholder="e.g. SDE-1, Software Engineer Intern"
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>Offer Type</label>
                  <select
                    name="offerType"
                    value={seniorForm.offerType}
                    onChange={handleSeniorChange}
                    className={inputCls}
                  >
                    {OFFER_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Package (LPA)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    name="package"
                    value={seniorForm.package}
                    onChange={handleSeniorChange}
                    placeholder="e.g. 24"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Joining Year</label>
                  <input
                    type="number"
                    min="2015"
                    max="2035"
                    name="joiningYear"
                    value={seniorForm.joiningYear}
                    onChange={handleSeniorChange}
                    placeholder="e.g. 2026"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>LinkedIn URL</label>
                  <input
                    type="text"
                    name="linkedinUrl"
                    value={seniorForm.linkedinUrl}
                    onChange={handleSeniorChange}
                    placeholder="https://linkedin.com/in/your-handle"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>
                  Core Skills (comma-separated)
                </label>
                <input
                  type="text"
                  name="skills"
                  value={seniorForm.skills}
                  onChange={handleSeniorChange}
                  placeholder="DSA, C++, System Design, MERN Stack, SQL"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Mentor Bio</label>
                <textarea
                  name="bio"
                  rows={4}
                  value={seniorForm.bio}
                  onChange={handleSeniorChange}
                  placeholder="Share your preparation journey, interview tips, or what juniors can reach out to you for..."
                  className={`${inputCls} resize-y`}
                />
              </div>

              <label className="flex items-center gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  name="isMentoringOpen"
                  checked={seniorForm.isMentoringOpen}
                  onChange={handleSeniorChange}
                  className="w-4 h-4 rounded accent-indigo-600"
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Available for 1-on-1 Mentoring
                  </p>
                  <p className="text-xs text-slate-500">
                    Allow students to start a mentoring chat with you on
                    PlacePrep.
                  </p>
                </div>
              </label>

              <div className="pt-2 flex flex-wrap gap-4">
                <button
                  type="submit"
                  disabled={savingSenior}
                  className="px-8 py-3.5 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50 hover:-translate-y-0.5"
                >
                  {savingSenior ? "Saving..." : "Save Placement Details"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingSenior(false)}
                  className="px-8 py-3.5 bg-slate-100 text-slate-700 font-bold rounded-2xl hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Company
                  </p>
                  <p className="font-bold text-slate-900 text-[15px]">
                    {seniorProfile?.company || "Not specified"}
                  </p>
                </div>
                <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Role
                  </p>
                  <p className="font-bold text-slate-900 text-[15px]">
                    {seniorProfile?.role || "Not specified"}
                  </p>
                </div>
                <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Offer Type
                  </p>
                  <p className="font-bold text-slate-900 text-[15px]">
                    {formatOfferLabel(seniorProfile?.offerType)}
                  </p>
                </div>
                <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Package & Joining Year
                  </p>
                  <p className="font-bold text-slate-900 text-[15px]">
                    {seniorProfile?.package
                      ? `₹${seniorProfile.package} LPA`
                      : "Package hidden"}
                    {seniorProfile?.joiningYear
                      ? ` · ${seniorProfile.joiningYear}`
                      : ""}
                  </p>
                </div>
              </div>

              {/* LinkedIn */}
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    LinkedIn Profile
                  </p>
                  {seniorProfile?.linkedinUrl ? (
                    <a
                      href={seniorProfile.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-bold text-indigo-600 hover:underline break-all"
                    >
                      <FaLinkedin className="w-4 h-4 shrink-0" />
                      <span>{seniorProfile.linkedinUrl}</span>
                      <FaExternalLinkAlt className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <p className="font-bold text-slate-900 text-[15px]">
                      Not specified
                    </p>
                  )}
                </div>
              </div>

              {/* Skills */}
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5">
                  Core Skills
                </p>
                {seniorProfile?.skills?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {seniorProfile.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-200"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    Add your core skills so juniors can filter by expertise.
                  </p>
                )}
              </div>

              {/* Bio */}
              <div className="bg-slate-50 p-5 rounded-[20px] border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Mentor Bio
                </p>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {seniorProfile?.bio ||
                    "Add a short bio about your placement prep and how you can help juniors."}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleOpenSeniorEdit}
                  className="px-8 py-3.5 bg-indigo-50 text-indigo-600 font-bold rounded-2xl hover:bg-indigo-100 transition-colors shadow-sm"
                >
                  Edit Placement & Mentoring Details
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Resume Upload & Public/Private Visibility Card (All Roles) */}
      <ResumeUploadCard />
    </div>
  );
}
