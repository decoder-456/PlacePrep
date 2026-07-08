import dotenv from 'dotenv';
dotenv.config();

import { GoogleGenerativeAI } from '@google/generative-ai';

async function list() {
  try {
    const ai = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY);
    // There isn't a direct listModels in the JS SDK? Let's check using fetch
    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const data = await res.json();
    console.log(data.models.map(m => m.name).join('\n'));
  } catch (err) {
    console.error("Error:", err.message);
  }
}

list();
