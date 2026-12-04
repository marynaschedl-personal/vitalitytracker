import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { after, before, mock, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import jwt from 'jsonwebtoken';

const database = new PGlite();
const mail = [];
const signingKey = randomBytes(32).toString('hex');
let server;
let baseUrl;

before(async () => {
  process.env.JWT_SECRET = signingKey;
  process.env.FRONTEND_URL = 'https://app.example.test';
  mock.module('@neondatabase/serverless', {
    exports: {
      Pool: class {
        async connect() {
          return { query: database.query.bind(database), release() {} };
        }
      },
    },
  });
  mock.module('resend', {
    exports: {
      Resend: class {
        emails = { send: async (message) => { mail.push(message); } };
      },
    },
  });
  // The mocked Pool never opens a network connection.
  process.env.POSTGRES_URL = 'postgresql://test:test@database.example.test/test';
  const { initializeDatabase } = await import('../api/db-neon.js');
  const { default: app } = await import('../api/index.js');
  await initializeDatabase();
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = 'http://127.0.0.1:' + server.address().port + '/api';
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await database.close();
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
  const expired = jwt.sign({ userId: account.body.user.id }, signingKey, { expiresIn: -1 });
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
  const latestToken = () => /token=([a-f0-9]{64})/.exec(mail.at(-1).html)[1];

  assert.deepEqual(await forgot(email), await forgot('unknown@example.test'));
  const expired = latestToken();
  const saved = await database.query('SELECT token FROM password_reset_tokens WHERE user_id = $1', [account.body.user.id]);
  assert.equal(saved.rows.length, 1);
  assert.notEqual(saved.rows[0].token, expired);
  await database.query("UPDATE password_reset_tokens SET expires_at = NOW() - INTERVAL '1 second' WHERE user_id = $1", [account.body.user.id]);
  assert.equal((await reset(expired, 'Synthetic-expired')).status, 400);

  assert.equal((await forgot(email)).status, 200);
  const token = latestToken();
  const candidates = ['Synthetic-reset-A', 'Synthetic-reset-B'];
  const results = await Promise.all(candidates.map(candidate => reset(token, candidate)));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 400]);
  assert.equal((await login(email, candidates[results.findIndex(result => result.status === 200)])).status, 200);
  assert.equal((await login(email)).status, 401);
});
