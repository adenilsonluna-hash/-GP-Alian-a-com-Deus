import type { GroupCouple, MemberAccessConfig } from '../types/calendar';
import type {
  MemberPhoneLoginResponse,
  UserSessionMeResponse,
} from '../types/userAccess';

/**
 * In-memory user Bearer token (never persisted to localStorage or sessionStorage).
 * Cross-reload persistence is handled exclusively by the server's HttpOnly cookie.
 */
let inMemoryUserToken: string | null = null;

export function getUserAuthHeaders(): Record<string, string> {
  return {
    'X-Requested-With': 'GP-Alianca-Client',
    ...(inMemoryUserToken ? { Authorization: `Bearer ${inMemoryUserToken}` } : {}),
  };
}

function buildHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...getUserAuthHeaders(),
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export async function fetchCurrentUserSession(): Promise<UserSessionMeResponse> {
  try {
    const res = await fetch('/api/user-access/me', {
      method: 'GET',
      credentials: 'same-origin',
      headers: buildHeaders(false),
      cache: 'no-store',
    });
    if (!res.ok) {
      return { authenticated: false };
    }
    const data = (await res.json()) as UserSessionMeResponse;
    if (data.authenticated && typeof data.token === 'string' && data.token) {
      inMemoryUserToken = data.token;
    } else if (!data.authenticated) {
      inMemoryUserToken = null;
    }
    return data;
  } catch {
    return { authenticated: false };
  }
}

export async function loginWithMemberPhone(phone: string): Promise<MemberPhoneLoginResponse> {
  try {
    const res = await fetch('/api/user-access/member-login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildHeaders(true),
      body: JSON.stringify({ phone }),
    });
    const data = (await res.json()) as MemberPhoneLoginResponse;
    if (data.ok && typeof data.token === 'string' && data.token) {
      inMemoryUserToken = data.token;
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Não foi possível validar seu telefone agora. Verifique sua conexão e tente novamente.',
    };
  }
}

export async function syncMembersDirectoryMirror(
  couples: GroupCouple[],
  adminAuthHeaders: Record<string, string>
): Promise<void> {
  if (!adminAuthHeaders.Authorization) return;
  try {
    await fetch('/api/user-access/sync-members', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Requested-With': 'GP-Alianca-Client',
        ...adminAuthHeaders,
      },
      body: JSON.stringify({ couples }),
    });
  } catch {
    // Non-fatal fallback mirror
  }
}

export async function syncMemberAccessConfigMirror(
  config: MemberAccessConfig,
  adminAuthHeaders: Record<string, string>
): Promise<void> {
  if (!adminAuthHeaders.Authorization) return;
  try {
    await fetch('/api/user-access/sync-permissions', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Requested-With': 'GP-Alianca-Client',
        ...adminAuthHeaders,
      },
      body: JSON.stringify({ config }),
    });
  } catch {
    // Non-fatal fallback mirror
  }
}

export async function logoutUserSession(): Promise<void> {
  try {
    await fetch('/api/user-access/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildHeaders(false),
    });
  } finally {
    inMemoryUserToken = null;
  }
}
