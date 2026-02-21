import rateLimit from 'express-rate-limit';

/**
 * Rate limiters for AI endpoints to prevent abuse.
 */

// General API rate limit: 300 requests per minute
export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  message: { error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// AI endpoints: 20 requests per minute
export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'AI rate limit exceeded. Please wait before making more AI requests.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Audio generation: 5 requests per 5 minutes (expensive)
export const audioLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  message: { error: 'Audio generation rate limit exceeded. Please wait a few minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Embedding ingestion: 10 per minute
export const embeddingLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { error: 'Embedding rate limit exceeded. Please wait before re-indexing.' },
  standardHeaders: true,
  legacyHeaders: false,
});
