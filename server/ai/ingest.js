/**
 * Ingestion pipeline for placement experiences.
 *
 * These functions are intentionally separate from the chat request path. They
 * run after experience creation/update or through admin endpoints.
 */

import { chunkExperience } from './chunking.js';
import { getRagCollection, getVectorStore } from './vectorStore.js';
import Experience from '../models/Experience.js';
import RagDocument from '../models/RagDocument.js';

function vectorChunkIds(experienceId, count) {
  return Array.from({ length: count }, (_, index) => `${experienceId}:chunk:${index}`);
}

export async function ingestExperience(experienceId) {
  const experience = await Experience.findById(experienceId)
    .populate('author', 'name')
    .lean();

  if (!experience) {
    throw new Error(`Experience ${experienceId} not found`);
  }

  const sourceId = experienceId.toString();

  await Promise.all([
    RagDocument.deleteMany({
      sourceId: experienceId,
      sourceType: 'experience',
    }),
    getRagCollection().deleteMany({
      sourceId,
      sourceType: 'experience',
    }),
  ]);

  const docs = await chunkExperience(experience);
  if (docs.length === 0) {
    console.warn(`[RAG] No chunks produced for experience ${sourceId}`);
    return { ingested: 0, experienceId: sourceId };
  }

  const vectorStore = getVectorStore();
  await vectorStore.addDocuments(docs, {
    ids: vectorChunkIds(sourceId, docs.length),
  });

  const dbDocs = docs.map((doc, index) => ({
    sourceType: 'experience',
    sourceId: experienceId,
    chunkIndex: index,
    content: doc.pageContent,
    embedding: [],
    metadata: {
      company: doc.metadata.company || '',
      role: doc.metadata.role || '',
      year: doc.metadata.year || null,
      tags: (doc.metadata.tags || '').split(', ').filter(Boolean),
      author: doc.metadata.author || '',
    },
    isIndexed: true,
  }));

  await RagDocument.insertMany(dbDocs, { ordered: false });

  console.log(`[RAG] Ingested experience ${sourceId}: ${docs.length} chunk(s)`);
  return { ingested: docs.length, experienceId: sourceId };
}

export async function ingestAllExperiences() {
  const experiences = await Experience.find({ isPublished: true })
    .select('_id')
    .lean();

  let totalChunks = 0;

  for (const experience of experiences) {
    try {
      const result = await ingestExperience(experience._id);
      totalChunks += result.ingested;
    } catch (err) {
      console.error(`[RAG] Failed to ingest ${experience._id}:`, err.message);
    }
  }

  console.log(
    `[RAG] Bulk ingest complete - ${experiences.length} experiences, ${totalChunks} total chunks`
  );

  return { totalExperiences: experiences.length, totalChunks };
}
