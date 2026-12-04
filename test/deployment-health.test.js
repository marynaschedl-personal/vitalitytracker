import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyDeployment } from '../scripts/verify-deployment.js';

const revision = 'a'.repeat(40);
const targets = { frontend: 'https://site.example.test', api: 'https://api.example.test', revision };

function responses(health, html = '<div id="root"></div>') {
  return async (url, options) => {
    assert.equal(options.redirect, 'error');
    if (url.href === targets.api + '/api/readiness') return health;
    assert.equal(url.href, targets.frontend + '/');
    return new Response(html, { headers: { 'content-type': 'text/html' } });
  };
}

test('deployment verification requires the frontend shell and exact healthy API revision', async () => {
  await verifyDeployment(targets, responses(Response.json({ status: 'ok', revision })));
  await assert.rejects(verifyDeployment(targets, responses(Response.json({ status: 'ok', revision: 'old' }))),
    /revision verification failed/);
  await assert.rejects(verifyDeployment(targets, responses(Response.json({ status: 'unavailable' }, { status: 503 }))),
    /readiness verification failed/);
  await assert.rejects(verifyDeployment(targets, responses(Response.json({ status: 'ok', revision }), 'error page')),
    /Frontend shell verification failed/);
  await assert.rejects(verifyDeployment({ ...targets, api: 'http://api.example.test' }, async () => new Response()),
    /HTTPS origins/);
});
