import { randomBytes } from 'node:crypto';
import { mock } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const database = new PGlite();
const mail = [];
const signingKey = randomBytes(32).toString('hex');

export async function createTestApp({ pilot = false, analytics = false, adminIds = '', mockIssueExport = false } = {}) {
  process.env.PRODUCT_ANALYTICS_ENABLED = String(analytics);
  process.env.OPERATIONS_ADMIN_USER_IDS = adminIds;
  process.env.FEEDBACK_GITHUB_REPOSITORY = mockIssueExport ? 'example/synthetic' : '';
  process.env.FEEDBACK_GITHUB_TOKEN = mockIssueExport ? 'synthetic-only' : '';
  process.env.PILOT_CHECKOUT_ENABLED = String(pilot);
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
  if (pilot) {
    const { initializePilotCheckout } = await import('../api/pilot-checkout.js');
    await initializePilotCheckout();
  }
  return { app, database, mail, signingKey };
}
