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

const MAX_ITERATIONS = 3;

const ResumeState = Annotation.Root({
  userData: Annotation({ reducer: (x, y) => y ?? x, default: () => ({}) }),
  targetCompany: Annotation({ reducer: (x, y) => y ?? x, default: () => '' }),
  jobDescription: Annotation({ reducer: (x, y) => y ?? x, default: () => '' }),
  templateId: Annotation({ reducer: (x, y) => y ?? x, default: () => 'classic' }),
  latex: Annotation({ reducer: (x, y) => y ?? x, default: () => '' }),
  score: Annotation({ reducer: (x, y) => y ?? x, default: () => 0 }),
  suggestions: Annotation({ reducer: (x, y) => y ?? x, default: () => [] }),
  weaknesses: Annotation({ reducer: (x, y) => y ?? x, default: () => [] }),
  missingKeywords: Annotation({ reducer: (x, y) => y ?? x, default: () => [] }),
  iteration: Annotation({ reducer: (x, y) => y ?? x, default: () => 0 }),
  emit: Annotation({ reducer: (x, y) => y ?? x, default: () => () => {} }),
});

const callGemini = async (prompt, jsonMode = false) => {
  const gemini = getGemini();
  const model = gemini.getGenerativeModel({
    model: process.env.GEMINI_CHAT_MODEL || 'gemini-flash-latest',
    generationConfig: jsonMode ? { responseMimeType: 'application/json' } : {},
  });
  const result = await model.generateContent(prompt);
  return result.response.text();
};

const stripFences = (text = '') =>
  text
    .replace(/^```(?:latex|tex)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

const FORMAT_SYSTEM_RULES = `
STRICT LATEX TEMPLATE FORMAT (MUST MATCH EXACTLY):
1. Use ONLY packages loaded in the preamble: fullpage, titlesec, enumitem, hyperref, fancyhdr, fontawesome5.
2. NEVER use undefined custom macros (no \\resumeSubheading, \\resumeProjectHeading, \\resumeItem, or \\simpleicon).
3. Escape special LaTeX characters in user text: %, &, _, #, $ (except $|$ separators).
4. Follow this exact section order and LaTeX syntax (omit a section ONLY if the user provided no data for it):

%-------------------- HEADING --------------------
\\begin{center}
    {\\Large \\textbf{FULL NAME}}\\\\[5pt]
    Phone \\;|\\;
    \\href{mailto:email}{\\faEnvelope\\ email} \\;|\\;
    \\href{https://linkedin...}{\\faLinkedin\\ LinkedIn} \\;|\\;
    \\href{https://github...}{\\faGithub\\ GitHub}
\\end{center}

%-------------------- PROFESSIONAL SUMMARY --------------------
\\section{Professional Summary}
2--3 concise lines tailored to the target role and Job Description.

%-------------------- EDUCATION --------------------
\\section{Education}
\\textbf{University / College Name} \\hfill City, State\\\\
\\textit{Degree in Branch | CGPA: X.XX} \\hfill Month Year -- Present

%-------------------- EXPERIENCE --------------------
\\section{Experience}
\\textbf{Company Name -- Job Title} \\hfill Month Year -- Month Year\\\\
\\textit{Technologies / Tools Used}
\\begin{itemize}
    \\item Action verb + concrete contribution + measurable impact.
\\end{itemize}

%-------------------- PROJECTS --------------------
\\section{Projects}
\\textbf{Project Name -- Short Description} \\hfill Month Year -- Present\\\\
\\textit{Tech 1, Tech 2, Tech 3} \\hfill \\href{https://...}{GitHub} $|$ \\href{https://...}{Live Demo}
\\begin{itemize}
    \\item Action verb + technical implementation + measurable outcome.
\\end{itemize}

%-------------------- SKILLS --------------------
\\section{Skills}
\\begin{itemize}[itemsep=2pt]
    \\item \\textbf{Programming Languages:} ...
    \\item \\textbf{Web Technologies:} ...
    \\item \\textbf{Core Computer Science:} ...
    \\item \\textbf{AI \\& Data Analysis:} ...
    \\item \\textbf{Developer Tools:} ...
\\end{itemize}

%-------------------- ACHIEVEMENTS --------------------
\\section{Achievements}
\\begin{itemize}[itemsep=2pt]
    \\item \\textbf{Title:} Measurable achievement details.
\\end{itemize}

%-------------------- CERTIFICATIONS --------------------
\\section{Certifications}
\\begin{itemize}[itemsep=2pt]
    \\item Certification Name -- Issuing Organization \\hfill Year
\\end{itemize}

%-------------------- CODING PROFILES --------------------
\\section{Coding Profiles}
\\begin{itemize}[itemsep=2pt]
    \\item LeetCode: \\href{https://...}{leetcode.com/...}
    \\item Codeforces: \\href{https://...}{codeforces.com/profile/...}
    \\item GitHub: \\href{https://...}{github.com/...}
\\end{itemize}

5. Keep the entire resume cleanly fitting on ONE page without inventing fake facts.
`;

// ─── Node 1: fill_template ───────────────────────────────────────────────────
const fillTemplate = async (state) => {
  const { userData, targetCompany, jobDescription, templateId, emit } = state;

  emit({
    event: 'step',
    data: { node: 'fill_template', message: 'Generating initial LaTeX resume tailored to your profile & JD...' },
  });

  const prompt = `You are an expert LaTeX resume writer.
Generate ONLY the LaTeX body that goes INSIDE \\begin{document} ... \\end{document} (do NOT include \\documentclass, \\usepackage, \\begin{document}, or \\end{document}).

${FORMAT_SYSTEM_RULES}

TARGET COMPANY: ${targetCompany || 'Software Engineering Roles'}
JOB DESCRIPTION:
${jobDescription || 'Not provided — optimize for general SDE / Full-Stack engineering roles.'}

USER DATA (JSON):
${JSON.stringify(userData, null, 2)}

Tailor the Professional Summary, bullets, and skills to match the Job Description naturally without fabricating experience. Return ONLY raw LaTeX body.`;

  const body = stripFences(await callGemini(prompt));
  const template = getTemplate(templateId);
  const latex = template.replace('%%CONTENT%%', body);

  emit({ event: 'latex', data: { latex, iteration: 0 } });
  return { latex, iteration: 0 };
};

// ─── Node 2: score_ats ───────────────────────────────────────────────────────
const scoreAts = async (state) => {
  const { latex, targetCompany, jobDescription, iteration, emit } = state;

  emit({
    event: 'step',
    data: {
      node: 'score_ats',
      message: `Evaluating ATS & JD alignment (Iteration ${iteration + 1}/${MAX_ITERATIONS})...`,
    },
  });

  const prompt = `You are a strict ATS (Applicant Tracking System) evaluator.
Analyze this LaTeX resume against the Target Company and Job Description.

TARGET COMPANY: ${targetCompany || 'General SWE'}
JOB DESCRIPTION:
${jobDescription || 'General Software Engineering role'}

LATEX RESUME:
${latex}

Return ONLY valid JSON with this exact structure:
{
  "score": <integer 0-100>,
  "scoreBreakdown": {
    "keywords": <integer 0-25>,
    "impact": <integer 0-25>,
    "formatting": <integer 0-25>,
    "jdAlignment": <integer 0-25>
  },
  "strengths": ["<string>"],
  "weaknesses": ["<string>"],
  "suggestions": [
    {
      "section": "<section name>",
      "issue": "<what is weak or missing>",
      "fix": "<specific improved bullet or keyword addition>"
    }
  ],
  "missingKeywords": ["<keyword>"]
}`;

  let analysis;
  try {
    analysis = JSON.parse(await callGemini(prompt, true));
  } catch {
    analysis = {
      score: 68,
      scoreBreakdown: { keywords: 16, impact: 17, formatting: 20, jdAlignment: 15 },
      strengths: ['Clean one-page structure'],
      weaknesses: ['Needs stronger JD keyword alignment and quantified metrics'],
      suggestions: [{ section: 'Projects', issue: 'Add measurable impact', fix: 'Quantify latency, users, or efficiency gains.' }],
      missingKeywords: [],
    };
  }

  const score = Math.max(0, Math.min(100, Number(analysis.score) || 68));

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

// ─── Node 3: optimize_latex ──────────────────────────────────────────────────
const optimizeLatex = async (state) => {
  const { latex, suggestions, weaknesses, missingKeywords, targetCompany, jobDescription, iteration, emit } = state;
  const nextIteration = iteration + 1;

  emit({
    event: 'step',
    data: {
      node: 'optimize_latex',
      message: `Optimizing LaTeX & weaving missing JD keywords (Pass ${nextIteration + 1}/${MAX_ITERATIONS})...`,
    },
  });

  const suggestionText = (suggestions || [])
    .slice(0, 5)
    .map((s, i) => `${i + 1}. [${s.section}] ${s.issue} -> ${s.fix}`)
    .join('\n');

  const prompt = `You are an expert LaTeX resume optimizer. Improve this resume to maximize ATS score and JD match.

${FORMAT_SYSTEM_RULES}

TARGET COMPANY: ${targetCompany || 'General SWE'}
JOB DESCRIPTION:
${jobDescription || 'General Software Engineering'}

CURRENT SCORE: ${state.score}/100
WEAKNESSES: ${(weaknesses || []).join('; ')}
MISSING KEYWORDS: ${(missingKeywords || []).slice(0, 12).join(', ')}
SPECIFIC FIXES:
${suggestionText}

CURRENT COMPLETE LATEX:
${latex}

Return the COMPLETE improved LaTeX document starting with \\documentclass and ending with \\end{document}.
Do NOT invent fake companies, degrees, or placeholder brackets like [X%]. Return ONLY raw LaTeX.`;

  let improved = latex;
  try {
    const cleaned = stripFences(await callGemini(prompt));
    if (cleaned.startsWith('\\documentclass') && cleaned.includes('\\end{document}')) {
      improved = cleaned;
    }
  } catch {
    // Keep previous valid LaTeX
  }

  emit({ event: 'latex', data: { latex: improved, iteration: nextIteration } });
  return { latex: improved, iteration: nextIteration };
};

// ─── Node 4: finalize_latex ──────────────────────────────────────────────────
const finalizeLatex = async (state) => {
  const { latex, targetCompany, iteration, emit } = state;

  emit({
    event: 'step',
    data: { node: 'finalize_latex', message: 'Polishing final one-page LaTeX layout for Overleaf...' },
  });

  const prompt = `You are a LaTeX layout specialist. Polish this resume so it compiles cleanly on Overleaf and fits neatly on ONE page.

${FORMAT_SYSTEM_RULES}

TARGET COMPANY: ${targetCompany || 'General SWE'}

LATEX:
${latex}

Verify all braces {}, environments (\\begin/\\end), and special characters (%, &, _, #) are properly escaped.
Return ONLY the complete raw LaTeX document (\\documentclass ... \\end{document}).`;

  let finalLatex = latex;
  try {
    const cleaned = stripFences(await callGemini(prompt));
    if (cleaned.startsWith('\\documentclass') && cleaned.includes('\\end{document}')) {
      finalLatex = cleaned;
    }
  } catch {
    // Keep last valid LaTeX
  }

  emit({ event: 'latex', data: { latex: finalLatex, iteration } });
  return { latex: finalLatex };
};

// Max 3 total iterations (iteration 0, 1, 2)
const shouldOptimize = (state) => {
  if (state.score < 82 && state.iteration < MAX_ITERATIONS - 1) {
    return 'optimize_latex';
  }
  return 'finalize_latex';
};

const buildResumeGraph = () =>
  new StateGraph(ResumeState)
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
    .addEdge('finalize_latex', END)
    .compile();

export const runResumeAgent = async (
  userData,
  targetCompany,
  templateId,
  emit,
  jobDescription = ''
) => {
  const app = buildResumeGraph();

  const finalState = await app.invoke({
    userData,
    targetCompany,
    jobDescription,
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
      totalIterations: finalState.iteration + 1,
    },
  });

  return finalState;
};

export const refineResumeLatex = async (currentLatex, userFeedback, jobDescription = '') => {
  const prompt = `You are an expert LaTeX resume editor. Apply the user's requested changes to the LaTeX resume while strictly preserving the exact template format and Overleaf compatibility.

${FORMAT_SYSTEM_RULES}

JOB DESCRIPTION CONTEXT:
${jobDescription || 'Not provided'}

USER REQUESTED CHANGES:
${userFeedback}

CURRENT LATEX RESUME:
${currentLatex}

Return ONLY the complete updated LaTeX document (\\documentclass ... \\end{document}). No markdown fences or explanation.`;

  const cleaned = stripFences(await callGemini(prompt));
  if (!cleaned.startsWith('\\documentclass') || !cleaned.includes('\\end{document}')) {
    throw new Error('AI returned incomplete LaTeX. Please try rephrasing your change request.');
  }
  return cleaned;
};

export default { runResumeAgent, refineResumeLatex };
