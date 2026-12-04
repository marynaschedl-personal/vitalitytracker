import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient } from '@/api/apiClient';
import { useAuth } from '@/lib/AuthContext';
import { trackProductEvent } from '@/lib/product-events';

export const pilotPreviewEnabled = import.meta.env.VITE_PILOT_CHECKOUT_ENABLED === 'true';

export default function Pilot() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const checkoutReturn = params.get('checkout');
  const [state, setState] = useState('');
  const [dashboard, setDashboard] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recovery, setRecovery] = useState('');

  async function refresh() {
    setBusy(true);
    setError('');
    try {
      const current = await apiClient.request('GET', '/pilot/status');
      setState(current.state);
      if (current.state !== 'pending') setRecovery('');
      setDashboard('');
      if (current.entitled) {
        const access = await apiClient.request('GET', '/pilot/access');
        setDashboard(access.dashboard);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (user) refresh();
  }, [user]);

  useEffect(() => {
    if (user) trackProductEvent(checkoutReturn === 'returned' ? 'checkout_returned' : 'pilot_viewed');
  }, [user, checkoutReturn]);

  async function checkout() {
    setRecovery('');
    setBusy(true);
    setError('');
    try {
      const { url } = await apiClient.request('POST', '/pilot/checkout');
      trackProductEvent('checkout_opened');
      window.location.assign(url);
    } catch (error) {
      switch (error.code) {
        case 'checkout_status_changed':
          await refresh();
          return;
        case 'checkout_awaiting_confirmation':
          setRecovery('confirmation');
          break;
        case 'checkout_reconciliation_required':
          setRecovery('reconciliation');
          break;
        default:
          setRecovery('retry');
      }
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f6f0] px-5 py-10 text-[#23372d] sm:py-16">
      <div className="mx-auto max-w-lg space-y-5 rounded-[2rem] border border-[#cbd6c9] bg-[#fffefa] p-6 sm:p-10">
      <Link to="/" className="text-sm font-semibold text-[#294d3a] underline underline-offset-4">Vitality Tracker</Link>
      <h1 className="font-serif text-4xl tracking-tight">Vitality Tracker pilot</h1>
      <p className="text-2xl font-semibold tabular-nums">€19 <span className="text-sm font-normal">one-time payment</span></p>
      <p className="rounded-xl bg-[#e6ede1] p-4 text-sm leading-relaxed">This is a test checkout. Use a Stripe test card. No real payment is collected.</p>
      {!user && (
        <div className="flex gap-4">
          <Link className="underline" to="/login?next=pilot">Sign in</Link>
          <Link className="underline" to="/register?next=pilot">Create a test account</Link>
        </div>
      )}
      {user && (
        <div className="space-y-4">
          {!recovery && params.get('checkout') === 'cancelled' && state === 'pending' &&
            <p>You left checkout before finishing. You can reopen it.</p>}
          {(recovery === 'confirmation' || (!recovery && params.get('checkout') === 'returned' && state === 'pending')) &&
            <p>Waiting for payment confirmation.</p>}
          {recovery === 'retry' && <p role="alert">Checkout is temporarily unavailable. You can try again.</p>}
          {recovery === 'reconciliation' &&
            <p role="alert">This checkout needs review. Contact pilot support before trying another payment.</p>}
          {state === 'refunded' && <p>This purchase was refunded.</p>}
          {dashboard && <Link className="block rounded-xl bg-[#e6ede1] p-4 font-semibold underline underline-offset-4" to={dashboard}>Pilot access active. Open dashboard</Link>}
          {(state === 'available' || state === 'pending') && !['confirmation', 'reconciliation'].includes(recovery) && (
            <button type="button" className="min-h-12 rounded-full bg-[#294d3a] px-6 py-3 font-semibold text-white disabled:opacity-50"
              disabled={busy} onClick={checkout}>
              {recovery === 'retry' ? 'Retry test checkout' : state === 'pending' ? 'Reopen test checkout' : 'Start test checkout'}
            </button>
          )}
          <button type="button" className="block underline" disabled={busy} onClick={refresh}>
            Refresh purchase status
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      </div>
    </main>
  );
}
