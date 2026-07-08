import 'dotenv/config';
import { getVectorStore } from './ai/vectorStore.js';
import { getEmbeddings } from './ai/embeddings.js';

async function test() {
  try {
    console.log("1. Generating embedding...");
    const embeddings = getEmbeddings();
    const res = await embeddings.embedQuery("Hello");
    console.log("Embedding done. Dim:", res.length);

    console.log("2. Querying vector store...");
    const vectorStore = getVectorStore();
    const retriever = vectorStore.asRetriever({ k: 5 });
    const docs = await retriever.invoke("Hello");
    console.log("Retriever done. Docs:", docs.length);
    
    process.exit(0);
  } catch (err) {
    console.error("Test Error:", err);
    process.exit(1);
  }
}

test();
