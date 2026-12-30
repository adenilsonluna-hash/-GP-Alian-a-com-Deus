import { AdminSecurityConfig } from '../types/calendar';

export interface AdminAuthStatusResponse {
  configured: boolean;
  source: 'env' | 'server_hash' | 'unconfigured';
  updatedAt?: string;
}

/**
 * In-memory Bearer session token for authenticated administrator calls.
 * Intentionally never persisted in localStorage or sessionStorage.
 */
let activeAdminToken: string | null = null;

export function setAdminSessionToken(token: string | null): void {
  activeAdminToken = typeof token === 'string' && token.trim().length > 0 ? token.trim() : null;
}

export function getAdminSessionToken(): string | null {
  return activeAdminToken;
}

export function clearAdminSessionToken(): void {
  activeAdminToken = null;
}

export function getAdminAuthHeaders(): Record<string, string> {
  return activeAdminToken ? { Authorization: `Bearer ${activeAdminToken}` } : {};
}

export function createDefaultAdminSecurity(): AdminSecurityConfig {
  return {
    // Password hashes are strictly stored and verified on the server, never in browser/public DB payloads.
    pinHash: '',
    isDefaultPin: false,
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

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatusResponse> {
  const res = await fetch('/api/admin/auth/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('Não foi possível consultar o status da autenticação administrativa.');
  }
  const data = (await res.json()) as Partial<AdminAuthStatusResponse>;
  return {
    configured: Boolean(data.configured),
    source:
      data.source === 'env' || data.source === 'server_hash' ? data.source : 'unconfigured',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

export async function setupAdminPassword(
  password: string
): Promise<{ ok: boolean; status?: AdminAuthStatusResponse; error?: string }> {
  const res = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    status?: AdminAuthStatusResponse;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.token) {
    return { ok: false, error: data.error || 'Não foi possível definir a senha de administrador.' };
  }
  setAdminSessionToken(data.token);
  return { ok: true, status: data.status };
}

export async function verifyAdminPassword(
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch('/api/admin/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.token) {
    return { ok: false, error: data.error || 'Senha incorreta. Tente novamente.' };
  }
  setAdminSessionToken(data.token);
  return { ok: true };
}

export async function changeAdminPassword(params: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; status?: AdminAuthStatusResponse; error?: string }> {
  const res = await fetch('/api/admin/auth/change', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...getAdminAuthHeaders(),
    },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    status?: AdminAuthStatusResponse;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'Não foi possível alterar a senha de administrador.' };
  }
  return { ok: true, status: data.status };
}

export async function logoutAdminSession(): Promise<void> {
  const headers = getAdminAuthHeaders();
  clearAdminSessionToken();
  if (!headers.Authorization) return;
  try {
    await fetch('/api/admin/auth/logout', {
      method: 'POST',
      headers: { Accept: 'application/json', ...headers },
    });
  } catch {
    // Token is already cleared from client memory
  }
}

export function isForcedPublicCalendarUrl(search: string): boolean {
  const params = new URLSearchParams(search);
  const mode = (params.get('modo') ?? params.get('view') ?? '').toLowerCase();
  return mode === 'calendario' || mode === 'public' || mode === 'visitante';
}

/**
 * Returns true only when an explicit external-only kiosk flag (?externo=1 or ?modo=externo) is set.
 * Standard group share links show the clean entry screen ("Entrar no sistema" + subtle "Entrar com admin").
 */
export function isExternalAdminHiddenUrl(search: string, _hostname = ''): boolean {
  const params = new URLSearchParams(search);
  const mode = (params.get('modo') ?? params.get('view') ?? '').toLowerCase();
  return mode === 'externo' || params.get('externo') === '1';
}

export function buildPublicShareCalendarUrl(origin: string, pathname: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathname && pathname !== '/' ? (pathname.startsWith('/') ? pathname : `/${pathname}`) : '/';
  return `${cleanOrigin}${cleanPath}`;
}
