// Shared DDoS Rate Limiter, Security Headers & Payload Shield for Serverless API Routes

interface RateEntry {
  count: number;
  resetAt: number;
}

const RATE_STORE_KEY = '__HOSTSMART_RATE_LIMITER__';

function getRateStore(): Map<string, RateEntry> {
  const g = globalThis as Record<string, unknown>;
  if (!g[RATE_STORE_KEY]) {
    g[RATE_STORE_KEY] = new Map<string, RateEntry>();
  }
  return g[RATE_STORE_KEY] as Map<string, RateEntry>;
}

export function getClientIp(req: any): string {
  const fwd = req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || '';
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function applySecurityHeaders(res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
}

export function enforceRateLimit(
  req: any,
  res: any,
  options: { maxRequests?: number; windowMs?: number; bucket?: string } = {}
): boolean {
  const maxRequests = options.maxRequests ?? 60;
  const windowMs = options.windowMs ?? 60_000;
  const bucket = options.bucket ?? 'global';
  const ip = getClientIp(req);
  const key = `${bucket}:${ip}`;
  const store = getRateStore();
  const now = Date.now();

  // Periodic cleanup to keep memory bounded under flood attacks
  if (store.size > 2000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) store.delete(k);
    }
  }

  const current = store.get(key);
  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  current.count += 1;
  if (current.count > maxRequests) {
    const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({
      ok: false,
      success: false,
      error: 'Muitas requisições detectadas. Proteção anti-DDoS ativa.',
      retryAfterSeconds: retryAfter,
    });
    return false;
  }

  return true;
}

export function sanitizePayload<T>(input: T): T {
  if (input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.map((item) => sanitizePayload(item)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[k] = sanitizePayload(v);
  }
  return clean as T;
}

export function parseSafeBody(req: any, res: any, maxBytes = 512_000): Record<string, any> | null {
  const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
    res.status(413).json({
      ok: false,
      success: false,
      error: 'Payload excede o limite de segurança permitido.',
    });
    return null;
  }
  try {
    const parsed = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    return sanitizePayload(parsed);
  } catch {
    res.status(400).json({ ok: false, success: false, error: 'JSON inválido.' });
    return null;
  }
}
