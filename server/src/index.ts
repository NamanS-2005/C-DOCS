import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { setupHocuspocus } from './hocuspocus.js';
import { connectMongo, getDb } from './db/mongo.js';
import { connectRedis } from './db/redis.js';
import { apiRouter } from './routes/api.js';
import { authRouter } from './routes/auth.js';
import { inviteRouter } from './routes/invite.js';
import { aiRouter } from './routes/ai.js';
import { ensureVectorIndexes } from './services/vectorStore.js';
import { generalLimiter } from './middleware/rateLimit.js';

const PORT = parseInt(process.env.PORT || '1234', 10);

async function main() {
  // Connect to databases
  await connectMongo();
  await connectRedis();
  await ensureVectorIndexes();

  const app = express();
  app.set('trust proxy', 1); // Trust first proxy (nginx)
  app.use(cors({ origin: '*' }));
  app.use(express.json({ limit: '5mb' }));
  app.use(generalLimiter);

  // Auth routes (login, signup, me)
  app.use('/api/auth', authRouter);

  // AI routes (intent parser, RAG chat, audio overview)
  // Must be mounted before inviteRouter to avoid blanket auth interception
  app.use('/api/ai', aiRouter);

  // Invite / collaboration routes
  app.use('/api', inviteRouter);

  // REST API for document management, history, etc.
  app.use('/api', apiRouter);

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: Date.now() });
  });

  const httpServer = createServer(app);

  // Attach Hocuspocus WebSocket server
  const hocuspocus = setupHocuspocus(httpServer);

  httpServer.listen(PORT, () => {
    console.log(`🚀 C-Docs server running on http://localhost:${PORT}`);
    console.log(`   WebSocket endpoint: ws://localhost:${PORT}`);
  });
}

main().catch(console.error);
