-- ============================================================================
-- GP Aliança com Deus — Script Completo para SQL Editor do Supabase
-- ============================================================================
-- Seguro para executar na primeira instalação ou reexecutar em atualizações.
-- Passos:
--   1. No painel do Supabase, acesse SQL Editor -> New query.
--   2. Cole todo este script e clique em Run.
-- ============================================================================

-- 1. Tabela principal de documentos sincronizados do grupo
create table if not exists public.gp_workspace_documents (
  workspace_id text not null default 'gp_alianca_default',
  doc_key text not null,
  payload jsonb not null default '{}'::jsonb,
  client_id text,
  updated_at timestamptz not null default now(),
  constraint gp_workspace_documents_pkey primary key (workspace_id, doc_key),
  constraint gp_workspace_documents_workspace_len check (
    workspace_id ~ '^[a-zA-Z0-9_-]{1,80}$'
  ),
  constraint gp_workspace_documents_client_len check (
    client_id is null or char_length(client_id) <= 120
  )
);

-- 2. Atualiza de forma idempotente a lista completa dos 29 módulos sincronizados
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

-- 3. Índice para consultas por workspace ordenadas por atualização
create index if not exists idx_gp_workspace_documents_workspace
  on public.gp_workspace_documents (workspace_id, updated_at desc);

-- 4. Função e trigger para manter updated_at sempre atualizado no servidor
create or replace function public.set_gp_workspace_updated_at()
returns trigger
language plpgsql
set search_path = public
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

-- 5. Habilita payloads completos e publicação Realtime (INSERT, UPDATE e DELETE)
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

-- 6. Permissões de schema e tabela para acesso via API do Supabase
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.gp_workspace_documents to anon, authenticated;

-- 7. Row Level Security (RLS) endurecida
alter table public.gp_workspace_documents enable row level security;

-- Políticas de leitura, inserção, atualização e exclusão:
--  * Travadas exclusivamente no workspace do grupo ('gp_alianca_default'), impedindo acesso cruzado.
--  * Limite de 5 MB por documento JSON para comportar planejamento multianual e fotos do álbum com segurança.
--  * Bloqueia gravação de hash de senha (pinHash) na tabela pública.
--  * DELETE permitido exclusivamente para o estado temporário da rodada ativa da Roleta
--    ('roleta_active_round'), protegendo todos os demais 28 módulos contra exclusão remota.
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
  with check (
    workspace_id = 'gp_alianca_default'
    and octet_length(payload::text) <= 5000000
    and (jsonb_typeof(payload) <> 'object' or coalesce(payload->>'pinHash', '') = '')
  );

drop policy if exists "gp_workspace_update" on public.gp_workspace_documents;
create policy "gp_workspace_update"
  on public.gp_workspace_documents
  for update
  to anon, authenticated
  using (workspace_id = 'gp_alianca_default')
  with check (
    workspace_id = 'gp_alianca_default'
    and octet_length(payload::text) <= 5000000
    and (jsonb_typeof(payload) <> 'object' or coalesce(payload->>'pinHash', '') = '')
  );

drop policy if exists "gp_workspace_delete" on public.gp_workspace_documents;
create policy "gp_workspace_delete"
  on public.gp_workspace_documents
  for delete
  to anon, authenticated
  using (
    workspace_id = 'gp_alianca_default'
    and doc_key = 'roleta_active_round'
  );

-- 8. Verificação rápida ao final da execução (lista as políticas RLS aplicadas)
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'gp_workspace_documents'
order by policyname;
