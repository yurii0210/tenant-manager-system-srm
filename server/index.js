import 'dotenv/config';
import { createApp } from './app.js';
import { assertAuthConfig } from './auth.js';
import { stripeEnabled, demoBillingEnabled } from './stripe.js';

assertAuthConfig();

const port = Number(process.env.PORT || 3000);
createApp().listen(port, () => {
  console.log(`Tenant Manager API listening on http://localhost:${port}`);
  console.log(`Stripe: ${stripeEnabled() ? 'enabled' : 'not configured'} | demo billing: ${demoBillingEnabled() ? 'on' : 'off'}`);
});
