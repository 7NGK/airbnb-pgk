import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../_security.js';
import { confirmBookingFromWebhook } from '../_store.js';

// Vercel Serverless Webhook for SyncPay PIX payment confirmations
export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  if (!enforceRateLimit(req, res, { maxRequests: 120, windowMs: 60_000, bucket: 'wh_syncpay' })) {
    return;
  }

  try {
    const payload = parseSafeBody(req, res, 128_000);
    if (!payload) return;
    const txId = payload.identifier || payload.id || payload.data?.identifier || null;
    const extId = payload.external_id || payload.data?.external_id || null;
    const status = payload.status || payload.data?.status || 'received';
    const confirmed = await confirmBookingFromWebhook({
      provider: 'SyncPay',
      transactionId: txId,
      externalId: extId,
      status,
    });

    return res.status(200).json({
      ok: true,
      provider: 'SyncPay',
      receivedAt: new Date().toISOString(),
      identifier: txId,
      status,
      amount: payload.amount || payload.data?.amount || null,
      bookingConfirmed: confirmed.matched,
      bookingId: confirmed.bookingId || null,
    });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err?.message || 'Invalid webhook payload' });
  }
}
