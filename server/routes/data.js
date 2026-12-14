import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { planOf } from '../plans.js';
import { propertySchema, tenantSchema, paidSchema, generateSchema } from '../validation.js';
import { newId, todayISO, currentMonth, lastDayOfMonth } from '../util.js';
import { buildReminder } from '../reminders.js';
import { createSample } from '../sample.js';

const router = Router();
router.use(requireAuth);

const prop = (r) => ({ id: r.id, name: r.name, address: r.address, type: r.type, rooms: r.rooms, area: r.area, rent: r.rent });
const ten = (r) => ({
  id: r.id,
  propertyId: r.property_id,
  name: r.name,
  phone: r.phone,
  email: r.email,
  language: r.language,
  leaseStart: r.lease_start,
  leaseEnd: r.lease_end,
  deposit: r.deposit,
  payDay: r.pay_day,
});
const pay = (r) => ({
  id: r.id,
  tenantId: r.tenant_id,
  propertyId: r.property_id,
  month: r.month,
  amount: r.amount,
  dueDate: r.due_date,
  paidDate: r.paid_date,
});

const notFound = (res) => res.status(404).json({ error: 'not_found' });

function listAll(userId) {
  return {
    properties: db.prepare('SELECT * FROM properties WHERE user_id = ? ORDER BY created_at, name').all(userId).map(prop),
    tenants: db.prepare('SELECT * FROM tenants WHERE user_id = ? ORDER BY lease_end, name').all(userId).map(ten),
    payments: db.prepare('SELECT * FROM payments WHERE user_id = ? ORDER BY due_date DESC').all(userId).map(pay),
  };
}

// Creates the rent payment of one month for one tenant, if the lease covers that month.
function ensurePayment(userId, t, month) {
  const first = `${month}-01`;
  const last = `${month}-${String(lastDayOfMonth(month)).padStart(2, '0')}`;
  if (t.lease_end < first || t.lease_start > last) return 0;
  const p = db.prepare('SELECT rent FROM properties WHERE id = ? AND user_id = ?').get(t.property_id, userId);
  if (!p) return 0;
  const due = `${month}-${String(t.pay_day).padStart(2, '0')}`;
  return db
    .prepare('INSERT OR IGNORE INTO payments (id,user_id,tenant_id,property_id,month,amount,due_date) VALUES (?,?,?,?,?,?,?)')
    .run(newId(), userId, t.id, t.property_id, month, p.rent, due).changes;
}

router.get('/data', (req, res) => {
  res.json(listAll(req.user.id));
});

/* ---------- properties ---------- */

router.post('/properties', (req, res) => {
  const d = propertySchema.parse(req.body);
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM properties WHERE user_id = ?').get(req.user.id);
  if (n >= planOf(req.user).propertyLimit) return res.status(403).json({ error: 'limit_reached' });
  const id = newId();
  db.prepare('INSERT INTO properties (id,user_id,name,address,type,rooms,area,rent) VALUES (?,?,?,?,?,?,?,?)').run(
    id, req.user.id, d.name, d.address, d.type, d.rooms, d.area, d.rent,
  );
  res.status(201).json(prop(db.prepare('SELECT * FROM properties WHERE id = ?').get(id)));
});

router.put('/properties/:id', (req, res) => {
  const d = propertySchema.parse(req.body);
  const r = db
    .prepare('UPDATE properties SET name=?, address=?, type=?, rooms=?, area=?, rent=? WHERE id=? AND user_id=?')
    .run(d.name, d.address, d.type, d.rooms, d.area, d.rent, req.params.id, req.user.id);
  if (!r.changes) return notFound(res);
  res.json(prop(db.prepare('SELECT * FROM properties WHERE id = ?').get(req.params.id)));
});

router.delete('/properties/:id', (req, res) => {
  const own = db.prepare('SELECT id FROM properties WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!own) return notFound(res);
  if (db.prepare('SELECT 1 FROM tenants WHERE property_id = ?').get(req.params.id)) {
    return res.status(409).json({ error: 'property_has_tenants' });
  }
  db.prepare('DELETE FROM properties WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

/* ---------- tenants ---------- */

function leaseOverlaps(userId, d, exceptId) {
  return Boolean(
    db
      .prepare(
        'SELECT 1 FROM tenants WHERE user_id = ? AND property_id = ? AND id != ? AND lease_start <= ? AND ? <= lease_end',
      )
      .get(userId, d.propertyId, exceptId || '', d.leaseEnd, d.leaseStart),
  );
}

router.post('/tenants', (req, res) => {
  const d = tenantSchema.parse(req.body);
  if (!db.prepare('SELECT 1 FROM properties WHERE id = ? AND user_id = ?').get(d.propertyId, req.user.id)) return notFound(res);
  if (leaseOverlaps(req.user.id, d)) return res.status(409).json({ error: 'lease_overlap' });
  const id = newId();
  db.prepare(
    'INSERT INTO tenants (id,user_id,property_id,name,phone,email,language,lease_start,lease_end,deposit,pay_day) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  ).run(id, req.user.id, d.propertyId, d.name, d.phone, d.email, d.language, d.leaseStart, d.leaseEnd, d.deposit, d.payDay);
  const row = db.prepare('SELECT * FROM tenants WHERE id = ?').get(id);
  ensurePayment(req.user.id, row, currentMonth());
  res.status(201).json(ten(row));
});

router.put('/tenants/:id', (req, res) => {
  const d = tenantSchema.parse(req.body);
  if (!db.prepare('SELECT 1 FROM tenants WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id)) return notFound(res);
  if (!db.prepare('SELECT 1 FROM properties WHERE id = ? AND user_id = ?').get(d.propertyId, req.user.id)) return notFound(res);
  if (leaseOverlaps(req.user.id, d, req.params.id)) return res.status(409).json({ error: 'lease_overlap' });
  db.prepare(
    'UPDATE tenants SET property_id=?, name=?, phone=?, email=?, language=?, lease_start=?, lease_end=?, deposit=?, pay_day=? WHERE id=?',
  ).run(d.propertyId, d.name, d.phone, d.email, d.language, d.leaseStart, d.leaseEnd, d.deposit, d.payDay, req.params.id);
  const row = db.prepare('SELECT * FROM tenants WHERE id = ?').get(req.params.id);
  ensurePayment(req.user.id, row, currentMonth());
  res.json(ten(row));
});

router.delete('/tenants/:id', (req, res) => {
  const r = db.prepare('DELETE FROM tenants WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (!r.changes) return notFound(res);
  res.json({ ok: true });
});

/* ---------- payments ---------- */

router.post('/payments/generate', (req, res) => {
  const { month = currentMonth() } = generateSchema.parse(req.body ?? {});
  const tenants = db.prepare('SELECT * FROM tenants WHERE user_id = ?').all(req.user.id);
  let created = 0;
  db.transaction(() => {
    for (const t of tenants) created += ensurePayment(req.user.id, t, month);
  })();
  res.json({ created });
});

router.post('/payments/:id/paid', (req, res) => {
  const { paidDate = todayISO() } = paidSchema.parse(req.body ?? {});
  const r = db.prepare('UPDATE payments SET paid_date = ? WHERE id = ? AND user_id = ?').run(paidDate, req.params.id, req.user.id);
  if (!r.changes) return notFound(res);
  res.json(pay(db.prepare('SELECT * FROM payments WHERE id = ?').get(req.params.id)));
});

router.post('/payments/:id/unpaid', (req, res) => {
  const r = db.prepare('UPDATE payments SET paid_date = NULL WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (!r.changes) return notFound(res);
  res.json(pay(db.prepare('SELECT * FROM payments WHERE id = ?').get(req.params.id)));
});

// Paid feature: a ready-made reminder in the tenant's own language.
router.get('/payments/:id/reminder', (req, res) => {
  if (!planOf(req.user).reminders) return res.status(403).json({ error: 'plan_required' });
  const row = db
    .prepare(
      `SELECT p.*, t.language AS tenant_language, pr.name AS property_name
       FROM payments p
       JOIN tenants t ON t.id = p.tenant_id
       JOIN properties pr ON pr.id = p.property_id
       WHERE p.id = ? AND p.user_id = ?`,
    )
    .get(req.params.id, req.user.id);
  if (!row) return notFound(res);
  res.json(
    buildReminder({
      language: row.tenant_language,
      currency: req.user.currency,
      month: row.month,
      amount: row.amount,
      dueDate: row.due_date,
      propertyName: row.property_name,
    }),
  );
});

/* ---------- example data for a new account ---------- */

router.post('/sample', (req, res) => {
  if (db.prepare('SELECT 1 FROM properties WHERE user_id = ?').get(req.user.id)) {
    return res.status(409).json({ error: 'not_empty' });
  }
  createSample(req.user);
  res.status(201).json(listAll(req.user.id));
});

export default router;
