/**
 * LangChain LCEL RAG chain for placement advisor chat.
 *
 * Pipeline:
 *   1. Retrieve top-k documents from MongoDB Atlas Vector Search.
 *   2. Build a prompt with user profile and retrieved context.
 *   3. Stream through Gemini.
 *   4. Parse streamed output to strings for the SSE controller.
 */

import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { getVectorStore } from './vectorStore.js';
import { getGoogleApiKey } from './embeddings.js';

let llm = null;

function getLlm() {
  if (!llm) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) {
      throw new Error('GOOGLE_API_KEY (or GEMINI_API_KEY) is not set');
    }

    llm = new ChatGoogleGenerativeAI({
      apiKey,
      model: process.env.GEMINI_CHAT_MODEL || 'gemini-flash-latest',
      temperature: 0.4,
      maxOutputTokens: 1024,
    });
  }

  return llm;
}

const promptTemplate = ChatPromptTemplate.fromMessages([
  [
    'system',
    `You are CareerVerse AI, an expert placement advisor for engineering students at PlaceHub.
Use the senior placement experiences in the context below to give specific, actionable advice.
If the context does not fully answer the question, supplement with your general knowledge.
Always be encouraging and specific. Format your response with markdown.

User Profile:
- CGPA: {cgpa}
- LeetCode rating: {leetcodeRating}
- Problems solved: {problemsSolved}
- Codeforces rating: {codeforcesRating}
- College: {college}
- Branch: {branch}

Context from senior placement experiences:
{context}`,
  ],
  ['human', '{question}'],
]);

function buildCompanyFilter(companyFilter) {
  const company = companyFilter?.trim();
  if (!company) return undefined;

  return {
    preFilter: {
      company: { $eq: company },
    },
  };
}

function formatDocs(docs) {
  if (!docs || docs.length === 0) {
    return 'No specific senior experiences found. Providing general advice.';
  }

  return docs
    .map((doc, index) => {
      const company = doc.metadata.company || 'Unknown';
      const role = doc.metadata.role || '';
      const year = doc.metadata.year || '';

      return `[Source ${index + 1} - ${company}, ${role}, ${year}]\n${doc.pageContent}`;
    })
    .join('\n\n---\n\n');
}

export async function ragChat({ question, userProfile, companyFilter }) {
  const vectorStore = getVectorStore();
  const retriever = vectorStore.asRetriever({
    k: 5,
    filter: buildCompanyFilter(companyFilter),
  });

  const retrievedDocs = await retriever.invoke(question);

  const chain = RunnableSequence.from([
    promptTemplate,
    getLlm(),
    new StringOutputParser(),
  ]);

  const stream = await chain.stream({
    question,
    context: formatDocs(retrievedDocs),
    cgpa: userProfile?.cgpa || 'N/A',
    leetcodeRating:
      userProfile?.cpStats?.leetcode?.contestRating ||
      userProfile?.leetcodeRating ||
      'N/A',
    problemsSolved:
      userProfile?.cpStats?.leetcode?.totalSolved ||
      userProfile?.problemsSolved ||
      'N/A',
    codeforcesRating:
      userProfile?.cpStats?.codeforces?.rating ||
      userProfile?.codeforcesRating ||
      'N/A',
    college: userProfile?.college || 'N/A',
    branch: userProfile?.branch || 'N/A',
  });

  const sources = retrievedDocs.map((doc) => ({
    company: doc.metadata.company || '',
    role: doc.metadata.role || '',
    year: doc.metadata.year || '',
    author: doc.metadata.author || '',
  }));

  return { stream, sources };
}
