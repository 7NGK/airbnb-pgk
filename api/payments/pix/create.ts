import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../../_security.js';
import { readStore } from '../../_store.js';

// Vercel Serverless Proxy for União 7 Pay PIX creation (avoids browser CORS issues)
export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!enforceRateLimit(req, res, { maxRequests: 30, windowMs: 60_000, bucket: 'uniaopay_create' })) {
    return;
  }

  try {
    const body = parseSafeBody(req, res, 64_000);
    if (!body) return;
    const { apiKey, amount, description, external_id, webhook_url } = body;
    let resolvedKey = String(apiKey || process.env.UNIAOPAY_API_KEY || '').trim();
    if (!resolvedKey) {
      const { store } = await readStore();
      resolvedKey = String(store.paymentSettings?.uniaoPay?.apiKey || '').trim();
    }

    if (!resolvedKey) {
      return res.status(400).json({ success: false, error: 'Missing x-api-key' });
    }

    const upstream = await fetch('https://meupagamento.site/api/v1/uniaopay/pix/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': resolvedKey,
      },
      body: JSON.stringify({
        amount: Number(amount),
        description: description || `Reserva #${external_id}`,
        external_id: String(external_id),
        webhook_url,
      }),
    });

    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json(data);
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: err?.message || 'Failed to reach União 7 Pay',
    });
  }
}
