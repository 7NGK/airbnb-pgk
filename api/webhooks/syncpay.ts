import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../_security.js';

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
    return res.status(200).json({
      ok: true,
      provider: 'SyncPay',
      receivedAt: new Date().toISOString(),
      identifier: payload.identifier || payload.id || payload.data?.identifier || null,
      status: payload.status || payload.data?.status || 'received',
      amount: payload.amount || payload.data?.amount || null,
    });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err?.message || 'Invalid webhook payload' });
  }
}
