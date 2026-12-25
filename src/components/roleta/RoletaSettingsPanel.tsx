import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Disc3,
  History,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { createDefaultRoletaSettings } from '../../data/roletaSeed';
import { GroupCouple } from '../../types/calendar';
import {
  RepetitionPolicy,
  RoletaBibleVersion,
  RoletaCategory,
  RoletaCategoryIconId,
  RoletaClosureModel,
  RoletaDifficulty,
  RoletaParticipationOrder,
  RoletaPlayScope,
  RoletaSettings,
  RoletaSoundProfileId,
  SpecialResourcesMode,
  WheelDrawMode,
} from '../../types/roleta';
import { createDeterministicId } from '../../utils/roletaEngine';
import {
  DEFAULT_ROLETA_SOUND_PROFILE_ID,
  ROLETA_SOUND_PROFILES,
  normalizeSoundVolume,
  previewRoletaSoundProfile,
} from '../../utils/roletaSound';

interface RoletaSettingsPanelProps {
  settings: RoletaSettings;
  categories: RoletaCategory[];
  couples: GroupCouple[];
  isAdmin: boolean;
  historyCount?: number;
  auditLogCount?: number;
  questionsCount?: number;
  hasActiveRound?: boolean;
  onSaveSettings: (next: RoletaSettings) => void;
  onSaveCategories: (next: RoletaCategory[]) => void;
  onResetAllHistories?: () => void;
  onNotify: (message: string) => void;
}

const COLOR_PRESETS = [
  '#b88928',
  '#9e3a2b',
  '#2c6e58',
  '#3c5a8a',
  '#6b478f',
  '#a65b2a',
  '#2d7b7b',
  '#7c3f58',
];

const ICON_OPTIONS: Array<{ id: RoletaCategoryIconId; label: string }> = [
  { id: 'heart', label: 'Coração' },
  { id: 'home', label: 'Lar' },
  { id: 'book', label: 'Bíblia' },
  { id: 'users', label: 'Casal/Grupo' },
  { id: 'crown', label: 'Coroa' },
  { id: 'star', label: 'Estrela' },
  { id: 'flame', label: 'Fé' },
  { id: 'shield', label: 'Aliança' },
  { id: 'sparkles', label: 'Destaque' },
  { id: 'church', label: 'Igreja' },
];

export const RoletaSettingsPanel: React.FC<RoletaSettingsPanelProps> = ({
  settings,
  categories,
  couples,
  isAdmin,
  historyCount = 0,
  auditLogCount = 0,
  questionsCount = 0,
  hasActiveRound = false,
  onSaveSettings,
  onSaveCategories,
  onResetAllHistories,
  onNotify,
}) => {
  const activeCouples = useMemo(() => couples.filter((c) => c.active), [couples]);

  const [draftSettings, setDraftSettings] = useState<RoletaSettings>(() => ({
    ...settings,
    scoring: { ...settings.scoring },
    savedParticipantIds: [...(settings.savedParticipantIds ?? [])],
    savedCategoryIds: [...(settings.savedCategoryIds ?? [])],
  }));

  useEffect(() => {
    setDraftSettings({
      ...settings,
      scoring: { ...settings.scoring },
      savedParticipantIds: [...(settings.savedParticipantIds ?? [])],
      savedCategoryIds: [...(settings.savedCategoryIds ?? [])],
    });
  }, [settings]);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLOR_PRESETS[0]);
  const [newCatIcon, setNewCatIcon] = useState<RoletaCategoryIconId>('book');
  const [showScoringDetails, setShowScoringDetails] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmedChecked, setResetConfirmedChecked] = useState(false);

  const activeCategoriesCount = useMemo(
    () => categories.filter((c) => c.active).length,
    [categories]
  );

  const totalHistoryItems = historyCount + auditLogCount + (hasActiveRound ? 1 : 0);

  const handleOpenResetModal = () => {
    if (!isAdmin || !onResetAllHistories) return;
    setResetConfirmedChecked(false);
    setShowResetModal(true);
  };

  const handleConfirmResetHistories = () => {
    if (!isAdmin || !onResetAllHistories || !resetConfirmedChecked) return;
    onResetAllHistories();
    setShowResetModal(false);
    setResetConfirmedChecked(false);
  };

  const selectedParticipantSet = useMemo(() => {
    if (draftSettings.savedParticipantIds.length === 0) {
      return new Set(activeCouples.map((c) => c.id));
    }
    return new Set(draftSettings.savedParticipantIds);
  }, [draftSettings.savedParticipantIds, activeCouples]);

  const toggleParticipant = (coupleId: string) => {
    if (!isAdmin) return;
    const currentList =
      draftSettings.savedParticipantIds.length === 0
        ? activeCouples.map((c) => c.id)
        : draftSettings.savedParticipantIds;

    const next = currentList.includes(coupleId)
      ? currentList.length > 1
        ? currentList.filter((id) => id !== coupleId)
        : currentList
      : [...currentList, coupleId];

    setDraftSettings({ ...draftSettings, savedParticipantIds: next });
  };

  const handleSelectAllActiveCouples = () => {
    if (!isAdmin) return;
    setDraftSettings({
      ...draftSettings,
      savedParticipantIds: activeCouples.map((c) => c.id),
    });
  };

  const handleSaveAllSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const activeCatIds = categories.filter((c) => c.active).map((c) => c.id);
    onSaveSettings({
      ...draftSettings,
      savedCategoryIds: activeCatIds,
    });
    onNotify('Configurações da Roleta da Verdade salvas e aplicadas automaticamente!');
  };

  const handleRestoreQuickPreset = () => {
    if (!isAdmin) return;
    const preset = createDefaultRoletaSettings();
    const activeCatIds = categories.filter((c) => c.active).map((c) => c.id);
    const merged: RoletaSettings = {
      ...preset,
      savedParticipantIds: activeCouples.map((c) => c.id),
      savedCategoryIds: activeCatIds,
    };
    setDraftSettings(merged);
    onSaveSettings(merged);
    onNotify('Configuração padrão rápida restaurada e salva!');
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    if (clean.length < 3) return;
    const cat: RoletaCategory = {
      id: createDeterministicId('cat'),
      name: clean,
      description: newCatDesc.trim() || 'Categoria personalizada do GP Aliança com Deus.',
      color: newCatColor,
      icon: newCatIcon,
      active: true,
      priority: 3,
      isDefault: false,
    };
    onSaveCategories([cat, ...categories]);
    setNewCatName('');
    setNewCatDesc('');
    onNotify(`Categoria "${clean}" adicionada à roleta.`);
  };

  const updateCategory = (id: string, patch: Partial<RoletaCategory>) => {
    onSaveCategories(categories.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const removeCategory = (id: string) => {
    onSaveCategories(categories.filter((c) => c.id !== id));
    onNotify('Categoria personalizada removida.');
  };

  return (
    <div className="space-y-6" data-testid="roleta-settings-panel">
      {/* Admin Notice */}
      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-xs text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Modo consulta: você pode visualizar a configuração atual. Entre como{' '}
            <strong>Administrador / Guia</strong> na barra lateral para editar, salvar ou zerar
            históricos.
          </span>
        </div>
      )}

      {/* Quick Operational Overview Bar */}
      <div
        className="grid grid-cols-2 gap-3 rounded-2xl border border-[#3d3118] bg-[#14110b] p-4 sm:grid-cols-4"
        data-testid="roleta-settings-summary"
      >
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#b9ae98]">
            Rodadas no Histórico
          </p>
          <p
            data-testid="roleta-settings-history-count"
            className="mt-1 text-2xl font-bold text-[#f5dc8e] tabular-nums"
          >
            {historyCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8c806a]">
            {hasActiveRound ? '1 rodada ativa em andamento' : 'Nenhuma rodada ativa'}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#b9ae98]">
            Registros de Auditoria
          </p>
          <p
            data-testid="roleta-settings-audit-count"
            className="mt-1 text-2xl font-bold text-[#f7f2e7] tabular-nums"
          >
            {auditLogCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8c806a]">Correções e ajustes registrados</p>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#b9ae98]">
            Categorias Ativas
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-300 tabular-nums">
            {activeCategoriesCount}/{categories.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8c806a]">
            {draftSettings.wheelSectorCount} fatias visíveis na roleta
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#b9ae98]">
            Banco de Perguntas
          </p>
          <p className="mt-1 text-2xl font-bold text-[#f7f2e7] tabular-nums">
            {questionsCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8c806a]">Preservado ao zerar históricos</p>
        </div>
      </div>

      {/* Main Consolidated Configuration Form (10 Essential Items) */}
      <form
        onSubmit={handleSaveAllSettings}
        className="space-y-6 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2c2416] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              <Settings className="h-4 w-4" />
              <span>Configuração Única &amp; Reaproveitamento Automático</span>
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#f7f2e7]">
              Configurações da Roleta da Verdade
            </h2>
            <p className="mt-1 text-xs text-[#b9ae98]">
              Configure uma única vez: a tela principal usa estas preferências automaticamente ao
              clicar em <strong>GIRAR ROLETA</strong>.
            </p>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="roleta-restore-preset-btn"
                onClick={handleRestoreQuickPreset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3.5 py-2.5 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restaurar Padrão Rápido</span>
              </button>
              <button
                type="submit"
                data-testid="roleta-save-settings-btn"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-5 py-2.5 text-sm font-bold text-[#0e0c08] hover:brightness-110"
              >
                <Save className="h-4 w-4" />
                <span>Salvar Alterações</span>
              </button>
            </div>
          )}
        </div>

        {/* Core Parameters Grid (Items 2, 3, 5, 6, 8, 9, 10) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Item 2: Perguntas por reunião */}
          <div>
            <label
              htmlFor="cfg-question-count"
              className="mb-1 block text-xs font-semibold text-[#c8bda6]"
            >
              2. Perguntas por Reunião
            </label>
            <input
              id="cfg-question-count"
              disabled={!isAdmin}
              type="number"
              min={2}
              max={40}
              value={draftSettings.defaultQuestionCount}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  defaultQuestionCount: Math.max(2, Math.min(40, Number(e.target.value) || 8)),
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs tabular-nums text-[#f7f2e7] disabled:opacity-60"
            />
          </div>

          {/* Item 3: Dificuldade padrão */}
          <div>
            <label
              htmlFor="cfg-default-difficulty"
              className="mb-1 block text-xs font-semibold text-[#c8bda6]"
            >
              3. Nível de Dificuldade Padrão
            </label>
            <select
              id="cfg-default-difficulty"
              disabled={!isAdmin}
              value={draftSettings.defaultDifficulty}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  defaultDifficulty: e.target.value as 'all' | RoletaDifficulty,
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
            >
              <option value="all">Misto (todos os níveis)</option>
              <option value="facil">Fácil</option>
              <option value="intermediaria">Intermediária</option>
              <option value="dificil">Difícil</option>
            </select>
          </div>

          {/* Item 5: Ordem de participação */}
          <div>
            <label
              htmlFor="cfg-participation-order"
              className="mb-1 block text-xs font-semibold text-[#c8bda6]"
            >
              5. Ordem de Participação
            </label>
            <select
              id="cfg-participation-order"
              disabled={!isAdmin}
              value={draftSettings.participationOrder}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  participationOrder: e.target.value as RoletaParticipationOrder,
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
            >
              <option value="sequencia">Sequência da lista de casais</option>
              <option value="sorteio">Sorteio automático a cada rodada</option>
            </select>
          </div>

          {/* Item 6: Modo de participação */}
          <div>
            <label
              htmlFor="cfg-play-scope"
              className="mb-1 block text-xs font-semibold text-[#c8bda6]"
            >
              6. Modo de Participação
            </label>
            <select
              id="cfg-play-scope"
              disabled={!isAdmin}
              value={draftSettings.playScope}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  playScope: e.target.value as RoletaPlayScope,
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
            >
              <option value="casal">Em Casal (marido e esposa juntos)</option>
              <option value="individual">Individual (sorteia um cônjuge por vez)</option>
            </select>
          </div>

          {/* Item 10: Modelo de encerramento e relatório */}
          <div>
            <label
              htmlFor="cfg-closure-model"
              className="mb-1 block text-xs font-semibold text-[#c8bda6]"
            >
              10. Modelo de Encerramento e Relatório
            </label>
            <select
              id="cfg-closure-model"
              disabled={!isAdmin}
              value={draftSettings.closureModel}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  closureModel: e.target.value as RoletaClosureModel,
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
            >
              <option value="resumo_educativo">Resumo Educativo da Noite</option>
              <option value="completo_pdf">Resumo Completo com Exportação PDF</option>
              <option value="silencioso">Encerramento Direto (salvar no histórico)</option>
            </select>
          </div>

          {/* Wheel Display & Bible Version */}
          <div>
            <label
              htmlFor="cfg-bible-version"
              className="mb-1 block text-xs font-semibold text-[#c8bda6]"
            >
              Versão Bíblica &amp; Sorteio da Roleta
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                id="cfg-bible-version"
                disabled={!isAdmin}
                value={draftSettings.defaultBibleVersion}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    defaultBibleVersion: e.target.value as RoletaBibleVersion,
                  })
                }
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-2.5 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
              >
                <option value="ARA">ARA</option>
                <option value="ARC">ARC</option>
                <option value="NVI">NVI</option>
                <option value="NAA">NAA</option>
                <option value="NVT">NVT</option>
                <option value="ACF">ACF</option>
              </select>
              <select
                aria-label="Modo de sorteio da roleta"
                disabled={!isAdmin}
                value={draftSettings.wheelDrawMode}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    wheelDrawMode: e.target.value as WheelDrawMode,
                  })
                }
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-2.5 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
              >
                <option value="category">Por Categoria</option>
                <option value="modality">Por Modalidade</option>
                <option value="full">Completo</option>
              </select>
            </div>
          </div>
        </div>

        {/* Items 7, 8, 9: Pontuação, Repetição, Tempo Opcional */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Item 7: Pontuação ativada ou desativada */}
          <div className="space-y-2.5 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#f5dc8e]">
              7. Pontuação &amp; Privacidade
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#f7f2e7]">
              <input
                disabled={!isAdmin}
                type="checkbox"
                data-testid="cfg-scoring-enabled-toggle"
                checked={draftSettings.scoringEnabled}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, scoringEnabled: e.target.checked })
                }
                className="accent-[#d9b24c]"
              />
              <span>Ativar pontuação nas rodadas</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#c8bda6]">
              <input
                disabled={!isAdmin || !draftSettings.scoringEnabled}
                type="checkbox"
                checked={draftSettings.autoSyncToRanking}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, autoSyncToRanking: e.target.checked })
                }
                className="accent-[#d9b24c]"
              />
              <span>Integrar pontos ao histórico do GP</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#c8bda6]">
              <input
                disabled={!isAdmin || !draftSettings.scoringEnabled}
                type="checkbox"
                checked={draftSettings.publicRankingAuthorized}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    publicRankingAuthorized: e.target.checked,
                  })
                }
                className="accent-[#d9b24c]"
              />
              <span>Autorizar exibição de ranking público (padrão desativado)</span>
            </label>
          </div>

          {/* Item 8: Controle de repetição */}
          <div className="space-y-2.5 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#f5dc8e]">
              8. Repetição de Perguntas
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#f7f2e7]">
              <input
                disabled={!isAdmin}
                type="checkbox"
                checked={draftSettings.allowRepetition}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, allowRepetition: e.target.checked })
                }
                className="accent-[#d9b24c]"
              />
              <span>Permitir repetição de perguntas</span>
            </label>
            <div>
              <label
                htmlFor="cfg-repetition-policy"
                className="mb-1 block text-[11px] font-semibold text-[#a79c84]"
              >
                Regra quando bloqueada
              </label>
              <select
                id="cfg-repetition-policy"
                disabled={!isAdmin || draftSettings.allowRepetition}
                value={draftSettings.repetitionPolicy}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    repetitionPolicy: e.target.value as RepetitionPolicy,
                  })
                }
                className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-2.5 py-1.5 text-xs text-[#f7f2e7] disabled:opacity-50"
              >
                <option value="same_round">Não repetir na mesma rodada</option>
                <option value="same_meeting">Não repetir na mesma reunião</option>
                <option value="same_month">Não repetir no mesmo mês</option>
                <option value="same_year">Não repetir no mesmo ano</option>
              </select>
            </div>
          </div>

          {/* Item 9: Tempo opcional para resposta */}
          <div className="space-y-2.5 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#f5dc8e]">
              9. Tempo Opcional de Resposta
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#f7f2e7]">
              <input
                disabled={!isAdmin}
                type="checkbox"
                data-testid="cfg-timer-enabled-toggle"
                checked={draftSettings.timerEnabled}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, timerEnabled: e.target.checked })
                }
                className="accent-[#d9b24c]"
              />
              <span>Exibir cronômetro na pergunta</span>
            </label>
            <div>
              <label
                htmlFor="cfg-timer-sec"
                className="mb-1 block text-[11px] font-semibold text-[#a79c84]"
              >
                Tempo padrão (segundos)
              </label>
              <input
                id="cfg-timer-sec"
                disabled={!isAdmin || !draftSettings.timerEnabled}
                type="number"
                min={10}
                max={180}
                value={draftSettings.defaultTimerSec}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    defaultTimerSec: Math.max(10, Math.min(180, Number(e.target.value) || 45)),
                  })
                }
                className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-2.5 py-1.5 text-xs tabular-nums text-[#f7f2e7] disabled:opacity-50"
              />
            </div>
          </div>
        </div>

        {/* Item 4: Casais participantes (Cadastro oficial de Membros) */}
        <div className="space-y-3 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f5dc8e]">
              <Users className="h-4 w-4" />
              <span>
                4. Casais Participantes ({selectedParticipantSet.size}/{activeCouples.length} ativos
                do cadastro oficial)
              </span>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={handleSelectAllActiveCouples}
                className="text-xs font-semibold text-[#d9b24c] hover:underline"
              >
                Selecionar todos os casais ativos
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#9e937d]">
            Integrado diretamente ao cadastro de Membros — sem necessidade de recadastrar casais.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {activeCouples.map((couple) => {
              const checked = selectedParticipantSet.has(couple.id);
              return (
                <label
                  key={couple.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                    checked
                      ? 'border-[#d9b24c]/70 bg-[#1f180d] text-[#f7f2e7]'
                      : 'border-[#2c2416] bg-[#14110b] text-[#9e937d]'
                  }`}
                >
                  <input
                    disabled={!isAdmin}
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleParticipant(couple.id)}
                    className="accent-[#d9b24c]"
                  />
                  <span className="truncate font-medium">{couple.names}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Sound Engine Section: 10 Distinct Loud Audio Profiles + Volume */}
        <div
          className="space-y-4 rounded-xl border border-[#4a3a14]/70 bg-[#0e0c08] p-4"
          data-testid="cfg-sound-section"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f5dc8e]">
              <Volume2 className="h-4 w-4 text-[#d9b24c]" />
              <span>Som da Roleta · 10 Perfis de Áudio Alto</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="cfg-sound-profile"
                data-testid="cfg-sound-profile-select"
                aria-label="Perfil de som da roleta"
                disabled={!isAdmin}
                value={draftSettings.soundProfileId ?? DEFAULT_ROLETA_SOUND_PROFILE_ID}
                onChange={(e) => {
                  const nextId = e.target.value as RoletaSoundProfileId;
                  setDraftSettings({ ...draftSettings, soundProfileId: nextId });
                  previewRoletaSoundProfile(
                    nextId,
                    normalizeSoundVolume(draftSettings.soundVolume)
                  );
                }}
                className="min-h-[36px] rounded-lg border border-[#3a3020] bg-[#14110b] px-3 text-xs font-semibold text-[#f5dc8e] disabled:opacity-60"
              >
                {ROLETA_SOUND_PROFILES.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="cfg-sound-test-btn"
                onClick={() =>
                  previewRoletaSoundProfile(
                    draftSettings.soundProfileId ?? DEFAULT_ROLETA_SOUND_PROFILE_ID,
                    normalizeSoundVolume(draftSettings.soundVolume)
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#d9b24c] bg-[#241c0f] px-3 text-xs font-bold text-[#f5dc8e] transition hover:bg-[#332712]"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Testar Som</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#2c2416] bg-[#14110b] px-3.5 py-2.5">
            <label
              htmlFor="cfg-sound-volume"
              className="text-xs font-semibold text-[#c8bda6]"
            >
              Volume dos efeitos:
            </label>
            <input
              id="cfg-sound-volume"
              data-testid="cfg-sound-volume-slider"
              type="range"
              min={20}
              max={100}
              step={5}
              disabled={!isAdmin}
              value={Math.round(normalizeSoundVolume(draftSettings.soundVolume) * 100)}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  soundVolume: normalizeSoundVolume(Number(e.target.value) / 100),
                })
              }
              className="h-2 w-44 accent-[#d9b24c] disabled:opacity-60"
            />
            <span className="text-xs font-bold tabular-nums text-[#f5dc8e]">
              {Math.round(normalizeSoundVolume(draftSettings.soundVolume) * 100)}%{' '}
              {normalizeSoundVolume(draftSettings.soundVolume) >= 0.85 ? '(Alto)' : ''}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {ROLETA_SOUND_PROFILES.map((profile) => {
              const isSelected =
                (draftSettings.soundProfileId ?? DEFAULT_ROLETA_SOUND_PROFILE_ID) === profile.id;
              return (
                <div
                  key={profile.id}
                  className={`flex flex-col justify-between gap-2 rounded-xl border p-3 transition ${
                    isSelected
                      ? 'border-[#d9b24c] bg-[#21190c]'
                      : 'border-[#2c2416] bg-[#14110b] hover:border-[#4a3a14]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-[#f7f2e7]">{profile.name}</div>
                    <p className="mt-1 text-[11px] leading-snug text-[#a99e87]">
                      {profile.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftSettings({ ...draftSettings, soundProfileId: profile.id });
                          previewRoletaSoundProfile(
                            profile.id,
                            normalizeSoundVolume(draftSettings.soundVolume)
                          );
                        }}
                        className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                          isSelected
                            ? 'bg-[#d9b24c] text-[#0e0c08]'
                            : 'border border-[#3a3020] bg-[#0e0c08] text-[#f5dc8e] hover:border-[#d9b24c]'
                        }`}
                      >
                        {isSelected ? 'Selecionado' : 'Usar'}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Ouvir ${profile.shortName}`}
                      onClick={() =>
                        previewRoletaSoundProfile(
                          profile.id,
                          normalizeSoundVolume(draftSettings.soundVolume)
                        )
                      }
                      className="rounded-lg border border-[#3a3020] bg-[#0e0c08] px-2.5 py-1.5 text-[11px] font-semibold text-[#c8bda6] transition hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                    >
                      Ouvir
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recursos Especiais na Rodada */}
        <div
          className="space-y-3 rounded-xl border border-[#4a3a14]/70 bg-[#0e0c08] p-4"
          data-testid="cfg-special-resources-section"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f5dc8e]">
              <Sparkles className="h-4 w-4 text-[#d9b24c]" />
              <span>Recursos Especiais na Rodada</span>
            </div>
            <span className="text-[11px] text-[#9e937d]">
              Dobro de Pontos · Passa/Repassa · 2ª Chance · Relâmpago · Coringa e mais
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#2c2416] bg-[#14110b] px-3 py-2.5 text-xs text-[#f7f2e7]">
              <input
                disabled={!isAdmin}
                type="checkbox"
                data-testid="cfg-special-resources-toggle"
                checked={draftSettings.specialResourcesEnabled ?? true}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    specialResourcesEnabled: e.target.checked,
                  })
                }
                className="accent-[#d9b24c]"
              />
              <span>
                Ativar Recursos Especiais (Dobro, 2ª Chance, Passa/Repassa, Relâmpago, Coringa...)
              </span>
            </label>
            <div className="rounded-xl border border-[#2c2416] bg-[#14110b] px-3 py-2">
              <label
                htmlFor="cfg-special-resources-mode"
                className="mb-1 block text-[11px] font-semibold text-[#a79c84]"
              >
                Modo de ativação dos recursos
              </label>
              <select
                id="cfg-special-resources-mode"
                data-testid="cfg-special-resources-mode"
                disabled={!isAdmin || !(draftSettings.specialResourcesEnabled ?? true)}
                value={draftSettings.specialResourcesMode ?? 'aleatorio'}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    specialResourcesMode: e.target.value as SpecialResourcesMode,
                  })
                }
                className="w-full rounded-lg border border-[#3a3020] bg-[#0e0c08] px-2.5 py-1.5 text-xs text-[#f7f2e7] disabled:opacity-50"
              >
                <option value="aleatorio">Sorteio equilibrado automático</option>
                <option value="manual">Ativação manual pelo apresentador</option>
              </select>
            </div>
          </div>
        </div>

        {/* Audio, Accessibility & Wheel Sector Preferences */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: 'usePriorityWeighting' as const, label: 'Usar peso nas categorias' },
            { key: 'silentMode' as const, label: 'Modo silencioso (sem som)' },
            { key: 'familyMode' as const, label: 'Permitir visitantes na rodada' },
            { key: 'accessibilityMode' as const, label: 'Fonte ampliada (A+)' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3 py-2.5 text-xs text-[#f7f2e7]"
            >
              <input
                disabled={!isAdmin}
                type="checkbox"
                checked={draftSettings[item.key]}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, [item.key]: e.target.checked })
                }
                className="accent-[#d9b24c]"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>

        {/* Collapsible Scoring Table (only relevant when scoringEnabled) */}
        {draftSettings.scoringEnabled && (
          <div className="space-y-3 border-t border-[#2c2416] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
                <Sliders className="h-4 w-4" />
                <span>Tabela de Pontuação (Avançado)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowScoringDetails((v) => !v)}
                className="text-xs font-semibold text-[#d9b24c] hover:underline"
              >
                {showScoringDetails ? 'Ocultar tabela' : 'Ajustar pontos detalhados'}
              </button>
            </div>

            {showScoringDetails && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { key: 'facilPoints' as const, label: 'Fácil (pts)' },
                  { key: 'intermediariaPoints' as const, label: 'Intermediária (pts)' },
                  { key: 'dificilPoints' as const, label: 'Difícil (pts)' },
                  { key: 'bonusPoints' as const, label: 'Pergunta Bônus' },
                  { key: 'finalChallengePoints' as const, label: 'Desafio Final' },
                  { key: 'streakThreshold' as const, label: 'Sequência (acertos)' },
                  { key: 'streakBonusPoints' as const, label: 'Bônus Sequência' },
                  { key: 'speedBonusPoints' as const, label: 'Bônus Rapidez' },
                  { key: 'hintDeductionPoints' as const, label: 'Desconto por Pista' },
                  { key: 'cooperativeDefaultGoal' as const, label: 'Meta Cooperativa' },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="mb-1 block text-[11px] font-semibold text-[#b9ae98]">
                      {field.label}
                    </label>
                    <input
                      disabled={!isAdmin}
                      type="number"
                      min={0}
                      max={500}
                      value={draftSettings.scoring[field.key]}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          scoring: {
                            ...draftSettings.scoring,
                            [field.key]: Math.max(0, Number(e.target.value) || 0),
                          },
                        })
                      }
                      className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs tabular-nums text-[#f7f2e7] disabled:opacity-60"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </form>

      {/* Item 1: Categorias Ativas & Gestão Personalizada */}
      <div className="space-y-4 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
            <Disc3 className="h-4 w-4" />
            <span>
              1. Categorias Ativas na Roleta ({categories.filter((c) => c.active).length} ativas de{' '}
              {categories.length})
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#b9ae98]">
            <label htmlFor="cfg-wheel-sectors">Fatias visíveis:</label>
            <input
              id="cfg-wheel-sectors"
              disabled={!isAdmin}
              type="number"
              min={4}
              max={12}
              value={draftSettings.wheelSectorCount}
              onChange={(e) => {
                const nextCount = Math.max(4, Math.min(12, Number(e.target.value) || 8));
                const next = { ...draftSettings, wheelSectorCount: nextCount };
                setDraftSettings(next);
                if (isAdmin) onSaveSettings(next);
              }}
              className="w-16 rounded-lg border border-[#3a3020] bg-[#0e0c08] px-2 py-1 text-center text-xs tabular-nums text-[#f5dc8e]"
            />
          </div>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleAddCategory}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#3a3020] bg-[#0e0c08] p-3.5 sm:grid-cols-12"
          >
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Nome da nova categoria..."
              aria-label="Nome da nova categoria"
              className="rounded-lg border border-[#2c2416] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] sm:col-span-4"
            />
            <input
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Descrição curta..."
              aria-label="Descrição da nova categoria"
              className="rounded-lg border border-[#2c2416] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] sm:col-span-4"
            />
            <select
              aria-label="Ícone da nova categoria"
              value={newCatIcon}
              onChange={(e) => setNewCatIcon(e.target.value as RoletaCategoryIconId)}
              className="rounded-lg border border-[#2c2416] bg-[#14110b] px-2.5 py-2 text-xs text-[#f7f2e7] sm:col-span-2"
            >
              {ICON_OPTIONS.map((ic) => (
                <option key={ic.id} value={ic.id}>
                  {ic.label}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 sm:col-span-2">
              <input
                type="color"
                aria-label="Cor da nova categoria"
                value={newCatColor}
                onChange={(e) => setNewCatColor(e.target.value)}
                className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-[#3a3020] bg-transparent"
              />
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#d9b24c] px-3 py-2 text-xs font-bold text-[#0e0c08]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Criar</span>
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <input
                  disabled={!isAdmin}
                  type="color"
                  aria-label={`Cor da categoria ${cat.name}`}
                  value={cat.color}
                  onChange={(e) => updateCategory(cat.id, { color: e.target.value })}
                  className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent disabled:cursor-default"
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#f7f2e7]">{cat.name}</div>
                  <div className="truncate text-[11px] text-[#8c806a]">{cat.description}</div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <label className="flex items-center gap-1 text-[11px] text-[#b9ae98]">
                  <span>Peso</span>
                  <select
                    disabled={!isAdmin}
                    value={cat.priority}
                    onChange={(e) =>
                      updateCategory(cat.id, { priority: Number(e.target.value) })
                    }
                    className="rounded border border-[#3a3020] bg-[#14110b] px-1.5 py-0.5 text-[11px] text-[#f5dc8e]"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => updateCategory(cat.id, { active: !cat.active })}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                    cat.active
                      ? 'bg-emerald-950/50 text-emerald-300'
                      : 'bg-[#1c170e] text-[#8c806a]'
                  }`}
                >
                  {cat.active ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Ativa
                    </span>
                  ) : (
                    'Inativa'
                  )}
                </button>

                {isAdmin && !cat.isDefault && (
                  <button
                    type="button"
                    onClick={() => removeCategory(cat.id)}
                    className="rounded-lg p-1 text-rose-400 hover:bg-rose-950/40"
                    aria-label={`Remover categoria ${cat.name}`}
                    title="Remover categoria"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Danger Zone: Safe Reset of All Roleta Histories */}
      {onResetAllHistories && (
        <section
          aria-label="Manutenção e limpeza de históricos da Roleta"
          data-testid="roleta-danger-zone"
          className="rounded-2xl border border-rose-500/40 bg-[#1a0d0f] p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-rose-300">
                <History className="h-4 w-4" aria-hidden="true" />
                <span>Manutenção e Limpeza de Históricos</span>
              </div>
              <h3 className="font-serif-display text-xl font-bold text-[#f7f2e7]">
                Zerar todos os históricos da Roleta da Verdade
              </h3>
              <p className="max-w-2xl text-xs leading-relaxed text-[#d4c4c4]">
                Remove permanentemente todas as rodadas finalizadas ({historyCount}), registros de
                auditoria ({auditLogCount}), rodada ativa em andamento, observações anuais e
                placares da Roleta sincronizados no ranking.{' '}
                <strong className="text-[#f5dc8e]">
                  Seu banco de perguntas, categorias, configurações e chamadas de frequência do GP
                  serão preservados.
                </strong>
              </p>
            </div>

            <button
              type="button"
              disabled={!isAdmin}
              data-testid="roleta-reset-histories-btn"
              onClick={handleOpenResetModal}
              title={
                !isAdmin
                  ? 'Entre como Administrador / Guia para zerar os históricos'
                  : 'Zerar todos os históricos da Roleta da Verdade (exige confirmação)'
              }
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-500/70 bg-rose-600/20 px-4 py-2.5 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Zerar todos os históricos</span>
            </button>
          </div>

          {totalHistoryItems === 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Os históricos da Roleta estão zerados no momento. Você ainda pode acionar a limpeza
                para garantir que placares antigos vinculados ao ranking também estejam limpos.
              </span>
            </p>
          )}
        </section>
      )}

      {/* Confirmation Modal to Prevent Accidental History Reset */}
      {showResetModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="roleta-reset-modal-title"
          data-testid="roleta-reset-confirm-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-rose-500/50 bg-[#14110b] p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/50 bg-rose-950/60 text-rose-300">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-300">
                    Confirmação de Segurança
                  </p>
                  <h4
                    id="roleta-reset-modal-title"
                    className="mt-0.5 font-serif-display text-xl font-bold text-[#f7f2e7]"
                  >
                    Zerar todos os históricos da Roleta?
                  </h4>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar confirmação"
                onClick={() => {
                  setShowResetModal(false);
                  setResetConfirmedChecked(false);
                }}
                className="rounded-lg p-1.5 text-[#b9ae98] hover:bg-[#241e12] hover:text-[#f7f2e7]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#d4cab8]">
              <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 p-3.5">
                <p className="font-semibold text-rose-200">O que será apagado permanentemente:</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-rose-100/90">
                  <li>
                    <strong>{historyCount}</strong>{' '}
                    {historyCount === 1 ? 'rodada salva no histórico' : 'rodadas salvas no histórico'}
                  </li>
                  <li>
                    <strong>{auditLogCount}</strong>{' '}
                    {auditLogCount === 1 ? 'registro de auditoria' : 'registros de auditoria'}
                  </li>
                  <li>Placares e pontos da Roleta sincronizados no ranking do GP</li>
                  <li>Rodada ativa em andamento e observações anuais da Roleta</li>
                </ul>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5">
                <p className="font-semibold text-emerald-300">O que será preservado intacto:</p>
                <p className="mt-1 text-emerald-100/90">
                  Banco completo com {questionsCount} perguntas, categorias personalizadas,
                  configurações da Roleta e toda a lista de frequência dos encontros do GP.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#3a3020] bg-[#0e0c08] p-3 text-xs text-[#f7f2e7]">
                <input
                  type="checkbox"
                  data-testid="roleta-reset-confirm-checkbox"
                  checked={resetConfirmedChecked}
                  onChange={(e) => setResetConfirmedChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-rose-500"
                />
                <span>
                  Confirmo que desejo <strong>zerar permanentemente todos os históricos</strong> da
                  Roleta da Verdade e estou ciente de que essa ação não pode ser desfeita.
                </span>
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                data-testid="roleta-reset-confirm-cancel"
                onClick={() => {
                  setShowResetModal(false);
                  setResetConfirmedChecked(false);
                }}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#3a3020] bg-[#0e0c08] px-4 text-xs font-semibold text-[#c8bda6] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!resetConfirmedChecked}
                data-testid="roleta-reset-confirm-submit"
                onClick={handleConfirmResetHistories}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white transition-colors hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Confirmar e zerar históricos</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
