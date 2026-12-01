// Vercel Serverless Function: Database-Free Encrypted Sync & 3-Day Temporary Retention
// Zero external database required; temporary search/live records auto-expire after 3 days (72h).

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

interface SyncStore {
  houses?: unknown[];
  leads?: unknown[];
  leadAccounts?: unknown[];
  liveLeadSessions?: Array<{ updatedAt?: string }>;
  paymentSettings?: unknown;
  telegramSettings?: unknown;
  notificationLogs?: Array<{ timestamp?: string }>;
  updatedAt: string;
}

const MEMORY_KEY = '__HOSTSMART_STATELESS_SYNC__';

function getMemoryStore(): SyncStore {
  const g = globalThis as Record<string, unknown>;
  if (!g[MEMORY_KEY]) {
    g[MEMORY_KEY] = { updatedAt: new Date(0).toISOString() } satisfies SyncStore;
  }
  return g[MEMORY_KEY] as SyncStore;
}

function pruneThreeDays<T>(items: T[], getTs: (item: T) => string | undefined): T[] {
  const cutoff = Date.now() - THREE_DAYS_MS;
  return items.filter((item) => {
    const ts = getTs(item);
    if (!ts) return false;
    const ms = new Date(ts).getTime();
    return Number.isFinite(ms) && ms >= cutoff;
  });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method === 'GET') {
    const store = getMemoryStore();
    if (Array.isArray(store.liveLeadSessions)) {
      store.liveLeadSessions = pruneThreeDays(store.liveLeadSessions, (s) => s.updatedAt);
    }
    if (Array.isArray(store.notificationLogs)) {
      store.notificationLogs = pruneThreeDays(store.notificationLogs, (l) => l.timestamp);
    }

    return res.status(200).json({
      ok: true,
      persistent: false,
      retentionDays: 3,
      store,
    });
  }

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const current = getMemoryStore();

      const next: SyncStore = {
        ...current,
        ...(Array.isArray(body.houses) ? { houses: body.houses } : {}),
        ...(Array.isArray(body.leads) ? { leads: body.leads } : {}),
        ...(Array.isArray(body.leadAccounts) ? { leadAccounts: body.leadAccounts } : {}),
        ...(Array.isArray(body.liveLeadSessions)
          ? { liveLeadSessions: pruneThreeDays(body.liveLeadSessions, (s: any) => s?.updatedAt) }
          : {}),
        ...(body.paymentSettings ? { paymentSettings: body.paymentSettings } : {}),
        ...(body.telegramSettings ? { telegramSettings: body.telegramSettings } : {}),
        ...(Array.isArray(body.notificationLogs)
          ? { notificationLogs: pruneThreeDays(body.notificationLogs, (l: any) => l?.timestamp) }
          : {}),
        updatedAt: new Date().toISOString(),
      };

      const g = globalThis as Record<string, unknown>;
      g[MEMORY_KEY] = next;

      return res.status(200).json({
        ok: true,
        persistent: false,
        retentionDays: 3,
        updatedAt: next.updatedAt,
      });
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Invalid payload' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
