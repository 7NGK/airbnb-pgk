/**
 * SyncPay API Integration Service (api.syncpayments.com.br)
 * - Auth: POST /api/partner/v1/auth-token (client_id + client_secret -> Bearer token)
 * - Cash-In: POST /api/partner/v1/cash-in -> { message, pix_code, identifier }
 */

export interface CreateSyncPayPixParams {
  clientId: string;
  clientSecret: string;
  amount: number;
  description: string;
  external_id: string;
  webhook_url?: string;
  customerName?: string;
  customerDocument?: string;
  customerEmail?: string;
  customerPhone?: string;
}

export interface SyncPayPixResponse {
  success: boolean;
  status: string;
  provider: string;
  transaction_id: string;
  amount: number;
  pix_code: string;
  qr_base64?: string;
  expires_in?: number;
  error?: string;
  isSimulated?: boolean;
}

export async function createSyncPayPix(
  params: CreateSyncPayPixParams
): Promise<SyncPayPixResponse> {
  const {
    clientId,
    clientSecret,
    amount,
    description,
    external_id,
    webhook_url,
    customerName,
    customerDocument,
    customerEmail,
    customerPhone,
  } = params;

  const cleanAmount = Math.max(1, Number(Number(amount || 0).toFixed(2)));

  // 1. Call Vercel Serverless Proxy (keeps client_secret server-to-server and supports server-stored creds)
  try {
    const proxyRes = await fetch('/api/payments/syncpay/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: (clientId || '').trim(),
        clientSecret: (clientSecret || '').trim(),
        amount: cleanAmount,
        description,
        external_id,
        webhook_url,
        customerName,
        customerDocument,
        customerEmail,
        customerPhone,
      }),
    });

    const data = await proxyRes.json().catch(() => ({}));
    if (proxyRes.ok && data && (data.success || data.pix_code || data.identifier)) {
      return {
        success: true,
        status: 'pending',
        provider: 'SyncPay',
        transaction_id: data.identifier || data.transaction_id || `sp_tx_${external_id}`,
        amount: cleanAmount,
        pix_code: data.pix_code || '',
        expires_in: 3600,
      };
    }

    // If serverless proxy responded with a real API error (not 404 route missing), return it directly
    if (proxyRes.status !== 404) {
      return {
        success: false,
        status: 'error',
        provider: 'SyncPay',
        transaction_id: '',
        amount: cleanAmount,
        pix_code: '',
        error:
          data?.error ||
          data?.message ||
          data?.error_description ||
          `Erro HTTP ${proxyRes.status} ao conectar na SyncPay.`,
      };
    }
  } catch {
    // Proxy unavailable in pure static/local mode; try direct API below
  }

  if (!clientId?.trim() || !clientSecret?.trim()) {
    return {
      success: false,
      status: 'error',
      provider: 'SyncPay',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error: 'Informe o client_id e o client_secret da SyncPay para conectar em produção.',
    };
  }

  // 2. Direct API fallback (for local dev without Vercel serverless routes)
  try {
    const authRes = await fetch('https://api.syncpayments.com.br/api/partner/v1/auth-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: clientId.trim(),
        client_secret: clientSecret.trim(),
      }),
    });
    const authData = await authRes.json().catch(() => ({}));
    if (!authRes.ok || !authData?.access_token) {
      return {
        success: false,
        status: 'error',
        provider: 'SyncPay',
        transaction_id: '',
        amount: cleanAmount,
        pix_code: '',
        error:
          authData?.error_description ||
          authData?.message ||
          authData?.error ||
          `Falha na autenticação SyncPay (HTTP ${authRes.status}).`,
      };
    }

    const cashRes = await fetch('https://api.syncpayments.com.br/api/partner/v1/cash-in', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authData.access_token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: cleanAmount,
        description: description || `Reserva #${external_id}`,
        webhook_url: webhook_url?.startsWith('https://') ? webhook_url : undefined,
        client: {
          name: customerName?.trim() || 'Hóspede HostSmart',
          document: (customerDocument || '00000000000').replace(/\D/g, '') || '00000000000',
          email: customerEmail?.trim() || 'hospede@hostsmart.local',
          phone: (customerPhone || '11999999999').replace(/\D/g, '') || '11999999999',
        },
      }),
    });
    const cashData = await cashRes.json().catch(() => ({}));
    if (cashRes.ok && cashData?.pix_code) {
      return {
        success: true,
        status: 'pending',
        provider: 'SyncPay',
        transaction_id: cashData.identifier || `sp_tx_${external_id}`,
        amount: cleanAmount,
        pix_code: cashData.pix_code,
        expires_in: 3600,
      };
    }

    return {
      success: false,
      status: 'error',
      provider: 'SyncPay',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error:
        cashData?.message ||
        cashData?.error_description ||
        cashData?.error ||
        `Erro HTTP ${cashRes.status} ao gerar Cash-In SyncPay.`,
    };
  } catch (err: any) {
    return {
      success: false,
      status: 'error',
      provider: 'SyncPay',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error: err?.message || 'Não foi possível conectar à API SyncPay (verifique sua conexão ou deploy Vercel).',
    };
  }
}

export async function checkSyncPayHealth(
  clientId: string,
  clientSecret: string,
  hasServerCreds = false
): Promise<{ online: boolean; error?: string }> {
  if (!hasServerCreds && (!clientId?.trim() || !clientSecret?.trim())) {
    return { online: false, error: 'client_id e client_secret não configurados.' };
  }
  try {
    const res = await fetch('/api/payments/syncpay/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'health', clientId: (clientId || '').trim(), clientSecret: (clientSecret || '').trim() }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.online) {
      return { online: true };
    }
    return { online: false, error: data?.error || 'Credenciais SyncPay recusadas.' };
  } catch (err: any) {
    return { online: false, error: err?.message || 'Erro de rede ao validar SyncPay.' };
  }
}
