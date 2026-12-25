import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  History,
  PlusCircle,
  RotateCcw,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import { GroupCouple } from '../../types/calendar';
import {
  RoletaActiveRound,
  RoletaCategory,
  RoletaParticipant,
  RoletaScoreAuditEntry,
  RoletaTurnOutcome,
  RoletaTurnRecord,
} from '../../types/roleta';
import {
  CorrectionResult,
  annulRound,
  annulTurn,
  correctTurnCouple,
  correctTurnOutcomeAndPoints,
  correctTurnQuestionAndCategory,
  getTurnOutcomeLabel,
  recoverInterruptedRound,
  registerMissedTurn,
  reopenClosedRound,
  reorderRoundParticipants,
  restoreRound,
  restoreTurn,
  validateJustification,
} from '../../utils/roletaCorrections';

export type CorrectionModalTab = 'turns' | 'missed' | 'order' | 'round' | 'audit';

interface RoletaCorrectionModalProps {
  round: RoletaActiveRound;
  couples: GroupCouple[];
  categories: RoletaCategory[];
  auditLog: RoletaScoreAuditEntry[];
  isAdmin: boolean;
  actorName: string;
  initialTab?: CorrectionModalTab;
  onApplyCorrection: (result: CorrectionResult) => void;
  onClose: () => void;
}

const OUTCOME_OPTIONS: Array<{ value: RoletaTurnOutcome; label: string }> = [
  { value: 'correct', label: 'Acerto' },
  { value: 'needs_complement', label: 'Precisou complementar' },
  { value: 'wrong', label: 'Não acertou' },
  { value: 'passed_correct', label: 'Acerto (Passa/Repassa)' },
  { value: 'passed_wrong', label: 'Não acertou (Passa/Repassa)' },
  { value: 'skipped', label: 'Pulada' },
];

export const RoletaCorrectionModal: React.FC<RoletaCorrectionModalProps> = ({
  round,
  couples,
  categories,
  auditLog,
  isAdmin,
  actorName,
  initialTab = 'turns',
  onApplyCorrection,
  onClose,
}) => {
  const [tab, setTab] = useState<CorrectionModalTab>(initialTab);
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Sub-tab 1: Turn editing state
  const [selectedTurnId, setSelectedTurnId] = useState<string>(round.turns[0]?.turnId ?? '');
  const selectedTurn: RoletaTurnRecord | undefined = useMemo(
    () => round.turns.find((t) => t.turnId === selectedTurnId) ?? round.turns[0],
    [round.turns, selectedTurnId]
  );

  const availableParticipants: RoletaParticipant[] = useMemo(() => {
    const map = new Map<string, RoletaParticipant>();
    round.participants.forEach((p) => map.set(p.coupleId || p.id, p));
    couples
      .filter((c) => c.active)
      .forEach((c) => {
        if (!map.has(c.id)) {
          map.set(c.id, {
            id: c.id,
            coupleId: c.id,
            name: c.names,
            spouse1Name: c.spouse1?.name,
            spouse2Name: c.spouse2?.name,
          });
        }
      });
    return Array.from(map.values());
  }, [round.participants, couples]);

  const [editParticipantId, setEditParticipantId] = useState<string>(
    selectedTurn?.answeringParticipantId ?? availableParticipants[0]?.id ?? ''
  );
  const [editOutcome, setEditOutcome] = useState<RoletaTurnOutcome>(
    selectedTurn?.outcome && selectedTurn.outcome !== 'annulled' ? selectedTurn.outcome : 'correct'
  );
  const [editPoints, setEditPoints] = useState<number>(selectedTurn?.pointsAwarded ?? 0);
  const [editPrompt, setEditPrompt] = useState<string>(selectedTurn?.questionPrompt ?? '');
  const [editCategoryId, setEditCategoryId] = useState<string>(
    selectedTurn?.categoryId ?? categories[0]?.id ?? ''
  );
  const [editBibleRef, setEditBibleRef] = useState<string>(selectedTurn?.bibleRefLabel ?? '');

  // Sub-tab 2: Missed participation
  const [missedParticipantId, setMissedParticipantId] = useState<string>(
    availableParticipants[0]?.id ?? ''
  );
  const [missedCategoryId, setMissedCategoryId] = useState<string>(
    categories.find((c) => c.active)?.id ?? categories[0]?.id ?? ''
  );
  const [missedPrompt, setMissedPrompt] = useState('');
  const [missedAnswer, setMissedAnswer] = useState('');
  const [missedBibleRef, setMissedBibleRef] = useState('');
  const [missedOutcome, setMissedOutcome] = useState<RoletaTurnOutcome>('correct');
  const [missedPoints, setMissedPoints] = useState<number>(round.scoringEnabled === false ? 0 : 10);

  // Sub-tab 3: Reorder participants
  const [orderedIds, setOrderedIds] = useState<string[]>(() =>
    round.participants.map((p) => p.id)
  );

  // Sub-tab 4: Confirmation step for round-level destructive actions
  const [pendingRoundAction, setPendingRoundAction] = useState<
    null | 'annul_round' | 'restore_round' | 'reopen_round' | 'recover_round'
  >(null);

  const selectTurnForEdit = (turn: RoletaTurnRecord) => {
    setSelectedTurnId(turn.turnId);
    setEditParticipantId(turn.answeringParticipantId);
    setEditOutcome(turn.outcome === 'annulled' ? 'correct' : turn.outcome);
    setEditPoints(turn.pointsAwarded);
    setEditPrompt(turn.questionPrompt);
    setEditCategoryId(turn.categoryId);
    setEditBibleRef(turn.bibleRefLabel);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const roundAuditEntries = useMemo(
    () => auditLog.filter((entry) => entry.roundId === round.id),
    [auditLog, round.id]
  );

  const runWithValidation = (executor: (cleanReason: string) => CorrectionResult, feedback: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const check = validateJustification(reason);
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }
    try {
      const result = executor(check.clean);
      onApplyCorrection(result);
      setReason('');
      setPendingRoundAction(null);
      setSuccessMsg(feedback);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível aplicar a correção.');
    }
  };

  const moveParticipant = (idx: number, direction: -1 | 1) => {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= orderedIds.length) return;
    const copy = [...orderedIds];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setOrderedIds(copy);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roleta-correction-modal-title"
      data-testid="roleta-correction-modal"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#4a3a14] bg-[#14110b] text-[#f7f2e7] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#2c2416] bg-[#0e0c08] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d9b24c]/40 bg-[#d9b24c]/15 text-[#f5dc8e]">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#d9b24c]">
                Auditoria &amp; Ajustes do Guia
              </p>
              <h2
                id="roleta-correction-modal-title"
                className="text-lg font-black text-[#f7f2e7]"
              >
                CORRIGIR RODADA · {round.title}
              </h2>
              <p className="mt-0.5 text-xs text-[#a89b84]">
                Toda correção, anulação ou restauração exige justificativa e gera registro imutável com recálculo automático.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel de correção"
            className="rounded-lg border border-[#2c2416] bg-[#14110b] p-2 text-[#c8bda6] hover:border-[#4a3a14] hover:text-[#f7f2e7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Permission Gate */}
        {!isAdmin ? (
          <div className="p-6">
            <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-sm text-amber-100">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <p className="font-bold">Acesso exclusivo do Guia / Administrador</p>
                <p className="mt-1 text-xs text-amber-200/90">
                  Para corrigir resultados, alterar casais participantes, anular ou restaurar rodadas, faça login como Administrador na barra lateral do sistema.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#4a3a14] bg-[#1c170e] px-4 py-2 text-xs font-bold text-[#f5dc8e]"
              >
                Entendi
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-[#2c2416] bg-[#110e09] px-5 py-3">
              {[
                { id: 'turns' as const, label: `Perguntas da Rodada (${round.turns.length})` },
                { id: 'missed' as const, label: 'Registrar Esquecida' },
                { id: 'order' as const, label: 'Ordem dos Casais' },
                { id: 'round' as const, label: 'Rodada Completa' },
                { id: 'audit' as const, label: `Auditoria (${roundAuditEntries.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`correction-tab-${t.id}`}
                  onClick={() => {
                    setTab(t.id);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    tab === t.id
                      ? 'border-[#d9b24c] bg-[#d9b24c] text-[#0e0c08]'
                      : 'border-[#2c2416] bg-[#14110b] text-[#c8bda6] hover:border-[#4a3a14] hover:text-[#f7f2e7]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Mandatory Justification Field (shown on all action tabs) */}
              {tab !== 'audit' && (
                <div className="rounded-xl border border-[#3d3118] bg-[#0e0c08] p-4">
                  <label
                    htmlFor="roleta-correction-reason"
                    className="block text-xs font-bold uppercase tracking-wider text-[#f5dc8e]"
                  >
                    Justificativa obrigatória da alteração *
                  </label>
                  <textarea
                    id="roleta-correction-reason"
                    data-testid="correction-reason-input"
                    rows={2}
                    value={reason}
                    onChange={(e) => {
                      setReason(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Ex.: Casal selecionado incorretamente no sorteio; resposta confirmada na leitura bíblica..."
                    className="mt-2 w-full rounded-xl border border-[#3a3020] bg-[#14110b] px-3 py-2 text-sm text-[#f7f2e7] placeholder:text-[#7e725c] focus:border-[#d9b24c] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#9d9078]">
                    Responsável registrado: <strong className="text-[#e6decb]">{actorName}</strong> · Mínimo de 4 caracteres.
                  </p>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  data-testid="correction-error-banner"
                  className="flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-200"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div
                  role="status"
                  data-testid="correction-success-banner"
                  className="flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/35 px-4 py-3 text-xs font-semibold text-emerald-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* TAB 1: TURNS */}
              {tab === 'turns' && (
                <div className="space-y-4">
                  {round.turns.length === 0 ? (
                    <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-5 text-center text-sm text-[#b9ae98]">
                      Nenhuma pergunta foi registrada nesta rodada ainda. Use a aba{' '}
                      <strong className="text-[#f5dc8e]">Registrar Esquecida</strong> para lançar uma participação manualmente.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                      {/* Turns List */}
                      <div className="space-y-2 lg:col-span-5">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#b9ae98]">
                          Selecione a pergunta
                        </p>
                        <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                          {round.turns.map((turn) => {
                            const isSelected = selectedTurn?.turnId === turn.turnId;
                            return (
                              <button
                                key={turn.turnId}
                                type="button"
                                onClick={() => selectTurnForEdit(turn)}
                                className={`w-full rounded-xl border p-3 text-left transition ${
                                  isSelected
                                    ? 'border-[#d9b24c] bg-[#211a0e]'
                                    : 'border-[#2c2416] bg-[#0e0c08] hover:border-[#4a3a14]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="font-bold text-[#f5dc8e] tabular-nums">
                                    Pergunta #{turn.turnNumber}
                                  </span>
                                  <span
                                    className={`font-semibold ${
                                      turn.annulled ? 'text-rose-300' : 'text-[#c8bda6]'
                                    }`}
                                  >
                                    {turn.annulled ? 'Anulada' : getTurnOutcomeLabel(turn.outcome)}
                                  </span>
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs font-semibold text-[#f7f2e7]">
                                  {turn.questionPrompt}
                                </p>
                                <p className="mt-1 text-[11px] text-[#9d9078]">
                                  {turn.answeringParticipantName}
                                  {round.scoringEnabled !== false ? ` · ${turn.pointsAwarded} pts` : ''}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Turn Editor */}
                      {selectedTurn && (
                        <div className="space-y-4 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4 lg:col-span-7">
                          {/* Op 1: Change Couple */}
                          <div className="space-y-2 border-b border-[#241d12] pb-3.5">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                              1. Alterar Casal Participante
                            </p>
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <select
                                value={editParticipantId}
                                onChange={(e) => setEditParticipantId(e.target.value)}
                                className="flex-1 rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7]"
                              >
                                {availableParticipants.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  const target = availableParticipants.find(
                                    (p) => p.id === editParticipantId
                                  );
                                  if (!target) return;
                                  runWithValidation(
                                    (clean) =>
                                      correctTurnCouple({
                                        round,
                                        turnId: selectedTurn.turnId,
                                        newParticipant: target,
                                        reason: clean,
                                        actor: actorName,
                                      }),
                                    `Casal da pergunta #${selectedTurn.turnNumber} alterado para ${target.name}.`
                                  );
                                }}
                                className="rounded-lg bg-[#d9b24c] px-3.5 py-2 text-xs font-black text-[#0e0c08] hover:brightness-110"
                              >
                                CORRIGIR
                              </button>
                            </div>
                          </div>

                          {/* Op 2: Correct Outcome & Points */}
                          <div className="space-y-2 border-b border-[#241d12] pb-3.5">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                              2. Corrigir Resultado e Pontuação
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                              <select
                                value={editOutcome}
                                onChange={(e) => setEditOutcome(e.target.value as RoletaTurnOutcome)}
                                className="rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] sm:col-span-6"
                              >
                                {OUTCOME_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={0}
                                max={500}
                                value={editPoints}
                                onChange={(e) => setEditPoints(Math.max(0, Number(e.target.value) || 0))}
                                aria-label="Pontuação corrigida"
                                className="rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] tabular-nums sm:col-span-3"
                              />
                              <button
                                type="button"
                                data-testid="correction-apply-outcome-btn"
                                onClick={() =>
                                  runWithValidation(
                                    (clean) =>
                                      correctTurnOutcomeAndPoints({
                                        round,
                                        turnId: selectedTurn.turnId,
                                        newOutcome: editOutcome,
                                        newPoints: editPoints,
                                        reason: clean,
                                        actor: actorName,
                                      }),
                                    `Resultado da pergunta #${selectedTurn.turnNumber} corrigido com sucesso.`
                                  )
                                }
                                className="rounded-lg bg-[#d9b24c] px-3.5 py-2 text-xs font-black text-[#0e0c08] hover:brightness-110 sm:col-span-3"
                              >
                                CORRIGIR
                              </button>
                            </div>
                          </div>

                          {/* Op 8: Correct Question / Category / Bible Ref */}
                          <div className="space-y-2 border-b border-[#241d12] pb-3.5">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                              3. Corrigir Pergunta, Categoria ou Referência Bíblica
                            </p>
                            <textarea
                              rows={2}
                              value={editPrompt}
                              onChange={(e) => setEditPrompt(e.target.value)}
                              className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7]"
                            />
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                              <select
                                value={editCategoryId}
                                onChange={(e) => setEditCategoryId(e.target.value)}
                                className="rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] sm:col-span-5"
                              >
                                {categories.map((cat) => (
                                  <option key={cat.id} value={cat.id}>
                                    {cat.name}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={editBibleRef}
                                onChange={(e) => setEditBibleRef(e.target.value)}
                                placeholder="Referência (ex.: Efésios 5:25)"
                                className="rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] sm:col-span-4"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const catName = categories.find((c) => c.id === editCategoryId)?.name;
                                  runWithValidation(
                                    (clean) =>
                                      correctTurnQuestionAndCategory({
                                        round,
                                        turnId: selectedTurn.turnId,
                                        newPrompt: editPrompt,
                                        newCategoryId: editCategoryId,
                                        newCategoryName: catName,
                                        newBibleRefLabel: editBibleRef,
                                        reason: clean,
                                        actor: actorName,
                                      }),
                                    `Pergunta #${selectedTurn.turnNumber} atualizada.`
                                  );
                                }}
                                className="rounded-lg bg-[#d9b24c] px-3 py-2 text-xs font-black text-[#0e0c08] hover:brightness-110 sm:col-span-3"
                              >
                                CORRIGIR
                              </button>
                            </div>
                          </div>

                          {/* Op 3 & 4: Annul / Restore Turn */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-[#b9ae98]">
                              {selectedTurn.annulled
                                ? 'Esta pergunta está anulada (não entra em médias ou pontuação).'
                                : 'Anule a pergunta caso tenha havido erro de sorteio ou leitura.'}
                            </p>
                            {selectedTurn.annulled ? (
                              <button
                                type="button"
                                onClick={() =>
                                  runWithValidation(
                                    (clean) =>
                                      restoreTurn({
                                        round,
                                        turnId: selectedTurn.turnId,
                                        reason: clean,
                                        actor: actorName,
                                      }),
                                    `Pergunta #${selectedTurn.turnNumber} restaurada.`
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-black text-white hover:bg-emerald-500"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                RESTAURAR
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  runWithValidation(
                                    (clean) =>
                                      annulTurn({
                                        round,
                                        turnId: selectedTurn.turnId,
                                        reason: clean,
                                        actor: actorName,
                                      }),
                                    `Pergunta #${selectedTurn.turnNumber} anulada com registro na auditoria.`
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-black text-white hover:bg-rose-600"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                ANULAR
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: REGISTER MISSED PARTICIPATION (Op 9) */}
              {tab === 'missed' && (
                <div className="space-y-3 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                    <PlusCircle className="h-4 w-4" />
                    <span>Registrar participação esquecida nesta rodada</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                        Casal Participante
                      </label>
                      <select
                        value={missedParticipantId}
                        onChange={(e) => setMissedParticipantId(e.target.value)}
                        className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7]"
                      >
                        {availableParticipants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                        Categoria Bíblica
                      </label>
                      <select
                        value={missedCategoryId}
                        onChange={(e) => setMissedCategoryId(e.target.value)}
                        className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7]"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                      Pergunta respondida *
                    </label>
                    <input
                      type="text"
                      value={missedPrompt}
                      onChange={(e) => setMissedPrompt(e.target.value)}
                      placeholder="Descreva a pergunta respondida pelo casal..."
                      className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                        Resposta
                      </label>
                      <input
                        type="text"
                        value={missedAnswer}
                        onChange={(e) => setMissedAnswer(e.target.value)}
                        placeholder="Resumo da resposta"
                        className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                        Referência Bíblica
                      </label>
                      <input
                        type="text"
                        value={missedBibleRef}
                        onChange={(e) => setMissedBibleRef(e.target.value)}
                        placeholder="Ex.: Provérbios 3:5"
                        className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                        Resultado
                      </label>
                      <select
                        value={missedOutcome}
                        onChange={(e) => setMissedOutcome(e.target.value as RoletaTurnOutcome)}
                        className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7]"
                      >
                        {OUTCOME_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                        Pontos (se ativo)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={missedPoints}
                        onChange={(e) => setMissedPoints(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded-lg border border-[#3a3020] bg-[#14110b] px-3 py-2 text-xs text-[#f7f2e7] tabular-nums"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => {
                          const part = availableParticipants.find((p) => p.id === missedParticipantId);
                          if (!part) return;
                          if (missedPrompt.trim().length < 4) {
                            setErrorMsg('Informe o enunciado da pergunta (mínimo 4 caracteres).');
                            return;
                          }
                          runWithValidation(
                            (clean) =>
                              registerMissedTurn({
                                round,
                                participant: part,
                                categoryId: missedCategoryId,
                                questionPrompt: missedPrompt.trim(),
                                questionAnswer: missedAnswer.trim() || 'Registrado pelo Guia',
                                bibleRefLabel: missedBibleRef.trim() || 'Referência bíblica',
                                outcome: missedOutcome,
                                pointsAwarded: missedPoints,
                                reason: clean,
                                actor: actorName,
                              }),
                            `Participação de ${part.name} registrada com sucesso.`
                          );
                          setMissedPrompt('');
                          setMissedAnswer('');
                          setMissedBibleRef('');
                        }}
                        className="w-full rounded-lg bg-[#d9b24c] px-4 py-2 text-xs font-black text-[#0e0c08] hover:brightness-110"
                      >
                        CONFIRMAR
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: REORDER PARTICIPANTS (Op 10a) */}
              {tab === 'order' && (
                <div className="space-y-3 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                      Reordenar fila de casais participantes
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        runWithValidation(
                          (clean) =>
                            reorderRoundParticipants({
                              round,
                              orderedParticipantIds: orderedIds,
                              reason: clean,
                              actor: actorName,
                            }),
                          'Ordem dos casais atualizada com sucesso.'
                        )
                      }
                      className="rounded-lg bg-[#d9b24c] px-4 py-2 text-xs font-black text-[#0e0c08] hover:brightness-110"
                    >
                      CONFIRMAR
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {orderedIds.map((pid, idx) => {
                      const part = round.participants.find((p) => p.id === pid);
                      if (!part) return null;
                      return (
                        <div
                          key={pid}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#2c2416] bg-[#14110b] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="font-black text-[#f5dc8e] tabular-nums">
                              {idx + 1}º
                            </span>
                            <span className="font-semibold text-[#f7f2e7]">{part.name}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveParticipant(idx, -1)}
                              aria-label={`Subir ${part.name}`}
                              className="rounded border border-[#3a3020] p-1 text-[#c8bda6] hover:text-[#f5dc8e] disabled:opacity-35"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === orderedIds.length - 1}
                              onClick={() => moveParticipant(idx, 1)}
                              aria-label={`Descer ${part.name}`}
                              className="rounded border border-[#3a3020] p-1 text-[#c8bda6] hover:text-[#f5dc8e] disabled:opacity-35"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 4: ROUND-LEVEL OPERATIONS (Ops 5, 6, 7, 10b) */}
              {tab === 'round' && (
                <div className="space-y-3 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                    Ações sobre a rodada completa · Status atual: {round.status}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {round.status !== 'annulled' ? (
                      <div className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-3.5">
                        <p className="text-sm font-bold text-rose-200">Anular Rodada Completa</p>
                        <p className="mt-1 text-xs text-rose-100/80">
                          Retira esta rodada dos indicadores e relatórios (preservando o histórico para auditoria).
                        </p>
                        <button
                          type="button"
                          onClick={() => setPendingRoundAction('annul_round')}
                          className="mt-3 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-black text-white hover:bg-rose-600"
                        >
                          ANULAR
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5">
                        <p className="text-sm font-bold text-emerald-200">Restaurar Rodada Anulada</p>
                        <p className="mt-1 text-xs text-emerald-100/80">
                          Reativa a rodada e recalcula todas as participações e pontos automaticamente.
                        </p>
                        <button
                          type="button"
                          onClick={() => setPendingRoundAction('restore_round')}
                          className="mt-3 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-black text-white hover:bg-emerald-500"
                        >
                          RESTAURAR
                        </button>
                      </div>
                    )}

                    {round.status === 'finished' && (
                      <div className="rounded-xl border border-[#4a3a14] bg-[#17130b] p-3.5">
                        <p className="text-sm font-bold text-[#f5dc8e]">Reabrir Rodada Encerrada</p>
                        <p className="mt-1 text-xs text-[#c8bda6]">
                          Permite continuar jogando ou acrescentar novas perguntas à mesma reunião sem duplicar dados.
                        </p>
                        <button
                          type="button"
                          onClick={() => setPendingRoundAction('reopen_round')}
                          className="mt-3 rounded-lg bg-[#d9b24c] px-3.5 py-2 text-xs font-black text-[#0e0c08] hover:brightness-110"
                        >
                          CORRIGIR / REABRIR
                        </button>
                      </div>
                    )}

                    {round.status !== 'finished' && round.status !== 'annulled' && (
                      <div className="rounded-xl border border-[#4a3a14] bg-[#17130b] p-3.5">
                        <p className="text-sm font-bold text-[#f5dc8e]">Recuperar Rodada Interrompida</p>
                        <p className="mt-1 text-xs text-[#c8bda6]">
                          Destrava giro interrompido ou cronômetro pausado, voltando ao ponto seguro sem perder turnos.
                        </p>
                        <button
                          type="button"
                          onClick={() => setPendingRoundAction('recover_round')}
                          className="mt-3 rounded-lg bg-[#d9b24c] px-3.5 py-2 text-xs font-black text-[#0e0c08] hover:brightness-110"
                        >
                          RESTAURAR ESTADO
                        </button>
                      </div>
                    )}
                  </div>

                  {pendingRoundAction && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-950/35 p-3.5 text-xs text-amber-100">
                      <span>
                        Confirma esta ação sobre a rodada <strong>{round.title}</strong>? A alteração ficará registrada na auditoria.
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPendingRoundAction(null)}
                          className="rounded-lg border border-amber-300/30 px-3 py-1.5 font-semibold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (pendingRoundAction === 'annul_round') {
                              runWithValidation(
                                (clean) => annulRound({ round, reason: clean, actor: actorName }),
                                'Rodada anulada com registro na auditoria.'
                              );
                            } else if (pendingRoundAction === 'restore_round') {
                              runWithValidation(
                                (clean) => restoreRound({ round, reason: clean, actor: actorName }),
                                'Rodada restaurada com sucesso.'
                              );
                            } else if (pendingRoundAction === 'reopen_round') {
                              runWithValidation(
                                (clean) =>
                                  reopenClosedRound({ round, reason: clean, actor: actorName }),
                                'Rodada reaberta para continuação.'
                              );
                            } else if (pendingRoundAction === 'recover_round') {
                              runWithValidation(
                                (clean) =>
                                  recoverInterruptedRound({ round, reason: clean, actor: actorName }),
                                'Estado da rodada recuperado com segurança.'
                              );
                            }
                          }}
                          className="rounded-lg bg-[#d9b24c] px-4 py-1.5 font-black text-[#0e0c08]"
                        >
                          CONFIRMAR
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: AUDIT LOG */}
              {tab === 'audit' && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                    <History className="h-4 w-4" />
                    <span>Histórico Imutável de Correções desta Rodada</span>
                  </div>
                  {roundAuditEntries.length === 0 ? (
                    <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-5 text-center text-xs text-[#b9ae98]">
                      Nenhuma correção registrada para esta rodada até o momento.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {roundAuditEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[#f5dc8e]">
                              {entry.fieldLabel || 'Ajuste'} · {entry.coupleName}
                            </span>
                            <span className="text-[11px] text-[#9d9078] tabular-nums">
                              {new Date(entry.timestamp).toLocaleString('pt-BR')} · {entry.actor}
                            </span>
                          </div>
                          {(entry.previousValue || entry.correctedValue) && (
                            <p className="mt-1 text-[#d7ccb8]">
                              Antes: <strong className="text-[#f7f2e7]">{entry.previousValue ?? '—'}</strong>{' '}
                              → Depois:{' '}
                              <strong className="text-emerald-300">{entry.correctedValue ?? '—'}</strong>
                            </p>
                          )}
                          <p className="mt-1 text-[#b9ae98]">Motivo: {entry.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-[#2c2416] bg-[#0e0c08] px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#4a3a14] bg-[#1c170e] px-5 py-2 text-xs font-bold text-[#f5dc8e] hover:border-[#d9b24c]"
              >
                Concluir e Fechar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
