import jwt from 'jsonwebtoken';
import { db } from './db.js';

const COOKIE = 'tm_session';
const THIRTY_DAYS = 30 * 24 * 3600 * 1000;

function secret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return 'dev-only-secret-change-me';
}

// Call once at startup so a missing secret fails fast instead of on the first login.
export function assertAuthConfig() {
  secret();
}

export function setSession(res, userId) {
  const token = jwt.sign({ sub: userId }, secret(), { expiresIn: '30d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: (process.env.APP_URL || '').startsWith('https://'),
    maxAge: THIRTY_DAYS,
  });
}

export function clearSession(res) {
  res.clearCookie(COOKIE);
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  try {
    const { sub } = jwt.verify(token, secret());
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(sub);
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'unauthorized' });
  }
}
