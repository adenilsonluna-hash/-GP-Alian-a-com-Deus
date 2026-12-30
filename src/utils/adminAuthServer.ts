import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  hashSecretWithSalt,
  timingSafeStringMatch,
  verifySecretAgainstHash,
} from './publishAuthServer.ts';

export interface AdminAuthRecord {
  version: 1;
  passwordSalt: string;
  passwordHash: string;
  updatedAt: string;
}

export interface AdminAuthStatus {
  configured: boolean;
  source: 'env' | 'server_hash' | 'unconfigured';
  updatedAt?: string;
}

interface AdminTokenPayload {
  sub: 'gp-admin';
  iat: number;
  exp: number;
  jti: string;
}

const MIN_ADMIN_PASSWORD_LEN = 6;
const MAX_ADMIN_PASSWORD_LEN = 128;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_FAILED_ATTEMPTS = 10;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export function validateAdminPasswordStrength(password: string): string | null {
  const trimmed = password.trim();
  if (trimmed.length < MIN_ADMIN_PASSWORD_LEN) {
    return `A senha de administrador deve ter pelo menos ${MIN_ADMIN_PASSWORD_LEN} caracteres.`;
  }
  if (trimmed.length > MAX_ADMIN_PASSWORD_LEN) {
    return `A senha de administrador deve ter no máximo ${MAX_ADMIN_PASSWORD_LEN} caracteres.`;
  }
  return null;
}

/**
 * Server-side administrator credential & HMAC Bearer session store.
 * - Prefers process.env.ADMIN_ACCESS_PASSWORD when configured.
 * - Otherwise supports a one-time first-run setup/claim flow stored as an scrypt hash on the server.
 * - Issues short-lived signed Bearer tokens verified strictly on the server (never stored in browser storage).
 */
export class AdminAuthStore {
  private readonly baseDir: string;
  private readonly filePath: string;
  private readonly signingKey: Buffer;
  private readonly attempts = new Map<string, { count: number; resetAt: number }>();
  private readonly revokedJtis = new Map<string, number>();

  constructor(baseDir: string, signingSecretOverride?: string) {
    this.baseDir = path.resolve(baseDir);
    const resolvedFile = path.resolve(this.baseDir, 'guide-admin-auth.json');
    if (!resolvedFile.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid admin auth storage path.');
    }
    this.filePath = resolvedFile;

    const envSecret = (signingSecretOverride ?? process.env.ADMIN_SESSION_SECRET ?? '').trim();
    this.signingKey =
      envSecret.length >= 16
        ? crypto.createHash('sha256').update(envSecret, 'utf8').digest()
        : crypto.randomBytes(32);
  }

  private getEnvPassword(): string {
    return (process.env.ADMIN_ACCESS_PASSWORD ?? '').trim();
  }

  private readRecord(): AdminAuthRecord | null {
    try {
      if (!fs.existsSync(this.filePath)) return null;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AdminAuthRecord>;
      if (
        parsed &&
        typeof parsed.passwordSalt === 'string' &&
        typeof parsed.passwordHash === 'string' &&
        parsed.passwordSalt.length >= 16 &&
        parsed.passwordHash.length >= 64
      ) {
        return {
          version: 1,
          passwordSalt: parsed.passwordSalt,
          passwordHash: parsed.passwordHash,
          updatedAt:
            typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private writeRecord(record: AdminAuthRecord): void {
    fs.mkdirSync(this.baseDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.filePath, JSON.stringify(record, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
  }

  private checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const entry = this.attempts.get(clientKey);
    if (!entry || entry.resetAt <= now) {
      return { allowed: true };
    }
    if (entry.count >= MAX_FAILED_ATTEMPTS) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    }
    return { allowed: true };
  }

  private recordFailedAttempt(clientKey: string): void {
    const now = Date.now();
    const entry = this.attempts.get(clientKey);
    if (!entry || entry.resetAt <= now) {
      this.attempts.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    } else {
      entry.count += 1;
    }
  }

  private clearFailedAttempts(clientKey: string): void {
    this.attempts.delete(clientKey);
  }

  private pruneRevokedTokens(now: number): void {
    for (const [jti, exp] of this.revokedJtis.entries()) {
      if (exp <= now) {
        this.revokedJtis.delete(jti);
      }
    }
  }

  public issueSessionToken(): { token: string; expiresAt: string } {
    const now = Date.now();
    const exp = now + SESSION_TTL_MS;
    const payload: AdminTokenPayload = {
      sub: 'gp-admin',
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

  public verifySessionToken(token: string | null | undefined): boolean {
    if (!token || typeof token !== 'string') return false;
    const parts = token.trim().split('.');
    if (parts.length !== 2) return false;
    const [encodedPayload, receivedSig] = parts;
    if (!encodedPayload || !receivedSig) return false;

    const expectedSig = crypto
      .createHmac('sha256', this.signingKey)
      .update(encodedPayload, 'utf8')
      .digest('base64url');

    const a = Buffer.from(receivedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return false;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8')
      ) as Partial<AdminTokenPayload>;
      const now = Date.now();
      if (
        parsed.sub !== 'gp-admin' ||
        typeof parsed.exp !== 'number' ||
        typeof parsed.jti !== 'string' ||
        parsed.exp <= now
      ) {
        return false;
      }
      this.pruneRevokedTokens(now);
      if (this.revokedJtis.has(parsed.jti)) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  public revokeSessionToken(token: string | null | undefined): void {
    if (!token || !this.verifySessionToken(token)) return;
    try {
      const encodedPayload = token.trim().split('.')[0];
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8')
      ) as Partial<AdminTokenPayload>;
      if (typeof parsed.jti === 'string' && typeof parsed.exp === 'number') {
        this.revokedJtis.set(parsed.jti, parsed.exp);
      }
    } catch {
      // Ignore malformed token
    }
  }

  public getStatus(): AdminAuthStatus {
    if (this.getEnvPassword().length > 0) {
      return { configured: true, source: 'env' };
    }
    const record = this.readRecord();
    if (record) {
      return { configured: true, source: 'server_hash', updatedAt: record.updatedAt };
    }
    return { configured: false, source: 'unconfigured' };
  }

  public setupInitialPassword(
    password: string
  ):
    | { ok: true; status: AdminAuthStatus; token: string; expiresAt: string }
    | { ok: false; statusCode: number; error: string } {
    const status = this.getStatus();
    if (status.configured) {
      return {
        ok: false,
        statusCode: 409,
        error:
          'A senha de administrador já está configurada. Faça login para acessar ou alterá-la.',
      };
    }

    const strengthError = validateAdminPasswordStrength(password);
    if (strengthError) {
      return { ok: false, statusCode: 400, error: strengthError };
    }

    const hashed = hashSecretWithSalt(password.trim());
    this.writeRecord({
      version: 1,
      passwordSalt: hashed.salt,
      passwordHash: hashed.hash,
      updatedAt: new Date().toISOString(),
    });
    const session = this.issueSessionToken();
    return {
      ok: true,
      status: this.getStatus(),
      token: session.token,
      expiresAt: session.expiresAt,
    };
  }

  public verifyPassword(
    password: string,
    clientKey = 'local'
  ):
    | { ok: true; token: string; expiresAt: string; source: 'env' | 'server_hash' }
    | { ok: false; statusCode: number; error: string } {
    const limit = this.checkRateLimit(clientKey);
    if (!limit.allowed) {
      return {
        ok: false,
        statusCode: 429,
        error: `Muitas tentativas incorretas. Aguarde ${limit.retryAfterSec}s e tente novamente.`,
      };
    }

    const clean = password.trim();
    if (!clean) {
      return { ok: false, statusCode: 400, error: 'Digite a senha de administrador.' };
    }

    const envPass = this.getEnvPassword();
    if (envPass.length > 0) {
      if (timingSafeStringMatch(clean, envPass)) {
        this.clearFailedAttempts(clientKey);
        const session = this.issueSessionToken();
        return { ok: true, ...session, source: 'env' };
      }
      this.recordFailedAttempt(clientKey);
      return { ok: false, statusCode: 401, error: 'Senha incorreta. Tente novamente.' };
    }

    const record = this.readRecord();
    if (!record) {
      return {
        ok: false,
        statusCode: 412,
        error: 'A senha de administrador ainda não foi configurada. Defina sua senha inicial.',
      };
    }

    const matches = verifySecretAgainstHash(clean, record.passwordSalt, record.passwordHash);
    if (!matches) {
      this.recordFailedAttempt(clientKey);
      return { ok: false, statusCode: 401, error: 'Senha incorreta. Tente novamente.' };
    }

    this.clearFailedAttempts(clientKey);
    const session = this.issueSessionToken();
    return { ok: true, ...session, source: 'server_hash' };
  }

  public changePassword(options: {
    currentPassword: string;
    newPassword: string;
    clientKey?: string;
  }): { ok: true; status: AdminAuthStatus } | { ok: false; statusCode: number; error: string } {
    const clientKey = options.clientKey || 'local';
    const limit = this.checkRateLimit(clientKey);
    if (!limit.allowed) {
      return {
        ok: false,
        statusCode: 429,
        error: `Muitas tentativas incorretas. Aguarde ${limit.retryAfterSec}s e tente novamente.`,
      };
    }

    if (this.getEnvPassword().length > 0) {
      return {
        ok: false,
        statusCode: 403,
        error:
          'A senha de administrador está definida pela variável segura ADMIN_ACCESS_PASSWORD no servidor. Atualize-a nas variáveis de ambiente.',
      };
    }

    const record = this.readRecord();
    if (!record) {
      return {
        ok: false,
        statusCode: 412,
        error: 'Nenhuma senha de administrador cadastrada ainda.',
      };
    }

    const strengthError = validateAdminPasswordStrength(options.newPassword);
    if (strengthError) {
      return { ok: false, statusCode: 400, error: strengthError };
    }

    const currentPass = options.currentPassword.trim();
    if (!currentPass || !verifySecretAgainstHash(currentPass, record.passwordSalt, record.passwordHash)) {
      this.recordFailedAttempt(clientKey);
      return { ok: false, statusCode: 401, error: 'A senha atual informada está incorreta.' };
    }

    this.clearFailedAttempts(clientKey);
    const nextHashed = hashSecretWithSalt(options.newPassword.trim());
    this.writeRecord({
      version: 1,
      passwordSalt: nextHashed.salt,
      passwordHash: nextHashed.hash,
      updatedAt: new Date().toISOString(),
    });
    return { ok: true, status: this.getStatus() };
  }
}
