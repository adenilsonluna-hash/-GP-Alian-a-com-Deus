import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_SUPABASE_WORKSPACE_ID = 'gp_alianca_default';

export interface SupabaseConfigValidation {
  valid: boolean;
  url: string;
  anonKey: string;
  workspaceId: string;
  reason?: string;
}

/**
 * Pure validator ensuring VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are genuinely
 * valid Supabase project credentials before creating a network client.
 */
export function validateSupabaseConfig(
  rawUrl: unknown,
  rawAnonKey: unknown,
  rawWorkspaceId?: unknown
): SupabaseConfigValidation {
  const url = typeof rawUrl === 'string' ? rawUrl.trim().replace(/\/+$/, '') : '';
  const anonKey = typeof rawAnonKey === 'string' ? rawAnonKey.trim() : '';
  const workspaceIdRaw =
    typeof rawWorkspaceId === 'string' ? rawWorkspaceId.trim() : DEFAULT_SUPABASE_WORKSPACE_ID;
  const workspaceId = /^[a-zA-Z0-9_-]{1,80}$/.test(workspaceIdRaw)
    ? workspaceIdRaw
    : DEFAULT_SUPABASE_WORKSPACE_ID;

  if (!url || !anonKey) {
    return {
      valid: false,
      url,
      anonKey,
      workspaceId,
      reason: 'missing_env',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {
      valid: false,
      url,
      anonKey,
      workspaceId,
      reason: 'invalid_url',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    return {
      valid: false,
      url,
      anonKey,
      workspaceId,
      reason: 'insecure_url',
    };
  }

  // Guard against accidentally pasting an AI Studio app URL instead of a Supabase project URL
  if (parsed.hostname.endsWith('.ai.studio') || parsed.hostname === 'ai.studio') {
    return {
      valid: false,
      url,
      anonKey,
      workspaceId,
      reason: 'non_supabase_host',
    };
  }

  // Supabase public keys are either JWTs (eyJ...) or publishable keys (sb_publishable_...)
  // Reject obviously wrong non-Supabase keys like Google/AI Studio tokens (AQ....) or short placeholders.
  const looksLikeSupabaseKey =
    anonKey.startsWith('eyJ') ||
    anonKey.startsWith('sb_publishable_') ||
    anonKey.startsWith('sb_secret_') === false && anonKey.length >= 40 && !anonKey.startsWith('AQ.');

  if (!looksLikeSupabaseKey || anonKey.startsWith('sb_secret_') || anonKey.startsWith('service_role')) {
    return {
      valid: false,
      url,
      anonKey,
      workspaceId,
      reason: 'invalid_key_format',
    };
  }

  return {
    valid: true,
    url,
    anonKey,
    workspaceId,
  };
}

function readEnvValue(key: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY' | 'VITE_SUPABASE_WORKSPACE_ID'): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  if (metaEnv && typeof metaEnv[key] === 'string') {
    return metaEnv[key] ?? '';
  }
  return '';
}

let cachedClient: SupabaseClient | null | undefined;
let cachedValidation: SupabaseConfigValidation | null = null;

export function getSupabaseConfigStatus(): SupabaseConfigValidation {
  if (!cachedValidation) {
    cachedValidation = validateSupabaseConfig(
      readEnvValue('VITE_SUPABASE_URL'),
      readEnvValue('VITE_SUPABASE_ANON_KEY'),
      readEnvValue('VITE_SUPABASE_WORKSPACE_ID') || DEFAULT_SUPABASE_WORKSPACE_ID
    );
  }
  return cachedValidation;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfigStatus().valid;
}

export function getSupabaseWorkspaceId(): string {
  return getSupabaseConfigStatus().workspaceId;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient !== undefined) {
    return cachedClient;
  }
  const status = getSupabaseConfigStatus();
  if (!status.valid) {
    cachedClient = null;
    return null;
  }
  cachedClient = createClient(status.url, status.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
  return cachedClient;
}
