import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from '../../_security.js';
import { readStore } from '../../_store.js';

// Vercel Serverless Proxy for SyncPay (api.syncpayments.com.br)
// Official Best Practices:
// - Reuses Bearer access_token for its 3600s (1h) lifetime via server cache
// - Progressive backoff retry on 429 and 5xx responses
// - Keeps client_secret strictly server-side when configured in env
const SYNCPAY_BASE = 'https://api.syncpayments.com.br/api/partner/v1';
const TOKEN_CACHE_KEY = '__HOSTSMART_SYNCPAY_TOKEN_CACHE__';

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

function getTokenCache(): Map<string, CachedToken> {
  const g = globalThis as Record<string, unknown>;
  if (!g[TOKEN_CACHE_KEY]) {
    g[TOKEN_CACHE_KEY] = new Map<string, CachedToken>();
  }
  return g[TOKEN_CACHE_KEY] as Map<string, CachedToken>;
}

async function fetchWithBackoff(url: string, init: RequestInit, maxRetries = 2): Promise<Response> {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, init);
    if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
      const waitMs = 300 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, waitMs));
      attempt += 1;
      continue;
    }
    return res;
  }
}

async function getAccessToken(clientId: string, clientSecret: string, forceRefresh = false): Promise<{ token?: string; expiresIn?: number; status: number; error?: string }> {
  const cache = getTokenCache();
  const cached = cache.get(clientId);
  if (!forceRefresh && cached && cached.expiresAtMs > Date.now() + 60_000) {
    return {
      token: cached.accessToken,
      expiresIn: Math.round((cached.expiresAtMs - Date.now()) / 1000),
      status: 200,
    };
  }

  const authRes = await fetchWithBackoff(`${SYNCPAY_BASE}/auth-token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  const authData: any = await authRes.json().catch(() => ({}));
  if (!authRes.ok || !authData?.access_token) {
    return {
      status: authRes.status || 401,
      error:
        authData?.error_description ||
        authData?.message ||
        authData?.error ||
        'Falha na autenticação SyncPay (client_id / client_secret).',
    };
  }

  const expiresIn = Number(authData.expires_in || 3600);
  cache.set(clientId, {
    accessToken: authData.access_token,
    expiresAtMs: Date.now() + expiresIn * 1000,
  });

  return { token: authData.access_token, expiresIn, status: 200 };
}

export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!enforceRateLimit(req, res, { maxRequests: 35, windowMs: 60_000, bucket: 'syncpay_create' })) {
    return;
  }

  try {
    const body = parseSafeBody(req, res, 64_000);
    if (!body) return;

    let clientId = String(body.clientId || process.env.SYNCPAY_CLIENT_ID || '').trim();
    let clientSecret = String(body.clientSecret || process.env.SYNCPAY_CLIENT_SECRET || '').trim();

    if (!clientId || !clientSecret) {
      const { store } = await readStore();
      clientId = clientId || String(store.paymentSettings?.syncPay?.clientId || '').trim();
      clientSecret = clientSecret || String(store.paymentSettings?.syncPay?.clientSecret || '').trim();
    }

    if (!clientId || !clientSecret) {
      return res.status(400).json({
        success: false,
        error: 'Credenciais obrigatórias: informe client_id e client_secret da SyncPay.',
      });
    }

    // Step 1: Obtain/reuse 1h Bearer token
    let auth = await getAccessToken(clientId, clientSecret, false);
    if (!auth.token) {
      return res.status(auth.status).json({ success: false, error: auth.error });
    }

    // Health-check only mode (for Gateway Auto-Detection)
    if (body.action === 'health') {
      return res.status(200).json({
        success: true,
        online: true,
        provider: 'SyncPay',
        expires_in: auth.expiresIn || 3600,
      });
    }

    // Step 2: Create Cash-In PIX charge (minimum R$ 1.00)
    const cleanAmount = Math.max(1, Number(Number(body.amount || 0).toFixed(2)));
    const digitsDoc = String(body.customerDocument || '').replace(/\D/g, '') || '52998224725';
    const digitsPhone = String(body.customerPhone || '').replace(/\D/g, '') || '11999999999';

    const cashInBody: Record<string, any> = {
      amount: cleanAmount,
      description: body.description || `Reserva #${body.external_id || Date.now()}`,
      client: {
        name: String(body.customerName || 'Hóspede HostSmart').trim(),
        document: digitsDoc,
        email: String(body.customerEmail || 'hospede@hostsmart.com.br').trim(),
        phone: digitsPhone,
      },
    };

    if (body.webhook_url && String(body.webhook_url).startsWith('https://')) {
      cashInBody.webhook_url = String(body.webhook_url).trim();
    }

    let cashRes = await fetchWithBackoff(`${SYNCPAY_BASE}/cash-in`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cashInBody),
    });

    // If cached token expired early on SyncPay side, refresh once and retry
    if (cashRes.status === 401) {
      auth = await getAccessToken(clientId, clientSecret, true);
      if (auth.token) {
        cashRes = await fetchWithBackoff(`${SYNCPAY_BASE}/cash-in`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${auth.token}`,
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(cashInBody),
        });
      }
    }

    const cashData: any = await cashRes.json().catch(() => ({}));
    const detailedError = cashData?.errors
      ? `${cashData?.message || 'Erro de validação'}: ${Object.values(cashData.errors).flat().join(' · ')}`
      : cashData?.message || cashData?.error_description || cashData?.error;

    return res.status(cashRes.status).json({
      ...cashData,
      success: cashRes.ok && Boolean(cashData?.pix_code),
      error: cashRes.ok ? undefined : detailedError || `Erro HTTP ${cashRes.status} na SyncPay`,
    });
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: err?.message || 'Falha ao conectar na API SyncPay',
    });
  }
}
