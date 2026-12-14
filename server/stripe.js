import Stripe from 'stripe';
import { db } from './db.js';
import { PLANS } from './plans.js';

export const stripeEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY);

// Test-only switch that lets users change plan without paying.
export function demoBillingEnabled() {
  if (process.env.DEMO_BILLING === 'true') return true;
  if (process.env.DEMO_BILLING === 'false') return false;
  return !stripeEnabled() && process.env.NODE_ENV !== 'production';
}

let client;
export function stripe() {
  if (!client) client = new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}

export const appUrl = () => (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');

export function priceIdFor(plan) {
  if (plan === 'pro') return process.env.STRIPE_PRICE_PRO || undefined;
  if (plan === 'agency') return process.env.STRIPE_PRICE_AGENCY || undefined;
  return undefined;
}

function planForPrice(priceId) {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_PRO) return 'pro';
  if (priceId === process.env.STRIPE_PRICE_AGENCY) return 'agency';
  return null;
}

// Stripe Checkout has no Ukrainian locale, so "auto" lets it follow the browser.
export const stripeLocale = (lang) => (lang === 'cs' ? 'cs' : lang === 'en' ? 'en' : 'auto');

// Copies the state of a Stripe subscription onto our user row.
function applySubscription(sub, userId) {
  const priceId = sub.items?.data?.[0]?.price?.id;
  const planName = planForPrice(priceId) || sub.metadata?.plan || null;
  // past_due keeps access while Stripe retries the card.
  const active = ['active', 'trialing', 'past_due'].includes(sub.status);
  const plan = active && planName && PLANS[planName] ? planName : 'free';
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
  const subscriptionId = active ? sub.id : null;

  if (userId) {
    db.prepare(
      'UPDATE users SET plan = ?, stripe_subscription_id = ?, stripe_customer_id = COALESCE(stripe_customer_id, ?) WHERE id = ?',
    ).run(plan, subscriptionId, customer, userId);
  } else {
    db.prepare('UPDATE users SET plan = ?, stripe_subscription_id = ? WHERE stripe_customer_id = ?').run(
      plan,
      subscriptionId,
      customer,
    );
  }
}

async function handleEvent(event) {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      if (session.mode !== 'subscription' || !session.subscription) return;
      const sub = await stripe().subscriptions.retrieve(session.subscription);
      applySubscription(sub, session.client_reference_id || undefined);
      return;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      applySubscription(event.data.object);
      return;
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      db.prepare("UPDATE users SET plan = 'free', stripe_subscription_id = NULL WHERE stripe_customer_id = ?").run(customer);
      return;
    }
    default:
      return;
  }
}

// Mounted with express.raw() so the signature can be verified against the exact bytes Stripe sent.
export async function stripeWebhook(req, res) {
  if (!stripeEnabled() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(503).json({ error: 'stripe_disabled' });
  }
  let event;
  try {
    event = stripe().webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return res.status(400).json({ error: 'bad_signature' });
  }
  try {
    await handleEvent(event);
  } catch (err) {
    console.error('Stripe webhook failed:', err);
    return res.status(500).json({ error: 'webhook_failed' });
  }
  res.json({ received: true });
}
