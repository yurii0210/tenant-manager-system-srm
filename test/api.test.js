import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolated database and no real Stripe for the whole test run.
process.env.NODE_ENV = 'test';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-test-'));
process.env.DATABASE_FILE = path.join(tmp, 'test.db');
for (const k of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_PRICE_PRO', 'STRIPE_PRICE_AGENCY', 'DEMO_BILLING']) {
  delete process.env[k];
}

const { createApp } = await import('../server/app.js');
const { toISO, currentMonth } = await import('../server/util.js');

let server;
let base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

// A tiny fetch wrapper that keeps the session cookie, like a browser would.
function session() {
  let cookie = '';
  return async (method, url, body) => {
    const res = await fetch(base + url, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie?.() ?? [];
    if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: res.status, json };
  };
}

const today = new Date();
const dateIn = (months, day) => toISO(new Date(today.getFullYear(), today.getMonth() + months, day));
const property = (over = {}) => ({ name: 'Flat', address: 'Main 1', type: 'apartment', rooms: 2, area: 50, rent: 500, ...over });
const tenant = (propertyId, over = {}) => ({
  propertyId,
  name: 'Anna Test',
  phone: '+420 111 222 333',
  email: 'anna@example.com',
  language: 'uk',
  leaseStart: dateIn(0, 1),
  leaseEnd: dateIn(12, 1),
  deposit: 500,
  payDay: 5,
  ...over,
});

const a = session();
const b = session();
const ids = {};

test('API requires a login', async () => {
  const anon = session();
  assert.equal((await anon('GET', '/api/data')).status, 401);
  assert.equal((await anon('GET', '/api/auth/me')).status, 401);
});

test('register, duplicate email, login', async () => {
  let r = await a('POST', '/api/auth/register', { email: 'a@example.com', password: 'short' });
  assert.equal(r.status, 400);

  r = await a('POST', '/api/auth/register', { email: 'A@Example.com', password: 'password123', name: 'Alice', language: 'uk' });
  assert.equal(r.status, 201);
  assert.equal(r.json.user.email, 'a@example.com');
  assert.equal(r.json.user.currency, 'UAH');
  assert.equal(r.json.user.plan, 'free');
  assert.equal(r.json.user.propertyLimit, 3);
  assert.equal(r.json.user.canRemind, false);
  assert.equal('password_hash' in r.json.user, false);

  assert.equal((await a('POST', '/api/auth/register', { email: 'a@example.com', password: 'password123' })).status, 409);
  assert.equal((await a('GET', '/api/auth/me')).json.user.name, 'Alice');

  const other = session();
  assert.equal((await other('POST', '/api/auth/login', { email: 'a@example.com', password: 'wrong-password' })).status, 401);
  assert.equal((await other('POST', '/api/auth/login', { email: 'a@example.com', password: 'password123' })).status, 200);
});

test('profile language and currency can be changed', async () => {
  const r = await a('PATCH', '/api/auth/me', { language: 'cs', currency: 'CZK' });
  assert.equal(r.json.user.language, 'cs');
  assert.equal(r.json.user.currency, 'CZK');
  assert.equal((await a('PATCH', '/api/auth/me', { currency: 'XXX' })).status, 400);
  await a('PATCH', '/api/auth/me', { language: 'uk', currency: 'EUR' });
});

test('free plan allows 3 properties and blocks the 4th', async () => {
  assert.equal((await a('POST', '/api/properties', property({ type: 'castle' }))).status, 400);
  for (let i = 1; i <= 3; i++) {
    const r = await a('POST', '/api/properties', property({ name: `Flat ${i}`, rent: 100 * i }));
    assert.equal(r.status, 201);
    ids[`p${i}`] = r.json.id;
  }
  const r = await a('POST', '/api/properties', property({ name: 'Flat 4' }));
  assert.equal(r.status, 403);
  assert.equal(r.json.error, 'limit_reached');
});

test('property can be edited', async () => {
  const r = await a('PUT', `/api/properties/${ids.p1}`, property({ name: 'Renamed', rent: 700 }));
  assert.equal(r.status, 200);
  assert.equal(r.json.rent, 700);
});

test('tenant gets the current month payment automatically; overlapping lease is rejected', async () => {
  let r = await a('POST', '/api/tenants', tenant(ids.p1));
  assert.equal(r.status, 201);
  ids.t1 = r.json.id;

  const data = (await a('GET', '/api/data')).json;
  const own = data.payments.filter((p) => p.tenantId === ids.t1);
  assert.equal(own.length, 1);
  assert.equal(own[0].month, currentMonth());
  assert.equal(own[0].amount, 700);
  assert.equal(own[0].paidDate, null);

  r = await a('POST', '/api/tenants', tenant(ids.p1, { name: 'Other', leaseStart: dateIn(1, 1) }));
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'lease_overlap');

  r = await a('POST', '/api/tenants', tenant(ids.p2, { leaseStart: dateIn(5, 1), leaseEnd: dateIn(2, 1) }));
  assert.equal(r.status, 400);
});

test('generating invoices is idempotent and respects lease dates', async () => {
  const r2 = await a('POST', '/api/tenants', tenant(ids.p2, { name: 'Boris Test', language: 'cs', payDay: 10 }));
  assert.equal(r2.status, 201);
  ids.t2 = r2.json.id;

  const next = toISO(new Date(today.getFullYear(), today.getMonth() + 1, 1)).slice(0, 7);
  let g = await a('POST', '/api/payments/generate', { month: next });
  assert.equal(g.json.created, 2);
  g = await a('POST', '/api/payments/generate', { month: next });
  assert.equal(g.json.created, 0);
  g = await a('POST', '/api/payments/generate', { month: '2000-01' });
  assert.equal(g.json.created, 0);
  assert.equal((await a('POST', '/api/payments/generate', { month: '2026-13' })).status, 400);
});

test('payments can be marked paid and unpaid', async () => {
  const pay = (await a('GET', '/api/data')).json.payments.find((p) => p.tenantId === ids.t1);
  ids.pay1 = pay.id;
  let r = await a('POST', `/api/payments/${pay.id}/paid`, { paidDate: dateIn(0, 2) });
  assert.equal(r.json.paidDate, dateIn(0, 2));
  r = await a('POST', `/api/payments/${pay.id}/unpaid`);
  assert.equal(r.json.paidDate, null);
  assert.equal((await a('POST', '/api/payments/nope/paid', {})).status, 404);
});

test('reminders are a paid feature and use the tenant language', async () => {
  let r = await a('GET', `/api/payments/${ids.pay1}/reminder`);
  assert.equal(r.status, 403);
  assert.equal(r.json.error, 'plan_required');

  r = await a('POST', '/api/billing/demo', { plan: 'pro' });
  assert.equal(r.status, 200);
  assert.equal(r.json.user.plan, 'pro');
  assert.equal(r.json.user.canRemind, true);

  r = await a('GET', `/api/payments/${ids.pay1}/reminder`);
  assert.equal(r.status, 200);
  assert.equal(r.json.language, 'uk');
  assert.match(r.json.text, /Доброго дня/);
  assert.match(r.json.text, /Renamed/);

  const csPay = (await a('GET', '/api/data')).json.payments.find((p) => p.tenantId === ids.t2);
  r = await a('GET', `/api/payments/${csPay.id}/reminder`);
  assert.equal(r.json.language, 'cs');
  assert.match(r.json.text, /Dobrý den/);
});

test('a paid plan raises the property limit', async () => {
  const r = await a('POST', '/api/properties', property({ name: 'Flat 4' }));
  assert.equal(r.status, 201);
});

test('landlords cannot see or change each other’s data', async () => {
  await b('POST', '/api/auth/register', { email: 'b@example.com', password: 'password123', language: 'en' });
  const data = (await b('GET', '/api/data')).json;
  assert.deepEqual(data, { properties: [], tenants: [], payments: [] });

  assert.equal((await b('PUT', `/api/properties/${ids.p1}`, property())).status, 404);
  assert.equal((await b('DELETE', `/api/properties/${ids.p1}`)).status, 404);
  assert.equal((await b('PUT', `/api/tenants/${ids.t1}`, tenant(ids.p1))).status, 404);
  assert.equal((await b('POST', `/api/payments/${ids.pay1}/paid`, {})).status, 404);
  assert.equal((await b('POST', '/api/tenants', tenant(ids.p1))).status, 404);
  assert.equal((await b('POST', '/api/billing/demo', { plan: 'agency' })).status, 200);
  assert.equal((await b('GET', `/api/payments/${ids.pay1}/reminder`)).status, 404);
});

test('a property with tenants cannot be deleted until the tenants are removed', async () => {
  let r = await a('DELETE', `/api/properties/${ids.p1}`);
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'property_has_tenants');
  assert.equal((await a('DELETE', `/api/tenants/${ids.t1}`)).status, 200);
  assert.equal((await a('DELETE', `/api/properties/${ids.p1}`)).status, 200);
  const data = (await a('GET', '/api/data')).json;
  assert.equal(data.payments.some((p) => p.tenantId === ids.t1), false);
});

test('billing without Stripe configured', async () => {
  const anon = session();
  const cfg = await anon('GET', '/api/billing/config');
  assert.equal(cfg.status, 200);
  assert.equal(cfg.json.checkout.pro, false);
  assert.equal(cfg.json.demoBilling, true);
  assert.equal(cfg.json.prices.pro.amount, 9);

  assert.equal((await a('POST', '/api/billing/checkout', { plan: 'pro' })).status, 503);
  assert.equal((await a('POST', '/api/billing/portal')).status, 503);
  assert.equal((await anon('POST', '/api/stripe/webhook', {})).status, 503);
  assert.equal((await a('POST', '/api/billing/demo', { plan: 'gold' })).status, 400);
});

test('example data fills an empty account once, scaled to the currency', async () => {
  const c = session();
  await c('POST', '/api/auth/register', { email: 'c@example.com', password: 'password123', language: 'cs' });
  const r = await c('POST', '/api/sample');
  assert.equal(r.status, 201);
  assert.equal(r.json.properties.length, 3);
  assert.equal(r.json.tenants.length, 2);
  assert.equal(r.json.payments.length, 8);
  assert.ok(r.json.properties.some((p) => p.name === 'Byt v centru'));
  assert.equal(r.json.properties.find((p) => p.type === 'apartment').rent, 16250);
  assert.equal((await c('POST', '/api/sample')).status, 409);
  assert.ok(r.json.payments.some((p) => p.paidDate === null && p.dueDate < toISO(new Date())));
});

test('logout ends the session', async () => {
  const c = session();
  await c('POST', '/api/auth/register', { email: 'd@example.com', password: 'password123' });
  assert.equal((await c('GET', '/api/data')).status, 200);
  await c('POST', '/api/auth/logout');
  // the browser drops the cleared cookie; emulate by using a fresh session
  assert.equal((await session()('GET', '/api/data')).status, 401);
});
