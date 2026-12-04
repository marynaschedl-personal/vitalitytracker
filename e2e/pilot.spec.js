import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => {
  await context.route('**/*', (route) => {
    const { origin } = new URL(route.request().url());
    return ['http://127.0.0.1:4173', 'http://127.0.0.1:3100'].includes(origin)
      ? route.continue()
      : route.abort();
  });
});

async function register(page, email) {
  await page.goto('/register');
  await page.locator('input[type=email]').fill(email);
  const fields = page.locator('input[type=password]');
  await fields.nth(0).fill('Synthetic-password');
  await fields.nth(1).fill('Synthetic-password');
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL('/');
}

async function openSteps(page) {
  await page.goto('/steps');
  await expect(page.getByRole('heading', { name: 'Steps' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
  return page.getByRole('spinbutton');
}

test('mobile signup, saved steps, clean login, and account separation', async ({ page }) => {
  await register(page, 'mobile-owner@example.test');
  const steps = await openSteps(page);
  await steps.fill('2345');
  const save = page.waitForResponse(response =>
    response.url().includes('/api/daily-reports') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  expect((await save).status()).toBe(201);

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await expect(page.locator('input[type=email]')).toHaveValue('');
  await expect(page.locator('input[type=password]')).toHaveValue('');
  await page.locator('input[type=email]').fill('mobile-owner@example.test');
  await page.locator('input[type=password]').fill('Synthetic-password');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(await openSteps(page)).toHaveValue('2345');

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await register(page, 'mobile-other@example.test');
  await expect(await openSteps(page)).toHaveValue('0');
});

test('manifest and service worker load on the mobile viewport', async ({ page }) => {
  await page.goto('/');
  const manifestUrl = await page.locator('link[rel=manifest]').getAttribute('href');
  expect(manifestUrl).toBe('/manifest.json');
  const response = await page.request.get(manifestUrl);
  const manifest = await response.json();
  expect(manifest).toMatchObject({ start_url: '/', display: 'standalone' });
  await expect.poll(() => page.evaluate(async () =>
    (await navigator.serviceWorker.getRegistration())?.active?.state
  )).toBe('activated');
});

test('an expired or revoked session returns the mobile user to sign-in', async ({ page }) => {
  await register(page, 'mobile-expired@example.test');
  await page.route('http://127.0.0.1:3100/api/daily-reports*', (route) =>
    route.fulfill({
      status: 401,
      json: { error: 'Invalid or expired session' },
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  );
  await page.goto('/steps');
  await expect(page).toHaveURL('/login');
  await expect(page.locator('input[type=email]')).toHaveValue('');
});

test('pilot displays the one-time offer and returns a test signup to checkout', async ({ page }) => {
  await page.route('http://127.0.0.1:3100/api/pilot/status', route =>
    route.fulfill({
      json: { state: 'available', entitled: false },
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  );
  await page.goto('/pilot');
  await expect(page.getByText('€19 one-time payment')).toBeVisible();
  await page.getByRole('link', {name: 'Create a test account'}).click();
  await page.locator('input[type=email]').fill('browser-pilot@example.test');
  const fields = page.locator('input[type=password]');
  await fields.nth(0).fill('Synthetic-password');
  await fields.nth(1).fill('Synthetic-password');
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL('/pilot');
  await expect(page.getByRole('button', { name: 'Start test checkout' })).toBeVisible();
});

test('operations dashboard displays feedback and lets a staff member close it', async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[type=email]').fill('browser-operations@example.test');
  await page.locator('input[type=password]').fill('Synthetic-password');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/operations');
  await expect(page.getByRole('heading', { name: 'Operations' })).toBeVisible();
  await expect(page.getByText('Synthetic browser feedback')).toBeVisible();
  await page.getByRole('button', { name: 'Close feedback' }).click();
  await expect(page.getByText(/Closed ·/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close feedback' })).toHaveCount(0);
});

test('checkout offers a retry after a transient failure and waits for confirmed access', async ({ page }) => {
  await register(page, 'mobile-checkout-recovery@example.test');
  const headers = { 'Access-Control-Allow-Origin': '*' };
  let paid = false;
  let checkoutAttempts = 0;
  await page.route('**/api/pilot/status', route =>
    route.fulfill({ json: { state: paid ? 'paid' : 'pending', entitled: paid }, headers }));
  await page.route('**/api/pilot/access', route => route.fulfill({ json: { dashboard: '/' }, headers }));
  await page.route('**/api/pilot/checkout', route => {
    checkoutAttempts++;
    return checkoutAttempts === 1
      ? route.fulfill({ status: 503, body: 'Gateway unavailable', headers })
      : route.fulfill({ status: 409, json: { code: 'checkout_awaiting_confirmation' }, headers });
  });

  await page.goto('/pilot');
  await page.getByRole('button', { name: 'Reopen test checkout' }).click();
  await expect(page.getByRole('alert')).toContainText('You can try again');
  await page.getByRole('button', { name: 'Retry test checkout' }).click();
  await expect(page.getByText('Waiting for payment confirmation.')).toBeVisible();
  await expect(page.getByRole('button', { name: /test checkout/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Pilot access active/ })).toHaveCount(0);
  paid = true;
  await page.getByRole('button', { name: 'Refresh purchase status' }).click();
  await expect(page.getByRole('link', { name: /Pilot access active/ })).toBeVisible();
  expect(checkoutAttempts).toBe(2);
});
