import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Email și parolă obligatorii.' });
  }

  const user = await User.findOne({ where: { email: String(email).trim().toLowerCase() } });
  if (!user) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Credențiale invalide.' });
  }

  const valid = await bcrypt.compare(String(password), user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Credențiale invalide.' });
  }

  const token = jwt.sign({ sub: user.id, role: user.globalRole }, env.jwtSecret, { expiresIn: '8h' });
  return res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, globalRole: user.globalRole }
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;