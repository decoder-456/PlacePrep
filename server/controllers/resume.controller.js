import puppeteer from 'puppeteer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import Resume from '../models/Resume.js';
import { AppError } from '../middleware/errorHandler.js';
import { analyzeResume } from '../ai/resumeAnalyzer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.join(__dirname, '..', 'templates');

const TEMPLATES = ['classic', 'modern', 'ats'];

const LAUNCH_OPTIONS = {
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
};

/**
 * GET /api/resume
 */
export const getMyResumes = async (req, res, next) => {
  try {
    const resumes = await Resume.find({ user: req.user._id })
      .select('-sections.items') // Exclude items from list view for performance
      .sort('-updatedAt')
      .lean();

    res.json({ success: true, data: resumes });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/resume
 */
export const createResume = async (req, res, next) => {
  try {
    const { title, templateId, targetCompany, targetRole, sections } = req.body;

    const resume = await Resume.create({
      user: req.user._id,
      title: title || 'My Resume',
      templateId: templateId || 'ats',
      targetCompany: targetCompany || '',
      targetRole: targetRole || '',
      sections: sections || [],
    });

    res.status(201).json({ success: true, data: resume });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/resume/:id
 */
export const updateResume = async (req, res, next) => {
  try {
    const resume = req.resource;

    const { title, templateId, targetCompany, targetRole, sections, isDefault } = req.body;

    if (title !== undefined) resume.title = title;
    if (templateId !== undefined) resume.templateId = templateId;
    if (targetCompany !== undefined) resume.targetCompany = targetCompany;
    if (targetRole !== undefined) resume.targetRole = targetRole;
    if (sections !== undefined) resume.sections = sections;
    if (isDefault !== undefined) resume.isDefault = isDefault;

    resume.version += 1;
    await resume.save();

    res.json({ success: true, data: resume });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/resume/:id
 */
export const deleteResume = async (req, res, next) => {
  try {
    const result = req.resource;
    await result.deleteOne();
    res.json({ success: true, message: 'Resume deleted' });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/resume/:id/analyze
 */
export const analyzeResumeEndpoint = async (req, res, next) => {
  try {
    const resume = req.resource;

    if (!process.env.GEMINI_API_KEY) {
      throw new AppError('AI analysis is not configured. Please add GEMINI_API_KEY.', 503);
    }

    const analysis = await analyzeResume(
      resume.toObject(),
      resume.targetCompany,
      resume.targetRole
    );

    resume.atsScore = analysis.score;
    resume.aiSuggestions = analysis.suggestions.map((s) => s.improved || s.reason);
    resume.missingKeywords = analysis.keywords?.missing || analysis.missing || [];
    resume.lastAnalyzedAt = new Date();
    await resume.save();

    res.json({ success: true, data: analysis });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/resume/:id/export — returns PDF buffer
 */
export const exportResumePdf = async (req, res, next) => {
  let browser;
  try {
    const resume = req.resource.toObject();

    const templateFile = path.join(TEMPLATES_DIR, `${resume.templateId || 'ats'}.html`);
    if (!fs.existsSync(templateFile)) {
      throw new AppError('Resume template not found', 404);
    }

    // Load template and inject data
    let templateHtml = fs.readFileSync(templateFile, 'utf-8');
    templateHtml = injectResumeData(templateHtml, resume);

    browser = await puppeteer.launch(LAUNCH_OPTIONS);
    const page = await browser.newPage();

    await page.setContent(templateHtml, { waitUntil: 'networkidle0' });

    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${resume.title.replace(/[^a-zA-Z0-9]/g, '_')}_resume.pdf"`
    );
    res.send(Buffer.from(pdf));
  } catch (err) {
    next(err);
  } finally {
    if (browser) await browser.close();
  }
};

/**
 * GET /api/resume/templates
 */
export const getTemplates = (req, res) => {
  res.json({
    success: true,
    data: TEMPLATES.map((id) => ({
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
      description: {
        classic: 'Traditional two-column layout, professional and timeless',
        modern: 'Clean modern design with accent colors and icons',
        ats: 'ATS-optimized single-column format, maximum parseability',
      }[id],
    })),
  });
};

/**
 * GET /api/resume/templates/:company — company-specific recommendation
 */
export const getTemplateForCompany = (req, res) => {
  const { company } = req.params;
  const companyLower = company.toLowerCase();

  let recommended = 'ats';
  if (['google', 'meta', 'amazon', 'microsoft', 'apple'].includes(companyLower)) {
    recommended = 'ats'; // Big tech prefers ATS-friendly
  } else if (['startup', 'zepto', 'razorpay', 'zomato'].includes(companyLower)) {
    recommended = 'modern'; // Startups may appreciate modern design
  } else {
    recommended = 'classic';
  }

  res.json({
    success: true,
    data: { recommended, company },
  });
};

/**
 * Simple Handlebars-style template injection.
 */
const injectResumeData = (html, resume) => {
  const sections = (resume.sections || []).sort((a, b) => a.order - b.order);

  const sectionsHtml = sections
    .map((section) => {
      const itemsHtml = (section.items || [])
        .map((item) => {
          const fields = item.fields instanceof Map ? Object.fromEntries(item.fields) : item.fields || {};
          const fieldHtml = Object.entries(fields)
            .map(([k, v]) => `<span class="field"><strong>${k}:</strong> ${v}</span>`)
            .join(' ');
          return `<div class="resume-item">${fieldHtml}</div>`;
        })
        .join('');
      return `<section class="resume-section">
        <h2 class="section-title">${section.title}</h2>
        <div class="section-items">${itemsHtml}</div>
      </section>`;
    })
    .join('');

  return html
    .replace(/\{\{title\}\}/g, resume.title || 'Resume')
    .replace(/\{\{sections\}\}/g, sectionsHtml)
    .replace(/\{\{targetCompany\}\}/g, resume.targetCompany || '')
    .replace(/\{\{atsScore\}\}/g, resume.atsScore || 'N/A');
};

export default {
  getMyResumes,
  createResume,
  updateResume,
  deleteResume,
  analyzeResumeEndpoint,
  exportResumePdf,
  getTemplates,
  getTemplateForCompany,
};
