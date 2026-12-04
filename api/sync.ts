import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from './_security.js';
import {
  getKvConfig,
  mergePaymentSettingsSafely,
  mergeTelegramSettingsSafely,
  readStore,
  SyncStore,
  THREE_DAYS_MS,
  writeStore,
} from './_store.js';

// Vercel Serverless Function: Intelligent Encrypted Sync & Lead Metrics Persistence

function pruneThreeDays<T>(items: T[], getTs: (item: T) => string | undefined): T[] {
  const cutoff = Date.now() - THREE_DAYS_MS;
  return items.filter((item) => {
    const ts = getTs(item);
    if (!ts) return false;
    const ms = new Date(ts).getTime();
    return Number.isFinite(ms) && ms >= cutoff;
  });
}

function mergeByKey<T extends Record<string, any>>(
  existing: T[] = [],
  incoming: T[] = [],
  keyField: string,
  tsField = 'updatedAt'
): T[] {
  const map = new Map<string, T>();
  for (const item of existing) {
    const k = String(item?.[keyField] || '');
    if (k) map.set(k, item);
  }
  for (const item of incoming) {
    const k = String(item?.[keyField] || '');
    if (!k) continue;
    const prev = map.get(k);
    if (!prev) {
      map.set(k, item);
      continue;
    }
    const prevTs = new Date(prev[tsField] || 0).getTime() || 0;
    const nextTs = new Date(item[tsField] || 0).getTime() || 0;
    const winner = nextTs >= prevTs ? item : prev;
    // Preserve maximum real views/clicks across concurrent visitors
    if (prev.metrics || item.metrics) {
      map.set(k, {
        ...winner,
        metrics: {
          views: Math.max(Number(prev.metrics?.views || 0), Number(item.metrics?.views || 0)),
          bookingClicks: Math.max(Number(prev.metrics?.bookingClicks || 0), Number(item.metrics?.bookingClicks || 0)),
          leadsCount: Number(winner.metrics?.leadsCount || 0),
          revenue: Number(winner.metrics?.revenue || 0),
        },
      });
    } else {
      map.set(k, winner);
    }
  }
  return Array.from(map.values());
}

function redactPublicStore(store: SyncStore): SyncStore {
  return {
    ...store,
    ...(store.paymentSettings && typeof store.paymentSettings === 'object'
      ? {
          paymentSettings: {
            ...store.paymentSettings,
            uniaoPay: store.paymentSettings.uniaoPay
              ? {
                  ...store.paymentSettings.uniaoPay,
                  apiKey: undefined,
                  hasCredentials: Boolean(
                    store.paymentSettings.uniaoPay.apiKey?.trim() || process.env.UNIAOPAY_API_KEY
                  ),
                }
              : undefined,
            elitePay: store.paymentSettings.elitePay
              ? {
                  ...store.paymentSettings.elitePay,
                  apiKey: undefined,
                  apiSecret: undefined,
                  hasCredentials: Boolean(
                    (store.paymentSettings.elitePay.apiKey?.trim() &&
                      store.paymentSettings.elitePay.apiSecret?.trim()) ||
                      (process.env.ELITEPAY_CLIENT_ID && process.env.ELITEPAY_CLIENT_SECRET)
                  ),
                }
              : undefined,
            syncPay: store.paymentSettings.syncPay
              ? {
                  ...store.paymentSettings.syncPay,
                  clientId: undefined,
                  clientSecret: undefined,
                  hasCredentials: Boolean(
                    (store.paymentSettings.syncPay.clientId?.trim() &&
                      store.paymentSettings.syncPay.clientSecret?.trim()) ||
                      (process.env.SYNCPAY_CLIENT_ID && process.env.SYNCPAY_CLIENT_SECRET)
                  ),
                }
              : undefined,
          },
        }
      : {}),
    ...(store.telegramSettings && typeof store.telegramSettings === 'object'
      ? {
          telegramSettings: {
            ...store.telegramSettings,
            botToken: undefined,
            hasBotToken: Boolean(store.telegramSettings.botToken?.trim()),
          },
        }
      : {}),
  };
}

export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (!enforceRateLimit(req, res, { maxRequests: 150, windowMs: 60_000, bucket: 'sync' })) {
    return;
  }

  if (req.method === 'GET') {
    const { store, persistent } = await readStore();
    if (Array.isArray(store.liveLeadSessions)) {
      store.liveLeadSessions = pruneThreeDays(store.liveLeadSessions, (s) => s.updatedAt);
    }
    if (Array.isArray(store.notificationLogs)) {
      store.notificationLogs = pruneThreeDays(store.notificationLogs, (l) => l.timestamp);
    }

    return res.status(200).json({
      ok: true,
      persistent,
      retentionDays: 3,
      store: redactPublicStore(store),
    });
  }

  if (req.method === 'POST') {
    try {
      const body = parseSafeBody(req, res, 2_000_000);
      if (!body) return;

      const { store: current } = await readStore();
      const now = new Date().toISOString();

      // Atomic single-metric increment for public visitors (views / bookingClicks)
      if (body.action === 'metric' && body.houseId && (body.metric === 'views' || body.metric === 'bookingClicks')) {
        const houses = Array.isArray(current.houses) ? [...current.houses] : [];
        const idx = houses.findIndex((h: any) => h?.id === body.houseId);
        if (idx >= 0) {
          const target = houses[idx];
          const prevMetrics = target.metrics || { views: 0, bookingClicks: 0, leadsCount: 0, revenue: 0 };
          houses[idx] = {
            ...target,
            metrics: {
              ...prevMetrics,
              [body.metric]: Number(prevMetrics[body.metric] || 0) + 1,
            },
          };
          const nextStore: SyncStore = { ...current, houses, updatedAt: now };
          const persistent = await writeStore(nextStore);
          return res.status(200).json({ ok: true, persistent, updatedAt: now });
        }
        return res.status(200).json({ ok: true, persistent: Boolean(getKvConfig()), updatedAt: now });
      }

      // Explicit metrics & leads reset from Admin Supremo
      if (body.action === 'reset_metrics') {
        const resetHouses = Array.isArray(current.houses)
          ? current.houses.map((h: any) => ({
              ...h,
              metrics: { views: 0, bookingClicks: 0, leadsCount: 0, revenue: 0 },
            }))
          : [];
        const nextStore: SyncStore = {
          ...current,
          houses: resetHouses,
          leads: [],
          liveLeadSessions: [],
          resetAt: now,
          updatedAt: now,
        };
        const persistent = await writeStore(nextStore);
        return res.status(200).json({ ok: true, persistent, updatedAt: now });
      }

      const next: SyncStore = {
        ...current,
        ...(Array.isArray(body.houses)
          ? {
              houses:
                body.authoritativeHouses === true
                  ? body.houses
                  : mergeByKey(current.houses, body.houses, 'id'),
            }
          : {}),
        ...(Array.isArray(body.leads)
          ? {
              leads:
                body.authoritativeLeads === true
                  ? body.leads
                  : mergeByKey(current.leads, body.leads, 'id'),
            }
          : {}),
        ...(Array.isArray(body.leadAccounts)
          ? {
              leadAccounts:
                body.authoritativeAccounts === true
                  ? body.leadAccounts
                  : mergeByKey(current.leadAccounts, body.leadAccounts, 'id'),
            }
          : {}),
        ...(Array.isArray(body.liveLeadSessions)
          ? {
              liveLeadSessions: pruneThreeDays(
                mergeByKey(current.liveLeadSessions, body.liveLeadSessions, 'sessionId'),
                (s: any) => s?.updatedAt
              ),
            }
          : {}),
        ...(body.paymentSettings
          ? { paymentSettings: mergePaymentSettingsSafely(current.paymentSettings, body.paymentSettings) }
          : {}),
        ...(body.telegramSettings
          ? { telegramSettings: mergeTelegramSettingsSafely(current.telegramSettings, body.telegramSettings) }
          : {}),
        ...(body.siteSettings ? { siteSettings: body.siteSettings } : {}),
        ...(Array.isArray(body.notificationLogs)
          ? {
              notificationLogs: pruneThreeDays(
                mergeByKey(current.notificationLogs, body.notificationLogs, 'id', 'timestamp'),
                (l: any) => l?.timestamp
              ),
            }
          : {}),
        updatedAt: now,
      };

      const persistent = await writeStore(next);

      return res.status(200).json({
        ok: true,
        persistent,
        retentionDays: 3,
        updatedAt: next.updatedAt,
      });
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Invalid payload' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
