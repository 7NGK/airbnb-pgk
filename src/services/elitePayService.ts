/**
 * Elite PAYbr API Integration Service
 * Official endpoints:
 * - Deposit (Cash-In): POST https://api.elitepaybr.com/api/v1/deposit
 * - Check Status:      POST https://api.elitepaybr.com/api/v1/check
 * - Balance:           GET  https://api.elitepaybr.com/api/v1/balance
 */

export interface CreateElitePayPixParams {
  apiKey: string; // x-client-id
  apiSecret?: string; // x-client-secret
  endpointUrl?: string;
  amount: number;
  description: string;
  external_id: string;
  webhook_url?: string;
  customerName?: string;
  customerDocument?: string;
}

export interface ElitePayPixResponse {
  success: boolean;
  status: string;
  provider: string;
  transaction_id: string;
  amount: number;
  net_amount?: number;
  pix_code: string;
  qr_base64?: string;
  expires_in?: number;
  error?: string;
  isSimulated?: boolean;
}

export const DEFAULT_ELITE_PAY_ENDPOINT = 'https://api.elitepaybr.com/api/v1/deposit';

export async function createElitePayPix(
  params: CreateElitePayPixParams
): Promise<ElitePayPixResponse> {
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
  } = params;

  const targetEndpoint = endpointUrl?.trim() || DEFAULT_ELITE_PAY_ENDPOINT;
  const cleanAmount = Math.max(1, Number(Number(amount || 0).toFixed(2)));

  // 1. Try serverless proxy first (keeps x-client-secret server-to-server and supports server-stored creds)
  try {
    const proxyRes = await fetch('/api/payments/elitepay/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: (apiKey || '').trim(),
        apiSecret: (apiSecret || '').trim(),
        endpointUrl: targetEndpoint,
        amount: cleanAmount,
        description,
        external_id,
        webhook_url,
        customerName,
        customerDocument,
      }),
    });

    const data = await proxyRes.json().catch(() => ({}));
    if (proxyRes.ok && data && (data.success || data.copyPaste || data.transactionId || data.pix_code)) {
      return {
        success: true,
        status: data.status || 'PENDENTE',
        provider: 'Elite PAYbr',
        transaction_id: data.transactionId || data.acquirerTransactionId || data.transaction_id || `ep_tx_${external_id}`,
        amount: Number(data.valorOriginal || data.amount || cleanAmount),
        net_amount: data.valorLiquido ? Number(data.valorLiquido) : undefined,
        pix_code: data.copyPaste || data.pix_code || data.qr_code || '',
        qr_base64: data.qrcodeUrl || data.qr_base64 || data.qrcode_base64,
        expires_in: data.expires_in || 1800,
      };
    }

    if (proxyRes.status !== 404) {
      return {
        success: false,
        status: 'error',
        provider: 'Elite PAYbr',
        transaction_id: '',
        amount: cleanAmount,
        pix_code: '',
        error: data?.error || data?.message || `Erro HTTP ${proxyRes.status} na Elite PAYbr.`,
      };
    }
  } catch {
    // Proxy unavailable in pure static/local mode; fall through to direct fetch
  }

  if (!apiKey?.trim() || !apiSecret?.trim()) {
    return {
      success: false,
      status: 'error',
      provider: 'Elite PAYbr',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error: 'Informe x-client-id e x-client-secret da Elite PAYbr para conectar em produção.',
    };
  }

  // 2. Direct API call if x-client-id and x-client-secret are configured
  try {
    const bodyPayload: Record<string, any> = {
      amount: cleanAmount,
      description: description || `Reserva #${external_id}`,
    };
    if (customerName?.trim()) bodyPayload.payerName = customerName.trim();
    const digitsDoc = customerDocument?.replace(/\D/g, '');
    if (digitsDoc) bodyPayload.payerDocument = digitsDoc;
    if (webhook_url?.startsWith('https://')) {
      bodyPayload.projectWebhook = webhook_url.trim().slice(0, 600);
    }

    const directRes = await fetch(targetEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': apiKey.trim(),
        'x-client-secret': apiSecret.trim(),
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = await directRes.json().catch(() => ({}));
    if (directRes.ok) {
      return {
        success: true,
        status: data.status || 'PENDENTE',
        provider: 'Elite PAYbr',
        transaction_id: data.transactionId || data.acquirerTransactionId || `ep_tx_${external_id}`,
        amount: Number(data.valorOriginal || cleanAmount),
        net_amount: data.valorLiquido ? Number(data.valorLiquido) : undefined,
        pix_code: data.copyPaste || data.pix_code || '',
        qr_base64: data.qrcodeUrl || data.qr_base64,
        expires_in: 1800,
      };
    }
    return {
      success: false,
      status: 'error',
      provider: 'Elite PAYbr',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error: data?.error || data?.message || `Erro HTTP ${directRes.status} na Elite PAYbr.`,
    };
  } catch (err: any) {
    return {
      success: false,
      status: 'error',
      provider: 'Elite PAYbr',
      transaction_id: '',
      amount: cleanAmount,
      pix_code: '',
      error: err?.message || 'Não foi possível conectar à API Elite PAYbr.',
    };
  }
}

export async function getElitePayBalance(apiKey: string, apiSecret: string): Promise<{ success: boolean; balance?: number; error?: string }> {
  try {
    const res = await fetch('/api/payments/elitepay/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'balance', apiKey, apiSecret }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      return { success: true, balance: Number(data.balance || 0) };
    }
    return { success: false, error: data.error || 'Falha ao consultar saldo Elite PAYbr' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de rede ao consultar saldo' };
  }
}

export async function getElitePayFees(
  apiKey: string,
  apiSecret: string
): Promise<{
  success: boolean;
  deposito?: { percentual: number; fixo: number; minimo: number; limitePorTransacao: number; formula?: string };
  saque?: { percentual: number; fixo: number; minimo: number; limitePorTransacao: number; formula?: string };
  error?: string;
}> {
  try {
    const res = await fetch('/api/payments/elitepay/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'fees', apiKey, apiSecret }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      return {
        success: true,
        deposito: data.deposito,
        saque: data.saque,
      };
    }
    return { success: false, error: data.error || 'Falha ao consultar taxas Elite PAYbr' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de rede ao consultar taxas' };
  }
}

export async function checkElitePayStatus(
  apiKey: string,
  apiSecret: string,
  transactionId: string
): Promise<{ success: boolean; transactionState?: string; statusMessage?: string; error?: string }> {
  try {
    const res = await fetch('/api/payments/elitepay/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'check', apiKey, apiSecret, transactionId }),
    });
    const data = await res.json();
    if (res.ok && data.transaction) {
      return {
        success: true,
        transactionState: data.transaction.transactionState,
        statusMessage: data.transaction.statusMessage,
      };
    }
    return { success: false, error: data.error || 'Transação não encontrada' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao consultar transação' };
  }
}
