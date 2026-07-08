/**
 * chunking.js — LangChain text splitting for placement experiences.
 *
 * Uses RecursiveCharacterTextSplitter which intelligently splits on paragraph
 * breaks, newlines, and sentence boundaries before falling back to spaces.
 */

import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

export const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 500,
  chunkOverlap: 50,
  separators: ['\n\n', '\n', '. ', ' '],
});

/**
 * Convert an Experience Mongoose document into an array of LangChain Document
 * objects ready for embedding + vector store insertion.
 *
 * @param {import('../models/Experience.js').default} experience
 * @returns {Promise<import('@langchain/core/documents').Document[]>}
 */
export async function chunkExperience(experience) {
  const roundsSummary = (experience.rounds || [])
    .map((r) => `${r.name} (${r.type}): ${r.tips || ''}`)
    .join('\n');

  const fullText = `
Company: ${experience.company}
Role: ${experience.role}
Year: ${experience.year}
CGPA at placement: ${experience.cgpaAtPlacement || 'N/A'}
Package: ${experience.packageOffered ? `${experience.packageOffered} LPA` : 'Not disclosed'}
Prep duration: ${experience.prepDuration || 'N/A'}
Resources used: ${(experience.resourcesUsed || []).join(', ')}
Tags: ${(experience.tags || []).join(', ')}
General tips: ${experience.generalTips || ''}
Rounds:
${roundsSummary}
  `.trim();

  const metadata = {
    sourceId: experience._id.toString(),
    sourceType: 'experience',
    company: experience.company || '',
    role: experience.role || '',
    year: experience.year || null,
    tags: (experience.tags || []).join(', '),
    author: experience.isAnonymous ? 'Anonymous' : (experience.author?.name || 'Unknown'),
  };

  const docs = await splitter.createDocuments([fullText], [metadata]);
  return docs; // Array of { pageContent, metadata } LangChain Document objects
}
