import { useMemo, useState } from 'react';
import { CheckSquare, RotateCcw, Shield, Square, X } from 'lucide-react';
import type {
  AccessTabKey,
  GroupCouple,
  MemberAccessConfig,
  MemberAccessMode,
} from '../types/calendar';
import {
  ALL_ACCESS_TAB_KEYS,
  DEFAULT_MEMBER_ACCESS_TABS,
  SYSTEM_ACCESS_TABS,
  getCoupleAccessIdentities,
  normalizeMemberAccessConfig,
  resolveMemberAllowedTabs,
  sanitizeAccessTabList,
  updateMemberAccessRule,
} from '../utils/memberAccessPermissions';

interface InlineCouplePermissionsEditorProps {
  couple: GroupCouple;
  config: MemberAccessConfig | undefined;
  onChangeConfig: (next: MemberAccessConfig) => void;
  onClose?: () => void;
  titlePrefix?: string;
}

export function InlineCouplePermissionsEditor({
  couple,
  config,
  onChangeConfig,
  onClose,
  titlePrefix,
}: InlineCouplePermissionsEditorProps) {
  const normalized = useMemo(() => normalizeMemberAccessConfig(config), [config]);
  const identities = useMemo(() => getCoupleAccessIdentities(couple), [couple]);
  const [activeKey, setActiveKey] = useState<string>(() => identities[0]?.memberKey ?? '');

  const effectiveKey = useMemo(() => {
    if (activeKey && identities.some((item) => item.memberKey === activeKey)) {
      return activeKey;
    }
    return identities[0]?.memberKey ?? '';
  }, [activeKey, identities]);

  const activeIdentity = identities.find((item) => item.memberKey === effectiveKey) ?? null;

  const directRule = activeIdentity ? normalized.rulesByMemberKey[activeIdentity.memberKey] : undefined;
  const activeMode: MemberAccessMode = directRule ? directRule.mode : 'default';

  const resolved = useMemo(() => {
    if (!activeIdentity) return null;
    return resolveMemberAllowedTabs({
      config: normalized,
      memberKey: activeIdentity.memberKey,
      coupleId: activeIdentity.coupleId,
    });
  }, [normalized, activeIdentity]);

  if (!activeIdentity || !resolved) return null;

  const applyMode = (mode: MemberAccessMode) => {
    if (mode === 'default') {
      onChangeConfig(updateMemberAccessRule(normalized, activeIdentity.memberKey, null));
      return;
    }
    if (mode === 'full') {
      onChangeConfig(
        updateMemberAccessRule(normalized, activeIdentity.memberKey, {
          mode: 'full',
          tabs: [...ALL_ACCESS_TAB_KEYS],
        })
      );
      return;
    }
    onChangeConfig(
      updateMemberAccessRule(normalized, activeIdentity.memberKey, {
        mode: 'custom',
        tabs: sanitizeAccessTabList(resolved.allowedTabs),
      })
    );
  };

  const toggleTab = (tabKey: AccessTabKey) => {
    const next = new Set<AccessTabKey>(resolved.allowedTabs);
    if (next.has(tabKey)) {
      next.delete(tabKey);
    } else {
      next.add(tabKey);
    }
    onChangeConfig(
      updateMemberAccessRule(normalized, activeIdentity.memberKey, {
        mode: 'custom',
        tabs: sanitizeAccessTabList([...next]),
      })
    );
  };

  const applyPreset = (tabs: readonly AccessTabKey[]) => {
    onChangeConfig(
      updateMemberAccessRule(normalized, activeIdentity.memberKey, {
        mode: 'custom',
        tabs: sanitizeAccessTabList([...tabs]),
      })
    );
  };

  return (
    <div
      data-testid={`inline-permissions-editor-${couple.id}`}
      className="rounded-xl border border-[#b98c2b]/70 bg-[#faf7f0] p-4 text-xs text-[#1c1812] dark:border-[#8f6f22] dark:bg-[#0b0905] dark:text-[#f5efe0]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#dfd2b5] pb-3 dark:border-[#3a2e13]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[#9a6f18] dark:text-[#d9b24c]">
            <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="font-semibold">
              {titlePrefix || 'Permissões de Acesso às Abas'} · {activeIdentity.displayName}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#5a5143] dark:text-[#a69d88]">
            {resolved.allowedTabs.length} de {ALL_ACCESS_TAB_KEYS.length} abas liberadas ·{' '}
            {activeMode === 'default'
              ? 'Seguindo acesso livre padrão'
              : activeMode === 'full'
                ? 'Todo o sistema liberado'
                : 'Abas personalizadas'}
            {activeIdentity.hasPhone ? ` · Telefone: ${activeIdentity.phoneMasked}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {identities.length > 1 && (
            <div className="flex items-center gap-1 rounded-lg border border-[#dfd2b5] bg-white p-0.5 dark:border-[#3a2e13] dark:bg-black">
              {identities.map((idItem) => {
                const selected = idItem.memberKey === effectiveKey;
                return (
                  <button
                    key={idItem.memberKey}
                    type="button"
                    onClick={() => setActiveKey(idItem.memberKey)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      selected
                        ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                        : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5efe0]'
                    }`}
                  >
                    {idItem.displayName}
                  </button>
                );
              })}
            </div>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar permissões"
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#dfd2b5] bg-white px-2 text-[11px] font-medium text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2e13] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Concluir</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode buttons */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {(
          [
            { mode: 'default' as const, label: 'Acesso livre padrão', hint: 'Usa o padrão do sistema' },
            { mode: 'full' as const, label: 'Todo o sistema', hint: 'Libera todas as abas' },
            { mode: 'custom' as const, label: 'Abas selecionadas', hint: 'Marcar manualmente' },
          ] as const
        ).map((item) => {
          const active = activeMode === item.mode;
          return (
            <button
              key={item.mode}
              type="button"
              aria-pressed={active}
              onClick={() => applyMode(item.mode)}
              className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                active
                  ? 'border-[#9a6f18] bg-white text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#171208] dark:text-[#f5dc8e]'
                  : 'border-[#dfd2b5] bg-white/60 text-[#4b4234] hover:border-[#b98c2b] dark:border-[#342911] dark:bg-black/40 dark:text-[#c8bfa8] dark:hover:border-[#7a6022]'
              }`}
            >
              <span className="block text-xs font-semibold">{item.label}</span>
              <span className="block text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">{item.hint}</span>
            </button>
          );
        })}
      </div>

      {/* Quick actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="text-[#6b5f4d] dark:text-[#a69d88]">
          Marque as abas liberadas para {activeIdentity.displayName}:
        </span>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => applyPreset(ALL_ACCESS_TAB_KEYS)}
            className="inline-flex items-center gap-1 font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
          >
            <CheckSquare className="h-3 w-3" aria-hidden="true" />
            <span>Marcar todas</span>
          </button>
          <button
            type="button"
            onClick={() => applyPreset(DEFAULT_MEMBER_ACCESS_TABS)}
            className="inline-flex items-center gap-1 font-medium text-[#5a5143] hover:underline dark:text-[#c8bfa8]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Somente padrão</span>
          </button>
          <button
            type="button"
            onClick={() => applyPreset([])}
            className="inline-flex items-center gap-1 font-medium text-[#6b5f4d] hover:underline dark:text-[#a69d88]"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
            <span>Desmarcar todas</span>
          </button>
        </div>
      </div>

      {/* Tab checkboxes */}
      <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {SYSTEM_ACCESS_TABS.map((tab) => {
          const checked = resolved.allowedTabs.includes(tab.key);
          const inputId = `inline-perm-${activeIdentity.memberKey}-${tab.key}`;
          return (
            <label
              key={tab.key}
              htmlFor={inputId}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
                checked
                  ? 'border-[#b98c2b]/70 bg-white text-[#1c1812] dark:border-[#d9b24c]/60 dark:bg-[#141008] dark:text-[#f5efe0]'
                  : 'border-[#e5dac2] bg-white/50 text-[#5a5143] hover:border-[#cbb78c] dark:border-[#2d230f] dark:bg-black/30 dark:text-[#a69d88]'
              }`}
            >
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                onChange={() => toggleTab(tab.key)}
                className="h-4 w-4 shrink-0 accent-[#9a6f18] dark:accent-[#d9b24c]"
              />
              <span className="truncate text-xs font-medium">{tab.shortLabel}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
