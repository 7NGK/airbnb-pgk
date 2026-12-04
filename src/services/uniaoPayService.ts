/**
 * União 7 Pay API Integration Service
 * Base URL: https://meupagamento.site/api/v1/uniaopay
 * Header: x-api-key: <key>
 * - Create PIX:   POST /pix/create
 * - QR PNG Image: GET  /pix/qrcode/{transaction_id}?api_key=...
 * - Check Status: GET  /pix/{transaction_id}
 */

export interface CreateUniaoPayPixParams {
  apiKey: string;
  amount: number;
  description: string;
  external_id: string;
  webhook_url?: string;
}

export interface UniaoPayPixResponse {
  success: boolean;
  status: string;
  provider?: string;
  transaction_id: string;
  amount: number;
  fee?: number;
  net?: number;
  pix_code: string;
  qr_base64?: string;
  payment?: {
    amount: number;
    pix_copia_cola: string;
    expires_in: number;
  };
  error?: string;
  isSimulated?: boolean;
}

const UNIAOPAY_BASE_URL = 'https://meupagamento.site/api/v1/uniaopay';

function normalizeUniaoPayResponse(
  data: any,
  fallbackAmount: number,
  externalId: string,
  apiKey: string
): UniaoPayPixResponse {
  const tx = data?.transaction || data || {};
  const txId = tx.id || data?.transaction_id || `up_tx_${externalId}_${Date.now()}`;
  const cleanKey = apiKey?.trim();
  const qrImage =
    tx.qr_code_base64 ||
    data?.qr_code_base64 ||
    tx.qr_base64 ||
    data?.qr_base64 ||
    (cleanKey ? `${UNIAOPAY_BASE_URL}/pix/qrcode/${encodeURIComponent(txId)}?api_key=${encodeURIComponent(cleanKey)}` : undefined);

  return {
    success: Boolean(data?.success ?? true),
    status: tx.status || data?.status || 'pending',
    provider: 'União 7 Pay',
    transaction_id: txId,
    amount: Number(tx.amount || data?.amount || fallbackAmount),
    fee: tx.fee !== undefined ? Number(tx.fee) : undefined,
    net: tx.net !== undefined ? Number(tx.net) : undefined,
    pix_code: tx.pix_code || data?.pix_code || data?.payment?.pix_copia_cola || '',
    qr_base64: qrImage,
    payment: data?.payment,
  };
}

export async function createUniaoPayPix(
  params: CreateUniaoPayPixParams
): Promise<UniaoPayPixResponse> {
  const { apiKey, amount, description, external_id, webhook_url } = params;
  const cleanAmount = Math.max(1, Number(Number(amount || 0).toFixed(2)));

  // 1. Try backend proxy first (supports server-stored creds and avoids CORS)
  try {
    const proxyRes = await fetch('/api/payments/pix/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: (apiKey || '').trim(),
        amount: cleanAmount,
        description,
        external_id,
        webhook_url,
      }),
    });

    const data = await proxyRes.json().catch(() => ({}));
    if (proxyRes.ok && data && (data.success || data.transaction || data.pix_code || data.transaction_id)) {
      return normalizeUniaoPayResponse(data, cleanAmount, external_id, apiKey || '');
    }

    if (proxyRes.status !== 404) {
      return {
        success: false,
        status: 'error',
        provider: 'União 7 Pay',
        transaction_id: '',
        amount: cleanAmount,
        pix_code: '',
        error: data?.error || data?.message || `Erro HTTP ${proxyRes.status} na União 7 Pay.`,
      };
    }
  } catch {
    // Proxy not available locally, try direct fetch
  }

  if (!apiKey?.trim()) {
    return {
      success: false,
      status: 'error',
      provider: 'União 7 Pay',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error: 'Informe a X-API-KEY da União 7 Pay para conectar em produção.',
    };
  }

  // 2. Direct fetch to official União 7 Pay endpoint
  try {
    const directRes = await fetch(`${UNIAOPAY_BASE_URL}/pix/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey.trim(),
      },
      body: JSON.stringify({
        amount: cleanAmount,
        description: description || `Reserva #${external_id}`,
        external_id: String(external_id),
        webhook_url: webhook_url || `${window.location.origin}/api/webhooks/uniaopay`,
      }),
    });

    const data = await directRes.json().catch(() => ({}));
    if (directRes.ok) {
      return normalizeUniaoPayResponse(data, cleanAmount, external_id, apiKey);
    }
    return {
      success: false,
      status: 'error',
      provider: 'União 7 Pay',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error: data?.error || data?.message || `Erro HTTP ${directRes.status} na União 7 Pay.`,
    };
  } catch (err: any) {
    return {
      success: false,
      status: 'error',
      provider: 'União 7 Pay',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error: err?.message || 'Não foi possível conectar à API União 7 Pay.',
    };
  }
}

export async function checkUniaoPayStatus(
  apiKey: string,
  transactionId: string
): Promise<{ success: boolean; status?: string; amount?: number; external_id?: string; error?: string }> {
  if (!apiKey?.trim() || !transactionId?.trim()) {
    return { success: false, error: 'apiKey e transactionId são obrigatórios.' };
  }

  try {
    const res = await fetch('/api/payments/pix/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: apiKey.trim(), transactionId: transactionId.trim() }),
    });
    const data = await res.json();
    if (res.ok && data?.success && data?.transaction) {
      return {
        success: true,
        status: data.transaction.status,
        amount: Number(data.transaction.amount),
        external_id: data.transaction.external_id,
      };
    }
    return { success: false, error: data?.error || 'Transação não encontrada na União 7 Pay' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao consultar status na União 7 Pay' };
  }
}
