import { useMemo, useState } from 'react';
import {
  CheckSquare,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Square,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AccessTabKey,
  DefaultMemberAccessMode,
  GroupCouple,
  MemberAccessConfig,
  MemberAccessMode,
} from '../types/calendar';
import {
  ALL_ACCESS_TAB_KEYS,
  AccessTabGroup,
  DEFAULT_MEMBER_ACCESS_TABS,
  SYSTEM_ACCESS_TABS,
  buildMemberAccessDirectory,
  normalizeMemberAccessConfig,
  resolveGlobalDefaultTabs,
  resolveMemberAllowedTabs,
  sanitizeAccessTabList,
  updateMemberAccessRule,
} from '../utils/memberAccessPermissions';

interface MemberAccessPermissionsPanelProps {
  couples: GroupCouple[];
  config: MemberAccessConfig | undefined;
  onChangeConfig: (next: MemberAccessConfig) => void;
  onOpenMembers?: () => void;
}

const GROUP_LABELS: Record<AccessTabGroup, string> = {
  principal: 'Abas Principais',
  gestao: 'Gestão do Grupo',
  ferramentas: 'Ferramentas e Configurações',
};

const GROUP_ORDER: AccessTabGroup[] = ['principal', 'gestao', 'ferramentas'];

export function MemberAccessPermissionsPanel({
  couples,
  config,
  onChangeConfig,
  onOpenMembers,
}: MemberAccessPermissionsPanelProps) {
  const normalized = useMemo(() => normalizeMemberAccessConfig(config), [config]);
  const directory = useMemo(() => buildMemberAccessDirectory(couples), [couples]);

  const [searchQuery, setSearchQuery] = useState('');
  const [onlyCustomFilter, setOnlyCustomFilter] = useState(false);
  const [selectedMemberKey, setSelectedMemberKey] = useState<string>(
    () => directory[0]?.memberKey ?? ''
  );

  const effectiveSelectedKey = useMemo(() => {
    if (selectedMemberKey && directory.some((item) => item.memberKey === selectedMemberKey)) {
      return selectedMemberKey;
    }
    return directory[0]?.memberKey ?? '';
  }, [selectedMemberKey, directory]);

  const selectedMember = useMemo(
    () => directory.find((item) => item.memberKey === effectiveSelectedKey) ?? null,
    [directory, effectiveSelectedKey]
  );

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((item) => {
      if (onlyCustomFilter && !normalized.rulesByMemberKey[item.memberKey]) {
        return false;
      }
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.coupleNames.toLowerCase().includes(q) ||
        (item.phoneMasked ?? '').toLowerCase().includes(q)
      );
    });
  }, [directory, searchQuery, onlyCustomFilter, normalized.rulesByMemberKey]);

  const customRuleCount = Object.keys(normalized.rulesByMemberKey).length;
  const globalResolved = useMemo(() => resolveGlobalDefaultTabs(normalized), [normalized]);

  const selectedRule = selectedMember
    ? normalized.rulesByMemberKey[selectedMember.memberKey]
    : undefined;

  const selectedResolved = useMemo(() => {
    if (!selectedMember) return null;
    return resolveMemberAllowedTabs({
      config: normalized,
      memberKey: selectedMember.memberKey,
      coupleId: selectedMember.coupleId,
    });
  }, [normalized, selectedMember]);

  const selectedMode: MemberAccessMode = selectedRule ? selectedRule.mode : 'default';

  const handleChangeDefaultMode = (mode: DefaultMemberAccessMode) => {
    const nextTabs =
      mode === 'full'
        ? [...ALL_ACCESS_TAB_KEYS]
        : mode === 'custom'
          ? normalized.defaultTabs.length > 0
            ? normalized.defaultTabs
            : [...DEFAULT_MEMBER_ACCESS_TABS]
          : [...DEFAULT_MEMBER_ACCESS_TABS];

    onChangeConfig({
      ...normalized,
      defaultMode: mode,
      defaultTabs: nextTabs,
    });
  };

  const handleToggleDefaultTab = (tabKey: AccessTabKey) => {
    const current = new Set(
      normalized.defaultMode === 'custom'
        ? normalized.defaultTabs
        : globalResolved.allowedTabs
    );
    if (current.has(tabKey)) {
      current.delete(tabKey);
    } else {
      current.add(tabKey);
    }
    onChangeConfig({
      ...normalized,
      defaultMode: 'custom',
      defaultTabs: sanitizeAccessTabList([...current]),
    });
  };

  const handleSetMemberMode = (mode: MemberAccessMode) => {
    if (!selectedMember) return;
    if (mode === 'default') {
      onChangeConfig(updateMemberAccessRule(normalized, selectedMember.memberKey, null));
      return;
    }
    if (mode === 'full') {
      onChangeConfig(
        updateMemberAccessRule(normalized, selectedMember.memberKey, {
          mode: 'full',
          tabs: [...ALL_ACCESS_TAB_KEYS],
        })
      );
      return;
    }
    const seedTabs = selectedResolved?.allowedTabs ?? [...DEFAULT_MEMBER_ACCESS_TABS];
    onChangeConfig(
      updateMemberAccessRule(normalized, selectedMember.memberKey, {
        mode: 'custom',
        tabs: sanitizeAccessTabList(seedTabs),
      })
    );
  };

  const handleToggleMemberTab = (tabKey: AccessTabKey) => {
    if (!selectedMember || !selectedResolved) return;
    const current = new Set<AccessTabKey>(selectedResolved.allowedTabs);
    if (current.has(tabKey)) {
      current.delete(tabKey);
    } else {
      current.add(tabKey);
    }
    onChangeConfig(
      updateMemberAccessRule(normalized, selectedMember.memberKey, {
        mode: 'custom',
        tabs: sanitizeAccessTabList([...current]),
      })
    );
  };

  const handleApplyMemberPreset = (tabs: readonly AccessTabKey[]) => {
    if (!selectedMember) return;
    onChangeConfig(
      updateMemberAccessRule(normalized, selectedMember.memberKey, {
        mode: 'custom',
        tabs: sanitizeAccessTabList([...tabs]),
      })
    );
  };

  const getMemberStatusLabel = (memberKey: string, coupleId: string): {
    text: string;
    tone: 'muted' | 'full' | 'custom';
  } => {
    const direct = normalized.rulesByMemberKey[memberKey];
    if (direct?.mode === 'full') {
      return { text: 'Acesso total', tone: 'full' };
    }
    if (direct?.mode === 'custom') {
      return {
        text: `${direct.tabs.length} ${direct.tabs.length === 1 ? 'aba' : 'abas'}`,
        tone: 'custom',
      };
    }
    const resolved = resolveMemberAllowedTabs({
      config: normalized,
      memberKey,
      coupleId,
    });
    if (resolved.mode === 'full') {
      return { text: 'Padrão (total)', tone: 'muted' };
    }
    return { text: 'Padrão', tone: 'muted' };
  };

  return (
    <div
      data-testid="member-access-permissions-panel"
      className="gp-card rounded-2xl border p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#dfd2b5] pb-4 dark:border-[#4a3a14]/70">
        <div>
          <div className="flex items-center gap-2 text-[#9a6f18] dark:text-[#d9b24c]">
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-medium tracking-wide">Autonomia de Acesso</span>
          </div>
          <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
            Liberação de Abas por Usuário
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
            Defina o padrão geral dos usuários e conceda acesso completo ao sistema ou libere abas
            específicas para cada membro cadastrado. As alterações passam a valer automaticamente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums text-[#5a5143] dark:text-[#c8bfa8]">
          <div>
            <span className="block text-[11px] text-[#7c715e] dark:text-[#a69d88]">
              Membros listados
            </span>
            <strong className="text-sm font-semibold text-[#1c1812] dark:text-[#f5efe0]">
              {directory.length}
            </strong>
          </div>
          <div className="h-7 w-px bg-[#dfd2b5] dark:bg-[#4a3a14]/70" aria-hidden="true" />
          <div>
            <span className="block text-[11px] text-[#7c715e] dark:text-[#a69d88]">
              Regras individuais
            </span>
            <strong className="text-sm font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              {customRuleCount}
            </strong>
          </div>
        </div>
      </div>

      {/* Block 1: Global Default Policy */}
      <div className="mt-5 rounded-xl border border-[#dfd2b5] bg-[#faf7f0] p-4 dark:border-[#4a3a14]/70 dark:bg-black/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#1c1812] dark:text-[#f5efe0]">
              Acesso livre padrão (quem clica em &ldquo;Entrar no sistema&rdquo;)
            </h3>
          </div>
          <span className="text-xs tabular-nums text-[#5a5143] dark:text-[#c8bfa8]">
            {globalResolved.allowedTabs.length} de {ALL_ACCESS_TAB_KEYS.length} abas liberadas no
            acesso livre
          </span>
        </div>

        <p className="mt-1 text-xs text-[#5a5143] dark:text-[#a69d88]">
          Define o que todos os usuários acessam livremente ao entrar no sistema. Abaixo você pode
          marcar permissões extras por membro cadastrado.
        </p>

        <div
          role="group"
          aria-label="Modo de acesso padrão para todos os usuários"
          className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {(
            [
              {
                mode: 'standard' as const,
                title: 'Abas padrão de membro',
                desc: 'Calendário, Bíblia, Leitura, Hinários, Roda e Impressão',
              },
              {
                mode: 'full' as const,
                title: 'Todo o sistema',
                desc: 'Todos os usuários acessam todas as abas',
              },
              {
                mode: 'custom' as const,
                title: 'Abas personalizadas',
                desc: 'Escolha abaixo quais abas ficam liberadas no padrão',
              },
            ] as const
          ).map((option) => {
            const active = normalized.defaultMode === option.mode;
            return (
              <button
                key={option.mode}
                type="button"
                aria-pressed={active}
                onClick={() => handleChangeDefaultMode(option.mode)}
                className={`rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#9a6f18] bg-white text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#171208] dark:text-[#f5dc8e]'
                    : 'border-[#dfd2b5] bg-white/60 text-[#4b4234] hover:border-[#b98c2b] dark:border-[#342911] dark:bg-black/40 dark:text-[#c8bfa8] dark:hover:border-[#7a6022]'
                }`}
              >
                <span className="block text-xs font-semibold">{option.title}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-[#6b5f4d] dark:text-[#a69d88]">
                  {option.desc}
                </span>
              </button>
            );
          })}
        </div>

        {normalized.defaultMode === 'custom' && (
          <div className="mt-4 border-t border-[#dfd2b5] pt-4 dark:border-[#3a2e13]">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#1c1812] dark:text-[#f5efe0]">
                Marque as abas liberadas por padrão:
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...normalized,
                      defaultMode: 'custom',
                      defaultTabs: [...ALL_ACCESS_TAB_KEYS],
                    })
                  }
                  className="text-[11px] font-medium text-[#9a6f18] underline-offset-2 hover:underline dark:text-[#d9b24c]"
                >
                  Marcar todas
                </button>
                <span className="text-[#c8bfa8] dark:text-[#4a3a14]">·</span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...normalized,
                      defaultMode: 'custom',
                      defaultTabs: [...DEFAULT_MEMBER_ACCESS_TABS],
                    })
                  }
                  className="text-[11px] font-medium text-[#5a5143] underline-offset-2 hover:underline dark:text-[#a69d88]"
                >
                  Restaurar padrão
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {SYSTEM_ACCESS_TABS.map((tab) => {
                const checked = normalized.defaultTabs.includes(tab.key);
                const inputId = `default-tab-${tab.key}`;
                return (
                  <label
                    key={tab.key}
                    htmlFor={inputId}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                      checked
                        ? 'border-[#b98c2b]/70 bg-white text-[#1c1812] dark:border-[#d9b24c]/60 dark:bg-[#141008] dark:text-[#f5efe0]'
                        : 'border-[#e5dac2] bg-white/50 text-[#5a5143] hover:border-[#cbb78c] dark:border-[#2d230f] dark:bg-black/30 dark:text-[#a69d88]'
                    }`}
                  >
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleDefaultTab(tab.key)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <span className="min-w-0">
                      <span className="block font-medium leading-tight">{tab.shortLabel}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[#6b5f4d] dark:text-[#a69d88]">
                        {tab.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Block 2: Individual Member Autonomy */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Member Directory List */}
        <div className="flex flex-col rounded-xl border border-[#dfd2b5] bg-[#faf7f0] dark:border-[#4a3a14]/70 dark:bg-black/60 lg:col-span-5">
          <div className="space-y-2.5 border-b border-[#dfd2b5] p-3.5 dark:border-[#3a2e13]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                Usuários do Cadastro de Membros
              </h3>
              <div className="flex items-center gap-2.5">
                {onOpenMembers && (
                  <button
                    type="button"
                    onClick={onOpenMembers}
                    className="text-[11px] font-semibold text-[#9a6f18] underline-offset-2 hover:underline dark:text-[#f5dc8e]"
                  >
                    + Cadastrar membro
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={onlyCustomFilter}
                  onClick={() => setOnlyCustomFilter((prev) => !prev)}
                  className={`text-[11px] font-medium transition-colors ${
                    onlyCustomFilter
                      ? 'text-[#9a6f18] underline underline-offset-2 dark:text-[#f5dc8e]'
                      : 'text-[#6b5f4d] hover:text-[#1c1812] dark:text-[#a69d88] dark:hover:text-[#f5efe0]'
                  }`}
                >
                  {onlyCustomFilter ? 'Mostrando personalizados' : 'Filtrar personalizados'}
                </button>
              </div>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c715e] dark:text-[#a69d88]"
                aria-hidden="true"
              />
              <label htmlFor="member-access-search" className="sr-only">
                Buscar membro por nome ou telefone
              </label>
              <input
                id="member-access-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome ou telefone..."
                className="min-h-[38px] w-full rounded-lg border border-[#dfd2b5] bg-white pl-8 pr-3 text-xs text-[#1c1812] placeholder:text-[#8a7d68] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#a69d88] dark:focus:border-[#d9b24c]"
              />
            </div>
          </div>

          <div
            role="list"
            aria-label="Lista de membros para configurar permissões"
            className="max-h-[460px] divide-y divide-[#e5dac2] overflow-y-auto dark:divide-[#2d230f]"
          >
            {filteredDirectory.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                {directory.length === 0
                  ? 'Nenhum membro cadastrado ainda. Cadastre membros em Painel do Guia → Membros.'
                  : 'Nenhum usuário encontrado com este filtro.'}
              </div>
            ) : (
              filteredDirectory.map((member) => {
                const isSelected = member.memberKey === effectiveSelectedKey;
                const status = getMemberStatusLabel(member.memberKey, member.coupleId);
                return (
                  <button
                    key={member.memberKey}
                    type="button"
                    role="listitem"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => setSelectedMemberKey(member.memberKey)}
                    className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-white text-[#7a540e] dark:bg-[#171208] dark:text-[#f5dc8e]'
                        : 'hover:bg-white/60 dark:hover:bg-[#100d07]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                        {member.displayName}
                      </p>
                      <p className="truncate text-[11px] tabular-nums text-[#6b5f4d] dark:text-[#a69d88]">
                        {member.hasPhone
                          ? member.phoneMasked
                          : 'Sem telefone cadastrado'}
                        {member.coupleNames !== member.displayName
                          ? ` · ${member.coupleNames}`
                          : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap text-[11px] font-medium tabular-nums ${
                        status.tone === 'full'
                          ? 'text-[#15803d] dark:text-[#72e0a1]'
                          : status.tone === 'custom'
                            ? 'text-[#9a6f18] dark:text-[#f5dc8e]'
                            : 'text-[#7c715e] dark:text-[#a69d88]'
                      }`}
                    >
                      {status.text}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Selected Member Permissions Editor */}
        <div className="rounded-xl border border-[#dfd2b5] bg-[#faf7f0] p-4 dark:border-[#4a3a14]/70 dark:bg-black/60 lg:col-span-7">
          {!selectedMember || !selectedResolved ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center text-xs text-[#6b5f4d] dark:text-[#a69d88]">
              <UserCheck className="mb-2 h-6 w-6 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <p>Selecione um usuário na lista ao lado para liberar ou restringir abas.</p>
            </div>
          ) : (
            <div>
              {/* Selected user header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#dfd2b5] pb-3.5 dark:border-[#3a2e13]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Shield
                      className="h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]"
                      aria-hidden="true"
                    />
                    <h3 className="truncate text-sm font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                      {selectedMember.displayName}
                    </h3>
                  </div>
                  <p className="mt-0.5 text-xs tabular-nums text-[#5a5143] dark:text-[#a69d88]">
                    {selectedMember.hasPhone
                      ? `Telefone de login: ${selectedMember.phoneMasked}`
                      : 'Cadastre um telefone em Membros para este usuário fazer login'}
                    {selectedMember.coupleNames !== selectedMember.displayName
                      ? ` · Casal: ${selectedMember.coupleNames}`
                      : ''}
                  </p>
                </div>

                <div className="text-left text-xs tabular-nums sm:text-right">
                  <span className="block font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                    {selectedResolved.allowedTabs.length} de {ALL_ACCESS_TAB_KEYS.length} abas
                  </span>
                  <span className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                    {selectedMode === 'default'
                      ? 'Seguindo padrão do sistema'
                      : selectedMode === 'full'
                        ? 'Autonomia total liberada'
                        : 'Abas personalizadas'}
                  </span>
                </div>
              </div>

              {/* Per-user mode selector */}
              <div
                role="group"
                aria-label={`Nível de autonomia de ${selectedMember.displayName}`}
                className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3"
              >
                {(
                  [
                    {
                      mode: 'default' as const,
                      label: 'Seguir padrão',
                      hint: 'Usa a regra geral',
                    },
                    {
                      mode: 'full' as const,
                      label: 'Todo o sistema',
                      hint: 'Libera todas as abas',
                    },
                    {
                      mode: 'custom' as const,
                      label: 'Abas selecionadas',
                      hint: 'Escolher manualmente',
                    },
                  ] as const
                ).map((item) => {
                  const active = selectedMode === item.mode;
                  return (
                    <button
                      key={item.mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSetMemberMode(item.mode)}
                      className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-[#9a6f18] bg-white text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#171208] dark:text-[#f5dc8e]'
                          : 'border-[#dfd2b5] bg-white/60 text-[#4b4234] hover:border-[#b98c2b] dark:border-[#342911] dark:bg-black/40 dark:text-[#c8bfa8] dark:hover:border-[#7a6022]'
                      }`}
                    >
                      <span className="block text-xs font-semibold">{item.label}</span>
                      <span className="block text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                        {item.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick actions */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#6b5f4d] dark:text-[#a69d88]">
                  Clique em qualquer aba abaixo para liberar ou bloquear para este usuário:
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleApplyMemberPreset(ALL_ACCESS_TAB_KEYS)}
                    className="inline-flex items-center gap-1 font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
                  >
                    <CheckSquare className="h-3 w-3" aria-hidden="true" />
                    <span>Marcar todas</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyMemberPreset(DEFAULT_MEMBER_ACCESS_TABS)}
                    className="inline-flex items-center gap-1 font-medium text-[#5a5143] hover:underline dark:text-[#c8bfa8]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Somente padrão</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyMemberPreset([])}
                    className="inline-flex items-center gap-1 font-medium text-[#6b5f4d] hover:underline dark:text-[#a69d88]"
                  >
                    <Square className="h-3 w-3" aria-hidden="true" />
                    <span>Desmarcar todas</span>
                  </button>
                </div>
              </div>

              {/* Grouped Tab Checkboxes */}
              <div className="mt-3.5 space-y-4">
                {GROUP_ORDER.map((group) => {
                  const groupTabs = SYSTEM_ACCESS_TABS.filter((t) => t.group === group);
                  return (
                    <div key={group}>
                      <p className="mb-2 text-[11px] font-semibold tracking-wide text-[#7c715e] dark:text-[#a69d88]">
                        {GROUP_LABELS[group]}
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {groupTabs.map((tab) => {
                          const checked = selectedResolved.allowedTabs.includes(tab.key);
                          const inputId = `member-tab-${selectedMember.memberKey}-${tab.key}`;
                          return (
                            <label
                              key={tab.key}
                              htmlFor={inputId}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                checked
                                  ? 'border-[#b98c2b]/70 bg-white text-[#1c1812] dark:border-[#d9b24c]/60 dark:bg-[#141008] dark:text-[#f5efe0]'
                                  : 'border-[#e5dac2] bg-white/50 text-[#5a5143] hover:border-[#cbb78c] dark:border-[#2d230f] dark:bg-black/30 dark:text-[#a69d88]'
                              }`}
                            >
                              <input
                                id={inputId}
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleMemberTab(tab.key)}
                                className="mt-0.5 h-4 w-4 shrink-0 accent-[#9a6f18] dark:accent-[#d9b24c]"
                              />
                              <span className="min-w-0">
                                <span className="block font-medium leading-tight">
                                  {tab.shortLabel}
                                </span>
                                <span className="mt-0.5 block text-[11px] leading-snug text-[#6b5f4d] dark:text-[#a69d88]">
                                  {tab.description}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="mt-4 border-t border-[#dfd2b5] pt-3 text-[11px] leading-relaxed text-[#6b5f4d] dark:border-[#3a2e13] dark:text-[#a69d88]">
                Nota de segurança: mesmo quando a aba <strong>Configurações</strong> é liberada
                para um membro, a alteração da senha administrativa e o controle de permissões
                continuam exclusivos do administrador principal.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
