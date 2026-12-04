import { apiClient } from '@/api/apiClient';

export function trackProductEvent(event) {
  if (import.meta.env.VITE_PRODUCT_ANALYTICS_ENABLED !== 'true') return;
  const endpoint = import.meta.env.VITE_API_URL || 'http://localhost:3021/api';
  // Keep the request alive through navigation to Stripe. The payload contains
  // only an event name. The API uses the session solely to restrict submissions.
  void fetch(endpoint + '/product-events', {
    method: 'POST',
    headers: apiClient.getHeaders(),
    body: JSON.stringify({ event }),
    keepalive: true,
    referrerPolicy: 'no-referrer',
  }).catch(() => {});
}
