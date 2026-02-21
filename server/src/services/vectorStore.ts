import { getDb } from '../db/mongo.js';

/**
 * Vector store operations backed by MongoDB.
 * Uses a simple cosine-similarity search approach.
 * For production, consider MongoDB Atlas Vector Search
 * or a dedicated vector DB like Pinecone/Weaviate.
 */

export interface VectorDocument {
  docId: string;
  chunkId: string;
  text: string;
  vector: number[];
  position: { from: number; to: number; paragraphIndex: number };
  createdAt: Date;
}

// ── Store ────────────────────────────────────────────────
export async function storeVectors(docs: VectorDocument[]): Promise<void> {
  if (docs.length === 0) return;
  const db = getDb();
  await db.collection('embeddings').insertMany(docs);
}

// ── Delete by document ───────────────────────────────────
export async function deleteVectorsByDoc(docId: string): Promise<number> {
  const db = getDb();
  const result = await db.collection('embeddings').deleteMany({ docId });
  return result.deletedCount;
}

// ── Get all vectors for a document ───────────────────────
export async function getVectorsByDoc(docId: string): Promise<VectorDocument[]> {
  const db = getDb();
  return db.collection('embeddings').find({ docId }).toArray() as unknown as Promise<VectorDocument[]>;
}

// ── Cosine similarity search ─────────────────────────────
export async function searchVectors(
  docId: string,
  queryVector: number[],
  topK = 5
): Promise<(VectorDocument & { score: number })[]> {
  const vectors = await getVectorsByDoc(docId);

  const scored = vectors.map((v) => ({
    ...v,
    score: cosineSimilarity(queryVector, v.vector),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

// ── Utility ──────────────────────────────────────────────
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

// ── Ensure indexes ───────────────────────────────────────
export async function ensureVectorIndexes(): Promise<void> {
  const db = getDb();
  await db.collection('embeddings').createIndex({ docId: 1 });
  await db.collection('embeddings').createIndex({ docId: 1, chunkId: 1 }, { unique: true });
  await db.collection('audioSummaries').createIndex({ docId: 1, mode: 1 });
  await db.collection('audioSummaries').createIndex({ createdAt: -1 });
}
