import fs from 'fs';
import { applySecurityHeaders, enforceRateLimit, parseSafeBody } from './_security.js';

// Vercel Serverless Function: Intelligent Encrypted Sync & Lead Metrics Persistence
// Supports Vercel KV / Upstash Redis REST API (persistent across all instances & cold starts)
// with automatic /tmp + globalThis fallback when KV env vars are not configured.

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const KV_KEY = 'hostsmart:sync:v1';
const TMP_FILE = '/tmp/hostsmart_sync_v1.json';
const MEMORY_KEY = '__HOSTSMART_STATELESS_SYNC__';

interface SyncStore {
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

function getKvConfig(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return { url: url.replace(/\/+$/, ''), token };
  return null;
}

async function readStore(): Promise<{ store: SyncStore; persistent: boolean }> {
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

async function writeStore(store: SyncStore): Promise<boolean> {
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
              ? { ...store.paymentSettings.uniaoPay, apiKey: undefined }
              : undefined,
            elitePay: store.paymentSettings.elitePay
              ? { ...store.paymentSettings.elitePay, apiKey: undefined, apiSecret: undefined }
              : undefined,
            syncPay: store.paymentSettings.syncPay
              ? { ...store.paymentSettings.syncPay, clientId: undefined, clientSecret: undefined }
              : undefined,
          },
        }
      : {}),
    ...(store.telegramSettings && typeof store.telegramSettings === 'object'
      ? {
          telegramSettings: {
            ...store.telegramSettings,
            botToken: undefined,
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
        ...(body.paymentSettings ? { paymentSettings: body.paymentSettings } : {}),
        ...(body.telegramSettings ? { telegramSettings: body.telegramSettings } : {}),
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
