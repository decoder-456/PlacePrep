/**
 * Shared Gemini clients.
 *
 * The RAG index is built with Gemini text-embedding-004, which returns
 * 768-dimensional vectors. The MongoDB Atlas vector index must use the same
 * dimension, and any old OpenAI 1536-dimensional index/documents must be
 * rebuilt before querying.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';

export const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2'; // Hardcoded fallback to fix 404
export const EMBEDDING_DIMENSIONS = Number(process.env.GEMINI_EMBEDDING_DIMENSIONS || 768);

let geminiClient = null;
let embeddingsClient = null;

export const getGoogleApiKey = () => process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;

export const getGemini = () => {
  if (!geminiClient) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) {
      throw new Error('GOOGLE_API_KEY (or GEMINI_API_KEY) is not set');
    }

    geminiClient = new GoogleGenerativeAI(apiKey);
  }

  return geminiClient;
};

export const getEmbeddings = () => {
  if (!embeddingsClient) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) {
      throw new Error('GOOGLE_API_KEY (or GEMINI_API_KEY) is not set');
    }

    embeddingsClient = new GoogleGenerativeAIEmbeddings({
      apiKey,
      model: EMBEDDING_MODEL,
    });
  }

  return embeddingsClient;
};

export const embeddings = {
  embedDocuments: (documents) => getEmbeddings().embedDocuments(documents),
  embedQuery: (document) => getEmbeddings().embedQuery(document),
};
