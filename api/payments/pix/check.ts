import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../../_security.js';

// Vercel Serverless Proxy for União 7 Pay Status Check (GET /api/v1/uniaopay/pix/{transaction_id})
export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!enforceRateLimit(req, res, { maxRequests: 45, windowMs: 60_000, bucket: 'uniaopay_check' })) {
    return;
  }

  try {
    const body = parseSafeBody(req, res, 16_000);
    if (!body) return;
    const { apiKey, transactionId } = body;
    const resolvedKey = String(apiKey || process.env.UNIAOPAY_API_KEY || '').trim();

    if (!resolvedKey || !transactionId || !String(transactionId).trim()) {
      return res.status(400).json({ success: false, error: 'apiKey e transactionId são obrigatórios' });
    }

    const upstream = await fetch(
      `https://meupagamento.site/api/v1/uniaopay/pix/${encodeURIComponent(String(transactionId).trim())}`,
      {
        method: 'GET',
        headers: {
          'x-api-key': resolvedKey,
        },
      }
    );

    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json(data);
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: err?.message || 'Falha ao consultar União 7 Pay',
    });
  }
}
