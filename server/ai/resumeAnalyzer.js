import { getGemini } from './embeddings.js';

/**
 * Analyze a resume JSON and return ATS score, missing keywords, and improvement suggestions.
 */
export const analyzeResume = async (resumeData, targetCompany = '', targetRole = '') => {
  const gemini = getGemini();
  const model = gemini.getGenerativeModel({
    model: 'gemini-flash-latest',
    generationConfig: {
      responseMimeType: 'application/json',
    },
  });

  // Flatten resume sections into readable text
  const resumeText = flattenResumeToText(resumeData);

  const prompt = `You are an expert ATS (Applicant Tracking System) resume analyzer and career coach.
Analyze the provided resume for ATS compatibility and provide detailed, actionable feedback.
${targetCompany ? `Target Company: ${targetCompany}` : ''}
${targetRole ? `Target Role: ${targetRole}` : ''}

Please analyze this resume:

${resumeText}

Return your analysis as a JSON object with EXACTLY this structure:
{
  "score": <number 0-100>,
  "scoreBreakdown": {
    "formatting": <number 0-25>,
    "keywords": <number 0-25>,
    "quantification": <number 0-25>,
    "structure": <number 0-25>
  },
  "missing": [<string>],
  "suggestions": [
    {
      "section": "<section name>",
      "original": "<original text or empty>",
      "improved": "<improved version>",
      "reason": "<why this improvement helps>"
    }
  ],
  "strengths": [<string>],
  "weaknesses": [<string>],
  "keywords": {
    "found": [<string>],
    "missing": [<string>]
  }
}`;

  const response = await model.generateContent(prompt);
  const analysis = JSON.parse(response.response.text());

  return {
    score: Math.max(0, Math.min(100, analysis.score || 0)),
    scoreBreakdown: analysis.scoreBreakdown || {},
    missing: analysis.missing || [],
    suggestions: (analysis.suggestions || []).slice(0, 10),
    strengths: analysis.strengths || [],
    weaknesses: analysis.weaknesses || [],
    keywords: analysis.keywords || { found: [], missing: [] },
  };
};

/**
 * Convert resume JSON sections into readable plain text.
 */
const flattenResumeToText = (resumeData) => {
  if (!resumeData?.sections) return 'No resume content provided';

  const lines = [`Resume Title: ${resumeData.title || 'Untitled'}`];

  const sortedSections = [...(resumeData.sections || [])].sort(
    (a, b) => (a.order || 0) - (b.order || 0)
  );

  for (const section of sortedSections) {
    lines.push(`\n== ${section.title || section.type?.toUpperCase()} ==`);

    for (const item of section.items || []) {
      const fields = item.fields instanceof Map ? Object.fromEntries(item.fields) : item.fields || {};
      const fieldText = Object.entries(fields)
        .map(([key, val]) => `${key}: ${val}`)
        .join(' | ');
      if (fieldText) lines.push(`  • ${fieldText}`);
    }
  }

  return lines.join('\n');
};

export default { analyzeResume };
