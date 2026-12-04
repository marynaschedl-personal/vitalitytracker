import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '@/api/apiClient';

const eventLabels = {
  pilot_viewed: 'Pilot views',
  checkout_opened: 'Checkout opens',
  checkout_returned: 'Checkout returns',
};

const stateLabels = {
  new: 'Awaiting review',
  closed: 'Closed',
  exporting: 'Issue creation unconfirmed',
  exported: 'Issue created',
};

export default function Operations() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [categories, setCategories] = useState({});
  const [issueNumbers, setIssueNumbers] = useState({});

  async function load() {
    const [stats, inbox] = await Promise.all([
      apiClient.request('GET', '/operations/stats'),
      apiClient.request('GET', '/operations/feedback'),
    ]);
    setData({ stats, inbox });
  }

  useEffect(() => {
    load().catch(error => setError(error.message)).finally(() => setBusy(false));
  }, []);

  async function review(id, action) {
    setBusy(true);
    setError('');
    try {
      const body = action === 'reconcile' ? { issueNumber: Number(issueNumbers[id]) } : { category: categories[id] };
      await apiClient.request('POST', `/operations/feedback/${id}/${action}`, body);
    } catch (error) {
      setError(error.message);
    } finally {
      try {
        await load();
      } catch (error) {
        setError(message => message || error.message);
      }
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-6 py-10">
      <Link to="/settings" className="underline">Settings</Link>
      <h1 className="text-3xl font-semibold">Operations</h1>
      {busy && !data && <p role="status">Loading operations…</p>}
      {error && <p role="alert">{error}</p>}
      {data && <>
        <div className="grid gap-6 sm:grid-cols-2">
          <section className="rounded-lg border p-5">
            <h2 className="text-lg font-semibold">Pilot activity · 30 UTC days</h2>
            <dl className="mt-4 space-y-2">
              {Object.entries(eventLabels).map(([event, label]) => (
                <div key={event} className="flex justify-between gap-4">
                  <dt>{label}</dt>
                  <dd>{data.stats.events.find(row => row.event === event)?.count ?? 0}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="rounded-lg border p-5">
            <h2 className="text-lg font-semibold">Feedback by status</h2>
            <dl className="mt-4 space-y-2">
              {Object.entries(stateLabels).map(([state, label]) => (
                <div key={state} className="flex justify-between gap-4">
                  <dt>{label}</dt>
                  <dd>{data.stats.feedback.find(row => row.state === state)?.count ?? 0}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Recent feedback</h2>
          {!data.inbox.issueExportEnabled && <p>GitHub issue creation is disabled.</p>}
          {!data.inbox.feedback.length && <p>No feedback received.</p>}
          {data.inbox.feedback.map(item => (
            <article key={item.id} className="space-y-3 rounded-lg border p-5">
              <p className="text-sm text-muted-foreground">
                {stateLabels[item.review_state]} · {new Date(item.created_at).toLocaleDateString()}
                {item.rating != null && ` · ${item.rating}/5`}
              </p>
              <p className="whitespace-pre-wrap break-words">{item.message}</p>
              {item.issue_number && <p>GitHub issue #{item.issue_number}</p>}
              {item.issue_reference && <p className="break-all text-sm">Reference {item.issue_reference}</p>}
              {item.review_state === 'exporting' && data.inbox.issueExportEnabled && (
                <form className="flex flex-wrap gap-4" onSubmit={event => {
                  event.preventDefault();
                  review(item.id, 'reconcile');
                }}>
                  <label>
                    Matching issue number
                    <input className="ml-2 w-24 rounded border bg-background p-2" type="number" min="1" required
                      value={issueNumbers[item.id] ?? ''}
                      onChange={event => setIssueNumbers({ ...issueNumbers, [item.id]: event.target.value })} />
                  </label>
                  <button className="underline" disabled={busy}>Verify and link issue</button>
                </form>
              )}
              {item.review_state === 'new' && (
                <div className="flex flex-wrap gap-4">
                  {data.inbox.issueExportEnabled && <>
                    <select aria-label="Issue category" className="rounded border bg-background p-2"
                      value={categories[item.id] ?? ''}
                      onChange={event => setCategories({ ...categories, [item.id]: event.target.value })}>
                      <option value="">Select category</option>
                      <option value="checkout">Checkout</option>
                      <option value="onboarding">Onboarding</option>
                      <option value="usability">Usability</option>
                    </select>
                    <button className="underline" disabled={busy || !categories[item.id]}
                      onClick={() => review(item.id, 'approve')}>Approve and create issue</button>
                  </>}
                  <button className="underline" disabled={busy} onClick={() => review(item.id, 'close')}>Close feedback</button>
                </div>
              )}
            </article>
          ))}
        </section>
      </>}
    </main>
  );
}
