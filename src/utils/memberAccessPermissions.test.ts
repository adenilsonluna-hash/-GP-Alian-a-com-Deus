import test from 'node:test';
import assert from 'node:assert/strict';
import type { GroupCouple } from '../types/calendar';
import {
  ALL_ACCESS_TAB_KEYS,
  DEFAULT_MEMBER_ACCESS_TABS,
  buildMemberAccessDirectory,
  createDefaultMemberAccessConfig,
  getFallbackAllowedView,
  isViewAllowedByTabs,
  makeMemberAccessKey,
  normalizeMemberAccessConfig,
  resolveMemberAllowedTabs,
  updateMemberAccessRule,
} from './memberAccessPermissions';

const SAMPLE_COUPLES: GroupCouple[] = [
  {
    id: 'cpl-1',
    registrationCode: '001',
    names: 'Carlos e Ana',
    spouse1: { registrationCode: '001', name: 'Carlos', phone: '68999990001' },
    spouse2: { registrationCode: '002', name: 'Ana', phone: '68999990002' },
    active: true,
    groupStatus: 'ativo',
  },
  {
    id: 'cpl-2',
    registrationCode: '003',
    names: 'Marcos e Julia',
    phone: '(68) 99999-0003',
    spouse1: { registrationCode: '003', name: 'Marcos' },
    spouse2: { registrationCode: '004', name: 'Julia' },
    active: true,
    groupStatus: 'ativo',
  },
];

test('default config grants standard member tabs and blocks management tabs', () => {
  const config = createDefaultMemberAccessConfig();
  const resolved = resolveMemberAllowedTabs({
    config,
    memberKey: makeMemberAccessKey('spouse1', 'cpl-1'),
    coupleId: 'cpl-1',
  });

  assert.equal(resolved.mode, 'standard');
  assert.equal(resolved.isCustomOverride, false);
  assert.deepEqual(resolved.allowedTabs, [...DEFAULT_MEMBER_ACCESS_TABS]);

  const set = new Set(resolved.allowedTabs);
  assert.equal(isViewAllowedByTabs('grid', set), true);
  assert.equal(isViewAllowedByTabs('agenda', set), true);
  assert.equal(isViewAllowedByTabs('roleta', set), true);
  assert.equal(isViewAllowedByTabs('guide', set), false);
  assert.equal(isViewAllowedByTabs('members', set), false);
  assert.equal(isViewAllowedByTabs('whatsapp', set), false);
  assert.equal(isViewAllowedByTabs('settings', set), false);
});

test('global full default mode grants every system tab to all members', () => {
  const config = normalizeMemberAccessConfig({
    defaultMode: 'full',
    defaultTabs: [],
    rulesByMemberKey: {},
  });

  const resolved = resolveMemberAllowedTabs({
    config,
    memberKey: makeMemberAccessKey('spouse2', 'cpl-1'),
    coupleId: 'cpl-1',
  });

  assert.equal(resolved.mode, 'full');
  assert.deepEqual(resolved.allowedTabs, [...ALL_ACCESS_TAB_KEYS]);
  assert.equal(isViewAllowedByTabs('guide', new Set(resolved.allowedTabs)), true);
  assert.equal(isViewAllowedByTabs('settings', new Set(resolved.allowedTabs)), true);
});

test('global custom default mode restricts members to exact selected tabs', () => {
  const config = normalizeMemberAccessConfig({
    defaultMode: 'custom',
    defaultTabs: ['grid', 'bible', 'unknown-tab' as never],
    rulesByMemberKey: {},
  });

  const resolved = resolveMemberAllowedTabs({
    config,
    memberKey: makeMemberAccessKey('couple', 'cpl-2'),
    coupleId: 'cpl-2',
  });

  assert.equal(resolved.mode, 'custom');
  assert.deepEqual(resolved.allowedTabs, ['grid', 'bible']);
  assert.equal(isViewAllowedByTabs('roleta', new Set(resolved.allowedTabs)), false);
  assert.equal(isViewAllowedByTabs('bible', new Set(resolved.allowedTabs)), true);
});

test('individual member override takes priority over global default and couple fallback', () => {
  let config = createDefaultMemberAccessConfig();
  config = updateMemberAccessRule(config, makeMemberAccessKey('couple', 'cpl-1'), {
    mode: 'custom',
    tabs: ['grid', 'analytics'],
  });
  config = updateMemberAccessRule(config, makeMemberAccessKey('spouse1', 'cpl-1'), {
    mode: 'full',
    tabs: [...ALL_ACCESS_TAB_KEYS],
  });

  const spouse1 = resolveMemberAllowedTabs({
    config,
    memberKey: makeMemberAccessKey('spouse1', 'cpl-1'),
    coupleId: 'cpl-1',
  });
  assert.equal(spouse1.mode, 'full');
  assert.equal(spouse1.isCustomOverride, true);
  assert.equal(spouse1.allowedTabs.length, ALL_ACCESS_TAB_KEYS.length);

  // spouse2 inherits couple-level fallback when no direct spouse2 rule exists
  const spouse2 = resolveMemberAllowedTabs({
    config,
    memberKey: makeMemberAccessKey('spouse2', 'cpl-1'),
    coupleId: 'cpl-1',
  });
  assert.equal(spouse2.mode, 'custom');
  assert.deepEqual(spouse2.allowedTabs, ['grid', 'analytics']);

  // Resetting spouse1 back to default falls back to couple rule
  const reset = updateMemberAccessRule(config, makeMemberAccessKey('spouse1', 'cpl-1'), {
    mode: 'default',
    tabs: [],
  });
  assert.equal(reset.rulesByMemberKey['spouse1:cpl-1'], undefined);
});

test('Painel do Guia autonomy unlocks its integrated subviews (members, analytics, birthdays)', () => {
  const allowed = new Set(
    resolveMemberAllowedTabs({
      config: updateMemberAccessRule(createDefaultMemberAccessConfig(), 'spouse1:cpl-1', {
        mode: 'custom',
        tabs: ['guide'],
      }),
      memberKey: 'spouse1:cpl-1',
      coupleId: 'cpl-1',
    }).allowedTabs
  );

  assert.equal(isViewAllowedByTabs('guide', allowed), true);
  assert.equal(isViewAllowedByTabs('members', allowed), true);
  assert.equal(isViewAllowedByTabs('analytics', allowed), true);
  assert.equal(isViewAllowedByTabs('birthdays', allowed), true);
  assert.equal(isViewAllowedByTabs('grid', allowed), false);
  assert.equal(getFallbackAllowedView(allowed), 'guide');
  assert.equal(getFallbackAllowedView(new Set()), null);
});

test('buildMemberAccessDirectory matches individual spouse phones and couple-level phones cleanly', () => {
  const directory = buildMemberAccessDirectory(SAMPLE_COUPLES);
  assert.equal(directory.length, 3);
  assert.equal(directory[0].memberKey, 'spouse1:cpl-1');
  assert.equal(directory[0].displayName, 'Carlos');
  assert.equal(directory[0].hasPhone, true);
  assert.equal(directory[1].memberKey, 'spouse2:cpl-1');
  assert.equal(directory[1].displayName, 'Ana');
  assert.equal(directory[2].memberKey, 'couple:cpl-2');
  assert.equal(directory[2].displayName, 'Marcos e Julia');
  assert.equal(directory[2].hasPhone, true);
});

test('UserAccessStore resolves custom and full member tab permissions authoritatively on login and session verify', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { UserAccessStore } = await import('./userAccessServer');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-perms-test-'));
  try {
    let activeConfig = updateMemberAccessRule(
      createDefaultMemberAccessConfig(),
      makeMemberAccessKey('spouse1', 'cpl-1'),
      {
        mode: 'custom',
        tabs: ['grid', 'guide', 'whatsapp'],
      }
    );

    const store = new UserAccessStore({
      baseDir: tmpDir,
      signingSecretOverride: 'test-member-access-permissions-secret-2027',
      membersLoader: async () => SAMPLE_COUPLES,
      accessConfigLoader: async () => activeConfig,
    });

    const loginRes = await store.loginByMemberPhone({ phone: '68999990001' }, 'test-ip');
    assert.equal(loginRes.statusCode, 200);
    assert.equal(loginRes.body.ok, true);
    assert.equal(loginRes.body.user?.memberKey, 'spouse1:cpl-1');
    assert.equal(loginRes.body.user?.accessMode, 'custom');
    assert.deepEqual(loginRes.body.user?.allowedTabs, ['grid', 'guide', 'whatsapp']);

    // Admin upgrades the same member to full system access; session verification reflects it immediately
    activeConfig = updateMemberAccessRule(activeConfig, makeMemberAccessKey('spouse1', 'cpl-1'), {
      mode: 'full',
      tabs: [...ALL_ACCESS_TAB_KEYS],
    });
    const sessionCheck = await store.resolveVerifiedSessionWithAccess(loginRes.body.token);
    assert.equal(sessionCheck.valid, true);
    if (sessionCheck.valid) {
      assert.equal(sessionCheck.user.accessMode, 'full');
      assert.deepEqual(sessionCheck.user.allowedTabs, [...ALL_ACCESS_TAB_KEYS]);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('free-access visitors inherit global policy and getCoupleAccessIdentities exposes couple members', async () => {
  const { getCoupleAccessIdentities, resolveGlobalDefaultTabs } = await import(
    './memberAccessPermissions'
  );

  const customGlobal = normalizeMemberAccessConfig({
    defaultMode: 'custom',
    defaultTabs: ['grid', 'bible', 'birthdays'],
    rulesByMemberKey: {},
  });

  const freeVisitor = resolveMemberAllowedTabs({
    config: customGlobal,
    memberKey: null,
    coupleId: null,
  });
  assert.equal(freeVisitor.mode, 'custom');
  assert.equal(freeVisitor.isCustomOverride, false);
  assert.deepEqual(freeVisitor.allowedTabs, ['grid', 'bible', 'birthdays']);
  assert.deepEqual(resolveGlobalDefaultTabs(customGlobal).allowedTabs, [
    'grid',
    'bible',
    'birthdays',
  ]);

  const identities = getCoupleAccessIdentities(SAMPLE_COUPLES[0]);
  assert.equal(identities.length, 2);
  assert.equal(identities[0].memberKey, 'spouse1:cpl-1');
  assert.equal(identities[1].memberKey, 'spouse2:cpl-1');
});
