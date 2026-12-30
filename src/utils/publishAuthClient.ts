import { getAdminAuthHeaders } from './adminAuth';

export interface PublishAuthStatusResponse {
  configured: boolean;
  source: 'env' | 'store' | 'unconfigured';
  hasRecoveryPhrase: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PublishAuthVerifyResponse {
  ok: boolean;
  error?: string;
  retryAfterSec?: number;
}

interface RawServerPublishAuthStatus {
  configured?: boolean;
  source?: 'env' | 'store' | 'server_hash' | 'unconfigured';
  hasRecoveryPhrase?: boolean;
  hasRecoveryConfigured?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

function normalizeStatus(raw: RawServerPublishAuthStatus | undefined): PublishAuthStatusResponse {
  const source =
    raw?.source === 'env'
      ? 'env'
      : raw?.source === 'store' || raw?.source === 'server_hash'
        ? 'store'
        : 'unconfigured';
  return {
    configured: Boolean(raw?.configured),
    source,
    hasRecoveryPhrase: Boolean(raw?.hasRecoveryPhrase ?? raw?.hasRecoveryConfigured),
    updatedAt: raw?.updatedAt,
    updatedBy: raw?.updatedBy,
  };
}

export async function fetchPublishAuthStatus(): Promise<PublishAuthStatusResponse> {
  const res = await fetch('/api/calendar/publish-auth/status', {
    method: 'GET',
    headers: { Accept: 'application/json', ...getAdminAuthHeaders() },
  });
  if (!res.ok) {
    throw new Error('Não foi possível consultar o status da senha de publicação.');
  }
  const raw = (await res.json()) as RawServerPublishAuthStatus;
  return normalizeStatus(raw);
}

export async function setupPublishAuthPassword(params: {
  password: string;
  recoveryPhrase?: string;
  updatedBy?: string;
}): Promise<{ ok: boolean; status?: PublishAuthStatusResponse; error?: string }> {
  const res = await fetch('/api/calendar/publish-auth/setup', {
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
    status?: RawServerPublishAuthStatus;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'Não foi possível cadastrar a senha de publicação.' };
  }
  return { ok: true, status: normalizeStatus(data.status) };
}

export async function verifyPublishAuthPassword(
  password: string
): Promise<PublishAuthVerifyResponse> {
  const res = await fetch('/api/calendar/publish-auth/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...getAdminAuthHeaders(),
    },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as PublishAuthVerifyResponse & {
    authorized?: boolean;
  };
  const verified = Boolean(data.ok || data.authorized);
  if (!res.ok || !verified) {
    return {
      ok: false,
      error: data.error || 'Senha de publicação incorreta.',
      retryAfterSec: data.retryAfterSec,
    };
  }
  return { ok: true };
}

export async function changePublishAuthPassword(params: {
  currentPassword?: string;
  recoveryPhrase?: string;
  newPassword: string;
  newRecoveryPhrase?: string;
  updatedBy?: string;
}): Promise<{ ok: boolean; status?: PublishAuthStatusResponse; error?: string }> {
  const res = await fetch('/api/calendar/publish-auth/change', {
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
    status?: RawServerPublishAuthStatus;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'Não foi possível alterar a senha de publicação.' };
  }
  return { ok: true, status: normalizeStatus(data.status) };
}
