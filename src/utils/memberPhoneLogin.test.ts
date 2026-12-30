import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { GroupCouple } from '../types/calendar';
import {
  findMemberByPhone,
  normalizeBrazilianPhoneDigits,
  sanitizePhoneLoginInput,
  validateMemberLoginPhone,
} from './memberPhoneLogin';
import { UserAccessStore } from './userAccessServer';

const SAMPLE_MEMBERS: GroupCouple[] = [
  {
    id: 'cpl-inactive',
    names: 'Antigo Cadastro',
    phone: '(68) 90000-1234',
    active: false,
    groupStatus: 'afastado',
  },
  {
    id: 'cpl-1',
    registrationCode: '001',
    names: 'Carlos e Maria',
    phone: '(68) 90000-1234',
    spouse1: {
      registrationCode: '001',
      name: 'Carlos Silva',
      phone: '68900001234',
    },
    spouse2: {
      registrationCode: '002',
      name: 'Maria Silva',
      phone: '+55 (68) 90000-5678',
    },
    active: true,
    groupStatus: 'ativo',
  },
  {
    id: 'cpl-2',
    registrationCode: '003',
    names: 'Marcos e Débora',
    phone: '68 3224-1020',
    active: true,
  },
];

test('normalizeBrazilianPhoneDigits and sanitizePhoneLoginInput normalize formats into DDD+number', () => {
  assert.equal(normalizeBrazilianPhoneDigits('68900001234'), '68900001234');
  assert.equal(normalizeBrazilianPhoneDigits('(68) 90000-1234'), '68900001234');
  assert.equal(normalizeBrazilianPhoneDigits('+55 68 90000-1234'), '68900001234');
  assert.equal(normalizeBrazilianPhoneDigits('068900001234'), '68900001234');
  assert.equal(normalizeBrazilianPhoneDigits('(68) 3224-1020'), '6832241020');

  assert.equal(sanitizePhoneLoginInput('68900001234'), '68900001234');
  assert.equal(sanitizePhoneLoginInput('(68) 90000-1234'), '68900001234');
  assert.equal(sanitizePhoneLoginInput('+55 68 90000-1234'), '68900001234');
});

test('validateMemberLoginPhone validates Brazilian DDD + 10/11 digit numbers and rejects fictional model 00999990000', () => {
  const validMobile = validateMemberLoginPhone('68900001234');
  assert.equal(validMobile.ok, true);
  if (validMobile.ok) {
    assert.equal(validMobile.digits, '68900001234');
    assert.equal(validMobile.e164, '+5568900001234');
  }

  const validLandline = validateMemberLoginPhone('6832241020');
  assert.equal(validLandline.ok, true);

  assert.equal(validateMemberLoginPhone('').ok, false);
  assert.equal(validateMemberLoginPhone('6890000').ok, false);
  assert.equal(validateMemberLoginPhone('00999990000').ok, false);
});

test('findMemberByPhone matches spouse1, spouse2, and couple phone and prioritizes active members', () => {
  const matchSpouse1 = findMemberByPhone(SAMPLE_MEMBERS, '68900001234');
  assert.ok(matchSpouse1);
  assert.equal(matchSpouse1.coupleId, 'cpl-1');
  assert.equal(matchSpouse1.memberName, 'Carlos Silva');
  assert.equal(matchSpouse1.matchedField, 'spouse1');

  const matchSpouse2 = findMemberByPhone(SAMPLE_MEMBERS, '68900005678');
  assert.ok(matchSpouse2);
  assert.equal(matchSpouse2.coupleId, 'cpl-1');
  assert.equal(matchSpouse2.memberName, 'Maria Silva');
  assert.equal(matchSpouse2.matchedField, 'spouse2');

  const matchCouplePhone = findMemberByPhone(SAMPLE_MEMBERS, '6832241020');
  assert.ok(matchCouplePhone);
  assert.equal(matchCouplePhone.coupleId, 'cpl-2');
  assert.equal(matchCouplePhone.memberName, 'Marcos e Débora');
  assert.equal(matchCouplePhone.matchedField, 'couple');

  const notFound = findMemberByPhone(SAMPLE_MEMBERS, '11988887777');
  assert.equal(notFound, null);
});

test('UserAccessStore.loginByMemberPhone validates against member directory, issues session, and revokes cleanly', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-member-login-'));
  try {
    const store = new UserAccessStore({
      baseDir: tmpDir,
      signingSecretOverride: 'test-member-login-secret-key-1234567890',
      membersLoader: async () => SAMPLE_MEMBERS,
    });

    // 1. Invalid phone format (and fictional model) rejected with 400
    const badFormat = await store.loginByMemberPhone({ phone: '00999990000' }, '127.0.0.1');
    assert.equal(badFormat.statusCode, 400);
    assert.equal(badFormat.body.ok, false);

    // 2. Unregistered phone rejected with 404
    const notFound = await store.loginByMemberPhone({ phone: '11900001111' }, '127.0.0.1');
    assert.equal(notFound.statusCode, 404);
    assert.equal(notFound.body.ok, false);

    // 3. Registered member phone succeeds and issues valid HMAC session
    const success = await store.loginByMemberPhone({ phone: '68900001234' }, '127.0.0.1');
    assert.equal(success.statusCode, 200);
    assert.equal(success.body.ok, true);
    assert.ok(success.body.token);
    assert.equal(success.body.user?.fullName, 'Carlos Silva');
    assert.equal(success.body.user?.phoneMasked, '(68) 9****-1234');
    assert.equal(success.body.user?.memberCoupleId, 'cpl-1');

    // 4. Session verifies cleanly
    const check = store.verifySessionToken(success.body.token);
    assert.equal(check.valid, true);
    if (check.valid) {
      assert.equal(check.user.fullName, 'Carlos Silva');
    }

    // 5. Revocation invalidates session immediately
    store.revokeSessionToken(success.body.token);
    const afterLogout = store.verifySessionToken(success.body.token);
    assert.equal(afterLogout.valid, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
