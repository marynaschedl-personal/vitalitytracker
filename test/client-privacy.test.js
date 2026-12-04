import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { nutritionTotals } from '../src/lib/nutrition.js';

test('nutrition totals include foods across categories and ignore unknown IDs', () => {
  assert.deepEqual(nutritionTotals({ a1: 50, b1: 100, obsolete: 500 }), {
    calories_consumed: 557,
    protein_consumed: 90.3,
    meals_count: 2,
  });
});

test('the service worker bypasses private requests and removes old application caches', async () => {
  const handlers = new Map();
  const removed = [];
  runInNewContext(await readFile(new URL('../public/sw.js', import.meta.url), 'utf8'), {
    URL,
    location: { origin: 'https://app.example.test' },
    self: {
      addEventListener: (event, handler) => handlers.set(event, handler),
      clients: { claim() {} },
    },
    caches: {
      keys: async () => ['vitalitytracker-api-v1', 'vitalitytracker-v1.2.1', 'other-app'],
      delete: async (name) => { removed.push(name); },
    },
    console: { log() {} },
  });

  for (const [url, method] of [
    ['https://app.example.test/api/daily-reports', 'GET'],
    ['https://app.example.test/feedback', 'POST'],
    ['https://backend.example.test/api/daily-reports', 'GET'],
  ]) {
    handlers.get('fetch')({
      request: { url, method },
      respondWith: () => assert.fail('Private request should bypass the worker'),
    });
  }

  let activation;
  handlers.get('activate')({ waitUntil: (promise) => { activation = promise; } });
  await activation;
  assert.deepEqual(removed, ['vitalitytracker-api-v1', 'vitalitytracker-v1.2.1']);
});
