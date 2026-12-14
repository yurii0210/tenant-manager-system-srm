import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { PLANS, publicUser } from '../plans.js';
import { asyncRoute } from '../util.js';
import { stripe, stripeEnabled, demoBillingEnabled, priceIdFor, appUrl, stripeLocale } from '../stripe.js';

const router = Router();

const DEFAULT_PRICES = { pro: { amount: 9, currency: 'EUR' }, agency: { amount: 29, currency: 'EUR' } };
let priceCache = { at: 0, value: null };

// Shows the real prices from Stripe when they can be read, and the defaults otherwise.
async function loadPrices() {
  if (!stripeEnabled()) return DEFAULT_PRICES;
  if (priceCache.value && Date.now() - priceCache.at < 10 * 60 * 1000) return priceCache.value;
  const out = { ...DEFAULT_PRICES };
  for (const plan of ['pro', 'agency']) {
    const id = priceIdFor(plan);
    if (!id) continue;
    try {
      const p = await stripe().prices.retrieve(id);
      if (p.unit_amount != null) out[plan] = { amount: p.unit_amount / 100, currency: p.currency.toUpperCase() };
    } catch (err) {
      console.error(`Could not read Stripe price for ${plan}:`, err.message);
    }
  }
  priceCache = { at: Date.now(), value: out };
  return out;
}

router.get(
  '/config',
  asyncRoute(async (req, res) => {
    res.json({
      checkout: { pro: stripeEnabled() && Boolean(priceIdFor('pro')), agency: stripeEnabled() && Boolean(priceIdFor('agency')) },
      portal: stripeEnabled(),
      demoBilling: demoBillingEnabled(),
      prices: await loadPrices(),
    });
  }),
);

router.post(
  '/checkout',
  requireAuth,
  asyncRoute(async (req, res) => {
    const { plan } = z.object({ plan: z.enum(['pro', 'agency']) }).parse(req.body);
    const price = priceIdFor(plan);
    if (!stripeEnabled() || !price) return res.status(503).json({ error: 'stripe_disabled' });
    const user = req.user;
    // A second subscription would bill twice. Plan changes go through the customer portal.
    if (user.stripe_subscription_id) return res.status(409).json({ error: 'already_subscribed' });

    let customer = user.stripe_customer_id;
    if (!customer) {
      const created = await stripe().customers.create({
        email: user.email,
        name: user.name || undefined,
        metadata: { userId: user.id },
      });
      customer = created.id;
      db.prepare('UPDATE users SET stripe_customer_id = ? WHERE id = ?').run(customer, user.id);
    }

    const session = await stripe().checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: user.id,
      line_items: [{ price, quantity: 1 }],
      allow_promotion_codes: true,
      locale: stripeLocale(user.language),
      subscription_data: { metadata: { userId: user.id, plan } },
      success_url: `${appUrl()}/plans?checkout=success`,
      cancel_url: `${appUrl()}/plans?checkout=cancel`,
    });
    res.json({ url: session.url });
  }),
);

router.post(
  '/portal',
  requireAuth,
  asyncRoute(async (req, res) => {
    if (!stripeEnabled()) return res.status(503).json({ error: 'stripe_disabled' });
    if (!req.user.stripe_customer_id) return res.status(409).json({ error: 'no_customer' });
    const session = await stripe().billingPortal.sessions.create({
      customer: req.user.stripe_customer_id,
      return_url: `${appUrl()}/plans`,
    });
    res.json({ url: session.url });
  }),
);

// Testing helper: switch plan without paying. Disabled automatically in production with Stripe on.
router.post('/demo', requireAuth, (req, res) => {
  if (!demoBillingEnabled()) return res.status(403).json({ error: 'demo_disabled' });
  const { plan } = z.object({ plan: z.enum(Object.keys(PLANS)) }).parse(req.body);
  db.prepare('UPDATE users SET plan = ? WHERE id = ?').run(plan, req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

export default router;
