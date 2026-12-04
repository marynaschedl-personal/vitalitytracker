# Vitality Tracker — agent instructions

## Goal
Prepare a safe paid pilot for three prospective customers. Prioritize a working purchase and onboarding flow over redesigns or new features. No speculative spending.

## Working protocol
- Inspect current main and deployment state; work on a separate branch, never push directly to main.
- Use synthetic test accounts and data only. Never access or expose actual customer health data, credentials, or environment secret values.
- Run available build, lint, type checks and relevant tests. Add focused regression tests for changed behavior. Report actual results and failures; do not claim unrun tests passed.
- Open a draft PR with scope, test evidence, deployment impact, rollback plan and outstanding blockers. Mark READY FOR OWNER APPROVAL only when checks and prerequisites are satisfied; otherwise mark DO NOT MERGE. Never merge or deploy production without explicit owner approval.
- Do not change paid services, live payment settings, secrets, customer accounts or contact customers without owner approval. Do not request secrets in chat.

## Launch order
1. Verify frontend and actual external API host/deployment. Confirm JWT_SECRET configured securely on backend without reading its value; rotate exposed credentials through owner-approved steps. Test login, registration, session expiry, password reset and cross-account isolation with synthetic data. Review existing shared accounts and public history exposure.
2. Verify daily tracking persistence, mobile installation and absence of demo data for actual users. Audit nutrition units and calculations; require qualified nutrition review before paid personalized guidance. Avoid medical or guaranteed weight-loss claims.
3. Prepare Stripe test-mode checkout, server-side entitlement checks, verified/idempotent webhooks, cancellation and refund handling. No live charges before approval.
4. Prepare minimal landing page, pricing, onboarding and privacy/consumer compliance checklist. Legal and nutrition review remain owner gates.
5. Release only after successful tests and explicit approval; invite the first three customers only with approval.

## Reporting
Return completed work, exact test evidence, blockers, next action, and only the owner decisions required. Prefer small reviewable PRs. Never include personal financial or health information in public repository files.
