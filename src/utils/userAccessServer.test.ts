import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  formatBrazilianPhoneInput,
  maskEmailAddress,
  maskPhoneNumber,
  normalizeEmail,
  normalizePhoneE164,
  sanitizeOtpCode,
  validateFullName,
} from './userAccessValidation';
import { UserAccessStore } from './userAccessServer';

function createTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'gp-user-access-test-'));
}

test('phone and email validation, normalization, formatting, and masking work cleanly', () => {
  assert.equal(formatBrazilianPhoneInput('11987654321'), '(11) 98765-4321');
  assert.equal(formatBrazilianPhoneInput('1134567890'), '(11) 3456-7890');

  const brMobile = normalizePhoneE164('(11) 98765-4321');
  assert.equal(brMobile.ok, true);
  if (brMobile.ok) {
    assert.equal(brMobile.value, '+5511987654321');
    assert.equal(maskPhoneNumber(brMobile.value), '(11) 9****-4321');
  }

  const invalidPhone = normalizePhoneE164('1234');
  assert.equal(invalidPhone.ok, false);

  const validEmail = normalizeEmail('  Ana.Souza@Exemplo.COM  ');
  assert.equal(validEmail.ok, true);
  if (validEmail.ok) {
    assert.equal(validEmail.value, 'ana.souza@exemplo.com');
    assert.equal(maskEmailAddress(validEmail.value), 'an***@exemplo.com');
  }

  assert.equal(normalizeEmail('invalido').ok, false);
  assert.equal(validateFullName('Ab').ok, false);
  assert.equal(validateFullName('Lucas e Ana Souza').ok, true);
  assert.equal(sanitizeOtpCode('12a-34 5678'), '123456');
});

test('member phone login issues signed session token, verifies cleanly, and revokes on logout', async () => {
  const dir = createTempDir();

  try {
    const store = new UserAccessStore({
      baseDir: dir,
      signingSecretOverride: 'test-signing-secret-123456',
      membersLoader: async () => [
        {
          id: 'cpl_1',
          names: 'Lucas & Ana Souza',
          active: true,
          spouse1: { name: 'Lucas Souza', phone: '(11) 98765-4321' },
          spouse2: { name: 'Ana Souza', phone: '(11) 91234-5678' },
        },
      ],
    });

    const notFound = await store.loginByMemberPhone({ phone: '11999991111' }, '10.0.0.1');
    assert.equal(notFound.statusCode, 404);
    assert.equal(notFound.body.ok, false);

    const okRes = await store.loginByMemberPhone({ phone: '11987654321' }, '10.0.0.1');
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.ok, true);
    assert.ok(okRes.body.token);
    assert.equal(okRes.body.user?.fullName, 'Lucas Souza');
    assert.equal(okRes.body.user?.preferredChannel, 'member_phone');
    assert.equal(okRes.body.user?.phoneMasked, '(11) 9****-4321');

    const verified = store.verifySessionToken(okRes.body.token);
    assert.equal(verified.valid, true);
    if (verified.valid) {
      assert.equal(verified.user.fullName, 'Lucas Souza');
    }

    store.revokeSessionToken(okRes.body.token);
    assert.equal(store.verifySessionToken(okRes.body.token).valid, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
