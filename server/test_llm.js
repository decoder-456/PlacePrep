import 'dotenv/config';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

async function test() {
  try {
    console.log("3. Testing LLM...");
    const llm = new ChatGoogleGenerativeAI({
      apiKey: process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_CHAT_MODEL || 'gemini-2.0-flash-lite',
      temperature: 0.4,
      maxOutputTokens: 1024,
      maxRetries: 0,
    });
    console.log("Model initialized, invoking...");
    const res = await llm.invoke("Hello, are you there?");
    console.log("LLM response:", res.content);
    process.exit(0);
  } catch (err) {
    console.error("Test Error:", err.message);
    process.exit(1);
  }
}

test();
