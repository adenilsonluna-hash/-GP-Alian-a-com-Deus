import { AdminSecurityConfig } from '../types/calendar';

export const DEFAULT_ADMIN_PIN = '2027';

const HASH_SALT = 'gp-alianca-2027-admin-v1:';

/**
 * Deterministic cryptographic hash (SHA-256 via Web Crypto when available,
 * with clean pure-JS fallback for non-secure contexts or test environments).
 */
export async function hashAdminPin(pin: string): Promise<string> {
  const normalized = `${HASH_SALT}${pin.trim()}`;

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(normalized);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below
    }
  }

  return fallbackHashString(normalized);
}

export function fallbackHashString(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb-${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function createDefaultAdminSecurity(): AdminSecurityConfig {
  return {
    // Verified dynamically against DEFAULT_ADMIN_PIN if hash starts with 'default-unhashed'
    pinHash: fallbackHashString(`${HASH_SALT}${DEFAULT_ADMIN_PIN}`),
    isDefaultPin: true,
    admins: [
      {
        id: 'adm-1',
        name: 'Adenilson de Lima Luna',
        email: 'adenilsonluna@gmail.com',
        role: 'principal',
      },
    ],
  };
}

export async function verifyAdminPin(
  candidatePin: string,
  config: AdminSecurityConfig
): Promise<boolean> {
  const trimmed = candidatePin.trim();
  if (!trimmed) return false;

  if (config.pinHash.startsWith('fb-')) {
    return fallbackHashString(`${HASH_SALT}${trimmed}`) === config.pinHash;
  }

  const candidateHash = await hashAdminPin(trimmed);
  return candidateHash === config.pinHash;
}

export function isForcedPublicCalendarUrl(search: string): boolean {
  const params = new URLSearchParams(search);
  const mode = (params.get('modo') ?? params.get('view') ?? '').toLowerCase();
  return mode === 'calendario' || mode === 'public' || mode === 'visitante';
}

export function buildPublicShareCalendarUrl(origin: string, pathname: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanOrigin}${cleanPath}?modo=calendario`;
}
