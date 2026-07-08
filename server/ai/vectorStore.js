/**
 * MongoDB Atlas Vector Search store for RAG documents.
 *
 * Atlas setup required:
 *   Collection : ragdocuments
 *   Index name : vector_index
 *   Field      : embedding
 *   Dimensions : 768 (Gemini text-embedding-004)
 *   Similarity : cosine
 *
 * If this collection/index was created for OpenAI embeddings, drop and rebuild
 * the Atlas vector index and re-ingest documents before using chat.
 */

import { MongoDBAtlasVectorSearch } from '@langchain/mongodb';
import { MongoClient } from 'mongodb';
import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, embeddings } from './embeddings.js';

const DEFAULT_DB_NAME = 'placementPro';
const RAG_COLLECTION_NAME = 'ragdocuments';
const VECTOR_INDEX_NAME = 'vector_index';

let client = null;
let vectorStore = null;
let ragCollection = null;

function getMongoClient() {
  if (!client) {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not set');
    }

    client = new MongoClient(process.env.MONGODB_URI);
  }

  return client;
}

function getDbName() {
  try {
    const url = new URL(process.env.MONGODB_URI);
    const dbName = url.pathname.slice(1);
    return dbName || DEFAULT_DB_NAME;
  } catch {
    return DEFAULT_DB_NAME;
  }
}

export function getRagCollection() {
  if (!ragCollection) {
    ragCollection = getMongoClient().db(getDbName()).collection(RAG_COLLECTION_NAME);
  }

  return ragCollection;
}

export function getVectorStore() {
  if (!vectorStore) {
    vectorStore = new MongoDBAtlasVectorSearch(embeddings, {
      collection: getRagCollection(),
      indexName: VECTOR_INDEX_NAME,
      textKey: 'text',
      embeddingKey: 'embedding',
      primaryKey: '_id',
    });
  }

  return vectorStore;
}

export const VECTOR_STORE_CONFIG = {
  collectionName: RAG_COLLECTION_NAME,
  indexName: VECTOR_INDEX_NAME,
  embeddingKey: 'embedding',
  textKey: 'text',
  embeddingModel: EMBEDDING_MODEL,
  embeddingDimensions: EMBEDDING_DIMENSIONS,
};
