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
function cleanEnvString(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^["']+|["']+$/g, '').trim();
}

export function validateSupabaseConfig(
  rawUrl: unknown,
  rawAnonKey: unknown,
  rawWorkspaceId?: unknown
): SupabaseConfigValidation {
  const url = cleanEnvString(rawUrl).replace(/\/+$/, '');
  const anonKey = cleanEnvString(rawAnonKey);
  const workspaceIdRaw = cleanEnvString(rawWorkspaceId) || DEFAULT_SUPABASE_WORKSPACE_ID;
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

  // Normalize URLs pasted with /rest/v1/, /auth/v1/, /realtime/v1/, or /storage/v1/
  // back to the Supabase project root so @supabase/supabase-js builds valid endpoints.
  const cleanedPathname = parsed.pathname
    .replace(/\/+$/, '')
    .replace(/\/(rest|auth|realtime|storage)\/v1(\/.*)?$/i, '');
  const normalizedUrl = `${parsed.origin}${cleanedPathname}`;

  // Reject Supabase Personal Access Tokens (sbp_...), secret keys, and service_role keys immediately
  if (
    anonKey.startsWith('sbp_') ||
    anonKey.startsWith('sb_secret_') ||
    anonKey.startsWith('service_role')
  ) {
    return {
      valid: false,
      url: normalizedUrl,
      anonKey,
      workspaceId,
      reason: anonKey.startsWith('sbp_') ? 'personal_access_token' : 'invalid_key_format',
    };
  }

  // Supabase public client keys are either JWTs (eyJ... with 3 dot-separated parts) or publishable keys (sb_publishable_...)
  const looksLikeJwt = anonKey.startsWith('eyJ') && anonKey.split('.').length === 3 && anonKey.length >= 60;
  const looksLikePublishable = anonKey.startsWith('sb_publishable_') && anonKey.length >= 25;

  if (!looksLikeJwt && !looksLikePublishable) {
    return {
      valid: false,
      url: normalizedUrl,
      anonKey,
      workspaceId,
      reason: 'invalid_key_format',
    };
  }

  return {
    valid: true,
    url: normalizedUrl,
    anonKey,
    workspaceId,
  };
}

/**
 * Resolves public Supabase client credentials from server or Vite environment variables.
 * Never reads SUPABASE_SECRET_KEY.
 */
export function resolveSupabasePublicEnv(
  env: Record<string, string | undefined>
): SupabaseConfigValidation {
  const url =
    env.SUPABASE_URL ||
    env.VITE_SUPABASE_URL ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    '';
  const publicKey =
    env.SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_ANON_KEY ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';
  const workspaceId =
    env.SUPABASE_WORKSPACE_ID ||
    env.VITE_SUPABASE_WORKSPACE_ID ||
    env.NEXT_PUBLIC_SUPABASE_WORKSPACE_ID ||
    undefined;

  return validateSupabaseConfig(url, publicKey, workspaceId);
}

function readEnvValue(
  key:
    | 'VITE_SUPABASE_URL'
    | 'VITE_SUPABASE_ANON_KEY'
    | 'VITE_SUPABASE_PUBLISHABLE_KEY'
    | 'VITE_SUPABASE_WORKSPACE_ID'
    | 'NEXT_PUBLIC_SUPABASE_URL'
    | 'NEXT_PUBLIC_SUPABASE_ANON_KEY'
    | 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'
    | 'NEXT_PUBLIC_SUPABASE_WORKSPACE_ID'
): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  if (metaEnv && typeof metaEnv[key] === 'string') {
    return metaEnv[key] ?? '';
  }
  return '';
}

let cachedClient: SupabaseClient | null | undefined;
let cachedValidation: SupabaseConfigValidation | null = null;
let runtimeResolvePromise: Promise<SupabaseClient | null> | null = null;

export function getSupabaseConfigStatus(): SupabaseConfigValidation {
  if (!cachedValidation) {
    cachedValidation = validateSupabaseConfig(
      readEnvValue('VITE_SUPABASE_URL') || readEnvValue('NEXT_PUBLIC_SUPABASE_URL'),
      readEnvValue('VITE_SUPABASE_PUBLISHABLE_KEY') ||
        readEnvValue('VITE_SUPABASE_ANON_KEY') ||
        readEnvValue('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
        readEnvValue('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      readEnvValue('VITE_SUPABASE_WORKSPACE_ID') ||
        readEnvValue('NEXT_PUBLIC_SUPABASE_WORKSPACE_ID') ||
        DEFAULT_SUPABASE_WORKSPACE_ID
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

function buildSupabaseClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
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
  cachedClient = buildSupabaseClient(status.url, status.anonKey);
  return cachedClient;
}

/**
 * Resolves the Supabase client from build-time VITE_* variables first, and falls back
 * to the server's public config route (/api/config/supabase) when SUPABASE_URL and
 * SUPABASE_PUBLISHABLE_KEY or SUPABASE_ANON_KEY are configured as runtime server/Vercel environment variables.
 */
export async function resolveSupabaseClientAsync(): Promise<SupabaseClient | null> {
  const syncClient = getSupabaseClient();
  if (syncClient) return syncClient;
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  if (runtimeResolvePromise) return runtimeResolvePromise;

  runtimeResolvePromise = (async () => {
    try {
      const res = await fetch('/api/config/supabase', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        runtimeResolvePromise = null;
        return null;
      }
      const data = (await res.json()) as {
        configured?: boolean;
        url?: string;
        anonKey?: string;
        workspaceId?: string;
      };
      if (!data?.configured) {
        runtimeResolvePromise = null;
        return null;
      }
      const validated = validateSupabaseConfig(data.url, data.anonKey, data.workspaceId);
      if (!validated.valid) {
        runtimeResolvePromise = null;
        return null;
      }
      cachedValidation = validated;
      cachedClient = buildSupabaseClient(validated.url, validated.anonKey);
      return cachedClient;
    } catch {
      runtimeResolvePromise = null;
      return null;
    }
  })();

  return runtimeResolvePromise;
}
