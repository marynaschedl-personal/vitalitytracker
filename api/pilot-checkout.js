import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import Stripe from 'stripe';
import { query } from './db-neon.js';

const amount = 1900;
const currency = 'eur';

export async function initializePilotCheckout() {
  await query(`CREATE TABLE IF NOT EXISTS pilot_orders (
    id UUID PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'paid', 'expired')),
    stripe_session_id TEXT UNIQUE,
    payment_intent_id TEXT UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await query(`CREATE UNIQUE INDEX IF NOT EXISTS pilot_active_order_per_user
    ON pilot_orders (user_id) WHERE state <> 'expired'`);
  await query(`CREATE TABLE IF NOT EXISTS pilot_refunds (
    order_id UUID NOT NULL REFERENCES pilot_orders(id) ON DELETE CASCADE,
    payment_intent_id TEXT NOT NULL,
    PRIMARY KEY (order_id, payment_intent_id)
  )`);
}

export function createPilotCheckout(env = process.env) {
  if (env.PILOT_CHECKOUT_ENABLED !== 'true') return null;
  if (!/^(sk|rk)_test_\S+$/.test(env.STRIPE_SECRET_KEY ?? '') ||
      !/^whsec_\S+$/.test(env.STRIPE_WEBHOOK_SECRET ?? '')) {
    throw new Error('Pilot checkout requires a Stripe test key and webhook secret');
  }
  const frontend = new URL(env.FRONTEND_URL);
  if (frontend.protocol !== 'https:' && !(frontend.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(frontend.hostname))) {
    throw new Error('Pilot checkout requires an HTTPS frontend');
  }

  const stripe = new Stripe(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 2 });
  const pilotUrl = new URL('/pilot', frontend);
  const routes = Router();

  async function getOrderState(userId) {
    const { rows } = await query(`SELECT orders.state, EXISTS (
      SELECT 1 FROM pilot_refunds AS refunds
      WHERE refunds.order_id = orders.id AND refunds.payment_intent_id = orders.payment_intent_id
    ) AS refunded FROM pilot_orders AS orders
    WHERE orders.user_id = $1 AND orders.state <> 'expired'`, [userId]);
    const order = rows[0];
    return order?.refunded ? 'refunded' : order?.state ?? 'available';
  }

  routes.get('/status', async (req, res) => {
    const state = await getOrderState(req.userId);
    res.json({ state, entitled: state === 'paid' });
  });

  routes.get('/access', async (req, res) => {
    if (await getOrderState(req.userId) !== 'paid') {
      return res.status(403).json({ error: 'Pilot payment confirmation required' });
    }
    res.json({ message: 'Your pilot access is active.', dashboard: '/' });
  });

  async function getOrCreateOrder(userId) {
    await query(`INSERT INTO pilot_orders (id, user_id) VALUES ($1, $2)
      ON CONFLICT (user_id) WHERE state <> 'expired' DO NOTHING`, [randomUUID(), userId]);
    const { rows: [order] } = await query(
      "SELECT * FROM pilot_orders WHERE user_id = $1 AND state <> 'expired'", [userId]
    );
    return order;
  }

  async function getCheckoutSession(order) {
    let session;
    if (order.stripe_session_id) {
      session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
    } else {
      // Avoid creating a second session if an earlier response was lost and Stripe's
      // idempotency key may have expired. Reconcile this order from Stripe instead.
      if (Date.now() - new Date(order.created_at).getTime() >= 23 * 60 * 60 * 1000) {
        return null;
      }

      session = await stripe.checkout.sessions.create({
        mode: 'payment',
        allowed_payment_method_types: ['card'],
        line_items: [{
          quantity: 1,
          price_data: { currency, unit_amount: amount, product_data: { name: 'Vitality Tracker pilot' } },
        }],
        metadata: { pilotOrderId: order.id },
        payment_intent_data: { metadata: { pilotOrderId: order.id } },
        success_url: new URL('?checkout=returned', pilotUrl).href,
        cancel_url: new URL('?checkout=cancelled', pilotUrl).href,
      }, { idempotencyKey: `pilot-${order.id}` });
    }

    return session;
  }

  routes.post('/checkout', async (req, res) => {
    // A provider-confirmed expiry frees the active order slot. Bound recovery
    // so a provider returning repeated expiries cannot trigger a request loop.
    for (let attempt = 0; attempt < 2; attempt++) {
      const order = await getOrCreateOrder(req.userId);
      if (!order || order.state !== 'pending') {
        return res.status(409).json({ error: 'A pilot purchase already exists or is changing state', code: 'checkout_status_changed' });
      }

      const session = await getCheckoutSession(order);
      if (!session) {
        return res.status(409).json({ error: 'Checkout needs reconciliation', code: 'checkout_reconciliation_required' });
      }
      if (session.livemode !== false || session.mode !== 'payment' || session.metadata?.pilotOrderId !== order.id) {
        return res.status(503).json({ error: 'Pilot checkout is temporarily unavailable' });
      }
      if (!order.stripe_session_id) {
        await query(`UPDATE pilot_orders SET stripe_session_id = $1
          WHERE id = $2 AND (stripe_session_id IS NULL OR stripe_session_id = $1)`,
        [session.id, order.id]);
      }
      if (session.status === 'expired') {
        await expireOrder(order.id, session.id);
        continue;
      }
      if (session.status !== 'open' || !session.url) {
        return res.status(409).json({ error: 'Checkout is awaiting payment confirmation', code: 'checkout_awaiting_confirmation' });
      }
      return res.json({ url: session.url });
    }

    return res.status(409).json({ error: 'Checkout expired. Please try again.' });
  });

  async function expireOrder(orderId, sessionId) {
    await query(`UPDATE pilot_orders SET state = 'expired'
      WHERE id = $1 AND state = 'pending' AND (stripe_session_id IS NULL OR stripe_session_id = $2)`,
    [orderId, sessionId]);
  }

  async function webhook(req, res) {
    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET);
    } catch {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }
    if (event.livemode !== false) return res.status(400).json({ error: 'Expected a test-mode event' });

    const record = event.data.object;
    const orderId = record.metadata?.pilotOrderId;
    if (typeof orderId === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(orderId)) {
      if (event.type === 'checkout.session.completed' && record.mode === 'payment' &&
          record.payment_status === 'paid' && record.amount_total === amount &&
          record.currency === currency && typeof record.payment_intent === 'string') {
        await query(`UPDATE pilot_orders SET state = 'paid', stripe_session_id = $2, payment_intent_id = $3
          WHERE id = $1 AND state = 'pending' AND (stripe_session_id IS NULL OR stripe_session_id = $2)`,
        [orderId, record.id, record.payment_intent]);
      } else if (event.type === 'checkout.session.expired') {
        await expireOrder(orderId, record.id);
      } else if (event.type === 'charge.refunded' && record.refunded === true &&
          record.amount_refunded === amount && record.currency === currency &&
          typeof record.payment_intent === 'string') {
        // Store independently of completion so delayed or reordered delivery cannot grant access.
        await query(`INSERT INTO pilot_refunds (order_id, payment_intent_id)
          SELECT id, $2 FROM pilot_orders WHERE id = $1 ON CONFLICT DO NOTHING`,
        [orderId, record.payment_intent]);
      }
    }
    res.json({ received: true });
  }

  return { routes, webhook };
}
