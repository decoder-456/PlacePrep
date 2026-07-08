import 'dotenv/config';
import { ragChat } from './ai/ragChain.js';
import mongoose from 'mongoose';
import connectDB from './config/db.js';

async function test() {
  try {
    await connectDB();
    console.log("Connected to DB");
    const { stream, sources } = await ragChat({
      question: "Hello",
      userProfile: {
        cgpa: 8,
        leetcodeRating: 1500,
        problemsSolved: 300,
        codeforcesRating: 1200,
        college: 'Test',
        branch: 'CS'
      },
      companyFilter: null,
    });
    console.log("Sources:", sources);
    for await (const chunk of stream) {
      process.stdout.write(chunk);
    }
    console.log("\nDone");
  } catch (err) {
    console.error("Test Error:", err);
  } finally {
    await mongoose.disconnect();
  }
}

test();
