import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ZodError } from 'zod';
import authRouter from './routes/auth.js';
import billingRouter from './routes/billing.js';
import dataRouter from './routes/data.js';
import { stripeWebhook } from './stripe.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        // Keeps assets working on plain http://localhost in every browser.
        directives: { 'upgrade-insecure-requests': null },
      },
    }),
  );

  // The webhook needs the raw body, so it is registered before the JSON parser.
  app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), stripeWebhook);

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/auth', authRouter);
  app.use('/api/billing', billingRouter);
  app.use('/api', dataRouter);
  app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

  // In production the built React app is served by the same server.
  const dist = path.resolve(here, '../dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ZodError || err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'invalid_input' });
    }
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  });

  return app;
}
