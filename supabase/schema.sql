-- GP Aliança com Deus — Schema Supabase com Sincronização em Tempo Real
-- Execute este script no SQL Editor do seu projeto Supabase (https://supabase.com/dashboard).

create table if not exists public.gp_workspace_documents (
  workspace_id text not null default 'gp_alianca_default',
  doc_key text not null,
  payload jsonb not null default '{}'::jsonb,
  client_id text,
  updated_at timestamptz not null default now(),
  constraint gp_workspace_documents_pkey primary key (workspace_id, doc_key),
  constraint gp_workspace_documents_workspace_len check (char_length(workspace_id) between 1 and 80),
  constraint gp_workspace_documents_doc_key_allowed check (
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
      'roleta_annual_observations'
    )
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

-- Políticas para leitura, cadastro, edição e exclusão no workspace compartilhado do GP.
-- Dica de segurança: se ativar Supabase Auth no futuro, substitua "to anon, authenticated"
-- por "to authenticated" para exigir login antes de gravar alterações.
drop policy if exists "gp_workspace_select" on public.gp_workspace_documents;
create policy "gp_workspace_select"
  on public.gp_workspace_documents
  for select
  to anon, authenticated
  using (workspace_id = 'gp_alianca_default');

drop policy if exists "gp_workspace_insert" on public.gp_workspace_documents;
create policy "gp_workspace_insert"
  on public.gp_workspace_documents
  for insert
  to anon, authenticated
  with check (workspace_id = 'gp_alianca_default');

drop policy if exists "gp_workspace_update" on public.gp_workspace_documents;
create policy "gp_workspace_update"
  on public.gp_workspace_documents
  for update
  to anon, authenticated
  using (workspace_id = 'gp_alianca_default')
  with check (workspace_id = 'gp_alianca_default');

drop policy if exists "gp_workspace_delete" on public.gp_workspace_documents;
create policy "gp_workspace_delete"
  on public.gp_workspace_documents
  for delete
  to anon, authenticated
  using (workspace_id = 'gp_alianca_default');
