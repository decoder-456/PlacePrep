/**
 * ragPipeline.js — LEGACY shim. Only getProfileSuggestions remains here.
 *
 * The following functions have been moved to dedicated LangChain modules:
 *   - ragChat            → server/ai/ragChain.js
 *   - ingestExperience   → server/ai/ingest.js
 *   - ingestAllExperiences → server/ai/ingest.js
 *   - chunkText / embedChunks / embedQuery → server/ai/chunking.js + embeddings.js
 *
 * getProfileSuggestions is kept here (uses raw @google/generative-ai SDK)
 * because it is a quick non-RAG call and works fine as-is.
 */

import { getGemini } from './embeddings.js';

/**
 * Generate 5 specific, actionable improvement tips for a student's profile.
 * Uses raw Gemini SDK (not LangChain) — JSON mode not available in LangChain
 * wrapper without extra configuration.
 *
 * @param {object} userProfile
 * @param {object} cpStats
 * @returns {Promise<string[]>}
 */
export const getProfileSuggestions = async (userProfile, cpStats) => {
  const gemini = getGemini();
  const model = gemini.getGenerativeModel({
    model: process.env.GEMINI_CHAT_MODEL || 'gemini-flash-latest',
    generationConfig: {
      responseMimeType: 'application/json',
    },
  });

  const profileSummary = `
Student Profile:
- CGPA: ${userProfile.cgpa || 'N/A'}
- Branch: ${userProfile.branch || 'N/A'}
- Graduation Year: ${userProfile.graduationYear || 'N/A'}
- LeetCode problems: ${cpStats?.leetcode?.totalSolved || 0}
- LeetCode rating: ${cpStats?.leetcode?.contestRating || 0}
- Codeforces rating: ${cpStats?.codeforces?.rating || 0}
- Total problems solved: ${cpStats?.aggregated?.totalProblems || 0}
- Current streak: ${cpStats?.aggregated?.overallStreak || 0} days
  `.trim();

  const prompt = `You are a placement preparation advisor. Give exactly 5 specific, actionable improvement tips for this student. Return as JSON object with format {"tips": ["tip1", "tip2", ... ]}.
Based on this profile:
${profileSummary}`;

  const response = await model.generateContent(prompt);
  const content = JSON.parse(response.response.text());
  return content.tips || content.suggestions || [];
};

export default { getProfileSuggestions };
