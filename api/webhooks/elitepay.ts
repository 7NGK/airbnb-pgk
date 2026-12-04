import crypto from 'crypto';
import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../_security.js';
import { confirmBookingFromWebhook } from '../_store.js';

// Vercel Serverless Webhook for Elite PAYbr payment confirmations
// Validates HMAC SHA-256 when ELITEPAY_CLIENT_SECRET is configured in Vercel env
export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  if (!enforceRateLimit(req, res, { maxRequests: 120, windowMs: 60_000, bucket: 'wh_elitepay' })) {
    return;
  }

  try {
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const secret = process.env.ELITEPAY_CLIENT_SECRET;

    if (secret) {
      const ts = req.headers['x-elite-timestamp'];
      const sig = req.headers['x-elite-signature'];
      if (typeof ts === 'string' && typeof sig === 'string') {
        const expected =
          'sha256=' + crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
        const sigBuf = Buffer.from(sig);
        const expBuf = Buffer.from(expected);
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
          return res.status(401).json({ ok: false, error: 'Invalid HMAC signature' });
        }
      }
    }

    const payload = parseSafeBody(req, res, 128_000);
    if (!payload) return;
    const txId = payload.transactionId || payload.id || null;
    const extId = payload.external_id || null;
    const txState = payload.transactionState || payload.status || 'received';
    const confirmed = await confirmBookingFromWebhook({
      provider: 'Elite PAYbr',
      transactionId: txId,
      externalId: extId,
      status: txState,
    });

    return res.status(200).json({
      ok: true,
      provider: 'Elite PAYbr',
      receivedAt: new Date().toISOString(),
      eventId: req.headers['x-elite-event-id'] || null,
      transactionId: txId || extId,
      transactionState: txState,
      statusMessage: payload.statusMessage || null,
      value: payload.value || null,
      netValue: payload.netValue || null,
      endToEndId: payload.endToEndId || null,
      bookingConfirmed: confirmed.matched,
      bookingId: confirmed.bookingId || null,
    });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err?.message || 'Invalid webhook payload' });
  }
}
