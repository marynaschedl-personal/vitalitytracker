import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createTestApp } from '../test-support/isolated-api.js';
import jwt from 'jsonwebtoken';

let server;
let baseUrl;
let fixtures;

before(async () => {
  process.env.PRODUCT_ANALYTICS_ENABLED = 'true';
  fixtures = await createTestApp();
  server = fixtures.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = 'http://127.0.0.1:' + server.address().port + '/api';
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await fixtures?.database.close();
});

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(baseUrl + path, { method, headers, body: JSON.stringify(body) });
  assert.equal(response.headers.get("cache-control"), "no-store");
  return { status: response.status, body: await response.json() };
}

const password = 'Synthetic-password';
const register = (email) => request('/auth/register', { method: 'POST', body: { email, password } });
const login = (email, value = password) => request('/auth/login', { method: 'POST', body: { email, password: value } });

test('health and registration, duplicate handling, and login', async () => {
  assert.deepEqual(await request('/health'), { status: 200, body: { status: 'ok' } });
  const email = 'registration@example.test';
  const results = await Promise.all([register(email), register(email)]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 400]);
  assert.equal((await login(email)).status, 200);
  assert.equal((await login(email, 'incorrect')).status, 401);
  assert.equal((await request('/auth/register', { method: 'POST', body: { email: 'bad' } })).status, 400);
});

test('missing and expired sessions are rejected', async () => {
  const account = await register('expiry@example.test');
  assert.equal((await request('/daily-reports')).status, 401);
  const expired = jwt.sign({ userId: account.body.user.id }, fixtures.signingKey, { expiresIn: -1 });
  assert.equal((await request('/daily-reports', { token: expired })).status, 401);
  assert.equal((await request('/daily-reports', { token: account.body.token })).status, 200);
});

test('daily reports persist and are scoped to their owner', async () => {
  const owner = (await register('owner@example.test')).body.token;
  const other = (await register('other@example.test')).body.token;
  const created = await request('/daily-reports', {
    method: 'POST', token: owner, body: { date: '2026-01-10', steps: 123 },
  });
  assert.equal(created.status, 201);
  const path = '/daily-reports/' + created.body.id;
  assert.deepEqual((await request('/daily-reports', { token: other })).body, []);
  assert.equal((await request(path, { method: 'PUT', token: other, body: { steps: 456 } })).status, 404);
  assert.equal((await request(path, { method: 'PUT', token: owner, body: { steps: 789 } })).status, 200);
  assert.equal((await request('/daily-reports', { token: owner })).body[0].steps, 789);
});

test('password reset is private, expires, and can be consumed only once', async () => {
  const email = 'reset@example.test';
  const account = await register(email);
  const forgot = (address) => request('/auth/forgot-password', { method: 'POST', body: { email: address } });
  const reset = (token, newPassword) => request('/auth/reset-password', { method: 'POST', body: { token, newPassword } });
  const latestToken = () => /token=([a-f0-9]{64})/.exec(fixtures.mail.at(-1).html)[1];

  assert.deepEqual(await forgot(email), await forgot('unknown@example.test'));
  const expired = latestToken();
  const saved = await fixtures.database.query('SELECT token FROM password_reset_tokens WHERE user_id = $1', [account.body.user.id]);
  assert.equal(saved.rows.length, 1);
  assert.notEqual(saved.rows[0].token, expired);
  await fixtures.database.query("UPDATE password_reset_tokens SET expires_at = NOW() - INTERVAL '1 second' WHERE user_id = $1", [account.body.user.id]);
  assert.equal((await reset(expired, 'Synthetic-expired')).status, 400);

  assert.equal((await forgot(email)).status, 200);
  const token = latestToken();
  assert.equal((await forgot(email)).status, 200);
  const outstanding = latestToken();
  const candidates = ['Synthetic-reset-A', 'Synthetic-reset-B'];
  const results = await Promise.all(candidates.map(candidate => reset(token, candidate)));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 400]);
  assert.equal((await login(email, candidates[results.findIndex(result => result.status === 200)])).status, 200);
  assert.equal((await login(email)).status, 401);
  assert.equal((await reset(outstanding, 'Synthetic-stale-link')).status, 400);
  assert.equal((await request('/daily-reports', { token: account.body.token })).status, 401);
  const newSession = await login(email, candidates[results.findIndex(result => result.status === 200)]);
  assert.equal((await request('/daily-reports', { token: newSession.body.token })).status, 200);
});

test('product analytics accept only named events and store daily counts', async () => {
  const { body: { token } } = await register('analytics@example.test');
  const track = (body, auth = token) => request('/product-events', { method: 'POST', token: auth, body });
  assert.equal((await track({ event: 'pilot_viewed' }, '')).status, 401);
  assert.equal((await track({ event: 'measurements_viewed' })).status, 400);
  assert.equal((await track({ event: 'pilot_viewed', notes: 'synthetic health data' })).status, 400);
  assert.equal((await track({ event: 'pilot_viewed' })).status, 200);
  assert.equal((await track({ event: 'pilot_viewed' })).status, 200);
  assert.deepEqual((await fixtures.database.query('SELECT event, count FROM product_event_counts')).rows,
    [{ event: 'pilot_viewed', count: 2 }]);
});
