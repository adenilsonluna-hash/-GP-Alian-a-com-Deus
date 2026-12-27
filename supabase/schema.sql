-- ============================================================================
-- GP Aliança com Deus — Schema Completo para Supabase (PostgreSQL + Realtime)
-- ============================================================================
-- Passo a passo de ativação:
--   1. Acesse o painel do Supabase -> SQL Editor -> New query.
--   2. Cole e execute TODO este script (seguro para reexecutar quando precisar).
--   3. Em Project Settings -> API, copie "Project URL" e "anon public key"
--      (ou "publishable key").
--   4. Configure as variáveis de ambiente no Vercel / .env:
--        VITE_SUPABASE_URL="https://SEU-PROJETO.supabase.co"
--        VITE_SUPABASE_ANON_KEY="SUA-CHAVE-ANON-OU-PUBLISHABLE"
--        VITE_SUPABASE_WORKSPACE_ID="gp_alianca_default"  (opcional)
-- ============================================================================

create table if not exists public.gp_workspace_documents (
  workspace_id text not null default 'gp_alianca_default',
  doc_key text not null,
  payload jsonb not null default '{}'::jsonb,
  client_id text,
  updated_at timestamptz not null default now(),
  constraint gp_workspace_documents_pkey primary key (workspace_id, doc_key),
  constraint gp_workspace_documents_workspace_len check (char_length(workspace_id) between 1 and 80)
);

-- Atualiza de forma idempotente a lista completa de módulos sincronizados
alter table public.gp_workspace_documents
  drop constraint if exists gp_workspace_documents_doc_key_allowed;

alter table public.gp_workspace_documents
  add constraint gp_workspace_documents_doc_key_allowed check (
    doc_key in (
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
      'group_album'
    )
  );

create index if not exists idx_gp_workspace_documents_workspace
  on public.gp_workspace_documents (workspace_id, updated_at desc);

-- Mantém updated_at sempre atualizado no servidor
create or replace function public.set_gp_workspace_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_gp_workspace_documents_updated_at on public.gp_workspace_documents;
create trigger trg_gp_workspace_documents_updated_at
  before insert or update on public.gp_workspace_documents
  for each row execute function public.set_gp_workspace_updated_at();

-- Habilita payloads completos para sincronização em tempo real (INSERT, UPDATE e DELETE)
alter table public.gp_workspace_documents replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gp_workspace_documents'
  ) then
    alter publication supabase_realtime add table public.gp_workspace_documents;
  end if;
end
$$;

-- Row Level Security (RLS)
alter table public.gp_workspace_documents enable row level security;

-- Políticas para leitura, cadastro, edição e exclusão no workspace configurado.
-- Dica de segurança: se quiser restringir a um único workspace fixo, troque
-- "char_length(workspace_id) between 1 and 80" por "workspace_id = 'gp_alianca_default'".
-- Se ativar Supabase Auth no futuro, troque "to anon, authenticated" por "to authenticated".
drop policy if exists "gp_workspace_select" on public.gp_workspace_documents;
create policy "gp_workspace_select"
  on public.gp_workspace_documents
  for select
  to anon, authenticated
  using (char_length(workspace_id) between 1 and 80);

drop policy if exists "gp_workspace_insert" on public.gp_workspace_documents;
create policy "gp_workspace_insert"
  on public.gp_workspace_documents
  for insert
  to anon, authenticated
  with check (char_length(workspace_id) between 1 and 80);

drop policy if exists "gp_workspace_update" on public.gp_workspace_documents;
create policy "gp_workspace_update"
  on public.gp_workspace_documents
  for update
  to anon, authenticated
  using (char_length(workspace_id) between 1 and 80)
  with check (char_length(workspace_id) between 1 and 80);

drop policy if exists "gp_workspace_delete" on public.gp_workspace_documents;
create policy "gp_workspace_delete"
  on public.gp_workspace_documents
  for delete
  to anon, authenticated
  using (char_length(workspace_id) between 1 and 80);
