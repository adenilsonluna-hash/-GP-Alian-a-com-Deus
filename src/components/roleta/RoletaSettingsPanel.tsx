import React, { useState } from 'react';
import {
  CheckCircle2,
  Disc3,
  Plus,
  Save,
  Settings,
  ShieldAlert,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  RepetitionPolicy,
  RoletaBibleVersion,
  RoletaCategory,
  RoletaCategoryIconId,
  RoletaSettings,
  WheelDrawMode,
} from '../../types/roleta';
import { createDeterministicId } from '../../utils/roletaEngine';

interface RoletaSettingsPanelProps {
  settings: RoletaSettings;
  categories: RoletaCategory[];
  isAdmin: boolean;
  onSaveSettings: (next: RoletaSettings) => void;
  onSaveCategories: (next: RoletaCategory[]) => void;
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
  isAdmin,
  onSaveSettings,
  onSaveCategories,
  onNotify,
}) => {
  const [draftSettings, setDraftSettings] = useState<RoletaSettings>(() => ({
    ...settings,
    scoring: { ...settings.scoring },
  }));
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLOR_PRESETS[0]);
  const [newCatIcon, setNewCatIcon] = useState<RoletaCategoryIconId>('book');

  const handleSaveAllSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draftSettings);
    onNotify('Configurações da Roleta da Verdade salvas com sucesso!');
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
            Modo visitante: você pode visualizar as regras atuais. Entre como{' '}
            <strong>Administrador</strong> na barra lateral para alterar pontuação, categorias e
            parâmetros avançados.
          </span>
        </div>
      )}

      {/* Wheel & Scoring Settings Form */}
      <form
        onSubmit={handleSaveAllSettings}
        className="space-y-6 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2c2416] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              <Settings className="h-4 w-4" />
              <span>Regras, Roleta e Pontuação Unificada</span>
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#f7f2e7]">
              Configurações da Roleta da Verdade
            </h2>
          </div>

          {isAdmin && (
            <button
              type="submit"
              data-testid="roleta-save-settings-btn"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-5 py-2.5 text-sm font-bold text-[#0e0c08] hover:brightness-110"
            >
              <Save className="h-4 w-4" />
              <span>Salvar Alterações</span>
            </button>
          )}
        </div>

        {/* Wheel & General */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
              Tipo de Sorteio na Roleta
            </label>
            <select
              disabled={!isAdmin}
              value={draftSettings.wheelDrawMode}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  wheelDrawMode: e.target.value as WheelDrawMode,
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
            >
              <option value="category">Por Categoria</option>
              <option value="modality">Por Modalidade</option>
              <option value="full">Completo (Categoria + Modalidade)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
              Setores Visíveis (4–12)
            </label>
            <input
              disabled={!isAdmin}
              type="number"
              min={4}
              max={12}
              value={draftSettings.wheelSectorCount}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  wheelSectorCount: Math.max(4, Math.min(12, Number(e.target.value) || 8)),
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
              Controle de Repetição
            </label>
            <select
              disabled={!isAdmin}
              value={draftSettings.repetitionPolicy}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  repetitionPolicy: e.target.value as RepetitionPolicy,
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
            >
              <option value="same_round">Evitar na mesma rodada</option>
              <option value="same_meeting">Evitar na mesma reunião</option>
              <option value="same_month">Evitar no mesmo mês</option>
              <option value="same_year">Evitar no mesmo ano</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
              Versão Bíblica Padrão
            </label>
            <select
              disabled={!isAdmin}
              value={draftSettings.defaultBibleVersion}
              onChange={(e) =>
                setDraftSettings({
                  ...draftSettings,
                  defaultBibleVersion: e.target.value as RoletaBibleVersion,
                })
              }
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
            >
              <option value="ARA">ARA (Almeida Revista e Atualizada)</option>
              <option value="ARC">ARC</option>
              <option value="NVI">NVI</option>
              <option value="NAA">NAA</option>
              <option value="NVT">NVT</option>
              <option value="ACF">ACF</option>
            </select>
          </div>
        </div>

        {/* Toggles */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              key: 'autoSyncToRanking' as const,
              label: 'Somar no Ranking Geral do GP',
            },
            {
              key: 'usePriorityWeighting' as const,
              label: 'Usar Prioridade nas Fatias',
            },
            {
              key: 'silentMode' as const,
              label: 'Modo Silencioso (sem som)',
            },
            {
              key: 'familyMode' as const,
              label: 'Modo Família (leve)',
            },
            {
              key: 'accessibilityMode' as const,
              label: 'Modo Acessibilidade (fonte grande)',
            },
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

        {/* Scoring Rules Grid */}
        <div className="space-y-3 border-t border-[#2c2416] pt-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
            <Sliders className="h-4 w-4" />
            <span>Tabela de Pontuação Configurável</span>
          </div>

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
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7] disabled:opacity-60"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3.5 py-2.5 text-xs text-[#f7f2e7]">
              <span className="flex items-center gap-2">
                <input
                  disabled={!isAdmin}
                  type="checkbox"
                  checked={draftSettings.scoring.enableWrongPenalty}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      scoring: {
                        ...draftSettings.scoring,
                        enableWrongPenalty: e.target.checked,
                      },
                    })
                  }
                  className="accent-[#d9b24c]"
                />
                <span>Ativar penalidade opcional em erro</span>
              </span>
              <input
                disabled={!isAdmin || !draftSettings.scoring.enableWrongPenalty}
                type="number"
                min={0}
                max={50}
                value={draftSettings.scoring.wrongPenaltyPoints}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    scoring: {
                      ...draftSettings.scoring,
                      wrongPenaltyPoints: Math.max(0, Number(e.target.value) || 0),
                    },
                  })
                }
                className="w-16 rounded-lg border border-[#3a3020] bg-[#14110b] px-2 py-1 text-right text-xs"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3.5 py-2.5 text-xs text-[#f7f2e7]">
              <span className="flex items-center gap-2">
                <input
                  disabled={!isAdmin}
                  type="checkbox"
                  checked={draftSettings.scoring.enableAdversarySteal}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      scoring: {
                        ...draftSettings.scoring,
                        enableAdversarySteal: e.target.checked,
                      },
                    })
                  }
                  className="accent-[#d9b24c]"
                />
                <span>Permitir roubo de pontos no Desafio Adversário</span>
              </span>
              <input
                disabled={!isAdmin || !draftSettings.scoring.enableAdversarySteal}
                type="number"
                min={0}
                max={50}
                value={draftSettings.scoring.adversaryStealPoints}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    scoring: {
                      ...draftSettings.scoring,
                      adversaryStealPoints: Math.max(0, Number(e.target.value) || 0),
                    },
                  })
                }
                className="w-16 rounded-lg border border-[#3a3020] bg-[#14110b] px-2 py-1 text-right text-xs"
              />
            </label>
          </div>
        </div>
      </form>

      {/* Category Management */}
      <div className="space-y-4 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
          <Disc3 className="h-4 w-4" />
          <span>Categorias da Roleta ({categories.filter((c) => c.active).length} ativas de {categories.length})</span>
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
              className="rounded-lg border border-[#2c2416] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] sm:col-span-4"
            />
            <input
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Descrição curta..."
              className="rounded-lg border border-[#2c2416] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] sm:col-span-4"
            />
            <select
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
    </div>
  );
};
