import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  getSupabaseWorkspaceId,
  resolveSupabaseClientAsync,
} from './supabaseClient';

export const CLOUD_DOC_KEYS = [
  'events',
  'planner_draft_events',
  'publish_history',
  'birthdays',
  'couples',
  'attendance',
  'settings',
  'reading_progress',
  'loyalty_config',
  'admin_security',
  'leadership',
  'group_actions',
  'monthly_theme_plans',
  'study_plans',
  'annual_planning',
  'meeting_minutes',
  'roleta_questions',
  'roleta_categories',
  'roleta_templates',
  'roleta_settings',
  'roleta_history',
  'roleta_active_round',
  'roleta_audit_log',
  'roleta_annual_observations',
  'bible_user_data',
  'bible_qa_data',
  'hymnal_user_data',
  'songbook_user_data',
  'group_album',
] as const;

export type CloudDocKey = (typeof CLOUD_DOC_KEYS)[number];

const CLOUD_DOC_KEY_SET = new Set<string>(CLOUD_DOC_KEYS);
const TABLE_NAME = 'gp_workspace_documents';
const WRITE_DEBOUNCE_MS = 120;
const RETRY_DELAYS_MS = [600, 1500] as const;
const VISIBILITY_REFRESH_MIN_INTERVAL_MS = 3_000;
const PERIODIC_SYNC_INTERVAL_MS = 25_000;

export interface CloudWorkspaceRow {
  workspace_id: string;
  doc_key: string;
  payload: unknown;
  client_id?: string | null;
  updated_at?: string | null;
}

export interface CloudRealtimeEvent {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new?: Partial<CloudWorkspaceRow> | null;
  old?: Partial<CloudWorkspaceRow> | null;
}

export type CloudChangeListener = (changedKeys: CloudDocKey[]) => void;

export interface CloudStoreTransport {
  fetchAll: (workspaceId: string) => Promise<CloudWorkspaceRow[]>;
  upsertRow: (row: CloudWorkspaceRow) => Promise<void>;
  deleteRow: (workspaceId: string, docKey: CloudDocKey) => Promise<void>;
  subscribe?: (
    workspaceId: string,
    onEvent: (event: CloudRealtimeEvent) => void
  ) => () => void;
}

export function isValidCloudDocKey(key: unknown): key is CloudDocKey {
  return typeof key === 'string' && CLOUD_DOC_KEY_SET.has(key);
}

function generateClientId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `client_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function createSupabaseTransport(client: SupabaseClient): CloudStoreTransport {
  return {
    async fetchAll(workspaceId: string): Promise<CloudWorkspaceRow[]> {
      const { data, error } = await client
        .from(TABLE_NAME)
        .select('workspace_id, doc_key, payload, client_id, updated_at')
        .eq('workspace_id', workspaceId);
      if (error) {
        throw error;
      }
      return Array.isArray(data) ? (data as CloudWorkspaceRow[]) : [];
    },
    async upsertRow(row: CloudWorkspaceRow): Promise<void> {
      const { error } = await client
        .from(TABLE_NAME)
        .upsert(
          {
            workspace_id: row.workspace_id,
            doc_key: row.doc_key,
            payload: row.payload,
            client_id: row.client_id ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'workspace_id,doc_key' }
        );
      if (error) {
        throw error;
      }
    },
    async deleteRow(workspaceId: string, docKey: CloudDocKey): Promise<void> {
      const { error } = await client
        .from(TABLE_NAME)
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('doc_key', docKey);
      if (error) {
        throw error;
      }
    },
    subscribe(workspaceId: string, onEvent: (event: CloudRealtimeEvent) => void): () => void {
      const channel: RealtimeChannel = client
        .channel(`gp-workspace-sync:${workspaceId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: TABLE_NAME,
            filter: `workspace_id=eq.${workspaceId}`,
          },
          (payload) => {
            const eventType = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
            onEvent({
              eventType,
              new: (payload.new as Partial<CloudWorkspaceRow> | null) ?? null,
              old: (payload.old as Partial<CloudWorkspaceRow> | null) ?? null,
            });
          }
        )
        .subscribe();

      return () => {
        void client.removeChannel(channel);
      };
    },
  };
}

/**
 * In-memory reactive cloud store backed by Supabase with real-time broadcast sync.
 * Replaces window.localStorage for all shared GP domain data.
 */
export class CloudWorkspaceStore {
  private readonly cache = new Map<CloudDocKey, unknown>();
  private readonly lastSerialized = new Map<CloudDocKey, string>();
  private readonly pendingTimers = new Map<CloudDocKey, ReturnType<typeof setTimeout>>();
  private readonly pendingWrites = new Map<CloudDocKey, unknown>();
  private readonly retryCounts = new Map<CloudDocKey, number>();
  private readonly listeners = new Set<CloudChangeListener>();
  private readonly clientId: string;
  private workspaceId: string;
  private transport: CloudStoreTransport | null;
  private unsubscribeRealtime: (() => void) | null = null;
  private bootstrapped = false;
  private readyForRemoteWrites = false;
  private bootstrapPromise: Promise<boolean> | null = null;
  private refreshPromise: Promise<CloudDocKey[]> | null = null;
  private lastRefreshAt = 0;
  private suppressWrites = false;

  constructor(options?: {
    workspaceId?: string;
    clientId?: string;
    transport?: CloudStoreTransport | null;
  }) {
    this.workspaceId = options?.workspaceId ?? getSupabaseWorkspaceId();
    this.clientId = options?.clientId ?? generateClientId();
    this.transport = options?.transport ?? null;
    this.readyForRemoteWrites = Boolean(options?.transport);
  }

  public getClientId(): string {
    return this.clientId;
  }

  public isReadyForRemoteWrites(): boolean {
    return this.readyForRemoteWrites;
  }

  public hasKey(key: CloudDocKey): boolean {
    return this.cache.has(key);
  }

  public read<T>(key: CloudDocKey): T | null {
    if (!this.cache.has(key)) return null;
    return this.cache.get(key) as T;
  }

  public subscribe(listener: CloudChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(changedKeys: CloudDocKey[]): void {
    if (changedKeys.length === 0) return;
    for (const listener of this.listeners) {
      try {
        listener(changedKeys);
      } catch {
        // Keep other listeners healthy
      }
    }
  }

  public runWithoutSyncWrites(fn: () => void): void {
    const prev = this.suppressWrites;
    this.suppressWrites = true;
    try {
      fn();
    } finally {
      this.suppressWrites = prev;
    }
  }

  public write(key: CloudDocKey, value: unknown): void {
    if (!isValidCloudDocKey(key)) return;
    let serialized: string;
    try {
      serialized = JSON.stringify(value);
    } catch {
      return;
    }

    const previousSerialized = this.lastSerialized.get(key);
    this.cache.set(key, value);

    // Skip network write when hydrating, before initial cloud bootstrap finishes, or when nothing changed
    if (this.suppressWrites || !this.readyForRemoteWrites || previousSerialized === serialized) {
      this.lastSerialized.set(key, serialized);
      return;
    }

    this.lastSerialized.set(key, serialized);

    if (!this.transport) return;

    this.pendingWrites.set(key, value);
    const existingTimer = this.pendingTimers.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }
    const timer = setTimeout(() => {
      this.pendingTimers.delete(key);
      void this.flushKey(key);
    }, WRITE_DEBOUNCE_MS);
    this.pendingTimers.set(key, timer);
  }

  public remove(key: CloudDocKey): void {
    if (!isValidCloudDocKey(key)) return;
    const existingTimer = this.pendingTimers.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.pendingTimers.delete(key);
    }
    this.pendingWrites.delete(key);
    this.cache.delete(key);
    this.lastSerialized.delete(key);

    if (this.suppressWrites || !this.readyForRemoteWrites || !this.transport) return;
    void this.transport.deleteRow(this.workspaceId, key).catch((err) => {
      console.error(`[Supabase Sync] Erro ao excluir chave "${key}":`, err);
    });
  }

  public async flushKey(key: CloudDocKey): Promise<void> {
    if (!this.transport || !this.pendingWrites.has(key)) return;
    const payload = this.pendingWrites.get(key);
    this.pendingWrites.delete(key);
    try {
      await this.transport.upsertRow({
        workspace_id: this.workspaceId,
        doc_key: key,
        payload,
        client_id: this.clientId,
      });
      this.retryCounts.delete(key);
    } catch (err) {
      const attempt = this.retryCounts.get(key) ?? 0;
      if (attempt < RETRY_DELAYS_MS.length) {
        const delayMs = RETRY_DELAYS_MS[attempt];
        this.retryCounts.set(key, attempt + 1);
        if (!this.pendingWrites.has(key)) {
          this.pendingWrites.set(key, payload);
        }
        const existingTimer = this.pendingTimers.get(key);
        if (existingTimer) clearTimeout(existingTimer);
        const timer = setTimeout(() => {
          this.pendingTimers.delete(key);
          void this.flushKey(key);
        }, delayMs);
        this.pendingTimers.set(key, timer);
      } else {
        this.retryCounts.delete(key);
        console.error(`[Supabase Sync] Erro ao salvar chave "${key}":`, err);
      }
    }
  }

  public async flushAll(): Promise<void> {
    const keys = Array.from(this.pendingWrites.keys());
    for (const key of keys) {
      const timer = this.pendingTimers.get(key);
      if (timer) {
        clearTimeout(timer);
        this.pendingTimers.delete(key);
      }
    }
    await Promise.all(keys.map((key) => this.flushKey(key)));
  }

  public async refreshFromCloud(): Promise<CloudDocKey[]> {
    if (!this.transport || !this.bootstrapped) return [];
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const rows = await this.transport!.fetchAll(this.workspaceId);
        const changedKeys: CloudDocKey[] = [];
        for (const row of rows) {
          if (!isValidCloudDocKey(row.doc_key)) continue;
          // Preserve locally queued edits waiting to flush
          if (this.pendingWrites.has(row.doc_key)) continue;
          let serialized = '';
          try {
            serialized = JSON.stringify(row.payload);
          } catch {
            continue;
          }
          if (this.lastSerialized.get(row.doc_key) === serialized) continue;
          this.cache.set(row.doc_key, row.payload);
          this.lastSerialized.set(row.doc_key, serialized);
          changedKeys.push(row.doc_key);
        }
        this.lastRefreshAt = Date.now();
        if (changedKeys.length > 0) {
          this.notify(changedKeys);
        }
        return changedKeys;
      } catch (err) {
        console.error('[Supabase Sync] Falha ao atualizar dados da nuvem:', err);
        return [];
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  public shouldRefreshOnVisibility(now = Date.now()): boolean {
    return now - this.lastRefreshAt >= VISIBILITY_REFRESH_MIN_INTERVAL_MS;
  }

  public applyRealtimeEvent(event: CloudRealtimeEvent): boolean {
    if (event.eventType === 'DELETE') {
      const deletedKey = event.old?.doc_key;
      if (!isValidCloudDocKey(deletedKey)) return false;
      if (event.old?.client_id && event.old.client_id === this.clientId) return false;
      this.cache.delete(deletedKey);
      this.lastSerialized.delete(deletedKey);
      this.notify([deletedKey]);
      return true;
    }

    const row = event.new;
    if (!row || !isValidCloudDocKey(row.doc_key)) return false;
    // Ignore our own write echoes
    if (row.client_id && row.client_id === this.clientId) return false;

    let serialized = '';
    try {
      serialized = JSON.stringify(row.payload);
    } catch {
      return false;
    }
    if (this.lastSerialized.get(row.doc_key) === serialized) {
      return false;
    }

    this.cache.set(row.doc_key, row.payload);
    this.lastSerialized.set(row.doc_key, serialized);
    this.notify([row.doc_key]);
    return true;
  }

  public async bootstrap(explicitTransport?: CloudStoreTransport | null): Promise<boolean> {
    if (this.bootstrapped) return Boolean(this.transport);
    if (this.bootstrapPromise) return this.bootstrapPromise;

    this.bootstrapPromise = (async () => {
      if (explicitTransport !== undefined) {
        this.transport = explicitTransport;
      } else if (!this.transport) {
        const client = await resolveSupabaseClientAsync();
        if (client) {
          this.workspaceId = getSupabaseWorkspaceId();
          this.transport = createSupabaseTransport(client);
        }
      }

      if (!this.transport) {
        this.bootstrapped = true;
        console.warn(
          '[Supabase Sync] Supabase não configurado neste ambiente. Defina VITE_SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL) e VITE_SUPABASE_ANON_KEY (ou NEXT_PUBLIC_SUPABASE_ANON_KEY / SUPABASE_ANON_KEY) na Vercel e faça Redeploy.'
        );
        return false;
      }

      try {
        const rows = await this.transport.fetchAll(this.workspaceId);
        const changedKeys: CloudDocKey[] = [];
        for (const row of rows) {
          if (!isValidCloudDocKey(row.doc_key)) continue;
          let serialized = '';
          try {
            serialized = JSON.stringify(row.payload);
          } catch {
            continue;
          }
          this.cache.set(row.doc_key, row.payload);
          this.lastSerialized.set(row.doc_key, serialized);
          changedKeys.push(row.doc_key);
        }

        if (changedKeys.length > 0) {
          this.notify(changedKeys);
        }

        if (this.transport.subscribe && !this.unsubscribeRealtime) {
          this.unsubscribeRealtime = this.transport.subscribe(this.workspaceId, (event) => {
            this.applyRealtimeEvent(event);
          });
        }

        this.lastRefreshAt = Date.now();
        this.readyForRemoteWrites = true;
        this.bootstrapped = true;
        return true;
      } catch (err) {
        console.error('[Supabase Sync] Falha ao carregar dados iniciais da nuvem:', err);
        this.readyForRemoteWrites = true;
        this.bootstrapped = true;
        return false;
      }
    })();

    return this.bootstrapPromise;
  }

  public dispose(): void {
    for (const timer of this.pendingTimers.values()) {
      clearTimeout(timer);
    }
    this.pendingTimers.clear();
    this.retryCounts.clear();
    if (this.unsubscribeRealtime) {
      this.unsubscribeRealtime();
      this.unsubscribeRealtime = null;
    }
    this.bootstrapped = false;
    this.readyForRemoteWrites = false;
    this.bootstrapPromise = null;
    this.refreshPromise = null;
  }
}

export const cloudStore = new CloudWorkspaceStore();

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    void cloudStore.flushAll();
  });
  window.addEventListener('online', () => {
    void cloudStore.flushAll();
    void cloudStore.refreshFromCloud();
  });
  window.addEventListener('focus', () => {
    if (cloudStore.shouldRefreshOnVisibility()) {
      void cloudStore.refreshFromCloud();
    }
  });
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && cloudStore.shouldRefreshOnVisibility()) {
        void cloudStore.refreshFromCloud();
      }
    });
  }
  window.setInterval(() => {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible' &&
      cloudStore.shouldRefreshOnVisibility()
    ) {
      void cloudStore.refreshFromCloud();
    }
  }, PERIODIC_SYNC_INTERVAL_MS);
}

export function readCloudValue<T>(key: CloudDocKey): T | null {
  return cloudStore.read<T>(key);
}

export function writeCloudValue(key: CloudDocKey, value: unknown): void {
  cloudStore.write(key, value);
}

export function deleteCloudValue(key: CloudDocKey): void {
  cloudStore.remove(key);
}

export function subscribeCloudChanges(listener: CloudChangeListener): () => void {
  return cloudStore.subscribe(listener);
}

export function bootstrapCloudWorkspace(): Promise<boolean> {
  return cloudStore.bootstrap();
}

export function refreshCloudWorkspace(): Promise<CloudDocKey[]> {
  return cloudStore.refreshFromCloud();
}

export function runWithoutCloudWrites(fn: () => void): void {
  cloudStore.runWithoutSyncWrites(fn);
}
