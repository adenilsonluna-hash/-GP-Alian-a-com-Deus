import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface PublishAuthRecord {
  version: 1;
  passwordSalt: string;
  passwordHash: string;
  recoverySalt?: string;
  recoveryHash?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface PublishAuthStatus {
  configured: boolean;
  source: 'env' | 'server_hash' | 'unconfigured';
  updatedAt?: string;
  hasRecoveryConfigured: boolean;
}

const SCRYPT_KEYLEN = 64;
const MIN_PASSWORD_LEN = 6;
const MAX_PASSWORD_LEN = 128;

export function hashSecretWithSalt(secret: string, saltHex?: string): {
  salt: string;
  hash: string;
} {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, SCRYPT_KEYLEN).toString('hex');
  return { salt, hash: derived };
}

export function verifySecretAgainstHash(secret: string, saltHex: string, expectedHashHex: string): boolean {
  if (!secret || !saltHex || !expectedHashHex) return false;
  try {
    const derived = crypto.scryptSync(secret, saltHex, SCRYPT_KEYLEN);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeStringMatch(input: string, expected: string): boolean {
  const inputDigest = crypto.createHash('sha256').update(input, 'utf8').digest();
  const expectedDigest = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

export function validatePasswordStrength(password: string): string | null {
  const trimmed = password.trim();
  if (trimmed.length < MIN_PASSWORD_LEN) {
    return `A senha de publicação deve ter pelo menos ${MIN_PASSWORD_LEN} caracteres.`;
  }
  if (trimmed.length > MAX_PASSWORD_LEN) {
    return `A senha de publicação deve ter no máximo ${MAX_PASSWORD_LEN} caracteres.`;
  }
  return null;
}

export class PublishAuthStore {
  private readonly baseDir: string;
  private readonly filePath: string;
  private readonly attempts = new Map<string, { count: number; resetAt: number }>();

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
    const resolvedFile = path.resolve(this.baseDir, 'guide-publish-auth.json');
    if (!resolvedFile.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid publish auth storage path.');
    }
    this.filePath = resolvedFile;
  }

  private getEnvPassword(): string {
    return (process.env.GUIDE_PUBLISH_PASSWORD ?? '').trim();
  }

  private readRecord(): PublishAuthRecord | null {
    try {
      if (!fs.existsSync(this.filePath)) return null;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PublishAuthRecord>;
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
          recoverySalt: typeof parsed.recoverySalt === 'string' ? parsed.recoverySalt : undefined,
          recoveryHash: typeof parsed.recoveryHash === 'string' ? parsed.recoveryHash : undefined,
          updatedAt:
            typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
          updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : undefined,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private writeRecord(record: PublishAuthRecord): void {
    fs.mkdirSync(this.baseDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.filePath, JSON.stringify(record, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
  }

  public checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const entry = this.attempts.get(clientKey);
    if (!entry || entry.resetAt <= now) {
      return { allowed: true };
    }
    if (entry.count >= 10) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    }
    return { allowed: true };
  }

  public recordFailedAttempt(clientKey: string): void {
    const now = Date.now();
    const windowMs = 5 * 60 * 1000;
    const entry = this.attempts.get(clientKey);
    if (!entry || entry.resetAt <= now) {
      this.attempts.set(clientKey, { count: 1, resetAt: now + windowMs });
    } else {
      entry.count += 1;
    }
  }

  public clearFailedAttempts(clientKey: string): void {
    this.attempts.delete(clientKey);
  }

  public getStatus(): PublishAuthStatus {
    const envPass = this.getEnvPassword();
    if (envPass.length > 0) {
      return {
        configured: true,
        source: 'env',
        hasRecoveryConfigured: false,
      };
    }
    const record = this.readRecord();
    if (record) {
      return {
        configured: true,
        source: 'server_hash',
        updatedAt: record.updatedAt,
        hasRecoveryConfigured: Boolean(record.recoveryHash && record.recoverySalt),
      };
    }
    return {
      configured: false,
      source: 'unconfigured',
      hasRecoveryConfigured: false,
    };
  }

  public setupInitialPassword(options: {
    password: string;
    recoveryPhrase?: string;
    updatedBy?: string;
  }): { ok: true; status: PublishAuthStatus } | { ok: false; statusCode: number; error: string } {
    const status = this.getStatus();
    if (status.configured) {
      return {
        ok: false,
        statusCode: 409,
        error:
          'A senha exclusiva de publicação já está configurada. Utilize a opção de alteração com a senha atual ou frase de recuperação.',
      };
    }

    const strengthError = validatePasswordStrength(options.password);
    if (strengthError) {
      return { ok: false, statusCode: 400, error: strengthError };
    }

    const hashed = hashSecretWithSalt(options.password.trim());
    const cleanRecovery = (options.recoveryPhrase ?? '').trim();
    const recoveryHashed =
      cleanRecovery.length >= 6 ? hashSecretWithSalt(cleanRecovery.toLowerCase()) : null;

    const record: PublishAuthRecord = {
      version: 1,
      passwordSalt: hashed.salt,
      passwordHash: hashed.hash,
      ...(recoveryHashed
        ? { recoverySalt: recoveryHashed.salt, recoveryHash: recoveryHashed.hash }
        : {}),
      updatedAt: new Date().toISOString(),
      updatedBy: options.updatedBy?.trim().slice(0, 80) || 'Guia do Grupo',
    };
    this.writeRecord(record);
    return { ok: true, status: this.getStatus() };
  }

  public verifyPassword(
    password: string,
    clientKey = 'local'
  ):
    | { ok: true; verifiedAt: string; source: 'env' | 'server_hash' }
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
      return {
        ok: false,
        statusCode: 400,
        error: 'Informe a senha de publicação do Guia.',
      };
    }

    const envPass = this.getEnvPassword();
    if (envPass.length > 0) {
      if (timingSafeStringMatch(clean, envPass)) {
        this.clearFailedAttempts(clientKey);
        return { ok: true, verifiedAt: new Date().toISOString(), source: 'env' };
      }
      this.recordFailedAttempt(clientKey);
      return {
        ok: false,
        statusCode: 401,
        error: 'Senha de publicação incorreta. Nenhuma alteração foi aplicada ao calendário.',
      };
    }

    const record = this.readRecord();
    if (!record) {
      return {
        ok: false,
        statusCode: 412,
        error:
          'A senha exclusiva de publicação ainda não foi cadastrada. Defina sua senha para autorizar publicações.',
      };
    }

    const matches = verifySecretAgainstHash(clean, record.passwordSalt, record.passwordHash);
    if (!matches) {
      this.recordFailedAttempt(clientKey);
      return {
        ok: false,
        statusCode: 401,
        error: 'Senha de publicação incorreta. Nenhuma alteração foi aplicada ao calendário.',
      };
    }

    this.clearFailedAttempts(clientKey);
    return { ok: true, verifiedAt: new Date().toISOString(), source: 'server_hash' };
  }

  public changePassword(options: {
    currentPassword?: string;
    recoveryPhrase?: string;
    newPassword: string;
    newRecoveryPhrase?: string;
    updatedBy?: string;
    clientKey?: string;
  }): { ok: true; status: PublishAuthStatus } | { ok: false; statusCode: number; error: string } {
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
          'A senha de publicação está definida por variável de ambiente segura no servidor (GUIDE_PUBLISH_PASSWORD). Atualize-a em Settings > Secrets.',
      };
    }

    const record = this.readRecord();
    if (!record) {
      return {
        ok: false,
        statusCode: 412,
        error: 'Nenhuma senha cadastrada ainda. Use o cadastro inicial.',
      };
    }

    const strengthError = validatePasswordStrength(options.newPassword);
    if (strengthError) {
      return { ok: false, statusCode: 400, error: strengthError };
    }

    const currentPass = (options.currentPassword ?? '').trim();
    const recoveryPhrase = (options.recoveryPhrase ?? '').trim();

    let authorized = false;
    if (currentPass) {
      authorized = verifySecretAgainstHash(currentPass, record.passwordSalt, record.passwordHash);
    } else if (recoveryPhrase && record.recoverySalt && record.recoveryHash) {
      authorized = verifySecretAgainstHash(
        recoveryPhrase.toLowerCase(),
        record.recoverySalt,
        record.recoveryHash
      );
    }

    if (!authorized) {
      this.recordFailedAttempt(clientKey);
      return {
        ok: false,
        statusCode: 401,
        error: currentPass
          ? 'A senha atual informada está incorreta.'
          : 'A frase de recuperação informada não confere ou não foi configurada.',
      };
    }

    this.clearFailedAttempts(clientKey);
    const nextHashed = hashSecretWithSalt(options.newPassword.trim());
    const cleanNewRecovery = (options.newRecoveryPhrase ?? '').trim();
    const nextRecovery =
      cleanNewRecovery.length >= 6
        ? hashSecretWithSalt(cleanNewRecovery.toLowerCase())
        : record.recoverySalt && record.recoveryHash
          ? { salt: record.recoverySalt, hash: record.recoveryHash }
          : null;

    this.writeRecord({
      version: 1,
      passwordSalt: nextHashed.salt,
      passwordHash: nextHashed.hash,
      ...(nextRecovery ? { recoverySalt: nextRecovery.salt, recoveryHash: nextRecovery.hash } : {}),
      updatedAt: new Date().toISOString(),
      updatedBy: options.updatedBy?.trim().slice(0, 80) || 'Guia do Grupo',
    });

    return { ok: true, status: this.getStatus() };
  }
}
