import dotenv from 'dotenv';
dotenv.config();

import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

async function test() {
  try {
    const llm = new ChatGoogleGenerativeAI({
      apiKey: process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_CHAT_MODEL || 'gemini-2.0-flash-lite',
      temperature: 0.4,
      maxOutputTokens: 1024,
    });
    const res = await llm.invoke("Hi");
    console.log("Success:", res.content);
  } catch (err) {
    console.error("Error:", err.message);
  }
}

test();
