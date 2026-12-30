import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { GroupCouple, MemberAccessConfig } from '../types/calendar';
import type {
  MemberPhoneLoginResponse,
  VerificationChannel,
  VerifiedUserProfile,
} from '../types/userAccess';
import {
  findMemberByPhone,
  validateMemberLoginPhone,
} from './memberPhoneLogin.ts';
import {
  createDefaultMemberAccessConfig,
  makeMemberAccessKey,
  normalizeMemberAccessConfig,
  resolveMemberAllowedTabs,
} from './memberAccessPermissions.ts';
import {
  maskEmailAddress,
  maskPhoneNumber,
} from './userAccessValidation.ts';
import { resolveSupabasePublicEnv } from './supabaseClient.ts';

export interface StoredRegisteredUser {
  id: string;
  fullName: string;
  coupleNames?: string | null;
  memberCoupleId?: string | null;
  memberKey?: string | null;
  phoneE164: string | null;
  email: string | null;
  preferredChannel: VerificationChannel;
  verifiedAt: string;
  createdAt: string;
  updatedAt: string;
}

interface UserSessionTokenPayload {
  sub: 'gp-member';
  uid: string;
  name: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface UserAccessStoreOptions {
  baseDir: string;
  signingSecretOverride?: string;
  isProduction?: boolean;
  sessionTtlMs?: number;
  membersLoader?: () => Promise<GroupCouple[] | null>;
  accessConfigLoader?: () => Promise<MemberAccessConfig | null>;
}

const DEFAULT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const DEFAULT_RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const DEFAULT_MAX_MEMBER_LOGIN_ATTEMPTS = 20;

export const USER_SESSION_COOKIE_NAME = 'gp_member_session';

function toPublicProfile(
  user: StoredRegisteredUser,
  accessConfig?: MemberAccessConfig
): VerifiedUserProfile {
  const resolved = accessConfig
    ? resolveMemberAllowedTabs({
        config: accessConfig,
        memberKey: user.memberKey,
        coupleId: user.memberCoupleId,
      })
    : null;
  return {
    id: user.id,
    fullName: user.fullName,
    coupleNames: user.coupleNames ?? null,
    memberCoupleId: user.memberCoupleId ?? null,
    memberKey: user.memberKey ?? null,
    ...(resolved
      ? {
          accessMode: resolved.mode,
          allowedTabs: resolved.allowedTabs,
        }
      : {}),
    phoneMasked: maskPhoneNumber(user.phoneE164),
    emailMasked: maskEmailAddress(user.email),
    preferredChannel: user.preferredChannel,
    verifiedAt: user.verifiedAt,
    createdAt: user.createdAt,
  };
}

/**
 * Server-side member phone lookup, tab-autonomy resolution, and HMAC session store.
 * - Validates member phone numbers strictly against the authoritative Cadastro de Membros directory.
 * - Enforces per-client rate limiting and signed HMAC session tokens with revocation.
 */
export class UserAccessStore {
  private readonly baseDir: string;
  private readonly filePath: string;
  private readonly membersMirrorPath: string;
  private readonly accessConfigMirrorPath: string;
  private readonly signingKey: Buffer;
  private readonly sessionTtlMs: number;
  private readonly membersLoader?: () => Promise<GroupCouple[] | null>;
  private readonly accessConfigLoader?: () => Promise<MemberAccessConfig | null>;

  private readonly requestRateMap = new Map<string, { count: number; resetAt: number }>();
  private readonly revokedJtis = new Map<string, number>();

  constructor(options: UserAccessStoreOptions) {
    this.baseDir = path.resolve(options.baseDir);
    const resolvedFile = path.resolve(this.baseDir, 'registered-users.json');
    const resolvedMembersMirror = path.resolve(this.baseDir, 'members-directory.json');
    const resolvedAccessMirror = path.resolve(this.baseDir, 'member-access-config.json');
    if (
      !resolvedFile.startsWith(this.baseDir + path.sep) ||
      !resolvedMembersMirror.startsWith(this.baseDir + path.sep) ||
      !resolvedAccessMirror.startsWith(this.baseDir + path.sep)
    ) {
      throw new Error('Invalid user access storage path.');
    }
    this.filePath = resolvedFile;
    this.membersMirrorPath = resolvedMembersMirror;
    this.accessConfigMirrorPath = resolvedAccessMirror;

    const envSecret = (
      options.signingSecretOverride ??
      process.env.USER_SESSION_SECRET ??
      process.env.ADMIN_SESSION_SECRET ??
      ''
    ).trim();
    this.signingKey =
      envSecret.length >= 16
        ? crypto.createHash('sha256').update(envSecret, 'utf8').digest()
        : crypto.randomBytes(32);

    this.sessionTtlMs = options.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;
    this.membersLoader = options.membersLoader;
    this.accessConfigLoader = options.accessConfigLoader;
  }

  private readUsers(): StoredRegisteredUser[] {
    try {
      if (!fs.existsSync(this.filePath)) return [];
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (u): u is StoredRegisteredUser =>
          Boolean(u) && typeof u === 'object' && typeof u.id === 'string' && typeof u.fullName === 'string'
      );
    } catch {
      return [];
    }
  }

  private writeUsers(users: StoredRegisteredUser[]): void {
    fs.mkdirSync(this.baseDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.filePath, JSON.stringify(users, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
  }

  private pruneExpired(now: number): void {
    for (const [jti, exp] of this.revokedJtis.entries()) {
      if (exp <= now) {
        this.revokedJtis.delete(jti);
      }
    }
    for (const [key, entry] of this.requestRateMap.entries()) {
      if (entry.resetAt <= now) {
        this.requestRateMap.delete(key);
      }
    }
  }

  public findUserByContact(phoneE164: string | null, email: string | null): StoredRegisteredUser | null {
    const users = this.readUsers();
    for (const u of users) {
      if (phoneE164 && u.phoneE164 && u.phoneE164 === phoneE164) return u;
      if (email && u.email && u.email === email) return u;
    }
    return null;
  }

  public findUserById(id: string): StoredRegisteredUser | null {
    return this.readUsers().find((u) => u.id === id) ?? null;
  }

  public listUsersForAdmin(): VerifiedUserProfile[] {
    return this.readUsers()
      .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt))
      .map((u) => toPublicProfile(u));
  }

  public issueSessionToken(user: StoredRegisteredUser): { token: string; expiresAt: string } {
    const now = Date.now();
    const exp = now + this.sessionTtlMs;
    const payload: UserSessionTokenPayload = {
      sub: 'gp-member',
      uid: user.id,
      name: user.fullName,
      iat: now,
      exp,
      jti: crypto.randomBytes(16).toString('hex'),
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto
      .createHmac('sha256', this.signingKey)
      .update(encodedPayload, 'utf8')
      .digest('base64url');
    return {
      token: `${encodedPayload}.${signature}`,
      expiresAt: new Date(exp).toISOString(),
    };
  }

  public verifySessionToken(
    token: string | null | undefined
  ): { valid: true; user: VerifiedUserProfile; jti: string; exp: number } | { valid: false } {
    if (!token || typeof token !== 'string') return { valid: false };
    const parts = token.trim().split('.');
    if (parts.length !== 2) return { valid: false };
    const [encodedPayload, receivedSig] = parts;
    if (!encodedPayload || !receivedSig) return { valid: false };

    const expectedSig = crypto
      .createHmac('sha256', this.signingKey)
      .update(encodedPayload, 'utf8')
      .digest('base64url');

    const a = Buffer.from(receivedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false };
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8')
      ) as Partial<UserSessionTokenPayload>;
      const now = Date.now();
      if (
        parsed.sub !== 'gp-member' ||
        typeof parsed.uid !== 'string' ||
        typeof parsed.exp !== 'number' ||
        typeof parsed.jti !== 'string' ||
        parsed.exp <= now
      ) {
        return { valid: false };
      }
      this.pruneExpired(now);
      if (this.revokedJtis.has(parsed.jti)) {
        return { valid: false };
      }
      const user = this.findUserById(parsed.uid);
      if (!user) return { valid: false };
      return {
        valid: true,
        user: toPublicProfile(user),
        jti: parsed.jti,
        exp: parsed.exp,
      };
    } catch {
      return { valid: false };
    }
  }

  public async resolveVerifiedSessionWithAccess(
    token: string | null | undefined
  ): Promise<{ valid: true; user: VerifiedUserProfile; jti: string; exp: number } | { valid: false }> {
    const check = this.verifySessionToken(token);
    if (!check.valid) return { valid: false };
    const stored = this.findUserById(check.user.id);
    if (!stored) return { valid: false };
    const accessConfig = await this.loadAuthoritativeAccessConfig();
    return {
      valid: true,
      user: toPublicProfile(stored, accessConfig),
      jti: check.jti,
      exp: check.exp,
    };
  }

  public revokeSessionToken(token: string | null | undefined): void {
    const check = this.verifySessionToken(token);
    if (!check.valid) return;
    this.revokedJtis.set(check.jti, check.exp);
  }

  private readLocalMembersMirror(): GroupCouple[] {
    try {
      if (!fs.existsSync(this.membersMirrorPath)) return [];
      const raw = fs.readFileSync(this.membersMirrorPath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as GroupCouple[]) : [];
    } catch {
      return [];
    }
  }

  public saveMembersMirror(rawCouples: unknown): boolean {
    if (!Array.isArray(rawCouples)) return false;
    const sanitized: GroupCouple[] = [];
    for (const item of rawCouples.slice(0, 500)) {
      if (!item || typeof item !== 'object') continue;
      const c = item as Partial<GroupCouple>;
      if (typeof c.id !== 'string' || !c.id.trim()) continue;
      sanitized.push({
        id: c.id.trim().slice(0, 80),
        registrationCode:
          typeof c.registrationCode === 'string' ? c.registrationCode.trim().slice(0, 20) : undefined,
        names: typeof c.names === 'string' ? c.names.trim().slice(0, 160) : '',
        phone: typeof c.phone === 'string' ? c.phone.trim().slice(0, 40) : undefined,
        spouse1:
          c.spouse1 && typeof c.spouse1 === 'object'
            ? {
                registrationCode:
                  typeof c.spouse1.registrationCode === 'string'
                    ? c.spouse1.registrationCode.trim().slice(0, 20)
                    : undefined,
                name: typeof c.spouse1.name === 'string' ? c.spouse1.name.trim().slice(0, 120) : '',
                phone:
                  typeof c.spouse1.phone === 'string'
                    ? c.spouse1.phone.trim().slice(0, 40)
                    : undefined,
              }
            : undefined,
        spouse2:
          c.spouse2 && typeof c.spouse2 === 'object'
            ? {
                registrationCode:
                  typeof c.spouse2.registrationCode === 'string'
                    ? c.spouse2.registrationCode.trim().slice(0, 20)
                    : undefined,
                name: typeof c.spouse2.name === 'string' ? c.spouse2.name.trim().slice(0, 120) : '',
                phone:
                  typeof c.spouse2.phone === 'string'
                    ? c.spouse2.phone.trim().slice(0, 40)
                    : undefined,
              }
            : undefined,
        active: c.active !== false,
        groupStatus: c.groupStatus,
      });
    }
    fs.mkdirSync(this.baseDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.membersMirrorPath, JSON.stringify(sanitized, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    return true;
  }

  private async fetchMembersFromSupabase(): Promise<GroupCouple[] | null> {
    const pub = resolveSupabasePublicEnv(process.env);
    if (!pub.valid) return null;
    const secretKey = (process.env.SUPABASE_SECRET_KEY ?? '').trim();
    const apiKey = secretKey || pub.anonKey;
    const endpoint = `${pub.url}/rest/v1/gp_workspace_documents?workspace_id=eq.${encodeURIComponent(
      pub.workspaceId
    )}&doc_key=eq.couples&select=payload&limit=1`;

    try {
      const resp = await fetch(endpoint, {
        method: 'GET',
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
      });
      if (!resp.ok) return null;
      const rows = (await resp.json()) as Array<{ payload?: unknown }>;
      if (!Array.isArray(rows) || rows.length === 0) return [];
      const payload = rows[0]?.payload;
      return Array.isArray(payload) ? (payload as GroupCouple[]) : [];
    } catch {
      return null;
    }
  }

  private readLocalAccessConfigMirror(): MemberAccessConfig | null {
    try {
      if (!fs.existsSync(this.accessConfigMirrorPath)) return null;
      const raw = fs.readFileSync(this.accessConfigMirrorPath, 'utf8');
      const parsed = JSON.parse(raw);
      return normalizeMemberAccessConfig(parsed);
    } catch {
      return null;
    }
  }

  public saveAccessConfigMirror(rawConfig: unknown): MemberAccessConfig {
    const normalized = normalizeMemberAccessConfig(rawConfig);
    fs.mkdirSync(this.baseDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.accessConfigMirrorPath, JSON.stringify(normalized, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    return normalized;
  }

  private async fetchAccessConfigFromSupabase(): Promise<MemberAccessConfig | null> {
    const pub = resolveSupabasePublicEnv(process.env);
    if (!pub.valid) return null;
    const secretKey = (process.env.SUPABASE_SECRET_KEY ?? '').trim();
    const apiKey = secretKey || pub.anonKey;
    const endpoint = `${pub.url}/rest/v1/gp_workspace_documents?workspace_id=eq.${encodeURIComponent(
      pub.workspaceId
    )}&doc_key=eq.settings&select=payload&limit=1`;

    try {
      const resp = await fetch(endpoint, {
        method: 'GET',
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
      });
      if (!resp.ok) return null;
      const rows = (await resp.json()) as Array<{ payload?: { memberAccessConfig?: unknown } }>;
      if (!Array.isArray(rows) || rows.length === 0) return null;
      const rawConfig = rows[0]?.payload?.memberAccessConfig;
      if (!rawConfig || typeof rawConfig !== 'object') return null;
      return normalizeMemberAccessConfig(rawConfig);
    } catch {
      return null;
    }
  }

  public async loadAuthoritativeAccessConfig(): Promise<MemberAccessConfig> {
    if (this.accessConfigLoader) {
      const loaded = await this.accessConfigLoader();
      return loaded ? normalizeMemberAccessConfig(loaded) : createDefaultMemberAccessConfig();
    }
    const fromSupabase = await this.fetchAccessConfigFromSupabase();
    if (fromSupabase) {
      return fromSupabase;
    }
    const localMirror = this.readLocalAccessConfigMirror();
    if (localMirror) {
      return localMirror;
    }
    return createDefaultMemberAccessConfig();
  }

  private async loadAuthoritativeMembers(): Promise<GroupCouple[] | null> {
    if (this.membersLoader) {
      return this.membersLoader();
    }
    const fromSupabase = await this.fetchMembersFromSupabase();
    if (fromSupabase !== null && fromSupabase.length > 0) {
      return fromSupabase;
    }
    const localMirror = this.readLocalMembersMirror();
    if (localMirror.length > 0) {
      return localMirror;
    }
    return fromSupabase;
  }

  private checkMemberLoginRate(key: string, now: number): { allowed: boolean; retryAfterSec?: number } {
    const entry = this.requestRateMap.get(key);
    if (!entry || entry.resetAt <= now) {
      this.requestRateMap.set(key, { count: 1, resetAt: now + DEFAULT_RATE_WINDOW_MS });
      return { allowed: true };
    }
    if (entry.count >= DEFAULT_MAX_MEMBER_LOGIN_ATTEMPTS) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    }
    entry.count += 1;
    return { allowed: true };
  }

  /**
   * Automatic phone-only member login validated strictly against Cadastro de Membros (couples).
   */
  public async loginByMemberPhone(
    rawPayload: unknown,
    clientKey = 'local'
  ): Promise<{ statusCode: number; body: MemberPhoneLoginResponse }> {
    const now = Date.now();
    this.pruneExpired(now);

    if (!rawPayload || typeof rawPayload !== 'object') {
      return {
        statusCode: 400,
        body: { ok: false, error: 'Informe seu número de telefone com DDD (modelo: 00999990000).' },
      };
    }

    const raw = rawPayload as { phone?: unknown };
    const validated = validateMemberLoginPhone(raw.phone);
    if (!validated.ok) {
      return {
        statusCode: 400,
        body: { ok: false, error: validated.error },
      };
    }

    const rateCheck = this.checkMemberLoginRate(`member-login:${clientKey}`, now);
    if (!rateCheck.allowed) {
      return {
        statusCode: 429,
        body: {
          ok: false,
          error: `Muitas tentativas de acesso. Aguarde ${rateCheck.retryAfterSec}s e tente novamente.`,
        },
      };
    }

    const members = await this.loadAuthoritativeMembers();
    if (members === null) {
      return {
        statusCode: 503,
        body: {
          ok: false,
          error:
            'Não foi possível consultar o cadastro de membros no momento. Tente novamente em instantes.',
        },
      };
    }

    const matched = findMemberByPhone(members, validated.digits);
    if (!matched) {
      return {
        statusCode: 404,
        body: {
          ok: false,
          error:
            'Telefone não encontrado no cadastro de membros. Verifique o número com DDD (modelo: 00999990000) ou fale com a liderança.',
        },
      };
    }

    const nowIso = new Date(now).toISOString();
    const memberKey = makeMemberAccessKey(matched.matchedField, matched.coupleId);
    const users = this.readUsers();
    let user = users.find((u) => u.phoneE164 === matched.phoneE164);

    if (user) {
      user.fullName = matched.memberName;
      user.coupleNames = matched.coupleNames;
      user.memberCoupleId = matched.coupleId;
      user.memberKey = memberKey;
      user.preferredChannel = 'member_phone';
      user.verifiedAt = nowIso;
      user.updatedAt = nowIso;
    } else {
      user = {
        id: `usr_mbr_${crypto.randomBytes(10).toString('hex')}`,
        fullName: matched.memberName,
        coupleNames: matched.coupleNames,
        memberCoupleId: matched.coupleId,
        memberKey,
        phoneE164: matched.phoneE164,
        email: null,
        preferredChannel: 'member_phone',
        verifiedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      users.push(user);
    }

    this.writeUsers(users);
    const accessConfig = await this.loadAuthoritativeAccessConfig();
    const session = this.issueSessionToken(user);

    return {
      statusCode: 200,
      body: {
        ok: true,
        token: session.token,
        expiresAt: session.expiresAt,
        user: toPublicProfile(user, accessConfig),
      },
    };
  }
}
