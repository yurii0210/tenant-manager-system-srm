import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { db } from '../db.js';
import { requireAuth, setSession, clearSession } from '../auth.js';
import { publicUser } from '../plans.js';
import { newId, asyncRoute } from '../util.js';
import { registerSchema, loginSchema, profileSchema, DEFAULT_CURRENCY } from '../validation.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'too_many_requests' },
});

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post(
  '/register',
  limiter,
  asyncRoute(async (req, res) => {
    const d = registerSchema.parse(req.body);
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(d.email)) {
      return res.status(409).json({ error: 'email_taken' });
    }
    const id = newId();
    const hash = await bcrypt.hash(d.password, 10);
    db.prepare(
      'INSERT INTO users (id, email, password_hash, name, language, currency) VALUES (?,?,?,?,?,?)',
    ).run(id, d.email, hash, d.name, d.language, DEFAULT_CURRENCY[d.language]);
    setSession(res, id);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    res.status(201).json({ user: publicUser(user) });
  }),
);

router.post(
  '/login',
  limiter,
  asyncRoute(async (req, res) => {
    const d = loginSchema.parse(req.body);
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(d.email);
    const ok = await bcrypt.compare(d.password, user?.password_hash || DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ error: 'invalid_credentials' });
    setSession(res, user.id);
    res.json({ user: publicUser(user) });
  }),
);

router.post('/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/me', requireAuth, (req, res) => {
  const d = profileSchema.parse(req.body ?? {});
  const u = req.user;
  db.prepare('UPDATE users SET name = ?, language = ?, currency = ? WHERE id = ?').run(
    d.name ?? u.name,
    d.language ?? u.language,
    d.currency ?? u.currency,
    u.id,
  );
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(u.id);
  res.json({ user: publicUser(user) });
});

export default router;
