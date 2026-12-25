import React, { useState } from 'react';
import {
  CheckCircle2,
  Play,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { ROLETA_MODALITIES } from '../../data/roletaSeed';
import {
  RoletaCategory,
  RoletaDifficulty,
  RoletaMainMode,
  RoletaModalityId,
  RoletaPlayScope,
  RoletaSettings,
  SpecialResourcesMode,
} from '../../types/roleta';

export interface ConfiguredRoundLaunch {
  title: string;
  mainMode: RoletaMainMode;
  modalityId: RoletaModalityId;
  categoryIds: string[];
  questionCount: number;
  timerSec: number;
  timerEnabled: boolean;
  scoringEnabled: boolean;
  difficultyFilter: 'all' | RoletaDifficulty;
  playScope: RoletaPlayScope;
  coupleAnswerMode: 'conjunto' | 'individual';
  specialResourcesEnabled: boolean;
  specialResourcesMode: SpecialResourcesMode;
}

interface RoletaRoundConfiguratorProps {
  categories: RoletaCategory[];
  settings: RoletaSettings;
  defaultCategoryIds: string[];
  onLaunch: (config: ConfiguredRoundLaunch) => void;
}

export const RoletaRoundConfigurator: React.FC<RoletaRoundConfiguratorProps> = ({
  categories,
  settings,
  defaultCategoryIds,
  onLaunch,
}) => {
  const activeCategories = categories.filter((c) => c.active);

  const [title, setTitle] = useState('Roleta da Verdade · Rodada Personalizada');
  const [mainMode, setMainMode] = useState<RoletaMainMode>('conhecimento_geral');
  const [modalityId, setModalityId] = useState<RoletaModalityId>('roleta_tradicional');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(
    defaultCategoryIds.length > 0 ? defaultCategoryIds : activeCategories.map((c) => c.id)
  );
  const [questionCount, setQuestionCount] = useState(settings.defaultQuestionCount || 10);
  const [timerSec, setTimerSec] = useState(settings.defaultTimerSec || 45);
  const [timerEnabled, setTimerEnabled] = useState(settings.timerEnabled !== false);
  const [scoringEnabled, setScoringEnabled] = useState(settings.scoringEnabled !== false);
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | RoletaDifficulty>(
    settings.defaultDifficulty || 'all'
  );
  const [playScope, setPlayScope] = useState<RoletaPlayScope>(settings.playScope || 'casal');
  const [coupleAnswerMode, setCoupleAnswerMode] = useState<'conjunto' | 'individual'>('conjunto');
  const [specialResourcesEnabled, setSpecialResourcesEnabled] = useState(
    settings.specialResourcesEnabled !== false
  );
  const [specialResourcesMode, setSpecialResourcesMode] = useState<SpecialResourcesMode>(
    settings.specialResourcesMode || 'aleatorio'
  );

  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5" data-testid="roleta-round-configurator">
      {/* Banner */}
      <div className="rounded-2xl border border-[#4a3a14] bg-gradient-to-br from-[#1b140d] via-[#13100b] to-[#0d0b08] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              <SlidersHorizontal className="h-4 w-4" />
              <span>Personalização Completa</span>
            </div>
            <h2 className="font-serif-display text-2xl font-bold text-[#f7f2e7]">
              Configurar Rodada
            </h2>
            <p className="text-sm text-[#c8bda6]">
              Escolha quantidade de perguntas, temas bíblicos, tempo, dificuldade e recursos especiais
              para este encontro.
            </p>
          </div>
          <button
            type="button"
            data-testid="roleta-config-launch-btn"
            disabled={selectedCategoryIds.length === 0}
            onClick={() =>
              onLaunch({
                title: title.trim() || 'Roleta da Verdade',
                mainMode,
                modalityId,
                categoryIds: selectedCategoryIds,
                questionCount,
                timerSec,
                timerEnabled,
                scoringEnabled,
                difficultyFilter,
                playScope,
                coupleAnswerMode,
                specialResourcesEnabled,
                specialResourcesMode,
              })
            }
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e2be5b] via-[#d9b24c] to-[#b88928] px-6 text-sm font-extrabold text-[#0e0c08] shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Iniciar Rodada Configurada</span>
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Core Controls */}
        <div className="space-y-4 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5 lg:col-span-5">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
              Título da Rodada
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Perguntas
              </label>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
              >
                {[5, 8, 10, 12, 15, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} perguntas
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Dificuldade
              </label>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value as 'all' | RoletaDifficulty)}
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
              >
                <option value="all">Todas (Equilibrado)</option>
                <option value="facil">Fácil</option>
                <option value="intermediaria">Intermediária</option>
                <option value="dificil">Difícil</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Base Bíblica
              </label>
              <select
                value={mainMode}
                onChange={(e) => setMainMode(e.target.value as RoletaMainMode)}
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
              >
                <option value="conhecimento_geral">Conhecimento Geral</option>
                <option value="leitura365">Leitura 365 Dias</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Tempo por Pergunta
              </label>
              <select
                value={timerSec}
                onChange={(e) => setTimerSec(Number(e.target.value))}
                disabled={!timerEnabled}
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7] disabled:opacity-50"
              >
                <option value={20}>20 segundos</option>
                <option value={30}>30 segundos</option>
                <option value={45}>45 segundos</option>
                <option value={60}>60 segundos</option>
                <option value={90}>90 segundos</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
              Modalidade
            </label>
            <select
              value={modalityId}
              onChange={(e) => setModalityId(e.target.value as RoletaModalityId)}
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
            >
              {ROLETA_MODALITIES.filter((m) => m.id !== 'homens_vs_mulheres').map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Toggles */}
          <div className="space-y-2 border-t border-[#2c2416] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPlayScope('casal')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  playScope === 'casal'
                    ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                }`}
              >
                Participação: Casais
              </button>
              <button
                type="button"
                onClick={() => setPlayScope('individual')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  playScope === 'individual'
                    ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                }`}
              >
                Participação: Individual
              </button>
            </div>

            {playScope === 'casal' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCoupleAnswerMode('conjunto')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    coupleAnswerMode === 'conjunto'
                      ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                      : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                  }`}
                >
                  Resposta em conjunto
                </button>
                <button
                  type="button"
                  onClick={() => setCoupleAnswerMode('individual')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    coupleAnswerMode === 'individual'
                      ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                      : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                  }`}
                >
                  Cônjuge sorteado
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTimerEnabled((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  timerEnabled
                    ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                }`}
              >
                Cronômetro: {timerEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setScoringEnabled((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  scoringEnabled
                    ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                }`}
              >
                Pontuação: {scoringEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3 py-2">
              <button
                type="button"
                onClick={() => setSpecialResourcesEnabled((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5dc8e]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#d9b24c]" />
                <span>Recursos Especiais: {specialResourcesEnabled ? 'ON' : 'OFF'}</span>
              </button>
              {specialResourcesEnabled && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSpecialResourcesMode('aleatorio')}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                      specialResourcesMode === 'aleatorio'
                        ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                        : 'border-[#2c2416] text-[#b9ae98]'
                    }`}
                  >
                    Aleatório
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpecialResourcesMode('manual')}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                      specialResourcesMode === 'manual'
                        ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                        : 'border-[#2c2416] text-[#b9ae98]'
                    }`}
                  >
                    Manual
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Biblical Categories Picker */}
        <div className="space-y-3 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#f5dc8e]">
                Temas Bíblicos ({selectedCategoryIds.length}/{activeCategories.length})
              </h3>
              <p className="text-xs text-[#b9ae98]">
                Selecione quais categorias aparecerão nos setores da roleta.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategoryIds(activeCategories.map((c) => c.id))}
                className="rounded-lg border border-[#3a3020] bg-[#1c170e] px-2.5 py-1.5 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
              >
                Selecionar todos
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategoryIds([])}
                className="rounded-lg border border-[#2c2416] bg-[#0e0c08] px-2.5 py-1.5 text-xs text-[#b9ae98] hover:text-[#f7f2e7]"
              >
                Limpar
              </button>
            </div>
          </div>

          <div className="grid max-h-[380px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {activeCategories.map((cat) => {
              const selected = selectedCategoryIds.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                    selected
                      ? 'border-[#d9b24c] bg-[#211a0e] text-[#f7f2e7]'
                      : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98] hover:border-[#4a3a14]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="truncate text-xs font-semibold">{cat.name}</span>
                  </span>
                  {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#d9b24c]" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
