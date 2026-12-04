import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { query } from './db-neon.js';

const issueTitles = new Map([
  ['checkout', 'Review reported pilot checkout problem'],
  ['onboarding', 'Review reported onboarding problem'],
  ['usability', 'Review reported usability problem'],
]);

export function createOperationsRoutes(verifyToken, env = process.env) {
  const routes = Router();
  const admins = new Set((env.OPERATIONS_ADMIN_USER_IDS ?? '').split(',').map(id => id.trim()));
  const repo = env.FEEDBACK_GITHUB_REPOSITORY ?? '';
  const token = env.FEEDBACK_GITHUB_TOKEN;
  const issueExportEnabled = /^[\w.-]+\/[\w.-]+$/.test(repo) && Boolean(token);

  routes.use(verifyToken, (req, res, next) => {
    if (!admins.has(String(req.userId))) return res.status(403).json({ error: 'Admin access required' });
    next();
  });

  routes.get('/feedback', async (_req, res) => {
    const { rows } = await query(`SELECT id, message, rating, created_at, review_state,
      issue_reference, issue_number FROM feedback ORDER BY id DESC LIMIT 50`);
    res.json({ feedback: rows, issueExportEnabled });
  });

  routes.post('/feedback/:id/close', async (req, res) => {
    const { rowCount } = await query(`UPDATE feedback SET review_state = 'closed'
      WHERE id::text = $1 AND review_state = 'new'`, [req.params.id]);
    if (!rowCount) return res.status(409).json({ error: 'Feedback is no longer available for review' });
    res.json({ state: 'closed' });
  });

  routes.post('/feedback/:id/approve', async (req, res) => {
    if (!issueExportEnabled) return res.status(503).json({ error: 'Issue export is disabled' });
    const title = issueTitles.get(req.body?.category);
    if (!title) return res.status(400).json({ error: 'Select an issue category' });

    // Claim exactly once. An unknown provider result requires manual reconciliation
    // because GitHub issue creation does not support an idempotency key.
    const reference = randomUUID();
    const { rowCount } = await query(`UPDATE feedback SET review_state = 'exporting', issue_reference = $2
      WHERE id::text = $1 AND review_state = 'new'`, [req.params.id, reference]);
    if (!rowCount) return res.status(409).json({ error: 'Feedback is no longer available for review' });

    try {
      const response = await fetch(`https://api.github.com/repos/${repo}/issues`, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          body: `An administrator approved this category for follow-up. Review the report in the private operations dashboard.\n\nReference: ${reference}`,
        }),
      });
      if (response.status !== 201) throw new Error('Issue creation failed');
      const issue = await response.json();
      if (!Number.isSafeInteger(issue.number) || issue.number < 1) throw new Error('Invalid issue response');
      await query(`UPDATE feedback SET review_state = 'exported', issue_number = $2
        WHERE id::text = $1 AND issue_reference = $3`, [req.params.id, issue.number, reference]);
      res.json({ state: 'exported', issueNumber: issue.number });
    } catch {
      console.error('Approved feedback issue export requires reconciliation');
      res.status(502).json({ error: 'Issue creation could not be confirmed. Reconcile this reference in GitHub.' });
    }
  });

  routes.post('/feedback/:id/reconcile', async (req, res) => {
    if (!issueExportEnabled) return res.status(503).json({ error: 'Issue export is disabled' });
    const issueNumber = req.body?.issueNumber;
    if (!Number.isSafeInteger(issueNumber) || issueNumber < 1) {
      return res.status(400).json({ error: 'Enter the matching GitHub issue number' });
    }
    const { rows: [feedback] } = await query(`SELECT issue_reference FROM feedback
      WHERE id::text = $1 AND review_state = 'exporting'`, [req.params.id]);
    if (!feedback) return res.status(409).json({ error: 'Feedback does not require reconciliation' });

    try {
      const response = await fetch(`https://api.github.com/repos/${repo}/issues/${issueNumber}`, {
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) return res.status(502).json({ error: 'Could not verify the GitHub issue' });
      const issue = await response.json();
      if (issue.pull_request || issue.number !== issueNumber ||
          !issue.body?.split('\n').includes(`Reference: ${feedback.issue_reference}`)) {
        return res.status(409).json({ error: 'The issue does not match the approval reference' });
      }
      await query(`UPDATE feedback SET review_state = 'exported', issue_number = $2
        WHERE id::text = $1 AND review_state = 'exporting' AND issue_reference = $3`,
      [req.params.id, issueNumber, feedback.issue_reference]);
      res.json({ state: 'exported', issueNumber });
    } catch {
      res.status(502).json({ error: 'Could not verify the GitHub issue' });
    }
  });

  routes.get('/stats', async (_req, res) => {
    const [events, feedback] = await Promise.all([
      query(`SELECT event, SUM(count)::integer AS count FROM product_event_counts
        WHERE day >= (now() AT TIME ZONE 'UTC')::date - 29 GROUP BY event ORDER BY event`),
      query(`SELECT review_state AS state, COUNT(*)::integer AS count
        FROM feedback GROUP BY review_state ORDER BY review_state`),
    ]);
    res.json({ events: events.rows, feedback: feedback.rows });
  });

  return routes;
}
