import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CloudRealtimeEvent,
  CloudStoreTransport,
  CloudWorkspaceRow,
  CloudWorkspaceStore,
} from './cloudStore';
import { validateSupabaseConfig } from './supabaseClient';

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
