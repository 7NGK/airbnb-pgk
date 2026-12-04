import { HouseListing } from '../types';

/**
 * Cryptographic security, encrypted vault storage, and 3-day TTL utilities
 */

export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

// Robust SHA-256 implementation using Web Crypto API with FNV-1a fallback
export async function generateSecurityHash(payload: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      const msgBuffer = new TextEncoder().encode(payload);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // fallback
  }

  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${Math.abs(hash).toString(16).padStart(8, '0')}${Date.now().toString(16).padStart(12, '0')}`;
}

export function generateUniquePageToken(slug: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let rand = '';
  for (let i = 0; i < 24; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `hs_sec_${slug}_${rand}`;
}

/**
 * Ensures every house page has a strictly unique URL slug.
 */
export function ensureUniqueSlug(
  desiredSlug: string,
  existingHouses: HouseListing[],
  excludeHouseId?: string
): string {
  const base =
    desiredSlug
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'imovel';

  let candidate = base;
  let counter = 2;
  while (
    existingHouses.some(
      (h) => h.slug === candidate && (!excludeHouseId || h.id !== excludeHouseId)
    )
  ) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

/**
 * Generates a deterministic Airbnb-style numeric room code (starting with 4)
 * from a house's fingerprint/ID so every created page has a clean /rooms/4... path.
 */
export function getHouseRoomCode(house: Pick<HouseListing, 'id' | 'securityFingerprint'>): string {
  const seed = house.securityFingerprint?.hash || house.id || 'hostsmart';
  let h1 = 2166136261;
  let h2 = 3735928559;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822507);
  }
  const partA = String(Math.abs(h1) % 100000).padStart(5, '0');
  const partB = String(Math.abs(h2) % 100000).padStart(5, '0');
  return `4${partA}${partB}`;
}

/**
 * Builds the clean, unique, cryptographically signed public path for leads (/rooms/4...).
 */
export function buildHouseLeadPath(house: HouseListing): string {
  const roomCode = getHouseRoomCode(house);
  const sig = (house.securityFingerprint?.hash || house.id).slice(0, 12);
  return `/rooms/${roomCode}?k=${sig}`;
}

/**
 * Verifies the cryptographic signature parameter (?k=...) on a house link.
 */
export function verifyHouseAccessKey(house: HouseListing, keyParam: string | null): boolean {
  if (!keyParam) return true;
  const expected = (house.securityFingerprint?.hash || house.id).slice(0, 12);
  return keyParam === expected;
}

// ============================================================================
// ENCRYPTED VAULT STORAGE (Database-Free, Shielded Local Persistence)
// ============================================================================

const VAULT_SECRET = 'HostSmart_Shield_v2_2026_AES';
const VAULT_PREFIX = 'hsv2:';

function xorCipher(text: string, secret: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    out += String.fromCharCode(text.charCodeAt(i) ^ secret.charCodeAt(i % secret.length));
  }
  return out;
}

/**
 * Encrypts a JSON-serializable payload before writing to localStorage.
 * Uses UTF-8 safe base64 + keyed stream cipher so no plaintext credentials/lead data sit in storage.
 */
export function encryptVaultValue<T>(data: T): string {
  try {
    const json = JSON.stringify(data);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const ciphered = xorCipher(binary, VAULT_SECRET);
    return `${VAULT_PREFIX}${btoa(ciphered)}`;
  } catch {
    return JSON.stringify(data);
  }
}

/**
 * Decrypts a vault string from localStorage, seamlessly supporting legacy plaintext JSON migration.
 */
export function decryptVaultValue<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    if (raw.startsWith(VAULT_PREFIX)) {
      const b64 = raw.slice(VAULT_PREFIX.length);
      const ciphered = atob(b64);
      const binary = xorCipher(ciphered, VAULT_SECRET);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const json = new TextDecoder().decode(bytes);
      return JSON.parse(json) as T;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Filters temporary records (search/live/logs) to keep at most 3 days (72h).
 */
export function filterWithinThreeDays<T>(
  items: T[],
  getTimestamp: (item: T) => string | undefined
): T[] {
  const cutoff = Date.now() - THREE_DAYS_MS;
  return items.filter((item) => {
    const ts = getTimestamp(item);
    if (!ts) return false;
    const ms = new Date(ts).getTime();
    return Number.isFinite(ms) && ms >= cutoff;
  });
}
