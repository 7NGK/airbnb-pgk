import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../_security.js';
import { confirmBookingFromWebhook } from '../_store.js';

// Vercel Serverless Webhook for União 7 Pay payment confirmations
// Official payload: { event: "payment.confirmed", transaction: { id, amount, external_id, status } }
export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  if (!enforceRateLimit(req, res, { maxRequests: 120, windowMs: 60_000, bucket: 'wh_uniaopay' })) {
    return;
  }

  try {
    const payload = parseSafeBody(req, res, 128_000);
    if (!payload) return;
    const tx = payload.transaction || {};
    const txId = tx.id || payload.transaction_id || null;
    const extId = tx.external_id || payload.external_id || null;
    const status = tx.status || payload.status || payload.event || 'received';
    const confirmed = await confirmBookingFromWebhook({
      provider: 'União 7 Pay',
      transactionId: txId,
      externalId: extId,
      status,
    });

    return res.status(200).json({
      ok: true,
      provider: 'União 7 Pay',
      receivedAt: new Date().toISOString(),
      event: payload.event || null,
      transaction_id: txId,
      external_id: extId,
      status,
      amount: tx.amount || payload.amount || null,
      bookingConfirmed: confirmed.matched,
      bookingId: confirmed.bookingId || null,
    });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err?.message || 'Invalid webhook payload' });
  }
}
