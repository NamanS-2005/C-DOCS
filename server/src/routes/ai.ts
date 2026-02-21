import { Router, type Router as RouterType } from 'express';
import { parseIntent, detectIntentRegex } from '../services/intentParser.js';
import { ingestDocument, ragChat, retrieveChunks } from '../services/ragPipeline.js';
import { generateAudioOverview, generateDialogueScript } from '../services/audioGenerator.js';
import { authMiddleware, type AuthRequest } from '../middleware/auth.js';
import { aiLimiter, audioLimiter, embeddingLimiter } from '../middleware/rateLimit.js';
import { getDb } from '../db/mongo.js';

export const aiRouter: RouterType = Router();

// ── Sanitization helpers ─────────────────────────────────
function sanitizeText(text: string, maxLength = 50000): string {
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/on\w+\s*=\s*'[^']*'/gi, '')
    .slice(0, maxLength);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Extract a user-friendly message from Gemini API errors
function extractApiError(err: any): { status: number; message: string } {
  const msg = err?.message || err?.errorDetails?.[0]?.reason || 'Unknown error';

  if (msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED')) {
    return { status: 402, message: 'Gemini API quota exceeded. Please check your billing at console.cloud.google.com.' };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
    return { status: 401, message: 'Invalid Gemini API key. Please check your GEMINI_API_KEY.' };
  }
  if (msg.includes('Rate limit') || msg.includes('RATE_LIMIT_EXCEEDED') || err?.status === 429) {
    return { status: 429, message: 'AI rate limit hit. Please wait a moment and try again.' };
  }
  if (msg.includes('Connection error') || msg.includes('fetch failed') || msg.includes('EAI_AGAIN')) {
    return { status: 503, message: 'Could not reach AI service. Check your internet connection.' };
  }
  return { status: 500, message: `AI error: ${msg.slice(0, 200)}` };
}

// ══════════════════════════════════════════════════════════
// 1. INTENT PARSER
// ══════════════════════════════════════════════════════════

/**
 * POST /api/ai/parse-intent
 * Input: { text: string }
 * Output: ParsedIntent JSON
 */
aiRouter.post('/parse-intent', aiLimiter, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text is required' });
    }

    const sanitized = sanitizeText(text);
    const result = await parseIntent(sanitized);
    res.json(result);
  } catch (err) {
    console.error('[AI] parse-intent error:', err);
    res.status(500).json({ error: 'Failed to parse intent' });
  }
});

/**
 * POST /api/ai/parse-intent-fast
 * Regex-only (no LLM), instant response
 */
aiRouter.post('/parse-intent-fast', (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text is required' });
    }

    const sanitized = sanitizeText(text);
    const result = detectIntentRegex(sanitized);
    res.json(result || { type: 'text' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to parse intent' });
  }
});

// ══════════════════════════════════════════════════════════
// 2. RAG PIPELINE
// ══════════════════════════════════════════════════════════

/**
 * POST /api/ai/ingest
 * Ingest document text and generate embeddings
 * Input: { docId: string, text: string }
 */
aiRouter.post('/ingest', embeddingLimiter, authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { docId, text } = req.body;
    if (!docId || !text) {
      return res.status(400).json({ error: 'docId and text are required' });
    }

    const sanitized = sanitizeText(text);
    const chunkCount = await ingestDocument(docId, sanitized);
    res.json({ success: true, chunks: chunkCount });
  } catch (err) {
    console.error('[AI] ingest error:', err);
    const apiErr = extractApiError(err);
    res.status(apiErr.status).json({ error: apiErr.message });
  }
});

/**
 * POST /api/ai/chat
 * RAG-powered chat: answers questions from document context only
 * Input: { docId: string, question: string }
 */
aiRouter.post('/chat', aiLimiter, authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { docId, question } = req.body;
    if (!docId || !question) {
      return res.status(400).json({ error: 'docId and question are required' });
    }

    const sanitizedQ = sanitizeText(question);
    const result = await ragChat(docId, sanitizedQ);
    res.json(result);
  } catch (err) {
    console.error('[AI] chat error:', err);
    const apiErr = extractApiError(err);
    res.status(apiErr.status).json({ error: apiErr.message });
  }
});

/**
 * POST /api/ai/retrieve
 * Just retrieve relevant chunks (no LLM answer generation)
 * Input: { docId: string, query: string, topK?: number }
 */
aiRouter.post('/retrieve', aiLimiter, authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { docId, query, topK } = req.body;
    if (!docId || !query) {
      return res.status(400).json({ error: 'docId and query are required' });
    }

    const chunks = await retrieveChunks(docId, sanitizeText(query), topK || 5);
    res.json({ chunks });
  } catch (err) {
    console.error('[AI] retrieve error:', err);
    res.status(500).json({ error: 'Failed to retrieve chunks' });
  }
});

// ══════════════════════════════════════════════════════════
// 3. AUDIO OVERVIEW
// ══════════════════════════════════════════════════════════

/**
 * POST /api/ai/audio-overview
 * Generate conversational podcast summary
 * Input: { docId: string, text: string, mode?: 'full' | 'standup', diff?: string }
 */
aiRouter.post('/audio-overview', audioLimiter, authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { docId, text, mode, diff } = req.body;
    if (!docId || !text) {
      return res.status(400).json({ error: 'docId and text are required' });
    }

    const sanitized = sanitizeText(text);
    const audioMode = mode === 'standup' ? 'standup' : 'full';
    const result = await generateAudioOverview(sanitized, audioMode, diff ? sanitizeText(diff) : undefined);

    // Store in DB
    const db = getDb();
    await db.collection('audioSummaries').insertOne({
      docId,
      mode: audioMode,
      dialogue: result.dialogue,
      script: result.script,
      audioUrl: result.audioUrl || null,
      createdAt: new Date(),
    });

    res.json(result);
  } catch (err) {
    console.error('[AI] audio-overview error:', err);
    const apiErr = extractApiError(err);
    res.status(apiErr.status).json({ error: apiErr.message });
  }
});

/**
 * POST /api/ai/audio-script
 * Generate dialogue script only (no TTS)
 * Input: { text: string, mode?: 'full' | 'standup', diff?: string }
 */
aiRouter.post('/audio-script', aiLimiter, authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { text, mode, diff } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'text is required' });
    }

    const sanitized = sanitizeText(text);
    const audioMode = mode === 'standup' ? 'standup' : 'full';
    const dialogue = await generateDialogueScript(sanitized, audioMode, diff);

    res.json({
      dialogue,
      script: dialogue.map((d) => `${d.speaker}: ${d.text}`).join('\n'),
    });
  } catch (err) {
    console.error('[AI] audio-script error:', err);
    const apiErr = extractApiError(err);
    res.status(apiErr.status).json({ error: apiErr.message });
  }
});

/**
 * GET /api/ai/audio-summaries/:docId
 * List previous audio summaries for a document
 */
aiRouter.get('/audio-summaries/:docId', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const summaries = await db.collection('audioSummaries')
      .find({ docId: req.params.docId })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray();

    res.json(summaries);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audio summaries' });
  }
});

// ══════════════════════════════════════════════════════════
// 4. CODE EXECUTION (explain / fix)
// ══════════════════════════════════════════════════════════

/**
 * POST /api/ai/explain-code
 * Input: { code: string, language: string }
 */
aiRouter.post('/explain-code', aiLimiter, async (req, res) => {
  try {
    const { code, language } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'code is required' });
    }

    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
    const modelName = process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: 'You are a code explanation expert. Explain the following code concisely. Be direct and clear.',
    });

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: `Language: ${language || 'unknown'}\n\n\`\`\`\n${sanitizeText(code)}\n\`\`\`` }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
    });

    res.json({ explanation: result.response.text() || 'Unable to explain.' });
  } catch (err) {
    console.error('[AI] explain-code error:', err);
    const apiErr = extractApiError(err);
    res.status(apiErr.status).json({ error: apiErr.message });
  }
});

/**
 * POST /api/ai/fix-code
 * Input: { code: string, language: string, error?: string }
 */
aiRouter.post('/fix-code', aiLimiter, async (req, res) => {
  try {
    const { code, language, error: errorMsg } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'code is required' });
    }

    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
    const modelName = process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: 'You are a code debugging expert. Fix the code and return ONLY the corrected code. No explanations outside of code comments.',
    });

    const errorContext = errorMsg ? `\nError: ${sanitizeText(errorMsg)}` : '';

    const result = await model.generateContent({
      contents: [{
        role: 'user',
        parts: [{ text: `Language: ${language || 'unknown'}${errorContext}\n\n\`\`\`\n${sanitizeText(code)}\n\`\`\`` }],
      }],
      generationConfig: { temperature: 0, maxOutputTokens: 2048 },
    });

    const raw = result.response.text() || code;
    const fixed = raw.replace(/^```\w*\n?/i, '').replace(/\n?```$/i, '').trim();

    res.json({ fixedCode: fixed });
  } catch (err) {
    console.error('[AI] fix-code error:', err);
    const apiErr = extractApiError(err);
    res.status(apiErr.status).json({ error: apiErr.message });
  }
});
