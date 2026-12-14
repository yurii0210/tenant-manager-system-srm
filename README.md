# Tenant Manager

CRM for landlords: properties, tenants, leases and rent payments.
React + Express + SQLite + Stripe subscriptions. Interface in Ukrainian, Czech and English.

## What it does

- Accounts (email and password, session in an HTTP-only cookie). Every landlord sees only their own data.
- Properties, tenants, leases (with 12-month extension), monthly rent payments, overdue tracking.
- Plans that earn money: Starter (free, 3 properties), Landlord (20 properties, payment reminders), Agency (unlimited).
- Payment reminders written in the tenant's own language (uk, cs, en). A paid feature.
- Stripe Checkout for buying a plan, Customer Portal for changing or cancelling, webhook that keeps the plan in sync.
- Language switch in the interface; the choice is saved in the account.

## Run it

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env        # then edit .env
npm run dev                 # API on :3000, web app on http://localhost:5173
```

Without Stripe keys the app runs in **demo billing** mode: the Plans page switches plan instantly and for free.
That is for testing only and turns itself off in production.

Other commands:

```bash
npm test          # API tests (15 tests, own temporary database)
npm run build     # builds the React app into ./dist
npm start         # production: one server serves the API and ./dist
```

## Turning on real payments (Stripe)

1. Create a Stripe account and stay in **test mode** at first.
2. In *Product catalog* create two products with a **recurring monthly price** each (for example Landlord 9 EUR, Agency 29 EUR). Copy the two price IDs (`price_...`).
3. Put in `.env`: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_AGENCY`.
4. Enable the **Customer Portal** in Stripe settings (Billing, Customer portal) and allow plan changes and cancellation.
5. Webhook:
   - Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`, then copy the `whsec_...` it prints into `STRIPE_WEBHOOK_SECRET`.
   - In production: add an endpoint `https://your-domain.com/api/stripe/webhook` with the events
     `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.
6. Test card: `4242 4242 4242 4242`, any future date, any CVC.

The prices on the Plans page are read from Stripe, so changing them in Stripe changes them in the app.
The `Agency` plan lists "team members" and "tenant portal" as *coming soon*. They are not built yet.

## Deploying

1. Set `NODE_ENV=production`, `APP_URL=https://your-domain.com`, a long random `JWT_SECRET`, and `TRUST_PROXY=1` if you run behind a proxy such as nginx or a hosting platform.
2. `npm ci && npm run build && npm start`.
3. Keep the `data/` folder on a persistent disk and back it up. It holds the SQLite database.
4. Serve the app over HTTPS.

SQLite is a good fit for one server and up to a few thousand landlords. For several servers, move to PostgreSQL;
all queries are in `server/routes/*.js` and `server/db.js`.

## Project layout

```
server/
  app.js            Express app, security headers, static files
  auth.js           login cookie
  db.js             SQLite schema
  plans.js          plan limits (edit here to change your pricing model)
  stripe.js         Stripe client and webhook
  reminders.js      reminder texts in uk, cs, en
  routes/           auth, billing, data (properties, tenants, payments)
client/src/
  i18n/             en.js, uk.js, cs.js and the translation helper
  pages/            Overview, Properties, Tenants, Leases, Payments, Plans, Auth
  components/       forms, dialogs, layout
test/api.test.js    API tests
```

## Adding a language

Copy `client/src/i18n/en.js` to a new file, translate the values, register it in `client/src/i18n/index.jsx`
(`DICTS`, `LOCALES`, `LANGS`), and add a reminder template in `server/reminders.js` plus the code in `server/validation.js`.

## Known limits

- No email sending: reminders are text that you copy and send yourself.
- No password reset yet. It needs an email service.
- Plan limits are enforced when adding properties. If a subscription ends, existing data is kept but new properties are blocked.
- Amounts are plain numbers in the chosen currency, with no tax or exchange handling.
- Review the Stripe, privacy (GDPR) and terms requirements for your country before you charge real customers.
