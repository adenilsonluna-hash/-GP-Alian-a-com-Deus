import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Play,
  Shuffle,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { GroupCouple } from '../../types/calendar';
import { RoletaMainMode, RoletaParticipant } from '../../types/roleta';
import { createBattleState } from '../../utils/roletaEngine';

interface RoletaBattlePanelProps {
  couples: GroupCouple[];
  onStartBattle: (config: {
    participants: RoletaParticipant[];
    balancedDifficulty: boolean;
    questionsPerMatch: number;
    mainMode: RoletaMainMode;
    coupleAnswerMode: 'conjunto' | 'individual';
  }) => void;
}

export const RoletaBattlePanel: React.FC<RoletaBattlePanelProps> = ({
  couples,
  onStartBattle,
}) => {
  const activeCouples = useMemo(
    () => couples.filter((c) => c.active),
    [couples]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    activeCouples.slice(0, Math.min(4, activeCouples.length)).map((c) => c.id)
  );
  const [balancedDifficulty, setBalancedDifficulty] = useState(true);
  const [questionsPerMatch, setQuestionsPerMatch] = useState(4);
  const [mainMode, setMainMode] = useState<RoletaMainMode>('conhecimento_geral');
  const [coupleAnswerMode, setCoupleAnswerMode] = useState<'conjunto' | 'individual'>('conjunto');

  const selectedParticipants = useMemo<RoletaParticipant[]>(() => {
    return selectedIds
      .map((id) => activeCouples.find((c) => c.id === id))
      .filter((c): c is GroupCouple => Boolean(c))
      .map((c) => ({
        id: c.id,
        coupleId: c.id,
        name: c.names,
        spouse1Name: c.spouse1?.name,
        spouse2Name: c.spouse2?.name,
      }));
  }, [selectedIds, activeCouples]);

  const previewBracket = useMemo(() => {
    if (selectedParticipants.length < 2) return null;
    return createBattleState(selectedParticipants, questionsPerMatch, balancedDifficulty);
  }, [selectedParticipants, balancedDifficulty, questionsPerMatch]);

  const toggleCouple = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 8) return prev;
      return [...prev, id];
    });
  };

  const handleDrawRandom = (count: number) => {
    const pool = [...activeCouples];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setSelectedIds(pool.slice(0, Math.min(count, pool.length)).map((c) => c.id));
  };

  const participantName = (id: string) =>
    selectedParticipants.find((p) => p.id === id)?.name || 'A definir';

  return (
    <div className="space-y-6" data-testid="roleta-battle-panel">
      {/* Banner */}
      <div className="rounded-2xl border border-[#4a3a14] bg-gradient-to-br from-[#1b140d] via-[#13100b] to-[#0d0b08] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              <Swords className="h-4 w-4" />
              <span>Disputa Saudável e Integrada</span>
            </div>
            <h2 className="font-serif-display text-2xl font-bold text-[#f7f2e7]">
              Desafio entre Equipes
            </h2>
            <p className="max-w-2xl text-sm text-[#c8bda6]">
              Monte duelos diretos (2 casais) ou chaveamento eliminatório com semifinais e desafio de
              encerramento (3 a 8 casais), utilizando os casais já cadastrados no grupo.
            </p>
          </div>
          <button
            type="button"
            data-testid="roleta-start-battle-btn"
            disabled={selectedParticipants.length < 2}
            onClick={() =>
              onStartBattle({
                participants: selectedParticipants,
                balancedDifficulty,
                questionsPerMatch,
                mainMode,
                coupleAnswerMode,
              })
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-5 py-3 text-sm font-bold text-[#0e0c08] shadow-lg shadow-[#d9b24c]/15 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Iniciar Desafio entre Equipes ({selectedParticipants.length} casais)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Couple Selection */}
        <div className="space-y-4 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
              <Users className="h-4 w-4" />
              <span>Selecionar Casais ({selectedIds.length}/8)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleDrawRandom(2)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#1c170e] px-2.5 py-1.5 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Sortear 2</span>
              </button>
              <button
                type="button"
                onClick={() => handleDrawRandom(4)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#1c170e] px-2.5 py-1.5 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Sortear 4</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(activeCouples.slice(0, 8).map((c) => c.id))}
                className="rounded-lg border border-[#2c2416] bg-[#0e0c08] px-2.5 py-1.5 text-xs text-[#b9ae98] hover:text-[#f7f2e7]"
              >
                Selecionar Todos
              </button>
            </div>
          </div>

          {activeCouples.length === 0 ? (
            <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4 text-sm text-[#b9ae98]">
              Nenhum casal ativo cadastrado ainda. Cadastre casais na aba <strong>Membros</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activeCouples.map((couple) => {
                const selected = selectedIds.includes(couple.id);
                return (
                  <button
                    key={couple.id}
                    type="button"
                    onClick={() => toggleCouple(couple.id)}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                      selected
                        ? 'border-[#d9b24c] bg-[#211a0e] text-[#f7f2e7]'
                        : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98] hover:border-[#4a3a14]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{couple.names}</div>
                      <div className="truncate text-[11px] opacity-75">
                        {[couple.spouse1?.name, couple.spouse2?.name].filter(Boolean).join(' & ') || couple.names}
                      </div>
                    </div>
                    {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#d9b24c]" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Dinâmica de Resposta do Casal */}
          <div className="border-t border-[#2c2416] pt-4">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
              Dinâmica de Resposta do Casal
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="roleta-battle-mode-conjunto"
                onClick={() => setCoupleAnswerMode('conjunto')}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                  coupleAnswerMode === 'conjunto'
                    ? 'border-[#d9b24c] bg-[#211a0e] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98] hover:border-[#4a3a14]'
                }`}
              >
                <div className="text-xs font-bold">Resposta em conjunto do casal</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  Esposo e esposa dialogam e decidem juntos a resposta.
                </div>
              </button>
              <button
                type="button"
                data-testid="roleta-battle-mode-individual"
                onClick={() => setCoupleAnswerMode('individual')}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                  coupleAnswerMode === 'individual'
                    ? 'border-[#d9b24c] bg-[#211a0e] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98] hover:border-[#4a3a14]'
                }`}
              >
                <div className="text-xs font-bold">Resposta individual</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  A cada rodada o sistema sorteia qual cônjuge responde pelo casal.
                </div>
              </button>
            </div>
          </div>

          {/* Match Rules */}
          <div className="grid grid-cols-1 gap-3 border-t border-[#2c2416] pt-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Perguntas por Duelo
              </label>
              <select
                value={questionsPerMatch}
                onChange={(e) => setQuestionsPerMatch(Number(e.target.value))}
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
              >
                <option value={2}>2 perguntas (1 por casal)</option>
                <option value={4}>4 perguntas (2 por casal)</option>
                <option value={6}>6 perguntas (3 por casal)</option>
                <option value={8}>8 perguntas (4 por casal)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Base de Perguntas
              </label>
              <select
                value={mainMode}
                onChange={(e) => setMainMode(e.target.value as RoletaMainMode)}
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
              >
                <option value="conhecimento_geral">Conhecimento Bíblico Geral</option>
                <option value="leitura365">Leitura Bíblica 365 Dias</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => setBalancedDifficulty((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  balancedDifficulty
                    ? 'border-[#d9b24c] bg-[#211a0e] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Dificuldade Equilibrada</span>
                </span>
                <span>{balancedDifficulty ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Visual Bracket Preview */}
        <div className="space-y-4 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5 lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
            <Trophy className="h-4 w-4" />
            <span>Prévia do Chaveamento</span>
          </div>

          {!previewBracket ? (
            <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4 text-xs text-[#b9ae98]">
              Selecione pelo menos 2 casais para gerar o chaveamento do desafio entre equipes.
            </div>
          ) : (
            <div className="space-y-3">
              {previewBracket.matches.map((match) => (
                <div
                  key={match.id}
                  className="rounded-xl border border-[#3a3020] bg-[#0e0c08] p-3.5"
                >
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#d9b24c]">
                    <span>{match.label}</span>
                    <span>{questionsPerMatch} perguntas</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-semibold text-[#f7f2e7]">
                      {participantName(match.participantAId)}
                    </span>
                    <span className="shrink-0 text-xs font-bold text-[#d9b24c]">VS</span>
                    <span className="truncate text-right font-semibold text-[#f7f2e7]">
                      {participantName(match.participantBId)}
                    </span>
                  </div>
                </div>
              ))}
              {previewBracket.matches.length > 1 && (
                <div className="rounded-xl border border-dashed border-[#4a3a14] bg-[#1a150c] p-3 text-center text-xs text-[#f5dc8e]">
                  Os vencedores avançam automaticamente até o <strong>Desafio de Encerramento</strong>!
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
