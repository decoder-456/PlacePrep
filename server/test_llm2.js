import 'dotenv/config';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

async function testModel(modelName) {
  try {
    console.log(`Testing ${modelName}...`);
    const llm = new ChatGoogleGenerativeAI({
      apiKey: process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY,
      model: modelName,
      maxRetries: 0,
    });
    const res = await llm.invoke("Hi");
    console.log(`SUCCESS: ${modelName} returned: ${res.content}`);
    return true;
  } catch (err) {
    console.log(`FAILED: ${modelName} - ${err.message}`);
    return false;
  }
}

async function run() {
  const models = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-pro'];
  for (const model of models) {
    const success = await testModel(model);
    if (success) break;
  }
  process.exit(0);
}

run();
