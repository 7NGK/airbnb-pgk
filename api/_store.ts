import fs from 'fs';

export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const KV_KEY = 'hostsmart:sync:v1';
const TMP_FILE = '/tmp/hostsmart_sync_v1.json';
const MEMORY_KEY = '__HOSTSMART_STATELESS_SYNC__';

export interface SyncStore {
  houses?: any[];
  leads?: any[];
  leadAccounts?: any[];
  liveLeadSessions?: Array<{ sessionId?: string; updatedAt?: string; [key: string]: any }>;
  paymentSettings?: Record<string, any>;
  telegramSettings?: Record<string, any>;
  siteSettings?: Record<string, any>;
  notificationLogs?: Array<{ id?: string; timestamp?: string; [key: string]: any }>;
  resetAt?: string;
  updatedAt: string;
}

export function getKvConfig(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return { url: url.replace(/\/+$/, ''), token };
  return null;
}

export async function readStore(): Promise<{ store: SyncStore; persistent: boolean }> {
  const kv = getKvConfig();
  if (kv) {
    try {
      const res = await fetch(`${kv.url}/get/${encodeURIComponent(KV_KEY)}`, {
        headers: { Authorization: `Bearer ${kv.token}` },
      });
      if (res.ok) {
        const json: any = await res.json();
        if (json?.result) {
          const parsed = typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
          if (parsed && typeof parsed === 'object') {
            return { store: parsed as SyncStore, persistent: true };
          }
        }
        return { store: { updatedAt: new Date(0).toISOString() }, persistent: true };
      }
    } catch {
      // Fall through to tmp/memory fallback
    }
  }

  const g = globalThis as Record<string, unknown>;
  if (g[MEMORY_KEY]) {
    return { store: g[MEMORY_KEY] as SyncStore, persistent: false };
  }

  try {
    if (fs.existsSync(TMP_FILE)) {
      const raw = fs.readFileSync(TMP_FILE, 'utf8');
      const parsed = JSON.parse(raw) as SyncStore;
      g[MEMORY_KEY] = parsed;
      return { store: parsed, persistent: false };
    }
  } catch {
    // ignore tmp read errors
  }

  const empty: SyncStore = { updatedAt: new Date(0).toISOString() };
  g[MEMORY_KEY] = empty;
  return { store: empty, persistent: false };
}

export async function writeStore(store: SyncStore): Promise<boolean> {
  const g = globalThis as Record<string, unknown>;
  g[MEMORY_KEY] = store;

  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(store), 'utf8');
  } catch {
    // ignore tmp write errors on read-only environments
  }

  const kv = getKvConfig();
  if (kv) {
    try {
      const res = await fetch(`${kv.url}/set/${encodeURIComponent(KV_KEY)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(store),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Merges incoming paymentSettings without allowing a redacted public client
 * to wipe out server-stored gateway secrets (apiKey, apiSecret, clientId, clientSecret).
 */
export function mergePaymentSettingsSafely(
  current: Record<string, any> | undefined,
  incoming: Record<string, any> | undefined
): Record<string, any> | undefined {
  if (!incoming) return current;
  if (!current) return incoming;
  return {
    ...current,
    ...incoming,
    uniaoPay: {
      ...(current.uniaoPay || {}),
      ...(incoming.uniaoPay || {}),
      apiKey: incoming.uniaoPay?.apiKey?.trim() || current.uniaoPay?.apiKey || '',
    },
    elitePay: {
      ...(current.elitePay || {}),
      ...(incoming.elitePay || {}),
      apiKey: incoming.elitePay?.apiKey?.trim() || current.elitePay?.apiKey || '',
      apiSecret: incoming.elitePay?.apiSecret?.trim() || current.elitePay?.apiSecret || '',
    },
    syncPay: {
      ...(current.syncPay || {}),
      ...(incoming.syncPay || {}),
      clientId: incoming.syncPay?.clientId?.trim() || current.syncPay?.clientId || '',
      clientSecret: incoming.syncPay?.clientSecret?.trim() || current.syncPay?.clientSecret || '',
    },
  };
}

export function mergeTelegramSettingsSafely(
  current: Record<string, any> | undefined,
  incoming: Record<string, any> | undefined
): Record<string, any> | undefined {
  if (!incoming) return current;
  if (!current) return incoming;
  return {
    ...current,
    ...incoming,
    botToken: incoming.botToken?.trim() || current.botToken || '',
  };
}

/**
 * Confirms a LeadBooking in the synced store when a payment webhook reports paid.
 */
export async function confirmBookingFromWebhook(params: {
  provider: string;
  transactionId?: string | null;
  externalId?: string | null;
  status?: string | null;
}): Promise<{ matched: boolean; bookingId?: string }> {
  const rawStatus = String(params.status || '').toLowerCase();
  const isPaid = [
    'paid',
    'pago',
    'completed',
    'confirmed',
    'confirmada',
    'approved',
    'aprovado',
    'realizado',
    'settled',
    'payment.confirmed',
    'pix_paid',
  ].some((token) => rawStatus.includes(token));

  if (!isPaid) {
    return { matched: false };
  }

  const { store } = await readStore();
  const leads = Array.isArray(store.leads) ? [...store.leads] : [];
  const txId = String(params.transactionId || '').trim();
  const extId = String(params.externalId || '').trim();

  const idx = leads.findIndex((l: any) => {
    if (!l) return false;
    if (extId && (l.id === extId || l.payment?.externalId === extId)) return true;
    if (txId && l.payment?.transactionId === txId) return true;
    return false;
  });

  if (idx < 0) {
    return { matched: false };
  }

  const now = new Date().toISOString();
  const target = leads[idx];
  leads[idx] = {
    ...target,
    status: 'confirmada',
    paymentStatus: 'pago',
    payment: {
      ...(target.payment || {}),
      paidAt: target.payment?.paidAt || now,
      webhookConfirmedProvider: params.provider,
    },
    updatedAt: now,
  };

  await writeStore({
    ...store,
    leads,
    updatedAt: now,
  });

  return { matched: true, bookingId: target.id };
}
