import 'dotenv/config';
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';

async function test() {
  try {
    const embeddings = new GoogleGenerativeAIEmbeddings({
      apiKey: process.env.GOOGLE_API_KEY,
      model: "gemini-embedding-001",
    });
    const res = await embeddings.embedQuery("Hello");
    console.log("gemini-embedding-001 Dimension:", res.length);
  } catch (err) {
    console.error("Test Error:", err);
  }
}

test();
