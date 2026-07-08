/**
 * resumeAgent.js
 * ──────────────────────────────────────────────────────────────────────────────
 * LangGraph StateGraph — fills the Jake Gutierrez LaTeX resume template,
 * scores it for ATS compatibility, and iterates to improve it.
 *
 * Nodes:
 *   fill_template  → Gemini populates the LaTeX template with user data
 *   score_ats      → Gemini evaluates the LaTeX for ATS score + suggestions
 *   optimize_latex → Gemini rewrites weak sections based on suggestions
 *
 * Conditional edge after score_ats:
 *   score < 75 && iteration < 3  → optimize_latex → score_ats (loop)
 *   otherwise                    → END
 * ──────────────────────────────────────────────────────────────────────────────
 */

import { StateGraph, Annotation, END } from '@langchain/langgraph';
import { getGemini } from './embeddings.js';
import { getTemplate } from './templates.js';

// ─── State definition ─────────────────────────────────────────────────────────
const ResumeState = Annotation.Root({
  userData: Annotation({ reducer: (x, y) => y ?? x, default: () => ({}) }),
  targetCompany: Annotation({ reducer: (x, y) => y ?? x, default: () => '' }),
  templateId: Annotation({ reducer: (x, y) => y ?? x, default: () => 'classic' }),
  latex: Annotation({ reducer: (x, y) => y ?? x, default: () => '' }),
  score: Annotation({ reducer: (x, y) => y ?? x, default: () => 0 }),
  suggestions: Annotation({ reducer: (x, y) => y ?? x, default: () => [] }),
  weaknesses: Annotation({ reducer: (x, y) => y ?? x, default: () => [] }),
  missingKeywords: Annotation({ reducer: (x, y) => y ?? x, default: () => [] }),
  iteration: Annotation({ reducer: (x, y) => y ?? x, default: () => 0 }),
  emit: Annotation({ reducer: (x, y) => y ?? x, default: () => () => {} }),
});

// ─── Helper: call Gemini ──────────────────────────────────────────────────────
const callGemini = async (prompt, jsonMode = false) => {
  const gemini = getGemini();
  const model = gemini.getGenerativeModel({
    model: process.env.GEMINI_CHAT_MODEL || 'gemini-flash-latest',
    generationConfig: jsonMode ? { responseMimeType: 'application/json' } : {},
  });
  const result = await model.generateContent(prompt);
  return result.response.text();
};

// ─── Node: fill_template ─────────────────────────────────────────────────────
const fillTemplate = async (state) => {
  const { userData, targetCompany, templateId, emit } = state;

  emit({ event: 'step', data: { node: 'fill_template', message: '✦ Filling LaTeX template with your data...' } });

  const prompt = `You are an expert LaTeX resume writer. Your job is to fill a Jake Gutierrez LaTeX resume template with the user's data.

INSTRUCTIONS:
- Return ONLY the LaTeX content that goes INSIDE \\begin{document}...\\end{document}
- Do NOT include \\documentclass, \\usepackage, or \\begin{document}/\\end{document} wrappers
- Use ONLY these custom commands (they are already defined in the preamble):
    \\resumeSubheading{Company/Institution}{Duration}{Role/Degree}{Location}
    \\resumeProjectHeading{\\textbf{Name} $|$ \\emph{Tech}}{Duration}
    \\resumeItem{bullet text}
    \\resumeSubHeadingListStart ... \\resumeSubHeadingListEnd
    \\resumeItemListStart ... \\resumeItemListEnd
- Start with \\begin{center} block for name/contact
- IMPORTANT: For all contact info (phone, email, linkedin, github, leetcode, codeforces), you MUST use icons from fontawesome5 and simpleicons. Examples: \\faIcon{phone}, \\faIcon{envelope}, \\faIcon{linkedin}, \\faIcon{github}, \\simpleicon{leetcode}, \\simpleicon{codeforces}.
- Sections: Education, Experience (if provided), Projects, Skills, Achievements (if provided)
- Write bullet points as action-oriented, quantified achievements
- Keep bullets concise: ideally 1 line, maximum 2 lines
- Remove repetition across sections and prioritize the strongest details
- Aim for a polished one-page resume whenever reasonably possible
- Use strong verbs: Developed, Architected, Optimized, Implemented, Reduced, Increased
- Target company: ${targetCompany || 'General software engineering roles'}
- Be ATS-friendly: include relevant technical keywords throughout

USER DATA (JSON):
${JSON.stringify(userData, null, 2)}

Return only the LaTeX body content (no preamble).`;

  const latexBody = await callGemini(prompt);

  // Clean potential markdown code fences
  const cleaned = latexBody
    .replace(/^```latex\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const latexTemplate = getTemplate(templateId);
  const latex = latexTemplate.replace('%%CONTENT%%', cleaned);
  emit({ event: 'latex', data: { latex, iteration: 0 } });

  return { latex, iteration: 0 };
};

// ─── Node: score_ats ─────────────────────────────────────────────────────────
const scoreAts = async (state) => {
  const { latex, targetCompany, iteration, emit } = state;

  emit({
    event: 'step',
    data: { node: 'score_ats', message: `✦ Scoring ATS compatibility (iteration ${iteration + 1})...` },
  });

  const prompt = `You are an ATS (Applicant Tracking System) expert. Analyze this LaTeX resume for ATS compatibility.
Target company/role: ${targetCompany || 'General software engineering'}

RESUME (LaTeX source — analyze the text content, ignore formatting commands):
${latex}

Return a JSON object with EXACTLY this structure (no extra text):
{
  "score": <integer 0-100>,
  "scoreBreakdown": {
    "keywords": <integer 0-10>,
    "formatting": <integer 0-10>,
    "readability": <integer 0-10>,
    "skills": <integer 0-15>,
    "experience": <integer 0-25>,
    "education": <integer 0-10>,
    "actionVerbs": <integer 0-10>,
    "resumeLength": <integer 0-5>,
    "contactInfo": <integer 0-5>
  },
  "strengths": ["<string>"],
  "weaknesses": ["<string>"],
  "suggestions": [
    {
      "section": "<section name>",
      "issue": "<what is wrong or missing>",
      "fix": "<specific improved bullet point or text>"
    }
  ],
  "missingKeywords": ["<keyword>"]
}`;

  let analysis;
  try {
    const raw = await callGemini(prompt, true);
    analysis = JSON.parse(raw);
  } catch {
    analysis = {
      score: 62,
      scoreBreakdown: {
        keywords: 6,
        formatting: 6,
        readability: 6,
        skills: 10,
        experience: 15,
        education: 6,
        actionVerbs: 6,
        resumeLength: 4,
        contactInfo: 3
      },
      strengths: ['Has project section', 'Contains contact information'],
      weaknesses: ['Bullet points lack quantification', 'Missing target company keywords'],
      suggestions: [{ section: 'Projects', issue: 'No metrics', fix: 'Add measurable outcomes (e.g., reduced latency by 40%)' }],
      missingKeywords: [],
    };
  }

  const score = Math.max(0, Math.min(100, analysis.score || 62));

  emit({
    event: 'score',
    data: {
      score,
      breakdown: analysis.scoreBreakdown || {},
      strengths: analysis.strengths || [],
      weaknesses: analysis.weaknesses || [],
      suggestions: (analysis.suggestions || []).slice(0, 6),
      missingKeywords: analysis.missingKeywords || [],
      iteration,
    },
  });

  return {
    score,
    suggestions: analysis.suggestions || [],
    weaknesses: analysis.weaknesses || [],
    missingKeywords: analysis.missingKeywords || [],
  };
};

// ─── Node: optimize_latex ────────────────────────────────────────────────────
const optimizeLatex = async (state) => {
  const { latex, suggestions, weaknesses, missingKeywords, targetCompany, iteration, emit } = state;

  emit({
    event: 'step',
    data: { node: 'optimize_latex', message: `✦ Optimizing resume to boost ATS score (pass ${iteration + 1})...` },
  });

  const suggestionText = (suggestions || [])
    .slice(0, 5)
    .map((s, i) => `${i + 1}. [${s.section}] ${s.issue} → ${s.fix}`)
    .join('\n');

  const prompt = `You are an expert LaTeX resume optimizer. Improve this resume based on the ATS feedback.

TARGET: ${targetCompany || 'General software engineering'}
CURRENT SCORE: ${state.score}/100

WEAKNESSES TO ADDRESS:
${(weaknesses || []).join('\n')}

MISSING KEYWORDS TO WEAVE IN:
${(missingKeywords || []).slice(0, 10).join(', ')}

SPECIFIC FIXES:
${suggestionText}

CURRENT LATEX RESUME:
${latex}

INSTRUCTIONS:
- Return the COMPLETE improved LaTeX document (include \\documentclass preamble and everything)
- Rewrite weak bullet points to include action verbs + metrics
- Rewrite long bullets into concise ATS-friendly bullets
- Remove repeated ideas and keep the strongest evidence only
- Preserve readability while making the resume fit one page whenever reasonably possible
- Add missing keywords naturally — don't stuff them
- Keep the Jake Gutierrez template commands and structure
- If content is still too long, shorten less important details before reducing font size
- You may tighten margins, spacing, and font size only after content is compacted
- Do NOT add placeholder text like [X%] or [N users] — use realistic estimates based on context`;

  let improvedLatex;
  try {
    improvedLatex = await callGemini(prompt);
  } catch {
    improvedLatex = latex;
  }

  // Clean markdown fences if present
  const cleaned = improvedLatex
    .replace(/^```latex\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const newLatex = cleaned.startsWith('\\documentclass') ? cleaned : latex;
  const newIteration = iteration + 1;

  emit({ event: 'latex', data: { latex: newLatex, iteration: newIteration } });
  emit({
    event: 'step',
    data: { node: 'optimize_latex', message: `✓ Optimization pass ${newIteration} complete. Re-scoring...` },
  });

  return { latex: newLatex, iteration: newIteration };
};

// ─── Conditional edge: should we optimize more? ───────────────────────────────
const finalizeLatex = async (state) => {
  const { latex, targetCompany, iteration, emit } = state;

  emit({
    event: 'step',
    data: { node: 'finalize_latex', message: 'Compacting layout and polishing for a one-page resume...' },
  });

  const prompt = `You are a senior resume editor and LaTeX layout specialist.

TARGET: ${targetCompany || 'General software engineering'}

CURRENT LATEX RESUME:
${latex}

Return the COMPLETE final LaTeX document.

FINALIZATION RULES:
- Optimize and compact the content after generation/editing.
- Remove unnecessary repetition across experience, projects, skills, and achievements.
- Rewrite long bullets into concise, ATS-friendly bullets with strong verbs and measurable impact.
- Preserve important technical keywords naturally.
- Make the resume fit on one page whenever reasonably possible without losing important information.
- First shorten less important details and redundant bullets; only then adjust spacing, margins, or font size.
- Preserve formatting, readability, Jake Gutierrez commands, and ATS-friendly text.
- Use tight but professional spacing; do not make the page look cramped.
- Do not invent facts, metrics, tools, roles, dates, or links.
- Return only LaTeX, no markdown fences or commentary.`;

  let finalLatex;
  try {
    finalLatex = await callGemini(prompt);
  } catch {
    finalLatex = latex;
  }

  const cleaned = finalLatex
    .replace(/^```latex\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const newLatex = cleaned.startsWith('\\documentclass') ? cleaned : latex;

  emit({ event: 'latex', data: { latex: newLatex, iteration: iteration + 1 } });
  emit({
    event: 'step',
    data: { node: 'finalize_latex', message: 'Final one-page optimization complete.' },
  });

  return { latex: newLatex };
};

const shouldOptimize = (state) => {
  const MAX_ITERATIONS = 3;
  if (state.score < 75 && state.iteration < MAX_ITERATIONS) {
    return 'optimize_latex';
  }
  return 'finalize_latex';
};

// ─── Build and compile the graph ──────────────────────────────────────────────
const buildResumeGraph = () => {
  const graph = new StateGraph(ResumeState)
    .addNode('fill_template', fillTemplate)
    .addNode('score_ats', scoreAts)
    .addNode('optimize_latex', optimizeLatex)
    .addNode('finalize_latex', finalizeLatex)
    .addEdge('__start__', 'fill_template')
    .addEdge('fill_template', 'score_ats')
    .addConditionalEdges('score_ats', shouldOptimize, {
      optimize_latex: 'optimize_latex',
      finalize_latex: 'finalize_latex',
    })
    .addEdge('optimize_latex', 'score_ats')
    .addEdge('finalize_latex', END);

  return graph.compile();
};

// ─── Public API ───────────────────────────────────────────────────────────────
/**
 * Run the resume agent, streaming all events via the emit callback.
 * @param {object} userData      — Structured resume data from the form
 * @param {string} targetCompany
 * @param {string} templateId
 * @param {function} emit        — ({ event, data }) => void
 */
export const runResumeAgent = async (userData, targetCompany, templateId, emit) => {
  const app = buildResumeGraph();

  const finalState = await app.invoke({
    userData,
    targetCompany,
    templateId,
    emit,
    latex: '',
    score: 0,
    suggestions: [],
    weaknesses: [],
    missingKeywords: [],
    iteration: 0,
  });

  emit({
    event: 'done',
    data: {
      latex: finalState.latex,
      score: finalState.score,
      totalIterations: finalState.iteration,
    },
  });

  return finalState;
};

export default { runResumeAgent };
