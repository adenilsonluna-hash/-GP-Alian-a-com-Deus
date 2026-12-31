import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLOUD_DOC_KEYS,
  CloudRealtimeEvent,
  CloudStoreTransport,
  CloudWorkspaceRow,
  CloudWorkspaceStore,
} from './cloudStore';
import { resolveSupabasePublicEnv, validateSupabaseConfig } from './supabaseClient';

test('validateSupabaseConfig accepts valid Supabase URL and public anon/publishable keys', () => {
  const jwtRes = validateSupabaseConfig(
    'https://abcdefghijkl.supabase.co/',
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSJ9.signature1234567890'
  );
  assert.equal(jwtRes.valid, true);
  assert.equal(jwtRes.url, 'https://abcdefghijkl.supabase.co');
  assert.equal(jwtRes.workspaceId, 'gp_alianca_default');

  const pubRes = validateSupabaseConfig(
    'https://abcdefghijkl.supabase.co',
    'sb_publishable_abcdefghijklmnopqrstuvwxyz123456',
    'gp_casais_2027'
  );
  assert.equal(pubRes.valid, true);
  assert.equal(pubRes.workspaceId, 'gp_casais_2027');

  const restPathRes = validateSupabaseConfig(
    'https://abcdefghijkl.supabase.co/rest/v1/',
    'sb_publishable_abcdefghijklmnopqrstuvwxyz123456'
  );
  assert.equal(restPathRes.valid, true);
  assert.equal(restPathRes.url, 'https://abcdefghijkl.supabase.co');

  const authPathRes = validateSupabaseConfig(
    'https://abcdefghijkl.supabase.co/auth/v1/callback?foo=bar',
    'sb_publishable_abcdefghijklmnopqrstuvwxyz123456'
  );
  assert.equal(authPathRes.valid, true);
  assert.equal(authPathRes.url, 'https://abcdefghijkl.supabase.co');
});

test('resolveSupabasePublicEnv supports SUPABASE_ANON_KEY, SUPABASE_PUBLISHABLE_KEY, and VITE_* aliases while normalizing /rest/v1/', () => {
  const fromAnon = resolveSupabasePublicEnv({
    SUPABASE_URL: 'https://abcdefghijkl.supabase.co/rest/v1/',
    SUPABASE_ANON_KEY: 'sb_publishable_abcdefghijklmnopqrstuvwxyz123456',
  });
  assert.equal(fromAnon.valid, true);
  assert.equal(fromAnon.url, 'https://abcdefghijkl.supabase.co');
  assert.equal(fromAnon.workspaceId, 'gp_alianca_default');

  const fromVite = resolveSupabasePublicEnv({
    VITE_SUPABASE_URL: 'https://abcdefghijkl.supabase.co/rest/v1',
    VITE_SUPABASE_ANON_KEY: 'sb_publishable_abcdefghijklmnopqrstuvwxyz123456',
    VITE_SUPABASE_WORKSPACE_ID: 'gp_custom',
  });
  assert.equal(fromVite.valid, true);
  assert.equal(fromVite.url, 'https://abcdefghijkl.supabase.co');
  assert.equal(fromVite.workspaceId, 'gp_custom');

  const fromNextPublic = resolveSupabasePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: '"https://abcdefghijkl.supabase.co/"',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: '"sb_publishable_abcdefghijklmnopqrstuvwxyz123456"',
    NEXT_PUBLIC_SUPABASE_WORKSPACE_ID: 'gp_vercel_group',
  });
  assert.equal(fromNextPublic.valid, true);
  assert.equal(fromNextPublic.url, 'https://abcdefghijkl.supabase.co');
  assert.equal(fromNextPublic.workspaceId, 'gp_vercel_group');

  const secretOnly = resolveSupabasePublicEnv({
    SUPABASE_URL: 'https://abcdefghijkl.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_never_exposed_12345678901234567890',
  });
  assert.equal(secretOnly.valid, false);
  assert.equal(secretOnly.reason, 'missing_env');
});

test('validateSupabaseConfig rejects AI Studio URLs, non-Supabase tokens, secret keys, and insecure URLs', () => {
  const aiStudioHost = validateSupabaseConfig(
    'https://gpaliancacomdeus.ai.studio',
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSJ9.signature1234567890'
  );
  assert.equal(aiStudioHost.valid, false);
  assert.equal(aiStudioHost.reason, 'non_supabase_host');

  const aqToken = validateSupabaseConfig(
    'https://abcdefghijkl.supabase.co',
    'AQ.SyntheticNonSupabaseTokenForUnitTestingOnly1234567890'
  );
  assert.equal(aqToken.valid, false);
  assert.equal(aqToken.reason, 'invalid_key_format');

  const secretKey = validateSupabaseConfig(
    'https://abcdefghijkl.supabase.co',
    'sb_secret_never_put_in_browser_12345678901234567890'
  );
  assert.equal(secretKey.valid, false);
  assert.equal(secretKey.reason, 'invalid_key_format');

  const patToken = validateSupabaseConfig(
    'https://abcdefghijkl.supabase.co',
    'sbp_SyntheticPersonalAccessTokenForUnitTestingOnly123'
  );
  assert.equal(patToken.valid, false);
  assert.equal(patToken.reason, 'personal_access_token');

  const insecureHttp = validateSupabaseConfig(
    'http://abcdefghijkl.supabase.co',
    'sb_publishable_abcdefghijklmnopqrstuvwxyz123456'
  );
  assert.equal(insecureHttp.valid, false);
  assert.equal(insecureHttp.reason, 'insecure_url');
});

test('CloudWorkspaceStore hydrates from cloud, syncs writes/deletes, deduplicates no-ops, and handles Realtime events', async () => {
  const upserts: CloudWorkspaceRow[] = [];
  const deletes: Array<{ workspaceId: string; docKey: string }> = [];
  const realtimeRef: { handler: ((event: CloudRealtimeEvent) => void) | null } = { handler: null };

  const mockTransport: CloudStoreTransport = {
    async fetchAll(workspaceId) {
      return [
        {
          workspace_id: workspaceId,
          doc_key: 'events',
          payload: [{ id: 'evt-cloud-1', title: 'Estudo na Nuvem' }],
          client_id: 'remote-client',
        },
      ];
    },
    async upsertRow(row) {
      upserts.push(row);
    },
    async deleteRow(workspaceId, docKey) {
      deletes.push({ workspaceId, docKey });
    },
    subscribe(_workspaceId, onEvent) {
      realtimeRef.handler = onEvent;
      return () => {
        realtimeRef.handler = null;
      };
    },
  };

  const store = new CloudWorkspaceStore({
    workspaceId: 'gp_test',
    clientId: 'tab-local',
  });

  // Before bootstrap, writes stay in-memory and never overwrite remote DB
  store.write('events', [{ id: 'default-local' }]);
  await store.flushAll();
  assert.equal(upserts.length, 0);

  const notified: string[][] = [];
  const unsub = store.subscribe((keys) => notified.push(keys));

  const ok = await store.bootstrap(mockTransport);
  assert.equal(ok, true);
  assert.deepEqual(store.read('events'), [{ id: 'evt-cloud-1', title: 'Estudo na Nuvem' }]);
  assert.deepEqual(notified[0], ['events']);

  // Writing identical data is deduplicated (zero upserts)
  store.write('events', [{ id: 'evt-cloud-1', title: 'Estudo na Nuvem' }]);
  await store.flushAll();
  assert.equal(upserts.length, 0);

  // Genuine edit persists to Supabase with local client_id
  store.write('events', [{ id: 'evt-cloud-1', title: 'Estudo Atualizado' }]);
  await store.flushAll();
  assert.equal(upserts.length, 1);
  assert.equal(upserts[0].doc_key, 'events');
  assert.equal(upserts[0].client_id, 'tab-local');

  // Own echo from Realtime is ignored
  assert.ok(realtimeRef.handler);
  const echoApplied = store.applyRealtimeEvent({
    eventType: 'UPDATE',
    new: {
      workspace_id: 'gp_test',
      doc_key: 'events',
      payload: [{ id: 'evt-cloud-1', title: 'Estudo Atualizado' }],
      client_id: 'tab-local',
    },
  });
  assert.equal(echoApplied, false);

  // Remote client update immediately updates cache and notifies listeners
  realtimeRef.handler({
    eventType: 'UPDATE',
    new: {
      workspace_id: 'gp_test',
      doc_key: 'couples',
      payload: [{ id: 'c-remote', husbandName: 'João' }],
      client_id: 'tab-other-user',
    },
  });
  assert.deepEqual(store.read('couples'), [{ id: 'c-remote', husbandName: 'João' }]);
  assert.deepEqual(notified[notified.length - 1], ['couples']);

  // Delete propagates to Supabase transport
  store.remove('roleta_active_round');
  assert.equal(deletes.length, 1);
  assert.deepEqual(deletes[0], { workspaceId: 'gp_test', docKey: 'roleta_active_round' });

  // Remote DELETE removes cached key and notifies
  realtimeRef.handler({
    eventType: 'DELETE',
    old: {
      workspace_id: 'gp_test',
      doc_key: 'couples',
      client_id: 'tab-other-user',
    },
  });
  assert.equal(store.read('couples'), null);

  unsub();
  store.dispose();
});

test('CLOUD_DOC_KEYS covers all 29 domain documents including Bible, Q&A, Hymnal, Songbook, and Group Album', () => {
  assert.equal(CLOUD_DOC_KEYS.length, 29);
  assert.equal(new Set(CLOUD_DOC_KEYS).size, 29);
  for (const key of [
    'bible_user_data',
    'bible_qa_data',
    'hymnal_user_data',
    'songbook_user_data',
    'group_album',
  ] as const) {
    assert.ok(CLOUD_DOC_KEYS.includes(key));
  }
});

test('CloudWorkspaceStore refreshFromCloud applies remote changes without overwriting queued local edits', async () => {
  let remoteRows: CloudWorkspaceRow[] = [
    {
      workspace_id: 'gp_test',
      doc_key: 'hymnal_user_data',
      payload: { favorites: [1] },
      client_id: 'remote-1',
    },
    {
      workspace_id: 'gp_test',
      doc_key: 'bible_user_data',
      payload: { favorites: ['GEN:1:1'] },
      client_id: 'remote-1',
    },
  ];

  const transport: CloudStoreTransport = {
    async fetchAll() {
      return remoteRows;
    },
    async upsertRow() {},
    async deleteRow() {},
  };

  const store = new CloudWorkspaceStore({ workspaceId: 'gp_test', clientId: 'local-1' });
  await store.bootstrap(transport);

  // Queue a local edit to bible_user_data (still pending in debounce queue)
  store.write('bible_user_data', { favorites: ['GEN:1:1', 'PSA:23:1'] });

  // Simulate remote updates on both keys before local edit flushes
  remoteRows = [
    {
      workspace_id: 'gp_test',
      doc_key: 'hymnal_user_data',
      payload: { favorites: [1, 15] },
      client_id: 'remote-2',
    },
    {
      workspace_id: 'gp_test',
      doc_key: 'bible_user_data',
      payload: { favorites: ['JHN:3:16'] },
      client_id: 'remote-2',
    },
  ];

  const changed = await store.refreshFromCloud();
  assert.deepEqual(changed, ['hymnal_user_data']);
  assert.deepEqual(store.read('hymnal_user_data'), { favorites: [1, 15] });
  // Locally queued bible_user_data edit is preserved
  assert.deepEqual(store.read('bible_user_data'), { favorites: ['GEN:1:1', 'PSA:23:1'] });

  store.dispose();
});

test('CloudWorkspaceStore retries transient upsert failures and persists on recovery', async () => {
  let attempts = 0;
  const persisted: CloudWorkspaceRow[] = [];

  const transport: CloudStoreTransport = {
    async fetchAll() {
      return [];
    },
    async upsertRow(row) {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('Transient network hiccup');
      }
      persisted.push(row);
    },
    async deleteRow() {},
  };

  const store = new CloudWorkspaceStore({ workspaceId: 'gp_test', clientId: 'local-retry' });
  await store.bootstrap(transport);

  store.write('songbook_user_data', { favorites: ['c1'] });
  await store.flushAll();
  assert.equal(attempts, 1);
  assert.equal(persisted.length, 0);

  // Wait for first retry backoff (600ms) + small buffer
  await new Promise((resolve) => setTimeout(resolve, 750));
  assert.equal(attempts, 2);
  assert.equal(persisted.length, 1);
  assert.equal(persisted[0].doc_key, 'songbook_user_data');

  store.dispose();
});

