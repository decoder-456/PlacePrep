/**
 * resumeAgent.routes.js
 * Mounted at /api/resume/agent
 */
import { Router } from "express";
import { createRequire } from "module";
import path from "path";
import mongoose from "mongoose";
import mammoth from "mammoth";
import { Document, Packer, Paragraph, HeadingLevel } from "docx";
import { authenticate } from "../middleware/auth.middleware.js";
import { aiLimiter } from "../middleware/rateLimiter.js";
import { uploadResumeMiddleware } from "../middleware/upload.middleware.js";
import { runResumeAgent, refineResumeLatex } from "../ai/resumeAgent.js";
import { getGemini } from "../ai/embeddings.js";
import ResumeVersion from "../models/ResumeVersion.js";

// Load pdf-parse internal module directly to avoid its ESM debug test-file crash
const require = createRequire(import.meta.url);
let pdfParse;
try {
  pdfParse = require("pdf-parse/lib/pdf-parse.js");
} catch {
  const mod = require("pdf-parse");
  pdfParse = mod.default || mod;
}

const router = Router();

const buildDefaultTitle = (targetCompany, userData) => {
  const company = String(targetCompany || "").trim();
  if (company) return `${company} Resume`;

  const name = String(userData?.personal?.name || "").trim();
  if (name) return `${name} — Resume`;

  return "Resume Snapshot";
};

const toVersionSummary = (doc) => ({
  _id: doc._id,
  title: doc.title,
  targetCompany: doc.targetCompany || "",
  templateId: doc.templateId || "classic",
  score: doc.score || 0,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const toCleanString = (val) => {
  if (Array.isArray(val)) {
    return val
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .join(", ");
  }
  return typeof val === "string"
    ? val.trim()
    : val != null
      ? String(val).trim()
      : "";
};

const toCleanBullets = (arr) => {
  if (!Array.isArray(arr)) return [""];
  const cleaned = arr.map((b) => toCleanString(b)).filter(Boolean);
  return cleaned.length > 0 ? cleaned : [""];
};

const normalizeParsedResume = (raw = {}) => {
  const p = raw.personal || {};
  const s = raw.skills || {};

  return {
    personal: {
      name: toCleanString(p.name),
      phone: toCleanString(p.phone),
      email: toCleanString(p.email),
      linkedin: toCleanString(p.linkedin),
      github: toCleanString(p.github),
      leetcode: toCleanString(p.leetcode),
      codeforces: toCleanString(p.codeforces),
    },
    education: Array.isArray(raw.education)
      ? raw.education
          .map((edu) => ({
            institution: toCleanString(edu?.institution),
            location: toCleanString(edu?.location),
            degree: toCleanString(edu?.degree),
            duration: toCleanString(edu?.duration),
          }))
          .filter((e) => e.institution || e.degree)
      : [],
    experience: Array.isArray(raw.experience)
      ? raw.experience
          .map((exp) => ({
            company: toCleanString(exp?.company),
            role: toCleanString(exp?.role),
            duration: toCleanString(exp?.duration),
            location: toCleanString(exp?.location),
            bullets: toCleanBullets(exp?.bullets),
          }))
          .filter((e) => e.company || e.role)
      : [],
    projects: Array.isArray(raw.projects)
      ? raw.projects
          .map((proj) => ({
            name: toCleanString(proj?.name),
            techStack: toCleanString(proj?.techStack),
            link: toCleanString(proj?.link),
            duration: toCleanString(proj?.duration),
            bullets: toCleanBullets(proj?.bullets),
          }))
          .filter((proj) => proj.name || proj.bullets.some(Boolean))
      : [],
    skills: {
      languages: toCleanString(s.languages),
      frameworks: toCleanString(s.frameworks),
      tools: toCleanString(s.tools),
      cs: toCleanString(s.cs),
    },
    achievements: Array.isArray(raw.achievements)
      ? raw.achievements.map((a) => toCleanString(a)).filter(Boolean)
      : [],
    certifications: Array.isArray(raw.certifications)
      ? raw.certifications
          .map((cert) => ({
            name: toCleanString(cert?.name),
            issuer: toCleanString(cert?.issuer),
            year: toCleanString(cert?.year),
          }))
          .filter((c) => c.name || c.issuer)
      : [],
  };
};

// ─── Saved Resume Versions CRUD ───────────────────────────────────────────────

/**
 * GET /api/resume/agent/versions
 */
router.get("/versions", authenticate, async (req, res, next) => {
  try {
    const versions = await ResumeVersion.find({ user: req.user._id })
      .select("title targetCompany templateId score createdAt updatedAt")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({ success: true, data: versions });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/resume/agent/versions/:id
 */
router.get("/versions/:id", authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid version ID" });
    }

    const version = await ResumeVersion.findOne({
      _id: id,
      user: req.user._id,
    }).lean();

    if (!version) {
      return res
        .status(404)
        .json({ success: false, message: "Resume version not found" });
    }

    res.json({ success: true, data: version });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/resume/agent/versions
 */
router.post("/versions", authenticate, async (req, res, next) => {
  try {
    const {
      title,
      userData,
      latex = "",
      targetCompany = "",
      templateId = "classic",
      jobDescription = "",
      score = 0,
    } = req.body;

    if (!userData || typeof userData !== "object") {
      return res
        .status(400)
        .json({ success: false, message: "userData is required" });
    }

    const created = await ResumeVersion.create({
      user: req.user._id,
      title:
        String(title || "").trim() ||
        buildDefaultTitle(targetCompany, userData),
      userData,
      latex,
      targetCompany: String(targetCompany || "").trim(),
      templateId,
      jobDescription,
      score: Number(score) || 0,
    });

    res.status(201).json({
      success: true,
      message: "Resume version saved",
      data: created,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/resume/agent/versions/:id
 */
router.patch("/versions/:id", authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid version ID" });
    }

    const allowed = [
      "title",
      "userData",
      "latex",
      "targetCompany",
      "templateId",
      "jobDescription",
      "score",
    ];
    const updates = {};
    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const updated = await ResumeVersion.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: updates },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Resume version not found" });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/resume/agent/versions/:id
 */
router.delete("/versions/:id", authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid version ID" });
    }

    const deleted = await ResumeVersion.findOneAndDelete({
      _id: id,
      user: req.user._id,
    }).lean();

    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Resume version not found" });
    }

    res.json({
      success: true,
      message: "Resume version deleted",
      data: { _id: id },
    });
  } catch (err) {
    next(err);
  }
});

// ─── AI Resume Parsing (PDF / DOCX → Structured JSON) ─────────────────────────

/**
 * POST /api/resume/agent/parse
 * Multipart field: `resume` (PDF or DOCX, max 5 MB)
 */
router.post(
  "/parse",
  authenticate,
  aiLimiter,
  uploadResumeMiddleware,
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Please upload a PDF or DOCX resume file.",
        });
      }

      const ext = path.extname(req.file.originalname || "").toLowerCase();
      const isPdf = req.file.mimetype === "application/pdf" || ext === ".pdf";
      const isDocx =
        req.file.mimetype ===
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        ext === ".docx";

      if (!isPdf && !isDocx) {
        return res.status(400).json({
          success: false,
          message:
            "Legacy .doc files are not supported for AI parsing. Please upload a PDF or .docx file.",
        });
      }

      // 1. Extract raw text from uploaded buffer
      let rawText = "";
      if (isPdf) {
        const parsedPdf = await pdfParse(req.file.buffer);
        rawText = parsedPdf?.text || "";
      } else {
        const parsedDocx = await mammoth.extractRawText({
          buffer: req.file.buffer,
        });
        rawText = parsedDocx?.value || "";
      }

      const cleanedText = rawText
        .replace(/\r\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (cleanedText.length < 30) {
        return res.status(400).json({
          success: false,
          message:
            "Could not extract readable text from this file. If it is a scanned image PDF, upload a text-based PDF or DOCX.",
        });
      }

      // 2. Structure extracted text using Gemini JSON mode
      const gemini = getGemini();
      const model = gemini.getGenerativeModel({
        model: "gemini-flash-latest",
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });

      const prompt = `You are a precision resume parser. Extract structured information from the resume text below into the EXACT JSON schema provided.

Rules:
- Extract ONLY facts present in the resume text. Do NOT invent or fabricate details.
- If a field is missing, return an empty string "" or empty array [].
- Keep achievement/experience/project bullet points concise and faithful to the original wording.
- For "skills", return comma-separated strings for each category ("languages", "frameworks", "tools", "cs").
- For "degree" in education, combine degree, branch, and CGPA/percentage if present (e.g., "B.Tech in ECE | CGPA: 8.56").
- For URLs (linkedin, github, leetcode, codeforces), include the full https:// URL if determinable, or the handle/URL text from the resume.
- Return valid JSON ONLY with this exact structure:
{
  "personal": {
    "name": "",
    "phone": "",
    "email": "",
    "linkedin": "",
    "github": "",
    "leetcode": "",
    "codeforces": ""
  },
  "education": [
    {
      "institution": "",
      "location": "",
      "degree": "",
      "duration": ""
    }
  ],
  "experience": [
    {
      "company": "",
      "role": "",
      "duration": "",
      "location": "",
      "bullets": [""]
    }
  ],
  "projects": [
    {
      "name": "",
      "techStack": "",
      "link": "",
      "duration": "",
      "bullets": [""]
    }
  ],
  "skills": {
    "languages": "",
    "frameworks": "",
    "tools": "",
    "cs": ""
  },
  "achievements": [""],
  "certifications": [
    {
      "name": "",
      "issuer": "",
      "year": ""
    }
  ]
}

Resume Text:
${cleanedText.slice(0, 25000)}`;

      const result = await model.generateContent(prompt);
      const responseText = result.response
        .text()
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");

      let parsedJson;
      try {
        parsedJson = JSON.parse(responseText);
      } catch {
        return res.status(502).json({
          success: false,
          message:
            "AI returned malformed data while parsing the resume. Please try again.",
        });
      }

      const normalized = normalizeParsedResume(parsedJson);

      res.json({
        success: true,
        message: "Resume parsed successfully.",
        data: normalized,
      });
    } catch (err) {
      console.error("[Resume Parse Error]:", err?.message || err);
      if (err?.message?.includes("429")) {
        return res.status(429).json({
          success: false,
          message: "AI rate limit exceeded. Please try again in a minute.",
        });
      }
      next(err);
    }
  },
);

// ─── AI Resume Agent Endpoints ────────────────────────────────────────────────

router.post("/improve", authenticate, aiLimiter, async (req, res) => {
  try {
    const { text, section, targetCompany } = req.body;
    if (!text)
      return res
        .status(400)
        .json({ success: false, message: "Text is required" });

    const gemini = getGemini();
    const model = gemini.getGenerativeModel({ model: "gemini-flash-latest" });

    const prompt = `You are an expert ATS resume writer. Improve the following text for the "${section || "resume"}" section.
Target Company: ${targetCompany || "General Tech Company"}

Instructions:
- Make it sound more professional and ATS-friendly.
- Add impactful action verbs and measurable outcomes where supported by the text.
- Remove repetition, filler, and vague wording.
- Rewrite long bullet points into concise bullets, ideally 1 line and at most 2 lines.
- Return ONLY the improved text, nothing else. Do not use quotes around it.

Original Text:
${text}`;

    const result = await model.generateContent(prompt);
    res.json({ success: true, data: result.response.text().trim() });
  } catch (err) {
    console.error("[AI Improve Error]:", err?.message || err);
    if (err?.message?.includes("429")) {
      return res.status(429).json({
        success: false,
        message: "AI rate limit exceeded. Please try again in a minute.",
      });
    }
    res.status(500).json({
      success: false,
      message: "Failed to improve text. " + (err?.message || ""),
    });
  }
});

router.post("/compare-jd", authenticate, aiLimiter, async (req, res, next) => {
  try {
    const { resumeData, jobDescription } = req.body;
    if (!resumeData || !jobDescription) {
      return res
        .status(400)
        .json({ success: false, message: "Resume data and JD are required" });
    }

    const gemini = getGemini();
    const model = gemini.getGenerativeModel({
      model: "gemini-flash-latest",
      generationConfig: { responseMimeType: "application/json" },
    });

    const prompt = `You are an expert career coach and ATS software. Compare the user's resume JSON against the provided Job Description.

Job Description:
${jobDescription}

Resume JSON:
${JSON.stringify(resumeData)}

Return a JSON object with this EXACT structure:
{
  "matchPercentage": <number 0-100>,
  "missingKeywords": ["keyword1", "keyword2"],
  "suggestions": ["suggestion1", "suggestion2"],
  "interviewReadiness": "High/Medium/Low",
  "summary": "A brief 2 sentence summary of the comparison."
}`;

    const result = await model.generateContent(prompt);
    res.json({ success: true, data: JSON.parse(result.response.text()) });
  } catch (err) {
    next(err);
  }
});

router.post("/build", authenticate, aiLimiter, async (req, res) => {
  const {
    userData,
    targetCompany = "",
    templateId = "classic",
    jobDescription = "",
    title = "",
  } = req.body;

  if (!userData || typeof userData !== "object") {
    return res
      .status(400)
      .json({ success: false, message: "userData is required" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  let clientClosed = false;
  let latestLatex = "";
  let latestScore = 0;
  let pendingDoneData = null;

  const keepAlive = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      res.write(": ping\n\n");
    }
  }, 15000);

  const writeSse = (event, data) => {
    if (clientClosed || res.writableEnded) return;
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      // Client disconnected
    }
  };

  const sendEvent = ({ event, data }) => {
    if (event === "latex" && data?.latex) {
      latestLatex = data.latex;
    }
    if (event === "score" && typeof data?.score === "number") {
      latestScore = data.score;
    }
    if (event === "done") {
      if (data?.latex) latestLatex = data.latex;
      if (typeof data?.score === "number") latestScore = data.score;
      pendingDoneData = data || {};
      return;
    }
    writeSse(event, data);
  };

  req.on("close", () => {
    clientClosed = true;
    clearInterval(keepAlive);
  });

  try {
    await runResumeAgent(
      userData,
      targetCompany,
      templateId,
      sendEvent,
      jobDescription,
    );

    let savedVersion = null;
    if (latestLatex) {
      try {
        const doc = await ResumeVersion.create({
          user: req.user._id,
          title:
            String(title || "").trim() ||
            buildDefaultTitle(targetCompany, userData),
          userData,
          latex: latestLatex,
          targetCompany: String(targetCompany || "").trim(),
          templateId,
          jobDescription,
          score: Number(latestScore) || 0,
        });
        savedVersion = toVersionSummary(doc);
      } catch (saveErr) {
        console.warn("[ResumeAgent] Auto-save failed:", saveErr.message);
      }
    }

    if (pendingDoneData) {
      writeSse("done", {
        ...pendingDoneData,
        latex: pendingDoneData.latex || latestLatex,
        score: pendingDoneData.score ?? latestScore,
        savedVersion,
      });
    }
  } catch (err) {
    console.error("[ResumeAgent] Error:", err);
    writeSse("error", {
      message: err.message || "Agent failed. Please try again.",
    });
  } finally {
    clearInterval(keepAlive);
    if (!res.writableEnded) res.end();
  }
});

router.post("/refine", authenticate, aiLimiter, async (req, res, next) => {
  try {
    const {
      latex,
      feedback,
      jobDescription = "",
      versionId = null,
      userData = null,
    } = req.body;

    if (!latex || !feedback?.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "LaTeX and feedback are required" });
    }

    const updatedLatex = await refineResumeLatex(
      latex,
      feedback.trim(),
      jobDescription,
    );

    let savedVersion = null;
    if (versionId && mongoose.Types.ObjectId.isValid(versionId)) {
      const updateFields = { latex: updatedLatex };
      if (userData && typeof userData === "object") {
        updateFields.userData = userData;
      }
      const updated = await ResumeVersion.findOneAndUpdate(
        { _id: versionId, user: req.user._id },
        { $set: updateFields },
        { new: true },
      ).lean();

      if (updated) savedVersion = toVersionSummary(updated);
    }

    res.json({ success: true, data: { latex: updatedLatex, savedVersion } });
  } catch (err) {
    next(err);
  }
});

router.post("/export-docx", authenticate, async (req, res, next) => {
  try {
    const { userData } = req.body;
    if (!userData)
      return res
        .status(400)
        .json({ success: false, message: "userData required" });

    const doc = new Document({
      sections: [
        {
          properties: {},
          children: [
            new Paragraph({
              text: userData.personal?.name || "Resume",
              heading: HeadingLevel.HEADING_1,
            }),
            new Paragraph({
              text: `${userData.personal?.email || ""} | ${userData.personal?.phone || ""}`,
            }),
            new Paragraph({ text: "" }),
            new Paragraph({
              text: "Experience",
              heading: HeadingLevel.HEADING_2,
            }),
            ...(userData.experience || []).map(
              (exp) =>
                new Paragraph({
                  text: `${exp.role} at ${exp.company} (${exp.duration})`,
                  bullet: { level: 0 },
                }),
            ),
            new Paragraph({
              text: "Projects",
              heading: HeadingLevel.HEADING_2,
            }),
            ...(userData.projects || []).map(
              (proj) =>
                new Paragraph({
                  text: `${proj.name} - ${proj.techStack}`,
                  bullet: { level: 0 },
                }),
            ),
          ],
        },
      ],
    });

    const b64string = await Packer.toBase64String(doc);
    const buffer = Buffer.from(b64string, "base64");

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    res.setHeader("Content-Disposition", 'attachment; filename="resume.docx"');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
