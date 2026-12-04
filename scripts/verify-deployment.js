import { pathToFileURL } from 'node:url';

function endpoint(origin, path) {
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' ||
      url.search || url.hash) {
    throw new Error('Verification URLs must be HTTPS origins');
  }
  return new URL(path, url);
}

export async function verifyDeployment({ frontend, api, revision }, request = fetch) {
  if (!/^[a-f0-9]{40}$/.test(revision ?? '')) throw new Error('Expected a full commit SHA');

  const options = { redirect: 'error', signal: AbortSignal.timeout(10_000) };
  const [site, health] = await Promise.all([
    request(endpoint(frontend, '/'), options),
    request(endpoint(api, '/api/readiness'), options),
  ]);
  if (!site.ok || !site.headers.get('content-type')?.startsWith('text/html') ||
      !(await site.text()).includes('id="root"')) {
    throw new Error('Frontend shell verification failed');
  }
  if (!health.ok) throw new Error('API readiness verification failed');
  const status = await health.json();
  if (status.status !== 'ok' || status.revision !== revision) {
    throw new Error('API readiness or revision verification failed');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await verifyDeployment({
      frontend: process.env.VERIFY_FRONTEND_ORIGIN,
      api: process.env.VERIFY_API_ORIGIN,
      revision: process.env.VERIFY_REVISION,
    });
    console.log('Frontend shell and API readiness verified.');
  } catch {
    console.error('Deployment verification failed. Check the target configuration, API readiness and release SHA.');
    process.exitCode = 1;
  }
}
