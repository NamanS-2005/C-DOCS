import { Router, type Router as RouterType } from 'express';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { getDb } from '../db/mongo.js';
import { signToken, authMiddleware, type AuthRequest } from '../middleware/auth.js';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

export const authRouter: RouterType = Router();

// ── Sign Up ──────────────────────────────────────────────
authRouter.post('/signup', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const db = getDb();
    const existing = await db.collection('users').findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];

    const result = await db.collection('users').insertOne({
      email: email.toLowerCase(),
      password: hashedPassword,
      name,
      color,
      provider: 'local',
      createdAt: new Date(),
    });

    const userId = result.insertedId.toHexString();
    const token = signToken({ userId, email: email.toLowerCase(), name });

    res.status(201).json({
      token,
      user: { id: userId, email: email.toLowerCase(), name, color },
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

// ── Log In ───────────────────────────────────────────────
authRouter.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const db = getDb();
    const user = await db.collection('users').findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userId = user._id.toHexString();
    const token = signToken({ userId, email: user.email, name: user.name });

    res.json({
      token,
      user: { id: userId, email: user.email, name: user.name, color: user.color },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// ── Get current user ─────────────────────────────────────
authRouter.get('/me', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const { ObjectId } = await import('mongodb');
    const user = await db.collection('users').findOne(
      { _id: new ObjectId(req.user!.userId) },
      { projection: { password: 0 } }
    );
    if (!user) return res.status(404).json({ error: 'User not found' });

    res.json({
      id: user._id.toHexString(),
      email: user.email,
      name: user.name,
      color: user.color,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// ── Google OAuth ─────────────────────────────────────────
authRouter.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'Google credential is required' });
    }
    if (!GOOGLE_CLIENT_ID) {
      return res.status(500).json({ error: 'Google OAuth is not configured on the server' });
    }

    // Verify the ID token with Google
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      return res.status(401).json({ error: 'Invalid Google token' });
    }

    const db = getDb();
    const email = payload.email.toLowerCase();
    const name = payload.name || email.split('@')[0];

    // Check if user already exists
    let user = await db.collection('users').findOne({ email });

    if (user) {
      // Existing user — log them in
      const userId = user._id.toHexString();
      const token = signToken({ userId, email: user.email, name: user.name });
      return res.json({
        token,
        user: { id: userId, email: user.email, name: user.name, color: user.color },
      });
    }

    // New user — create account
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const result = await db.collection('users').insertOne({
      email,
      password: null, // OAuth users have no password
      name,
      color,
      provider: 'google',
      googleId: payload.sub,
      avatar: payload.picture || null,
      createdAt: new Date(),
    });

    const userId = result.insertedId.toHexString();
    const token = signToken({ userId, email, name });

    res.status(201).json({
      token,
      user: { id: userId, email, name, color },
    });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(401).json({ error: 'Google authentication failed' });
  }
});

const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
  '#BB8FCE', '#85C1E9', '#F0B27A', '#82E0AA',
];
