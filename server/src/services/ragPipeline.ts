import { GoogleGenerativeAI } from '@google/generative-ai';
import { getDb } from '../db/mongo.js';

// ── Types ────────────────────────────────────────────────
export interface EmbeddingChunk {
  docId: string;
  chunkId: string;
  text: string;
  vector: number[];
  position: { from: number; to: number; paragraphIndex: number };
}

export interface RAGResult {
  answer: string;
  sources: {
    chunkId: string;
    text: string;
    position: { from: number; to: number; paragraphIndex: number };
    score: number;
  }[];
}

// ── Gemini client ────────────────────────────────────────
function getGenAI(): GoogleGenerativeAI {
  const apiKey = process.env.GEMINI_API_KEY || '';
  return new GoogleGenerativeAI(apiKey);
}

function getChatModel(): string {
  return process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
}

// ── Chunking ─────────────────────────────────────────────
export function chunkDocument(
  text: string,
  chunkSize = 500,
  overlap = 50
): { text: string; position: { from: number; to: number; paragraphIndex: number } }[] {
  const paragraphs = text.split(/\n\s*\n/);
  const chunks: { text: string; position: { from: number; to: number; paragraphIndex: number } }[] = [];

  let globalOffset = 0;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const para = paragraphs[pIdx].trim();
    if (!para) {
      globalOffset += paragraphs[pIdx].length + 2;
      continue;
    }

    if (para.length <= chunkSize) {
      chunks.push({
        text: para,
        position: {
          from: globalOffset,
          to: globalOffset + para.length,
          paragraphIndex: pIdx,
        },
      });
    } else {
      // Split long paragraphs into overlapping chunks
      for (let i = 0; i < para.length; i += chunkSize - overlap) {
        const slice = para.slice(i, i + chunkSize);
        if (slice.trim()) {
          chunks.push({
            text: slice,
            position: {
              from: globalOffset + i,
              to: globalOffset + i + slice.length,
              paragraphIndex: pIdx,
            },
          });
        }
      }
    }

    globalOffset += paragraphs[pIdx].length + 2;
  }

  return chunks;
}

// ── Embedding generation ─────────────────────────────────
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (process.env.GEMINI_API_KEY) {
    try {
      const genAI = getGenAI();
      const embeddingModel = genAI.getGenerativeModel({ model: 'gemini-embedding-001' });
      const batchSize = 100;
      const allEmbeddings: number[][] = [];

      for (let i = 0; i < texts.length; i += batchSize) {
        const batch = texts.slice(i, i + batchSize);
        const result = await embeddingModel.batchEmbedContents({
          requests: batch.map((text) => ({
            content: { role: 'user', parts: [{ text }] },
          })),
        });
        allEmbeddings.push(...result.embeddings.map((e) => e.values));
      }

      return allEmbeddings;
    } catch (err: any) {
      console.warn('[RAG] Gemini embedding failed, falling back to hash embeddings:', err?.message);
      // Fall through to hash fallback
    }
  }

  // Fallback: hash-based embeddings (works without API key or when quota exceeded)
  return texts.map((t) => simpleHashEmbedding(t));
}

// Simple fallback embedding for dev (not for production)
function simpleHashEmbedding(text: string, dim = 256): number[] {
  const vec = new Array(dim).fill(0);
  const words = text.toLowerCase().split(/\W+/).filter(Boolean);
  for (const word of words) {
    let hash = 0;
    for (let i = 0; i < word.length; i++) {
      hash = (hash * 31 + word.charCodeAt(i)) & 0x7fffffff;
    }
    vec[hash % dim] += 1;
  }
  // Normalize
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

// ── Cosine similarity ────────────────────────────────────
function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

// ── Ingest document embeddings ───────────────────────────
export async function ingestDocument(docId: string, plainText: string): Promise<number> {
  const db = getDb();
  const chunks = chunkDocument(plainText);
  if (chunks.length === 0) return 0;

  const vectors = await generateEmbeddings(chunks.map((c) => c.text));

  // Remove old embeddings
  await db.collection('embeddings').deleteMany({ docId });

  // Insert new
  const docs = chunks.map((chunk, idx) => ({
    docId,
    chunkId: `${docId}-chunk-${idx}`,
    text: chunk.text,
    vector: vectors[idx],
    position: chunk.position,
    createdAt: new Date(),
  }));

  if (docs.length > 0) {
    await db.collection('embeddings').insertMany(docs);
  }

  // Update version
  await db.collection('documents').updateOne(
    { name: docId },
    { $set: { embeddingsVersion: Date.now() } }
  );

  return docs.length;
}

// ── Retrieve relevant chunks ─────────────────────────────
export async function retrieveChunks(
  docId: string,
  query: string,
  topK = 5
): Promise<EmbeddingChunk[]> {
  const db = getDb();
  const [queryVec] = await generateEmbeddings([query]);

  const allChunks = await db.collection('embeddings')
    .find({ docId })
    .toArray() as unknown as EmbeddingChunk[];

  if (allChunks.length === 0) return [];

  // Sort by cosine similarity
  const scored = allChunks.map((chunk) => ({
    ...chunk,
    score: cosineSimilarity(queryVec, chunk.vector),
  }));

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, topK).map((c) => ({
    docId: c.docId,
    chunkId: c.chunkId,
    text: c.text,
    vector: c.vector,
    position: c.position,
    score: c.score,
  }));
}

// ── RAG Chat ─────────────────────────────────────────────
export async function ragChat(docId: string, question: string): Promise<RAGResult> {
  const chunks = await retrieveChunks(docId, question, 5);

  if (chunks.length === 0) {
    return {
      answer: 'No relevant content found in the document to answer this question.',
      sources: [],
    };
  }

  const context = chunks
    .map((c, i) => `[Source ${i + 1}]: ${c.text}`)
    .join('\n\n');

  const systemPrompt = `You are a helpful assistant that answers questions ONLY based on the provided document context. If the answer is not in the context, say "I couldn't find this information in the document."

Crucially, you must respond in the same language the user asks the question in. You natively support English, Hindi, and various other Indic languages. If the user asks in Hindi or Hinglish, reply naturally in Hindi or Hinglish.

When citing information, reference the source numbers like [Source 1], [Source 2], etc.

Document context:
${context}`;

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) throw new Error('SARVAM_API_KEY is not set');

  const response = await fetch('https://api.sarvam.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': apiKey,
    },
    body: JSON.stringify({
      model: 'sarvam-m',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: question }
      ],
      temperature: 0.2,
      max_tokens: 1024
    })
  });

  if (!response.ok) {
    const text = await response.text();
    console.error('[Sarvam API] chat error:', text);
    throw new Error('Failed to generate response using Sarvam AI');
  }

  const data = await response.json();
  const answer = data.choices[0].message.content || 'Unable to generate response.';

  return {
    answer,
    sources: chunks.map((c: any) => ({
      chunkId: c.chunkId,
      text: c.text,
      position: c.position,
      score: c.score,
    })),
  };
}
