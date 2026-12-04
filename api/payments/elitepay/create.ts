import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../../_security.js';
import { readStore } from '../../_store.js';

// Vercel Serverless Proxy for Elite PAYbr Cash-In (Deposit PIX)
// Official Docs: POST https://api.elitepaybr.com/api/v1/deposit
export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!enforceRateLimit(req, res, { maxRequests: 30, windowMs: 60_000, bucket: 'elitepay_create' })) {
    return;
  }

  try {
    const body = parseSafeBody(req, res, 64_000);
    if (!body) return;
    const {
      apiKey,
      apiSecret,
      endpointUrl,
      amount,
      description,
      external_id,
      webhook_url,
      customerName,
      customerDocument,
    } = body;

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
        error: 'Credenciais obrigatórias: informe x-client-id e x-client-secret da Elite PAYbr.',
      });
    }

    const target =
      endpointUrl && String(endpointUrl).startsWith('https://')
        ? String(endpointUrl).trim()
        : 'https://api.elitepaybr.com/api/v1/deposit';

    const payload: Record<string, any> = {
      amount: Math.max(1, Number(Number(amount || 0).toFixed(2))),
      description: description || `Reserva #${external_id}`,
    };

    if (customerName && String(customerName).trim()) {
      payload.payerName = String(customerName).trim();
    }
    if (customerDocument && String(customerDocument).replace(/\D/g, '')) {
      payload.payerDocument = String(customerDocument).replace(/\D/g, '');
    }
    if (webhook_url && String(webhook_url).startsWith('https://')) {
      payload.projectWebhook = String(webhook_url).trim().slice(0, 600);
    }

    const upstream = await fetch(target, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': clientId,
        'x-client-secret': clientSecret,
      },
      body: JSON.stringify(payload),
    });

    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json(data);
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: err?.message || 'Falha ao conectar na API Elite PAYbr',
    });
  }
}
