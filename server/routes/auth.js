const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../config/db');
const { signToken, sanitizeUser, requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const preferredLanguage = req.body.preferredLanguage === 'hi' ? 'hi' : 'en';
    const city = String(req.body.city || '').trim();
    const address = String(req.body.address || '').trim();

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = await db.users.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.users.create({
      name,
      email,
      passwordHash,
      role: 'citizen',
      preferredLanguage,
      city,
      address,
    });

    await db.usageLogs.create({
      userId: user.id,
      action: 'user_register',
      provider: 'system',
      language: preferredLanguage,
      success: true,
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('[Auth] register error:', err);
    return res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await db.users.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('[Auth] login error:', err);
    return res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: req.user });
});

// PUT /api/auth/profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const patch = {};
    if (req.body.name !== undefined) patch.name = String(req.body.name).trim();
    if (req.body.city !== undefined) patch.city = String(req.body.city).trim();
    if (req.body.address !== undefined) patch.address = String(req.body.address).trim();
    if (req.body.preferredLanguage === 'en' || req.body.preferredLanguage === 'hi') {
      patch.preferredLanguage = req.body.preferredLanguage;
    }
    const updated = await db.users.updateById(req.user.id, patch);
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

module.exports = router;
