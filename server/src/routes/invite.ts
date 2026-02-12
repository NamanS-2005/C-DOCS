import { Router, type Router as RouterType } from 'express';
import { nanoid } from 'nanoid';
import { getDb } from '../db/mongo.js';
import { authMiddleware, type AuthRequest } from '../middleware/auth.js';

export const inviteRouter: RouterType = Router();

// All invite routes require auth
inviteRouter.use(authMiddleware);

// ── Create an invite link for a document ─────────────────
inviteRouter.post('/documents/:name/invite', async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const docName = req.params.name;
    const userId = req.user!.userId;

    // Verify the user owns or has access to this doc
    const doc = await db.collection('documents').findOne({ name: docName });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    if (doc.ownerId && doc.ownerId !== userId) {
      // Check if user is a collaborator
      const collabs: string[] = doc.collaborators || [];
      if (!collabs.includes(userId)) {
        return res.status(403).json({ error: 'You do not have access to share this document' });
      }
    }

    const code = nanoid(12);

    await db.collection('invites').insertOne({
      code,
      documentName: docName,
      documentTitle: doc.title || docName,
      createdBy: userId,
      createdByName: req.user!.name,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      usedBy: [],
    });

    res.status(201).json({
      code,
      link: `/invite/${code}`,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
  } catch (err) {
    console.error('Create invite error:', err);
    res.status(500).json({ error: 'Failed to create invite' });
  }
});

// ── Accept an invite ─────────────────────────────────────
inviteRouter.post('/invite/:code/accept', async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const { code } = req.params;
    const userId = req.user!.userId;

    const invite = await db.collection('invites').findOne({ code });
    if (!invite) return res.status(404).json({ error: 'Invite not found or expired' });

    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      return res.status(410).json({ error: 'This invite has expired' });
    }

    // Add user as collaborator on the document
    await db.collection('documents').updateOne(
      { name: invite.documentName },
      {
        $addToSet: { collaborators: userId },
        $set: { updatedAt: new Date() },
      }
    );

    // Record usage
    await db.collection('invites').updateOne(
      { code },
      { $addToSet: { usedBy: userId } }
    );

    res.json({
      documentName: invite.documentName,
      documentTitle: invite.documentTitle,
      message: 'You now have access to this document',
    });
  } catch (err) {
    console.error('Accept invite error:', err);
    res.status(500).json({ error: 'Failed to accept invite' });
  }
});

// ── Get invite details (for preview before accepting) ────
inviteRouter.get('/invite/:code', async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const invite = await db.collection('invites').findOne({ code: req.params.code });
    if (!invite) return res.status(404).json({ error: 'Invite not found' });

    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      return res.status(410).json({ error: 'This invite has expired' });
    }

    res.json({
      code: invite.code,
      documentName: invite.documentName,
      documentTitle: invite.documentTitle,
      createdByName: invite.createdByName,
      expiresAt: invite.expiresAt,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch invite' });
  }
});

// ── List collaborators for a document ────────────────────
inviteRouter.get('/documents/:name/collaborators', async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const doc = await db.collection('documents').findOne({ name: req.params.name });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const collaboratorIds: string[] = doc.collaborators || [];
    const { ObjectId } = await import('mongodb');

    let collaborators: any[] = [];
    if (collaboratorIds.length > 0) {
      collaborators = await db.collection('users')
        .find(
          { _id: { $in: collaboratorIds.map(id => new ObjectId(id)) } },
          { projection: { password: 0 } }
        )
        .toArray();
    }

    // Include owner
    let owner = null;
    if (doc.ownerId) {
      owner = await db.collection('users').findOne(
        { _id: new ObjectId(doc.ownerId) },
        { projection: { password: 0 } }
      );
    }

    res.json({
      owner: owner ? { id: owner._id.toHexString(), name: owner.name, email: owner.email, color: owner.color } : null,
      collaborators: collaborators.map(c => ({
        id: c._id.toHexString(),
        name: c.name,
        email: c.email,
        color: c.color,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch collaborators' });
  }
});
