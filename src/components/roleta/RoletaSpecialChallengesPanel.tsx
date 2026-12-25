import React, { useState } from 'react';
import {
  Copy,
  Edit3,
  Handshake,
  Layers,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ROLETA_MODALITIES } from '../../data/roletaSeed';
import {
  RoletaCategory,
  RoletaDifficulty,
  RoletaMainMode,
  RoletaModalityId,
  RoletaTemplate,
} from '../../types/roleta';
import { createDeterministicId } from '../../utils/roletaEngine';

interface RoletaSpecialChallengesPanelProps {
  templates: RoletaTemplate[];
  categories: RoletaCategory[];
  defaultCoopGoal: number;
  defaultCoopAwardIndividual: boolean;
  onLaunchCooperative: (goalPoints: number, questionCount: number, awardIndividual: boolean) => void;
  onLaunchModality: (modalityId: RoletaModalityId) => void;
  onLaunchTemplate: (template: RoletaTemplate) => void;
  onSaveTemplates: (next: RoletaTemplate[]) => void;
  onNotify: (message: string) => void;
}

export const RoletaSpecialChallengesPanel: React.FC<RoletaSpecialChallengesPanelProps> = ({
  templates,
  categories,
  defaultCoopGoal,
  defaultCoopAwardIndividual,
  onLaunchCooperative,
  onLaunchModality,
  onLaunchTemplate,
  onSaveTemplates,
  onNotify,
}) => {
  const [coopGoal, setCoopGoal] = useState(defaultCoopGoal);
  const [coopQuestions, setCoopQuestions] = useState(10);
  const [coopAwardIndividual, setCoopAwardIndividual] = useState(defaultCoopAwardIndividual);
  const [editingTemplate, setEditingTemplate] = useState<RoletaTemplate | null>(null);

  const handleDuplicateTemplate = (tpl: RoletaTemplate) => {
    const copy: RoletaTemplate = {
      ...tpl,
      id: createDeterministicId('tpl'),
      name: `${tpl.name} (Cópia)`,
      isDefault: false,
    };
    onSaveTemplates([copy, ...templates]);
    onNotify(`Modelo "${tpl.name}" duplicado para personalização.`);
  };

  const handleDeleteTemplate = (id: string) => {
    onSaveTemplates(templates.filter((t) => t.id !== id));
    onNotify('Modelo personalizado removido.');
  };

  const handleSaveEditTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) return;
    const exists = templates.some((t) => t.id === editingTemplate.id);
    const next = exists
      ? templates.map((t) => (t.id === editingTemplate.id ? editingTemplate : t))
      : [editingTemplate, ...templates];
    onSaveTemplates(next);
    setEditingTemplate(null);
    onNotify(`Modelo "${editingTemplate.name}" salvo.`);
  };

  const openNewTemplate = () => {
    setEditingTemplate({
      id: createDeterministicId('tpl'),
      name: 'Novo Modelo Personalizado',
      description: 'Rodada customizada para encontro do GP.',
      mainMode: 'conhecimento_geral',
      modalityId: 'roleta_tradicional',
      categoryIds: categories.filter((c) => c.active).map((c) => c.id),
      questionCount: 10,
      timerSec: 45,
      difficultyFilter: 'all',
      isDefault: false,
    });
  };

  return (
    <div className="space-y-8" data-testid="roleta-special-challenges-panel">
      {/* Cooperative Mode Spotlight */}
      <div className="rounded-2xl border border-[#4a3a14] bg-gradient-to-br from-[#19160d] via-[#12100b] to-[#0d0b08] p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              <Handshake className="h-4 w-4" />
              <span>União do Grupo · Todos Jogam Juntos</span>
            </div>
            <h2 className="font-serif-display text-2xl font-bold text-[#f7f2e7]">
              Modo Cooperativo — Meta Coletiva
            </h2>
            <p className="max-w-2xl text-sm text-[#c8bda6]">
              Todos os casais somam forças para atingir a meta de pontos da noite. Por padrão, os
              pontos vão para o placar coletivo sem inflar o ranking individual (com bônus opcional
              se a meta for batida).
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#b9ae98]">
                Meta (pts)
              </label>
              <input
                type="number"
                min={30}
                max={1000}
                step={10}
                value={coopGoal}
                onChange={(e) => setCoopGoal(Math.max(30, Number(e.target.value) || 120))}
                className="w-24 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#b9ae98]">
                Perguntas
              </label>
              <input
                type="number"
                min={4}
                max={30}
                value={coopQuestions}
                onChange={(e) => setCoopQuestions(Math.max(4, Number(e.target.value) || 10))}
                className="w-20 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#c8bda6]">
              <input
                type="checkbox"
                checked={coopAwardIndividual}
                onChange={(e) => setCoopAwardIndividual(e.target.checked)}
                className="accent-[#d9b24c]"
              />
              <span>Bônus individual se vencer</span>
            </label>
            <button
              type="button"
              data-testid="roleta-launch-coop-btn"
              onClick={() => onLaunchCooperative(coopGoal, coopQuestions, coopAwardIndividual)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Iniciar Cooperativo</span>
            </button>
          </div>
        </div>
      </div>

      {/* 12 Ready-to-Use Templates */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#d9b24c]">
              <Sparkles className="h-4 w-4" />
              <span>Prontos para a Reunião</span>
            </div>
            <h3 className="font-serif-display text-xl font-bold text-[#f7f2e7]">
              Modelos Prontos ({templates.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={openNewTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#4a3a14] bg-[#1c170e] px-3.5 py-2 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Modelo</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-2xl border border-[#2c2416] bg-[#14110b] p-4 transition hover:border-[#4a3a14]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-serif-display text-base font-bold text-[#f7f2e7]">
                    {tpl.name}
                  </h4>
                  <span className="shrink-0 rounded-md border border-[#3a3020] bg-[#1c170e] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#d9b24c]">
                    {tpl.mainMode === 'leitura365' ? 'Leitura 365' : 'Geral'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#b9ae98]">{tpl.description}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#c8bda6]">
                  <span>{tpl.questionCount} perguntas</span>
                  <span>·</span>
                  <span>{tpl.timerSec}s</span>
                  <span>·</span>
                  <span>
                    {tpl.difficultyFilter === 'all' ? 'Dificuldade mista' : tpl.difficultyFilter}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#261f14] pt-3">
                <button
                  type="button"
                  onClick={() => onLaunchTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#d9b24c] px-3 py-1.5 text-xs font-bold text-[#0e0c08] transition hover:brightness-110"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Iniciar</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Editar modelo"
                    onClick={() => setEditingTemplate({ ...tpl })}
                    className="rounded-lg p-1.5 text-[#b9ae98] hover:bg-[#211a0e] hover:text-[#f5dc8e]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Duplicar modelo"
                    onClick={() => handleDuplicateTemplate(tpl)}
                    className="rounded-lg p-1.5 text-[#b9ae98] hover:bg-[#211a0e] hover:text-[#f5dc8e]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  {!tpl.isDefault && (
                    <button
                      type="button"
                      title="Excluir modelo"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* All 20 Modalities Catalog */}
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#d9b24c]">
            <Layers className="h-4 w-4" />
            <span>Catálogo Completo de Dinâmicas</span>
          </div>
          <h3 className="font-serif-display text-xl font-bold text-[#f7f2e7]">
            Todas as 20 Modalidades de Desafio
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ROLETA_MODALITIES.map((mod) => (
            <div
              key={mod.id}
              className="flex flex-col justify-between rounded-xl border border-[#2c2416] bg-[#14110b] p-4 transition hover:border-[#4a3a14]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: mod.accentColor }}
                  />
                  <span className="text-[11px] font-mono text-[#b9ae98]">
                    {mod.defaultTimerSec}s
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-bold text-[#f7f2e7]">{mod.name}</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#b9ae98]">{mod.description}</p>
                <p className="mt-2 text-[11px] italic text-[#d9b24c]/90">{mod.rulesSummary}</p>
              </div>
              <button
                type="button"
                onClick={() => onLaunchModality(mod.id)}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#1c170e] py-2 text-xs font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c] hover:bg-[#261f12]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Jogar Modalidade</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Edit Template Modal */}
      {editingTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSaveEditTemplate}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-lg font-bold text-[#f7f2e7]">
                Personalizar Modelo de Rodada
              </h3>
              <button
                type="button"
                onClick={() => setEditingTemplate(null)}
                className="rounded-lg p-1 text-[#b9ae98] hover:text-[#f7f2e7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Nome</label>
                <input
                  required
                  value={editingTemplate.name}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, name: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Descrição</label>
                <textarea
                  rows={2}
                  value={editingTemplate.description}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Modo</label>
                  <select
                    value={editingTemplate.mainMode}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        mainMode: e.target.value as RoletaMainMode,
                      })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                  >
                    <option value="conhecimento_geral">Conhecimento Geral</option>
                    <option value="leitura365">Leitura 365 Dias</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                    Modalidade
                  </label>
                  <select
                    value={editingTemplate.modalityId}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        modalityId: e.target.value as RoletaModalityId,
                      })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                  >
                    {ROLETA_MODALITIES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                    Perguntas
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={editingTemplate.questionCount}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        questionCount: Math.max(1, Number(e.target.value) || 8),
                      })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                    Tempo (segundos)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={editingTemplate.timerSec}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        timerSec: Math.max(10, Number(e.target.value) || 45),
                      })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                  />
                </div>

                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                    Filtro de Dificuldade
                  </label>
                  <select
                    value={editingTemplate.difficultyFilter}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        difficultyFilter: e.target.value as 'all' | RoletaDifficulty,
                      })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                  >
                    <option value="all">Todas (Mista)</option>
                    <option value="facil">Fácil</option>
                    <option value="intermediaria">Intermediária</option>
                    <option value="dificil">Difícil</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTemplate(null)}
                className="rounded-xl border border-[#3a3020] px-4 py-2 text-sm text-[#b9ae98] hover:text-[#f7f2e7]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#d9b24c] px-4 py-2 text-sm font-bold text-[#0e0c08]"
              >
                Salvar Modelo
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
