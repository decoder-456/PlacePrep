/**
 * resumeAgent.routes.js
 * POST /api/resume/agent/build  — SSE streaming endpoint
 *
 * Body: { userData: object, targetCompany?: string }
 *
 * SSE events emitted:
 *   step   → { node, message }
 *   latex  → { latex, iteration }
 *   score  → { score, breakdown, strengths, weaknesses, suggestions, missingKeywords, iteration }
 *   done   → { latex, score, totalIterations }
 *   error  → { message }
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { runResumeAgent } from '../ai/resumeAgent.js';

import { getGemini } from '../ai/embeddings.js';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();



router.post('/improve', authenticate, aiLimiter, async (req, res, next) => {
  try {
    const { text, section, targetCompany } = req.body;
    if (!text) return res.status(400).json({ success: false, message: 'Text is required' });

    const gemini = getGemini();
    const model = gemini.getGenerativeModel({ model: 'gemini-flash-latest' });

    const prompt = `You are an expert ATS resume writer. Improve the following text for the "${section || 'resume'}" section.
    Target Company: ${targetCompany || 'General Tech Company'}
    
    Instructions:
    - Make it sound more professional and ATS-friendly.
    - Add impactful action verbs and measurable outcomes where supported by the text.
    - Remove repetition, filler, and vague wording.
    - Rewrite long bullet points into concise bullets, ideally 1 line and at most 2 lines.
    - Preserve important keywords and formatting readability.
    - If the section is too long, shorten less important details before reducing specificity.
    - Return ONLY the improved text, nothing else. Do not use quotes around it.
    
    Original Text:
    ${text}`;

    const result = await model.generateContent(prompt);
    const improvedText = result.response.text().trim();
    res.json({ success: true, data: improvedText });
  } catch (err) {
    console.error('[AI Improve Error]:', err?.message || err);
    if (err?.message?.includes('429')) {
      return res.status(429).json({ success: false, message: 'AI rate limit exceeded. Please try again in a minute.' });
    }
    if (err?.message?.includes('safety')) {
      return res.status(400).json({ success: false, message: 'AI response blocked by safety filters. Please adjust your text.' });
    }
    res.status(500).json({ success: false, message: 'Failed to improve text. ' + (err?.message || '') });
  }
});

router.post('/compare-jd', authenticate, aiLimiter, async (req, res, next) => {
  try {
    const { resumeData, jobDescription } = req.body;
    if (!resumeData || !jobDescription) return res.status(400).json({ success: false, message: 'Resume data and JD are required' });

    const gemini = getGemini();
    const model = gemini.getGenerativeModel({
      model: 'gemini-flash-latest',
      generationConfig: { responseMimeType: 'application/json' },
    });

    const prompt = `You are an expert career coach and ATS software. Compare the user's resume JSON against the provided Job Description.
    
    Job Description:
    ${jobDescription}
    
    Resume JSON:
    ${JSON.stringify(resumeData)}
    
    Analyze the match and return a JSON object with this EXACT structure:
    {
      "matchPercentage": <number 0-100>,
      "missingKeywords": ["keyword1", "keyword2"],
      "suggestions": ["suggestion1", "suggestion2"],
      "interviewReadiness": "High/Medium/Low",
      "summary": "A brief 2 sentence summary of the comparison."
    }`;

    const result = await model.generateContent(prompt);
    const analysis = JSON.parse(result.response.text());
    res.json({ success: true, data: analysis });
  } catch (err) {
    next(err);
  }
});

router.post('/build', authenticate, aiLimiter, async (req, res) => {
  const { userData, targetCompany = '', templateId = 'classic' } = req.body;

  if (!userData || typeof userData !== 'object') {
    return res.status(400).json({ success: false, message: 'userData is required' });
  }

  // ── Set up SSE ──────────────────────────────────────────────────────────────
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Keep-alive ping every 15s
  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 15000);

  const sendEvent = ({ event, data }) => {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      // Client disconnected
    }
  };

  req.on('close', () => {
    clearInterval(keepAlive);
  });

  // ── Run agent ───────────────────────────────────────────────────────────────
  try {
    await runResumeAgent(userData, targetCompany, templateId, sendEvent);
  } catch (err) {
    console.error('[ResumeAgent] Error:', err);
    sendEvent({ event: 'error', data: { message: err.message || 'Agent failed. Please try again.' } });
  } finally {
    clearInterval(keepAlive);
    res.end();
  }
});

router.post('/export-docx', authenticate, async (req, res, next) => {
  try {
    const { userData } = req.body;
    if (!userData) return res.status(400).json({ success: false, message: 'userData required' });

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({ text: userData.personal?.name || 'Resume', heading: HeadingLevel.HEADING_1 }),
          new Paragraph({ text: `${userData.personal?.email || ''} | ${userData.personal?.phone || ''}` }),
          new Paragraph({ text: '' }),
          
          new Paragraph({ text: 'Experience', heading: HeadingLevel.HEADING_2 }),
          ...(userData.experience || []).map(exp => 
            new Paragraph({ text: `${exp.role} at ${exp.company} (${exp.duration})`, bullet: { level: 0 } })
          ),
          
          new Paragraph({ text: 'Projects', heading: HeadingLevel.HEADING_2 }),
          ...(userData.projects || []).map(proj => 
            new Paragraph({ text: `${proj.name} - ${proj.techStack}`, bullet: { level: 0 } })
          ),
          
          // Additional sections could be added fully here
        ],
      }],
    });

    const b64string = await Packer.toBase64String(doc);
    const buffer = Buffer.from(b64string, 'base64');

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', 'attachment; filename="resume.docx"');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
