import { defineConfig, devices } from '@playwright/test';

const frontend = 'http://127.0.0.1:4173';
const backend = 'http://127.0.0.1:3100';

export default defineConfig({
  testDir: './e2e',
  use: {
    ...devices['Pixel 7'],
    baseURL: frontend,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
  webServer: [
    {
      command: 'node --experimental-test-module-mocks test-support/serve-isolated-api.js',
      url: backend + '/api/health',
    },
    {
      command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
      env: { VITE_API_URL: backend + '/api', VITE_PILOT_CHECKOUT_ENABLED: 'true' },
      url: frontend,
    },
  ],
});
