import { Hocuspocus } from '@hocuspocus/server';
import { Database } from '@hocuspocus/extension-database';
import { Logger } from '@hocuspocus/extension-logger';
import { IncomingMessage, Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { getDb } from './db/mongo.js';
import { getRedis } from './db/redis.js';
import * as Y from 'yjs';
import { v4 as uuidv4 } from 'uuid';

export function setupHocuspocus(httpServer: HttpServer) {
  const hocuspocus = new Hocuspocus();

  hocuspocus.configure({
    timeout: 30000,
    debounce: 2000,
    maxDebounce: 10000,
    quiet: false,

    extensions: [
      new Logger(),
      new Database({
        fetch: async ({ documentName }) => {
          const db = getDb();
          const doc = await db.collection('documents').findOne({ name: documentName });
          if (doc?.data) {
            return Buffer.from(doc.data.buffer);
          }
          return null;
        },
        store: async ({ documentName, state }) => {
          const db = getDb();
          const now = new Date();

          // Store current document state
          await db.collection('documents').updateOne(
            { name: documentName },
            {
              $set: {
                name: documentName,
                data: state,
                updatedAt: now,
              },
              $setOnInsert: {
                createdAt: now,
                title: documentName,
              }
            },
            { upsert: true }
          );

          // Store snapshot for time-travel (Ghost Mode)
          const version = Date.now();
          await db.collection('snapshots').insertOne({
            documentName,
            version,
            data: state,
            timestamp: now,
          });

          // Keep only last 500 snapshots per document
          const count = await db.collection('snapshots').countDocuments({ documentName });
          if (count > 500) {
            const oldest = await db.collection('snapshots')
              .find({ documentName })
              .sort({ version: 1 })
              .limit(count - 500)
              .toArray();
            const ids = oldest.map(s => s._id);
            await db.collection('snapshots').deleteMany({ _id: { $in: ids } });
          }
        },
      }),
    ],

    async onConnect({ documentName, requestParameters }) {
      const userId = requestParameters.get('userId') || uuidv4();
      const userName = requestParameters.get('userName') || 'Anonymous';
      const userColor = requestParameters.get('userColor') || getRandomColor();

      console.log(`👤 ${userName} connected to ${documentName}`);

      return { user: { id: userId, name: userName, color: userColor } };
    },

    async onChange({ documentName, document, context }) {
      const db = getDb();

      // Store operation log for Ghost Mode
      const ydoc = document;
      const stateVector = Y.encodeStateVector(ydoc);

      await db.collection('operations').insertOne({
        documentName,
        userId: context?.user?.id || 'system',
        userName: context?.user?.name || 'System',
        stateVector: Buffer.from(stateVector),
        timestamp: new Date(),
        version: Date.now(),
      });

      // Publish edit event to Redis for heatmap tracking
      try {
        const redis = getRedis();
        await redis.publish(`edits:${documentName}`, JSON.stringify({
          userId: context?.user?.id,
          userName: context?.user?.name,
          timestamp: Date.now(),
        }));
      } catch {
        // Redis might not be available
      }
    },

    async onDisconnect({ documentName, context }) {
      console.log(`👋 ${context?.user?.name || 'Unknown'} disconnected from ${documentName}`);
    },
  });

  // Create a WebSocket server attached to the HTTP server
  const wss = new WebSocketServer({ server: httpServer });

  wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
    hocuspocus.handleConnection(ws, request);
  });

  return hocuspocus;
}

function getRandomColor(): string {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
    '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
    '#BB8FCE', '#85C1E9', '#F0B27A', '#82E0AA',
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}
