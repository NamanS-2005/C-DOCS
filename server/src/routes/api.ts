import { Router, type Router as RouterType } from 'express';
import { getDb } from '../db/mongo.js';
import { getRedis } from '../db/redis.js';
import { authMiddleware, optionalAuth, type AuthRequest } from '../middleware/auth.js';

export const apiRouter: RouterType = Router();

// List documents the user owns or collaborates on
apiRouter.get('/documents', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.user!.userId;
    const docs = await db.collection('documents')
      .find(
        { $or: [{ ownerId: userId }, { collaborators: userId }] },
        { projection: { data: 0 } }
      )
      .sort({ updatedAt: -1 })
      .toArray();
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// Get document metadata
apiRouter.get('/documents/:name', async (req, res) => {
  try {
    const db = getDb();
    const doc = await db.collection('documents').findOne(
      { name: req.params.name },
      { projection: { data: 0 } }
    );
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch document' });
  }
});

// Create a new document
apiRouter.post('/documents', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const { name, title } = req.body;
    const docName = name || `doc-${Date.now()}`;
    const now = new Date();

    await db.collection('documents').insertOne({
      name: docName,
      title: title || 'Untitled Document',
      ownerId: req.user!.userId,
      collaborators: [],
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({ name: docName, title: title || 'Untitled Document' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create document' });
  }
});

// Delete a document (owner only)
apiRouter.delete('/documents/:name', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const doc = await db.collection('documents').findOne({ name: req.params.name });
    if (!doc) return res.status(404).json({ error: 'Not found' });
    if (doc.ownerId && doc.ownerId !== req.user!.userId) {
      return res.status(403).json({ error: 'Only the owner can delete this document' });
    }
    await db.collection('documents').deleteOne({ name: req.params.name });
    await db.collection('snapshots').deleteMany({ documentName: req.params.name });
    await db.collection('operations').deleteMany({ documentName: req.params.name });
    await db.collection('invites').deleteMany({ documentName: req.params.name });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// ---- Ghost Mode (Time-Travel) Endpoints ----

// Get timeline of snapshots for a document
apiRouter.get('/documents/:name/timeline', async (req, res) => {
  try {
    const db = getDb();
    const snapshots = await db.collection('snapshots')
      .find(
        { documentName: req.params.name },
        { projection: { data: 0 } }
      )
      .sort({ version: 1 })
      .toArray();
    res.json(snapshots);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch timeline' });
  }
});

// Get a specific snapshot
apiRouter.get('/documents/:name/snapshots/:version', async (req, res) => {
  try {
    const db = getDb();
    const snapshot = await db.collection('snapshots').findOne({
      documentName: req.params.name,
      version: parseInt(req.params.version, 10),
    });
    if (!snapshot) return res.status(404).json({ error: 'Snapshot not found' });

    res.json({
      version: snapshot.version,
      timestamp: snapshot.timestamp,
      data: snapshot.data ? Buffer.from(snapshot.data.buffer).toString('base64') : null,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch snapshot' });
  }
});

// Get operations log for a document (for heatmap)
apiRouter.get('/documents/:name/operations', async (req, res) => {
  try {
    const db = getDb();
    const since = req.query.since ? parseInt(req.query.since as string, 10) : Date.now() - 3600000;

    const ops = await db.collection('operations')
      .find({
        documentName: req.params.name,
        timestamp: { $gte: new Date(since) },
      })
      .sort({ timestamp: 1 })
      .toArray();

    res.json(ops.map(op => ({
      userId: op.userId,
      userName: op.userName,
      timestamp: op.timestamp,
      version: op.version,
    })));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch operations' });
  }
});

// ---- Presence via Redis ----

// Get active users on a document
apiRouter.get('/documents/:name/presence', async (req, res) => {
  try {
    const redis = getRedis();
    const key = `presence:${req.params.name}`;
    const users = await redis.hgetall(key);

    const parsed = Object.entries(users).map(([userId, data]) => {
      try { return JSON.parse(data); } catch { return null; }
    }).filter(Boolean);

    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch presence' });
  }
});
