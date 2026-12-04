# VitalityTracker - Setup & Run Guide

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Create Environment File
Copy the example env file:
```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your Base44 credentials:
```
VITE_BASE44_APP_ID=your_app_id
VITE_BASE44_APP_BASE_URL=https://your-app.base44.app
VITE_BASE44_FUNCTIONS_VERSION=latest
```

### 3. Run Development Server
```bash
npm run dev
```

The app will start at `http://localhost:5173`

### 4. Run isolated API QA
Use Node.js 24 and run `npm test`. The suite runs the Express routes against in-memory PostgreSQL with synthetic accounts and a mock mail provider.

For the mobile browser suite, run `npx playwright install chromium` and `npm run test:browser`.
To use an installed Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its absolute path.
The suite builds the frontend and starts an isolated API on loopback ports 4173 and 3100.

## Features

### ✅ Home Page
- Daily nutrition, steps, exercises tracking
- Body measurement trends
- Progress rings and mini charts

### ✅ Nutrition (Racion)
- Food category tracking (A-N categories)
- Slider-based portion control
- Calorie and protein calculations
- Meal history

### ✅ Workouts
- Exercise logging
- Weekly workout tracking
- Goal progress visualization

### ✅ Steps
- Daily step counter
- Weekly bar chart
- Step goal reference line
- Average calculation

### ✅ Measurements
- Body measurements by type (weight, chest, waist, etc.)
- Trend analysis with line charts
- Account-specific historical data
- Edit and add new measurements

### ✅ Responsive Mobile UI
- Bottom navigation
- Tailwind CSS theming
- Dark mode support
- Touch-friendly controls

## Tech Stack

- **React 18** - UI framework
- **Vite** - Build tool
- **TypeScript/JavaScript** - Programming language
- **Tailwind CSS** - Styling
- **React Router** - Navigation
- **Recharts** - Data visualization
- **Lucide Icons** - Icons
- **React Query** - State management
- **Moment.js** - Date handling
- **Base44 SDK** - Backend integration

## Available Routes

- `/` - Home dashboard
- `/login` - Login page
- `/racion` - Nutrition tracking
- `/exercises` - Workout tracking
- `/steps` - Step counter
- `/measurements` - Measurement selection
- `/measurements/:type` - Detailed measurement view

## Components

### UI Components
- `BottomNav` - Mobile navigation
- `DashboardCard` - Reusable card component
- `ProgressRing` - Circular progress indicator
- `MiniChart` - Compact line chart
- `Button`, `Input`, `Dialog`, `Slider` - Form elements
- `Layout` - Main layout wrapper

### Pages
- `Home` - Dashboard with daily stats
- `Login` - Authentication page
- `Racion` - Nutrition/meal tracking
- `Exercises` - Workout management
- `Steps` - Step tracking
- `Measurements` - Measurement selection
- `MeasurementDetail` - Individual measurement tracking

## Troubleshooting

### Port Already in Use
If port 5173 is taken:
```bash
npm run dev -- --port 3000
```

### Missing Dependencies
If you get dependency errors:
```bash
npm install
npm run dev
```

### Clear Cache
If styles or assets aren't updating:
```bash
rm -rf node_modules .vite
npm install
npm run dev
```

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix linting issues
- `npm run typecheck` - TypeScript checking
- `npm run preview` - Preview production build

## Support

For issues or questions, check:
1. Browser console for errors (F12)
2. Network tab for API calls
3. Component props and state in React DevTools

Enjoy tracking your health! 💪

## €19 pilot checkout (Stripe test mode)

The pilot is off by default. Run the existing isolated tests with `npm test`; the
Stripe API calls are mocked and the webhook tests use Stripe's real signature
verification. Run provider acceptance checks on a separate staging frontend and
API with a dedicated Neon database containing synthetic data only.

1. In the Stripe sandbox, configure a webhook pointing to the staging API at
   `/api/pilot/webhook`. Subscribe to `checkout.session.completed`,
   `checkout.session.expired` and `charge.refunded`.
2. On the staging API, set `PILOT_CHECKOUT_ENABLED=true`, `FRONTEND_URL` to the staging
   frontend, `STRIPE_SECRET_KEY` to the Stripe sandbox key and
   `STRIPE_WEBHOOK_SECRET` to the signing secret for that destination. Enter
   secret values only in staging settings.
3. To serve the staging website and API on one Render service, set
   `FRONTEND_URL` to the staging service origin, `VITE_API_URL=/api`, and
   `VITE_PILOT_CHECKOUT_ENABLED=true` on that service. Build with
   `npm ci && npm run build` and start with `npm start`. The backend serves the
   built website when the test-mode backend flag is enabled. Open `/pilot`,
   create a synthetic account, and start checkout. The server sets the price
   to EUR 19.00 as a one-time card payment.
4. In the Stripe sandbox, test return without paying, resume, payment, webhook
   replay, and a full refund. Verify that access activates only after the
   payment webhook and is revoked after the full-refund webhook. A partial
   refund leaves pilot access active. Abandoned checkout remains resumable
   until the Stripe session expires. After an ambiguous checkout creation
   older than 23 hours, reconcile the order in Stripe before making changes.
   Issue refunds through the Stripe sandbox dashboard.

The production service must keep the pilot flags disabled. The paid pilot entry
point is server-gated and the existing tracking dashboard remains available
under its current access rules. Before customer use, confirm the paid offer and
entitlement scope, tax treatment, refund terms, and consumer/privacy disclosures.

## Release and post-deployment checks

- Choose a semantic version (`vMAJOR.MINOR.PATCH`) and create its tag on the
  approved main commit. Run **Draft release** from main at that commit to
  generate the changelog into a GitHub draft release. Review its notes before
  publishing. The workflow does not deploy.
- Configure `FRONTEND_ORIGIN` and `API_ORIGIN` separately in the GitHub
  environments `staging-verification` and `production-verification`. The API
  reports a provider-supplied commit SHA or `RELEASE_REVISION` from build
  provenance. Wire deployment success reporting to the corresponding GitHub
  deployment environment (`staging` or `production`), or dispatch **Verify
  deployment** manually from main with the expected API commit SHA. Verification
  checks the frontend shell and a database-backed API readiness endpoint.
- Before enabling production automation, enforce explicit owner approval in the
  deployment provider or a GitHub `production` environment with required
  reviewers, and disable provider auto-deploy paths that bypass that approval.
  Production promotion remains an owner-controlled action.
