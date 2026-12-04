import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, mock, test } from 'node:test';
import Stripe from 'stripe';
import { createTestApp } from '../test-support/isolated-api.js';

const secret = 'whsec_synthetic';
const sessions = new Map();
const orders = new Map();
const stripe = new Stripe('sk_test_synthetic');
let requestsToCreate = 0;
let createFailure;
let loseCreateResponse = false;
let wrongSessionMetadata = false;
let app, server, api;

before(async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_synthetic';
  process.env.STRIPE_WEBHOOK_SECRET = secret;
  mock.module('stripe', {
    exports: { default: class {
      webhooks = stripe.webhooks;
      checkout = {
        sessions: {
          create: async (params, { idempotencyKey }) => {
            requestsToCreate++;
            if (createFailure) throw createFailure;
            assert.equal(params.mode, 'payment');
            assert.equal(params.line_items[0].price_data.unit_amount, 1900);
            assert.equal(params.line_items[0].price_data.currency, 'eur');
            assert.equal(new URL(params.cancel_url).origin, 'https://app.example.test');
            if (orders.has(idempotencyKey)) return orders.get(idempotencyKey);
            const id = 'cs_test_' + (sessions.size + 1);
            const session = {
              id, status: 'open', livemode: false, mode: 'payment',
              url: 'https://checkout.stripe.test/' + id,
              metadata: params.metadata,
            };
            orders.set(idempotencyKey, session);
            sessions.set(id, session);
            if (loseCreateResponse) {
              throw Object.assign(new Error('Synthetic connection loss'), { type: 'StripeConnectionError' });
            }
            if (wrongSessionMetadata) return { ...session, metadata: { pilotOrderId: 'wrong-order' } };
            return session;
          },
          retrieve: async (id) => sessions.get(id),
        },
      };
    } },
  });
  app = await createTestApp({ pilot: true });
  server = app.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  api = 'http://127.0.0.1:' + server.address().port + '/api';
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await app?.database.close();
});

async function request(path, { method = 'GET', token, data, signature } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (signature) headers['Stripe-Signature'] = signature;
  const response = await fetch(api + path, { method, headers, body: JSON.stringify(data) });
  return { status: response.status, body: await response.json() };
}

async function register(email) {
  const response = await request('/auth/register', {
    method: 'POST', data: { email, password: 'Synthetic-pilot-test' },
  });
  assert.equal(response.status, 201);
  return response.body.token;
}

function checkout(token) {
  return request('/pilot/checkout', { method: 'POST', token, data: { amount: 1 } });
}

function webhook(type, object, { livemode = false, signingSecret = secret } = {}) {
  const data = { id: 'evt_test_' + type, type, livemode, data: { object } };
  const signature = stripe.webhooks.generateTestHeaderString({ payload: JSON.stringify(data), secret: signingSecret });
  return request('/pilot/webhook', { method: 'POST', data, signature });
}

const status = (token) => request('/pilot/status', { token });
const access = (token) => request('/pilot/access', { token });

test('checkout uses the fixed price and a verified payment grants access only to its owner', async () => {
  assert.equal((await checkout()).status, 401);
  const buyer = await register('pilot-buyer@example.test');
  const other = await register('pilot-other@example.test');
  assert.equal((await access(buyer)).status, 403);
  const results = await Promise.all([checkout(buyer), checkout(buyer)]);
  assert.deepEqual(results.map(result => result.status), [200, 200]);
  assert.equal(results[0].body.url, results[1].body.url);
  assert.equal(sessions.size, 1);
  const count = requestsToCreate;
  assert.equal((await checkout(buyer)).body.url, results[0].body.url);
  assert.equal(requestsToCreate, count);

  const session = sessions.get(new URL(results[0].body.url).pathname.slice(1));
  const paid = { ...session, payment_status: 'paid', amount_total: 1900, currency: 'eur', payment_intent: 'pi_test_paid' };
  assert.equal((await webhook('checkout.session.completed', paid, { signingSecret: 'whsec_wrong' })).status, 400);
  assert.equal((await webhook('checkout.session.completed', paid, { livemode: true })).status, 400);
  assert.equal((await webhook('checkout.session.completed', { ...paid, amount_total: 100 })).status, 200);
  assert.equal((await access(buyer)).status, 403);
  assert.equal((await webhook('checkout.session.completed', paid)).status, 200);
  assert.equal((await webhook('checkout.session.completed', paid)).status, 200);
  assert.equal((await access(buyer)).status, 200);
  assert.equal((await access(other)).status, 403);
  assert.equal((await checkout(buyer)).status, 409);

  const refund = {
    metadata: session.metadata, refunded: true, amount_refunded: 1900,
    currency: 'eur', payment_intent: paid.payment_intent,
  };
  assert.equal((await webhook('charge.refunded', refund)).status, 200);
  assert.equal((await webhook('checkout.session.completed', paid)).status, 200);
  assert.deepEqual((await status(buyer)).body, { state: 'refunded', entitled: false });
  assert.equal((await access(buyer)).status, 403);
});

test('expired checkout can be replaced and an early full refund prevents activation', async () => {
  const buyer = await register('pilot-refund@example.test');
  const original = await checkout(buyer);
  const previous = sessions.get(new URL(original.body.url).pathname.slice(1));
  assert.equal((await webhook('checkout.session.expired', previous)).status, 200);
  const replacement = await checkout(buyer);
  assert.equal(replacement.status, 200);
  assert.notEqual(replacement.body.url, original.body.url);
  const session = sessions.get(new URL(replacement.body.url).pathname.slice(1));
  const refund = {
    metadata: session.metadata, refunded: true, amount_refunded: 1900,
    currency: 'eur', payment_intent: 'pi_test_refunded_first',
  };
  assert.equal((await webhook('charge.refunded', refund)).status, 200);
  assert.equal((await webhook('checkout.session.completed', {
    ...session, payment_status: 'paid', amount_total: 1900, currency: 'eur', payment_intent: refund.payment_intent,
  })).status, 200);
  assert.equal((await access(buyer)).status, 403);
  assert.equal((await status(buyer)).body.state, 'refunded');
});

test('pilot configuration is opt-in and rejects a live Stripe key', async () => {
  const { createPilotCheckout } = await import('../api/pilot-checkout.js');
  assert.equal(createPilotCheckout({}), null);
  assert.throws(() => createPilotCheckout({
    PILOT_CHECKOUT_ENABLED: 'true', STRIPE_SECRET_KEY: 'sk_live_synthetic', STRIPE_WEBHOOK_SECRET: secret,
  }), /requires a Stripe test key/);
});


test('checkout failures log safe Stripe metadata and allow retry', async () => {
  const buyer = await register('pilot-retry@example.test');
  createFailure = Object.assign(new Error('Sensitive upstream response'), {
    type: 'StripeAuthenticationError', statusCode: 401, code: 'sensitive_provider_value',
  });
  const errors = mock.method(console, 'error', () => {});
  try {
    assert.deepEqual(await checkout(buyer), {
      status: 503,
      body: { error: 'Pilot checkout is temporarily unavailable' },
    });
    assert.deepEqual(errors.mock.calls[0].arguments, [
      'Pilot checkout request failed',
      { provider: 'stripe', type: 'StripeAuthenticationError', status: 401 },
    ]);
  } finally {
    createFailure = undefined;
    errors.mock.restore();
  }
  assert.equal((await checkout(buyer)).status, 200);
});

test('concurrent retries replace an expired session even before its webhook arrives', async () => {
  const buyer = await register('pilot-expired-retry@example.test');
  const original = await checkout(buyer);
  const old = sessions.get(new URL(original.body.url).pathname.slice(1));
  old.status = 'expired';

  const retries = await Promise.all([checkout(buyer), checkout(buyer)]);
  assert.deepEqual(retries.map(result => result.status), [200, 200]);
  assert.equal(retries[0].body.url, retries[1].body.url);
  assert.notEqual(retries[0].body.url, original.body.url);
  await webhook('checkout.session.expired', old);
  assert.equal((await checkout(buyer)).body.url, retries[0].body.url);
});

test('retry after an ambiguous response reuses the order and cannot grant access', async () => {
  const buyer = await register('pilot-ambiguous@example.test');
  const existingSessions = sessions.size;
  const errors = mock.method(console, 'error', () => {});
  loseCreateResponse = true;
  try {
    assert.equal((await checkout(buyer)).status, 503);
  } finally {
    loseCreateResponse = false;
    errors.mock.restore();
  }

  const recovered = await checkout(buyer);
  assert.equal(recovered.status, 200);
  assert.equal(sessions.size, existingSessions + 1);
  const session = sessions.get(new URL(recovered.body.url).pathname.slice(1));
  session.status = 'complete';
  assert.deepEqual(await checkout(buyer), {
    status: 409,
    body: { error: 'Checkout is awaiting payment confirmation', code: 'checkout_awaiting_confirmation' },
  });
  assert.equal((await access(buyer)).status, 403);
});

test('stale ambiguous orders require reconciliation before another provider request', async () => {
  const buyer = await register('pilot-stale@example.test');
  await app.database.query(`INSERT INTO pilot_orders (id, user_id, created_at)
    SELECT gen_random_uuid(), id, now() - interval '24 hours' FROM users WHERE email = $1`,
    ['pilot-stale@example.test']);
  const calls = requestsToCreate;
  assert.deepEqual(await checkout(buyer), {
    status: 409, body: { error: 'Checkout needs reconciliation', code: 'checkout_reconciliation_required' },
  });
  assert.equal(requestsToCreate, calls);
});

test('checkout rejects an unrelated provider session before associating it with the order', async () => {
  const email = 'pilot-wrong-session@example.test';
  const buyer = await register(email);
  wrongSessionMetadata = true;
  try {
    assert.equal((await checkout(buyer)).status, 503);
  } finally {
    wrongSessionMetadata = false;
  }
  const { rows } = await app.database.query(`SELECT stripe_session_id FROM pilot_orders
    JOIN users ON users.id = pilot_orders.user_id WHERE users.email = $1`, [email]);
  assert.deepEqual(rows, [{ stripe_session_id: null }]);
  assert.equal((await access(buyer)).status, 403);
  const calls = requestsToCreate;
  assert.equal((await checkout(buyer)).status, 200);
  assert.equal(requestsToCreate, calls + 1);
});
