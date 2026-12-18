import { getGemini } from './embeddings.js';

export async function generateCodeforcesInsights(cfStats, globalTags) {
  try {
    const gemini = getGemini();
    const model = gemini.getGenerativeModel({
      model: process.env.GEMINI_CHAT_MODEL || 'gemini-flash-latest',
      generationConfig: { responseMimeType: 'application/json' },
    });

    // Simplify the tags to save prompt context
    const userTags = cfStats.problemsByTag || {};
    const globalTagsSummary = Object.entries(globalTags || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(t => `${t[0]}:${t[1]}`)
      .join(', ');

    const prompt = `You are a competitive programming coach. Analyze the following Codeforces statistics of a user and provide actionable insights in JSON format.
You should compare the user's solved tags to the global problemset distribution to accurately determine their weak topics.

User Stats:
- Current Rating: ${cfStats.rating}
- Max Rating: ${cfStats.maxRating}
- Total Solved: ${cfStats.problemsSolved}
- Average Solved Rating: ${cfStats.avgSolvedRating}
- Hardest Solved: ${cfStats.hardestSolved}
- Success Rate: ${cfStats.successRate}%
- Tag Breakdown (Top 5): ${JSON.stringify(cfStats.tagBreakdown?.slice(0, 5))}
- Contest Best Rank: ${cfStats.contestStats?.bestRank || 'N/A'}

Global Top 15 Tags (Topic:Count): ${globalTagsSummary}
User's Topic Counts: ${JSON.stringify(userTags)}

Based on this data, return a JSON object exactly matching this structure:
{
  "strongestTopics": ["string", "string"], // up to 3
  "weakestTopics": ["string", "string"], // up to 3
  "nextDifficulty": "string", // e.g. "1200-1400"
  "recommendedProblems": [
    { "name": "Problem Name", "link": "https://codeforces.com/...", "rating": 1200 }
  ], // exactly 2 recommendations
  "practiceRoadmap": "string", // short 2-3 sentences daily practice plan
  "readinessScore": 85, // 0-100 number on how ready they are for the next contest
  "nextMilestone": "string" // e.g. "Reach Specialist (1400)"
}

Keep your feedback highly professional, encouraging, and highly specific to the user's stats.
Return ONLY valid JSON.
`;

    const result = await model.generateContent(prompt);
    const jsonStr = result.response.text().trim();
    
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error('Failed to generate Codeforces insights:', error);
    return null; // Return null if AI fails to not break the pipeline
  }
}
