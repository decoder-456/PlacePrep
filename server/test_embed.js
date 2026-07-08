import 'dotenv/config';
import { getEmbeddings } from './ai/embeddings.js';

async function test() {
  try {
    console.log("Generating embeddings...");
    const embeddings = getEmbeddings();
    const res = await embeddings.embedQuery("Hello");
    console.log("Success! Dimension:", res.length);
  } catch (err) {
    console.error("Test Error:", err);
  }
}

test();
