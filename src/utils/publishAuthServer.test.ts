import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  PublishAuthStore,
  hashSecretWithSalt,
  timingSafeStringMatch,
  validatePasswordStrength,
  verifySecretAgainstHash,
} from './publishAuthServer';

describe('publishAuthServer', () => {
  let tempDir: string;
  let savedEnvPassword: string | undefined;

  beforeEach(() => {
    savedEnvPassword = process.env.GUIDE_PUBLISH_PASSWORD;
    delete process.env.GUIDE_PUBLISH_PASSWORD;
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-publish-auth-test-'));
  });

  afterEach(() => {
    if (savedEnvPassword === undefined) {
      delete process.env.GUIDE_PUBLISH_PASSWORD;
    } else {
      process.env.GUIDE_PUBLISH_PASSWORD = savedEnvPassword;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('hashes and verifies secrets with random salt and constant-time comparison', () => {
    const first = hashSecretWithSalt('Alianca#2027');
    const second = hashSecretWithSalt('Alianca#2027');
    assert.notEqual(first.salt, second.salt);
    assert.notEqual(first.hash, second.hash);
    assert.equal(verifySecretAgainstHash('Alianca#2027', first.salt, first.hash), true);
    assert.equal(verifySecretAgainstHash('Alianca#2028', first.salt, first.hash), false);
    assert.equal(timingSafeStringMatch('abc', 'abc'), true);
    assert.equal(timingSafeStringMatch('abc', 'abd'), false);
    assert.ok(validatePasswordStrength('12345'));
    assert.equal(validatePasswordStrength('123456'), null);
  });

  it('starts unconfigured, sets up initial password once, rejects duplicate setup, and verifies', () => {
    const store = new PublishAuthStore(tempDir);
    assert.equal(store.getStatus().configured, false);
    assert.equal(store.getStatus().source, 'unconfigured');

    // Verify before setup returns 412
    const preVerify = store.verifyPassword('Qualquer123', 'ip-1');
    assert.equal(preVerify.ok, false);
    if (!preVerify.ok) assert.equal(preVerify.statusCode, 412);

    // Setup weak password fails with 400
    const weak = store.setupInitialPassword({ password: '123' });
    assert.equal(weak.ok, false);
    if (!weak.ok) assert.equal(weak.statusCode, 400);

    // Valid first-run setup
    const setup = store.setupInitialPassword({
      password: 'GuiaSegura#2027',
      recoveryPhrase: 'Salmo 23 o Senhor e meu pastor',
      updatedBy: 'Guilherme',
    });
    assert.equal(setup.ok, true);
    assert.equal(store.getStatus().configured, true);
    assert.equal(store.getStatus().source, 'server_hash');
    assert.equal(store.getStatus().hasRecoveryConfigured, true);

    // Duplicate setup rejected with 409
    const dup = store.setupInitialPassword({ password: 'OutraSenha#2027' });
    assert.equal(dup.ok, false);
    if (!dup.ok) assert.equal(dup.statusCode, 409);

    // Wrong password rejected with 401
    const wrong = store.verifyPassword('SenhaErrada999', 'ip-1');
    assert.equal(wrong.ok, false);
    if (!wrong.ok) assert.equal(wrong.statusCode, 401);

    // Correct password succeeds
    const valid = store.verifyPassword('GuiaSegura#2027', 'ip-1');
    assert.equal(valid.ok, true);
  });

  it('enforces per-IP rate limiting after 10 consecutive failed attempts', () => {
    const store = new PublishAuthStore(tempDir);
    store.setupInitialPassword({ password: 'SenhaForte#2027' });

    for (let i = 0; i < 10; i++) {
      const res = store.verifyPassword('Errada#000', 'ip-brute');
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.statusCode, 401);
    }

    const blocked = store.verifyPassword('SenhaForte#2027', 'ip-brute');
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.statusCode, 429);

    // Separate client IP is not blocked
    const otherClient = store.verifyPassword('SenhaForte#2027', 'ip-clean');
    assert.equal(otherClient.ok, true);
  });

  it('supports changing password via current password and via recovery phrase', () => {
    const store = new PublishAuthStore(tempDir);
    store.setupInitialPassword({
      password: 'PrimeiraSenha#1',
      recoveryPhrase: 'Palavra Chave Alianca',
    });

    const badChange = store.changePassword({
      currentPassword: 'Errada',
      newPassword: 'SegundaSenha#2',
    });
    assert.equal(badChange.ok, false);

    const okChange = store.changePassword({
      currentPassword: 'PrimeiraSenha#1',
      newPassword: 'SegundaSenha#2',
    });
    assert.equal(okChange.ok, true);
    assert.equal(store.verifyPassword('PrimeiraSenha#1').ok, false);
    assert.equal(store.verifyPassword('SegundaSenha#2').ok, true);

    // Recovery phrase (case-insensitive)
    const okRecovery = store.changePassword({
      recoveryPhrase: 'palavra chave alianca',
      newPassword: 'TerceiraSenha#3',
    });
    assert.equal(okRecovery.ok, true);
    assert.equal(store.verifyPassword('TerceiraSenha#3').ok, true);
  });

  it('honors GUIDE_PUBLISH_PASSWORD environment variable override', () => {
    process.env.GUIDE_PUBLISH_PASSWORD = 'EnvSecretPassword#2027';
    const store = new PublishAuthStore(tempDir);

    const status = store.getStatus();
    assert.equal(status.configured, true);
    assert.equal(status.source, 'env');

    assert.equal(store.verifyPassword('EnvSecretPassword#2027', 'ip-env').ok, true);
    assert.equal(store.verifyPassword('WrongEnvPassword', 'ip-env').ok, false);
  });
});
