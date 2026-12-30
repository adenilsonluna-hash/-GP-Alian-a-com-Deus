import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  buildPublicShareCalendarUrl,
  clearAdminSessionToken,
  createDefaultAdminSecurity,
  getAdminAuthHeaders,
  getAdminSessionToken,
  isExternalAdminHiddenUrl,
  isForcedPublicCalendarUrl,
  setAdminSessionToken,
} from './adminAuth';
import { AdminAuthStore } from './adminAuthServer';
import { sanitizeExternalHttpUrl, sanitizeImageSrc } from './safeUrl';

describe('adminAuth & server-side session security', () => {
  let tempDir: string;
  let prevEnvPass: string | undefined;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-admin-auth-test-'));
    prevEnvPass = process.env.ADMIN_ACCESS_PASSWORD;
    delete process.env.ADMIN_ACCESS_PASSWORD;
    clearAdminSessionToken();
  });

  afterEach(() => {
    if (prevEnvPass === undefined) delete process.env.ADMIN_ACCESS_PASSWORD;
    else process.env.ADMIN_ACCESS_PASSWORD = prevEnvPass;
    fs.rmSync(tempDir, { recursive: true, force: true });
    clearAdminSessionToken();
  });

  it('never stores a default PIN hash in client-synced admin security config', () => {
    const defaultCfg = createDefaultAdminSecurity();
    assert.equal(defaultCfg.pinHash, '');
    assert.equal(defaultCfg.isDefaultPin, false);
  });

  it('supports one-time first-run claim, scrypt verification, Bearer token validation, change, and logout revocation', () => {
    const store = new AdminAuthStore(tempDir, 'unit-test-signing-secret-1234567890');
    assert.equal(store.getStatus().configured, false);

    // Reject weak passwords (<6 chars)
    const weakRes = store.setupInitialPassword('2027');
    assert.equal(weakRes.ok, false);

    // Claim initial password once
    const setupRes = store.setupInitialPassword('Alianca#2027');
    assert.equal(setupRes.ok, true);
    if (!setupRes.ok) return;
    assert.equal(store.verifySessionToken(setupRes.token), true);

    // Second setup attempt is locked out with 409
    const secondSetup = store.setupInitialPassword('OutraSenha#99');
    assert.equal(secondSetup.ok, false);
    if (!secondSetup.ok) assert.equal(secondSetup.statusCode, 409);

    // Wrong password rejected
    const badLogin = store.verifyPassword('wrong-pass', 'ip-1');
    assert.equal(badLogin.ok, false);

    // Valid login issues a verifiable Bearer token
    const goodLogin = store.verifyPassword('Alianca#2027', 'ip-1');
    assert.equal(goodLogin.ok, true);
    if (!goodLogin.ok) return;
    assert.equal(store.verifySessionToken(goodLogin.token), true);
    assert.equal(store.verifySessionToken(`${goodLogin.token}tampered`), false);

    // Change password requires correct current password
    const badChange = store.changePassword({
      currentPassword: 'wrong',
      newPassword: 'NovaSenha#2028',
      clientKey: 'ip-1',
    });
    assert.equal(badChange.ok, false);

    const okChange = store.changePassword({
      currentPassword: 'Alianca#2027',
      newPassword: 'NovaSenha#2028',
      clientKey: 'ip-1',
    });
    assert.equal(okChange.ok, true);
    assert.equal(store.verifyPassword('Alianca#2027', 'ip-1').ok, false);
    assert.equal(store.verifyPassword('NovaSenha#2028', 'ip-1').ok, true);

    // Logout revokes token immediately
    store.revokeSessionToken(goodLogin.token);
    assert.equal(store.verifySessionToken(goodLogin.token), false);
  });

  it('prefers ADMIN_ACCESS_PASSWORD over claimed hash when configured', () => {
    const store = new AdminAuthStore(tempDir, 'unit-test-signing-secret-1234567890');
    store.setupInitialPassword('Fallback#123');
    process.env.ADMIN_ACCESS_PASSWORD = 'EnvOverride#999';

    assert.equal(store.getStatus().source, 'env');
    assert.equal(store.verifyPassword('Fallback#123', 'ip-2').ok, false);
    assert.equal(store.verifyPassword('EnvOverride#999', 'ip-2').ok, true);
  });

  it('stores Bearer session strictly in memory helpers and builds/detects public share links', () => {
    assert.equal(getAdminSessionToken(), null);
    assert.deepEqual(getAdminAuthHeaders(), {});

    setAdminSessionToken('sample.token');
    assert.equal(getAdminSessionToken(), 'sample.token');
    assert.deepEqual(getAdminAuthHeaders(), { Authorization: 'Bearer sample.token' });

    clearAdminSessionToken();
    assert.equal(getAdminSessionToken(), null);

    const shareUrl = buildPublicShareCalendarUrl('https://gp-alianca.app/', '/');
    assert.equal(shareUrl, 'https://gp-alianca.app/');
    assert.equal(isForcedPublicCalendarUrl('?modo=calendario'), true);
    assert.equal(isForcedPublicCalendarUrl('?view=public'), true);
    assert.equal(isForcedPublicCalendarUrl(''), false);

    assert.equal(isExternalAdminHiddenUrl('?externo=1', 'localhost'), true);
    assert.equal(isExternalAdminHiddenUrl('?modo=externo', 'ais-pre-demo.us-east1.run.app'), true);
    assert.equal(isExternalAdminHiddenUrl('', 'ais-pre-demo.us-east1.run.app'), false);
    assert.equal(isExternalAdminHiddenUrl('?modo=calendario', 'localhost'), false);
    assert.equal(isExternalAdminHiddenUrl('', 'localhost'), false);
  });

  it('sanitizes external links and image sources against javascript: and SVG data URIs', () => {
    assert.equal(sanitizeExternalHttpUrl('https://drive.google.com/file/d/123/view'), 'https://drive.google.com/file/d/123/view');
    assert.equal(sanitizeExternalHttpUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeExternalHttpUrl('data:text/html,<script>alert(1)</script>'), null);

    assert.equal(sanitizeImageSrc('/logo-gp.jpg'), '/logo-gp.jpg');
    assert.equal(sanitizeImageSrc('data:image/jpeg;base64,/9j/4AAQ='), 'data:image/jpeg;base64,/9j/4AAQ=');
    assert.equal(sanitizeImageSrc('data:image/svg+xml;base64,PHN2Zz4='), '/logo-gp.jpg');
    assert.equal(sanitizeImageSrc('javascript:alert(1)'), '/logo-gp.jpg');
    assert.equal(sanitizeImageSrc('//evil.example/logo.png'), '/logo-gp.jpg');
  });
});
