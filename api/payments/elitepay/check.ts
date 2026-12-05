import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../../_security.js';
import { readStore } from '../../_store.js';

// Vercel Serverless Proxy for Elite PAYbr Status Check (/api/v1/check) & Balance (/api/v1/balance)
export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!enforceRateLimit(req, res, { maxRequests: 45, windowMs: 60_000, bucket: 'elitepay_check' })) {
    return;
  }

  try {
    const body = parseSafeBody(req, res, 32_000);
    if (!body) return;
    const { action, apiKey, apiSecret, transactionId } = body;

    let clientId = String(apiKey || process.env.ELITEPAY_CLIENT_ID || '').trim();
    let clientSecret = String(apiSecret || process.env.ELITEPAY_CLIENT_SECRET || '').trim();

    if (!clientId || !clientSecret) {
      const { store } = await readStore();
      clientId = clientId || String(store.paymentSettings?.elitePay?.apiKey || '').trim();
      clientSecret = clientSecret || String(store.paymentSettings?.elitePay?.apiSecret || '').trim();
    }

    if (!clientId || !clientSecret) {
      return res.status(400).json({
        success: false,
        error: 'Credenciais x-client-id e x-client-secret obrigatórias.',
      });
    }

    if (action === 'balance') {
      const balanceRes = await fetch('https://api.elitepaybr.com/api/v1/balance', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': clientId,
          'x-client-secret': clientSecret,
        },
      });
      const data = await balanceRes.json().catch(() => ({}));
      return res.status(balanceRes.status).json(data);
    }

    if (action === 'fees') {
      const feesRes = await fetch('https://api.elitepaybr.com/api/v1/taxas?valor=100.00', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': clientId,
          'x-client-secret': clientSecret,
        },
      });
      const data = await feesRes.json().catch(() => ({}));
      return res.status(feesRes.status).json(data);
    }

    if (!transactionId) {
      return res.status(400).json({ success: false, error: 'transactionId é obrigatório.' });
    }

    const checkRes = await fetch('https://api.elitepaybr.com/api/v1/check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': clientId,
        'x-client-secret': clientSecret,
      },
      body: JSON.stringify({ transactionId: String(transactionId) }),
    });

    const data = await checkRes.json().catch(() => ({}));
    return res.status(checkRes.status).json(data);
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: err?.message || 'Erro ao consultar API Elite PAYbr',
    });
  }
}
