import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, mock, test } from 'node:test';
import { createTestApp } from '../test-support/isolated-api.js';
import jwt from 'jsonwebtoken';

let server;
let baseUrl;
let fixtures;

before(async () => {
  fixtures = await createTestApp({ analytics: true, adminIds: '5000', mockIssueExport: true });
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

test('only an admin can triage feedback and approval sends one category-only issue', async () => {
  await fixtures.database.query("SELECT setval(pg_get_serial_sequence('users', 'id'), 4999)");
  const admin = (await register('operations-admin@example.test')).body.token;
  const customer = (await register('operations-customer@example.test')).body.token;
  const submit = (body) => request('/feedback', { method: 'POST', token: customer, body });
  assert.equal((await submit({ message: 123 })).status, 400);
  assert.equal((await submit({ message: 'Valid text', rating: 7 })).status, 400);
  const saved = await submit({ message: 'Private synthetic feedback', rating: 3 });
  assert.equal(saved.status, 201);
  const path = '/operations/feedback/' + saved.body.id;
  const approve = (token, category = 'checkout') => request(path + '/approve', {
    method: 'POST', token, body: { category },
  });

  assert.equal((await request('/operations/stats')).status, 401);
  assert.equal((await request('/operations/feedback', { token: customer })).status, 403);
  assert.equal((await approve(customer)).status, 403);
  assert.equal((await approve(admin, 'Private synthetic feedback')).status, 400);
  const previousFetch = globalThis.fetch;
  const sent = [];
  let loseIssueResponse = false;
  const github = mock.method(globalThis, 'fetch', async (url, options) => {
    if (!String(url).startsWith('https://api.github.com/')) return previousFetch(url, options);
    if (url.endsWith('/issues/124')) return Response.json({ number: 124, body: sent.at(-1).body });
    if (url.endsWith('/issues/125')) return Response.json({ number: 125, body: 'Different reference' });
    assert.equal(url, 'https://api.github.com/repos/example/synthetic/issues');
    sent.push(JSON.parse(options.body));
    if (loseIssueResponse) throw new Error('Synthetic connection loss');
    return Response.json({ number: 123 }, { status: 201 });
  });
  try {
    const approvals = await Promise.all([approve(admin), approve(admin)]);
    assert.deepEqual(approvals.map(result => result.status).sort(), [200, 409]);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].title, 'Review reported pilot checkout problem');
    assert.doesNotMatch(JSON.stringify(sent[0]), /Private synthetic feedback|operations-customer/);
    const inbox = await request('/operations/feedback', { token: admin });
    assert.equal(inbox.body.feedback[0].issue_number, 123);
    assert.equal(inbox.body.feedback[0].review_state, 'exported');
    assert.equal(inbox.body.feedback[0].user_id, undefined);

    const closed = await submit({ message: 'Close this synthetic feedback' });
    const close = await request('/operations/feedback/' + closed.body.id + '/close', { method: 'POST', token: admin });
    assert.equal(close.status, 200);
    const stats = await request('/operations/stats', { token: admin });
    assert.deepEqual(stats.body.feedback, [{ state: 'closed', count: 1 }, { state: 'exported', count: 1 }]);

    const uncertain = await submit({ message: 'Issue response was lost' });
    const uncertainPath = '/operations/feedback/' + uncertain.body.id;
    loseIssueResponse = true;
    const approveUncertain = () => request(uncertainPath + '/approve', {
      method: 'POST', token: admin, body: { category: 'checkout' },
    });
    const errorLog = mock.method(console, 'error', () => {});
    try {
      assert.equal((await approveUncertain()).status, 502);
      assert.equal((await approveUncertain()).status, 409);
    } finally {
      errorLog.mock.restore();
    }
    const reconcile = (issueNumber) => request(uncertainPath + '/reconcile', {
      method: 'POST', token: admin, body: { issueNumber },
    });
    assert.equal((await reconcile(125)).status, 409);
    assert.deepEqual((await reconcile(124)).body, { state: 'exported', issueNumber: 124 });
    assert.equal(sent.length, 2);
  } finally {
    github.mock.restore();
  }
});
