/**
 * LangChain LCEL RAG chain for placement advisor chat.
 *
 * Pipeline:
 *   1. If prior chatHistory exists, rewrite follow-up into a standalone search query.
 *   2. Retrieve top-k documents from MongoDB Atlas Vector Search using the standalone query.
 *   3. Build a multi-turn prompt with user profile, chat_history window, and retrieved context.
 *   4. Stream through Gemini and parse to strings for the SSE controller.
 */

import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { StringOutputParser } from "@langchain/core/output_parsers";
import {
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { getVectorStore } from "./vectorStore.js";
import { getGoogleApiKey } from "./embeddings.js";

const MAX_HISTORY_MESSAGES = 10; // Last 5 user+assistant turns
const MAX_REWRITE_HISTORY = 6; // Last 3 turns for fast query condensation

let llm = null;
let rewriterLlm = null;

function getLlm() {
  if (!llm) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) {
      throw new Error("GOOGLE_API_KEY (or GEMINI_API_KEY) is not set");
    }

    llm = new ChatGoogleGenerativeAI({
      apiKey,
      model: process.env.GEMINI_CHAT_MODEL || "gemini-flash-latest",
      temperature: 0.35,
      maxOutputTokens: 2500,
    });
  }

  return llm;
}

function getRewriterLlm() {
  if (!rewriterLlm) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) {
      throw new Error("GOOGLE_API_KEY (or GEMINI_API_KEY) is not set");
    }

    rewriterLlm = new ChatGoogleGenerativeAI({
      apiKey,
      model: process.env.GEMINI_CHAT_MODEL || "gemini-flash-latest",
      temperature: 0,
      maxOutputTokens: 150,
    });
  }

  return rewriterLlm;
}

const rewritePrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You rewrite follow-up placement prep questions into standalone search queries for a vector database of senior interview experiences.
Given the recent conversation and the user's latest message, output ONLY a single self-contained search query (max 30 words).
- Resolve pronouns and references ("it", "week 2", "that company", "those resources") using the conversation history.
- Preserve company names, roles, and technical topics mentioned earlier.
- If the latest message is already standalone, return it unchanged.
- Do NOT answer the question and do NOT add quotes or explanations.`,
  ],
  new MessagesPlaceholder("chat_history"),
  ["human", "Latest user message: {question}\n\nStandalone search query:"],
]);

const promptTemplate = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are PlacePrep AI Coach, an expert placement advisor for engineering students at PlaceHub.
Your goal is to deliver crisp, highly organized, actionable placement advice grounded in senior experiences and tailored to the student's actual profile.

Formatting Rules (follow strictly):
1. Start with a brief 1–2 sentence **direct takeaway** answering the question immediately (no "Great question!" filler).
2. Organize the answer into 2–4 clear sections using \`###\` Markdown headings (e.g., \`### Interview Round Breakdown\`, \`### Key Topics to Prioritize\`, \`### Your Action Plan\`).
3. Keep paragraphs short (max 2–3 lines). Use bullet points with **bold lead-ins** (e.g., \`- **DSA Focus:** Prioritize graphs and DP...\`) or numbered lists for sequential prep plans.
4. Use a compact Markdown table when comparing rounds, timelines, ratings, or study resources.
5. Reference senior experiences naturally when present in the context (e.g., *"Seniors placed at Amazon (2025) highlighted..."*). If the retrieved context lacks specifics, clearly supplement with general industry guidance without fabricating senior quotes.
6. Build naturally on prior turns in the conversation without repeating advice already covered unless asked.
7. End with a short \`### Next Steps for Your Profile\` section (2–3 concrete actions calibrated to the student's CGPA, LeetCode, and Codeforces metrics).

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
  new MessagesPlaceholder("chat_history"),
  ["human", "{question}"],
]);

function toLangChainMessages(history = [], limit = MAX_HISTORY_MESSAGES) {
  if (!Array.isArray(history) || history.length === 0) return [];

  return history
    .slice(-limit)
    .filter((m) => m?.content && (m.role === "user" || m.role === "assistant"))
    .map((m) => {
      // Trim overly long past assistant responses so they don't dominate context
      const text =
        m.role === "assistant" && m.content.length > 1800
          ? `${m.content.slice(0, 1800)}\n...[truncated]`
          : m.content;
      return m.role === "user" ? new HumanMessage(text) : new AIMessage(text);
    });
}

async function rewriteQueryWithHistory(
  question,
  chatHistory = [],
  companyFilter = "",
) {
  if (!Array.isArray(chatHistory) || chatHistory.length === 0) {
    return companyFilter ? `${companyFilter} ${question}` : question;
  }

  try {
    const rewriteChain = RunnableSequence.from([
      rewritePrompt,
      getRewriterLlm(),
      new StringOutputParser(),
    ]);

    const rewritten = await rewriteChain.invoke({
      chat_history: toLangChainMessages(chatHistory, MAX_REWRITE_HISTORY),
      question,
    });

    const cleaned = rewritten.trim().replace(/^["']|["']$/g, "");
    return cleaned || question;
  } catch (err) {
    console.warn(
      "[RAG] Query rewrite failed, falling back to raw question:",
      err.message,
    );
    return question;
  }
}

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
    return "No specific senior experiences matched this query. Provide structured, actionable general placement advice.";
  }

  return docs
    .map((doc, index) => {
      const company = doc.metadata.company || "Unknown";
      const role = doc.metadata.role || "";
      const year = doc.metadata.year || "";

      return `[Source ${index + 1} - ${company}, ${role}, ${year}]\n${doc.pageContent}`;
    })
    .join("\n\n---\n\n");
}

function deduplicateSources(docs) {
  const seen = new Set();
  const unique = [];

  for (const doc of docs || []) {
    const company = doc.metadata?.company || "";
    const role = doc.metadata?.role || "";
    const year = doc.metadata?.year || "";
    const author = doc.metadata?.author || "";
    const sourceId = doc.metadata?.sourceId || "";

    const key =
      sourceId || `${company}|${role}|${year}|${author}`.toLowerCase();
    if (!key || seen.has(key)) continue;

    seen.add(key);
    unique.push({ company, role, year, author, sourceId });
  }

  return unique;
}

export async function ragChat({
  question,
  userProfile,
  companyFilter,
  chatHistory = [],
}) {
  // 1. Condense follow-up into a standalone retrieval query when conversation history exists
  const standaloneQuery = await rewriteQueryWithHistory(
    question,
    chatHistory,
    companyFilter,
  );

  // 2. Retrieve relevant senior experiences from Atlas Vector Search
  const vectorStore = getVectorStore();
  const retriever = vectorStore.asRetriever({
    k: 5,
    filter: buildCompanyFilter(companyFilter),
  });

  const retrievedDocs = await retriever.invoke(standaloneQuery);

  // 3. Stream response with sliding conversation window
  const chain = RunnableSequence.from([
    promptTemplate,
    getLlm(),
    new StringOutputParser(),
  ]);

  const stream = await chain.stream({
    question,
    chat_history: toLangChainMessages(chatHistory, MAX_HISTORY_MESSAGES),
    context: formatDocs(retrievedDocs),
    cgpa: userProfile?.cgpa || "N/A",
    leetcodeRating:
      userProfile?.cpStats?.leetcode?.contestRating ||
      userProfile?.leetcodeRating ||
      "N/A",
    problemsSolved:
      userProfile?.cpStats?.leetcode?.totalSolved ||
      userProfile?.problemsSolved ||
      "N/A",
    codeforcesRating:
      userProfile?.cpStats?.codeforces?.rating ||
      userProfile?.codeforcesRating ||
      "N/A",
    college: userProfile?.college || "N/A",
    branch: userProfile?.branch || "N/A",
  });

  const sources = deduplicateSources(retrievedDocs);

  return { stream, sources, standaloneQuery };
}
