import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Edit3,
  Eye,
  FileDown,
  History,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { ROLETA_MODALITY_BY_ID } from '../../data/roletaSeed';
import { GroupCouple } from '../../types/calendar';
import {
  RoletaActiveRound,
  RoletaCategory,
  RoletaScoreAuditEntry,
  RoletaTurnRecord,
} from '../../types/roleta';
import {
  exportRoletaHistoryPdf,
  exportRoletaRoundPdf,
} from '../../utils/roletaPdfGenerator';

interface RoletaHistoryPanelProps {
  history: RoletaActiveRound[];
  categories: RoletaCategory[];
  couples: GroupCouple[];
  auditLog: RoletaScoreAuditEntry[];
  groupName: string;
  isAdmin: boolean;
  onCorrectScore: (params: {
    roundId: string;
    eventId?: string;
    turnId: string;
    coupleId: string;
    coupleName: string;
    idempotencyKey?: string;
    previousPoints: number;
    newPoints: number;
    reason: string;
  }) => void;
  onOpenRanking: () => void;
}

function formatBrDate(iso?: string): string {
  if (!iso) return '-';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

export const RoletaHistoryPanel: React.FC<RoletaHistoryPanelProps> = ({
  history,
  categories,
  couples,
  auditLog,
  groupName,
  isAdmin,
  onCorrectScore,
  onOpenRanking,
}) => {
  const [yearFilter, setYearFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [coupleFilter, setCoupleFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedRound, setSelectedRound] = useState<RoletaActiveRound | null>(null);
  const [editingTurn, setEditingTurn] = useState<{
    round: RoletaActiveRound;
    turn: RoletaTurnRecord;
    newPoints: number;
    reason: string;
  } | null>(null);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    history.forEach((r) => years.add((r.eventDate || r.createdAt).slice(0, 4)));
    return Array.from(years).sort().reverse();
  }, [history]);

  const filteredRounds = useMemo(() => {
    return history.filter((r) => {
      const dateIso = r.eventDate || r.createdAt;
      if (yearFilter !== 'all' && dateIso.slice(0, 4) !== yearFilter) return false;
      if (monthFilter !== 'all' && dateIso.slice(5, 7) !== monthFilter) return false;
      if (modeFilter !== 'all' && r.mainMode !== modeFilter) return false;
      if (
        coupleFilter !== 'all' &&
        !r.participants.some((p) => p.coupleId === coupleFilter || p.id === coupleFilter)
      ) {
        return false;
      }
      if (
        categoryFilter !== 'all' &&
        !r.turns.some((t) => t.categoryId === categoryFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [history, yearFilter, monthFilter, coupleFilter, modeFilter, categoryFilter]);

  const categoryPerformanceData = useMemo(() => {
    const stats = new Map<string, { name: string; acertos: number; total: number }>();
    for (const r of filteredRounds) {
      for (const t of r.turns) {
        const name = catMap.get(t.categoryId) || t.categoryId;
        const curr = stats.get(t.categoryId) || { name, acertos: 0, total: 0 };
        curr.total += 1;
        if (t.outcome === 'correct' || t.outcome === 'passed_correct') curr.acertos += 1;
        stats.set(t.categoryId, curr);
      }
    }
    return Array.from(stats.values())
      .map((s) => ({
        name: s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name,
        aproveitamento: s.total > 0 ? Math.round((s.acertos / s.total) * 100) : 0,
        perguntas: s.total,
      }))
      .sort((a, b) => b.perguntas - a.perguntas)
      .slice(0, 8);
  }, [filteredRounds, catMap]);

  const handleSubmitCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTurn) return;
    if (editingTurn.reason.trim().length < 5) return;
    const participant = editingTurn.round.participants.find(
      (p) => p.id === editingTurn.turn.answeringParticipantId
    );
    onCorrectScore({
      roundId: editingTurn.round.id,
      eventId: editingTurn.round.eventId,
      turnId: editingTurn.turn.turnId,
      coupleId: participant?.coupleId || editingTurn.turn.answeringParticipantId,
      coupleName: editingTurn.turn.answeringParticipantName,
      idempotencyKey: editingTurn.turn.ledgerIdempotencyKey,
      previousPoints: editingTurn.turn.pointsAwarded,
      newPoints: editingTurn.newPoints,
      reason: editingTurn.reason.trim(),
    });
    setEditingTurn(null);
    setSelectedRound(null);
  };

  return (
    <div className="space-y-6" data-testid="roleta-history-panel">
      {/* Header */}
      <div className="rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              <History className="h-4 w-4" />
              <span>Memória do Grupo · Relatórios e Auditoria</span>
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#f7f2e7]">
              Histórico e Resultados ({filteredRounds.length} rodada(s))
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenRanking}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#4a3a14] bg-[#1c170e] px-3.5 py-2 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
            >
              <Trophy className="h-4 w-4" />
              <span>Ver Ranking Unificado do GP</span>
            </button>
            <button
              type="button"
              disabled={filteredRounds.length === 0}
              onClick={() =>
                exportRoletaHistoryPdf(
                  filteredRounds,
                  `${yearFilter === 'all' ? 'Todos anos' : yearFilter} · ${modeFilter}`,
                  groupName
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-bold text-[#0e0c08] disabled:opacity-45"
            >
              <FileDown className="h-4 w-4" />
              <span>Exportar Relatório PDF</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
          >
            <option value="all">Todos os Anos</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
          >
            <option value="all">Todos os Meses</option>
            {[
              ['01', 'Janeiro'],
              ['02', 'Fevereiro'],
              ['03', 'Março'],
              ['04', 'Abril'],
              ['05', 'Maio'],
              ['06', 'Junho'],
              ['07', 'Julho'],
              ['08', 'Agosto'],
              ['09', 'Setembro'],
              ['10', 'Outubro'],
              ['11', 'Novembro'],
              ['12', 'Dezembro'],
            ].map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
          >
            <option value="all">Todos os Modos</option>
            <option value="leitura365">Leitura 365 Dias</option>
            <option value="conhecimento_geral">Conhecimento Geral</option>
          </select>

          <select
            value={coupleFilter}
            onChange={(e) => setCoupleFilter(e.target.value)}
            className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
          >
            <option value="all">Todos os Casais</option>
            {couples.map((c) => (
              <option key={c.id} value={c.id}>
                {c.names}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
          >
            <option value="all">Todas Categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Accuracy Chart */}
      {categoryPerformanceData.length > 0 && (
        <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
          <h3 className="mb-3 text-sm font-bold text-[#f5dc8e]">
            Aproveitamento por Categoria (%)
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryPerformanceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c2416" />
                <XAxis dataKey="name" tick={{ fill: '#b9ae98', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#b9ae98', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#14110b',
                    borderColor: '#4a3a14',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="aproveitamento" name="Acerto (%)" fill="#d9b24c" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Rounds List */}
      <div className="space-y-3">
        {filteredRounds.map((round) => {
          const hits = round.turns.filter(
            (t) => t.outcome === 'correct' || t.outcome === 'passed_correct'
          ).length;
          const acc = round.turns.length > 0 ? Math.round((hits / round.turns.length) * 100) : 0;
          const top = [...round.participants].sort(
            (a, b) => (round.scores[b.id] ?? 0) - (round.scores[a.id] ?? 0)
          )[0];

          return (
            <div
              key={round.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#2c2416] bg-[#14110b] p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-[#d9b24c]">
                    {formatBrDate(round.eventDate || round.createdAt)}
                  </span>
                  <span className="rounded-md border border-[#3a3020] bg-[#1c170e] px-2 py-0.5 text-[11px] text-[#f5dc8e]">
                    {round.mainMode === 'leitura365' ? 'Leitura 365' : 'Conhecimento Geral'}
                  </span>
                  <span className="text-[#b9ae98]">
                    {ROLETA_MODALITY_BY_ID[round.modalityId]?.shortName || round.modalityId}
                  </span>
                </div>
                <h4 className="font-serif-display text-base font-bold text-[#f7f2e7]">
                  {round.title}
                </h4>
                <div className="flex flex-wrap gap-3 text-xs text-[#b9ae98]">
                  <span>{round.turns.length} perguntas</span>
                  <span>· {acc}% de acertos</span>
                  {round.cooperative?.enabled ? (
                    <span className="text-emerald-400">
                      · Cooperativo: {round.cooperative.currentPoints}/
                      {round.cooperative.targetPoints} pts
                    </span>
                  ) : top ? (
                    <span className="text-[#f5dc8e]">
                      · Destaque: {top.name} ({round.scores[top.id] ?? 0} pts)
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRound(round)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#1c170e] px-3 py-2 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Detalhes</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportRoletaRoundPdf(round, categories, groupName)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#c8bda6] hover:border-[#d9b24c]"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>PDF</span>
                </button>
              </div>
            </div>
          );
        })}

        {filteredRounds.length === 0 && (
          <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-8 text-center text-sm text-[#b9ae98]">
            Nenhuma rodada concluída corresponde aos filtros selecionados. Inicie uma rodada na aba{' '}
            <strong>Iniciar Desafio</strong> para registrar o histórico do grupo.
          </div>
        )}
      </div>

      {/* Audit Log */}
      {auditLog.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
            <ShieldCheck className="h-4 w-4" />
            <span>Registro de Auditoria de Correções ({auditLog.length})</span>
          </div>
          <div className="space-y-1.5">
            {auditLog.slice(0, 15).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#261f14] bg-[#0e0c08] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#f7f2e7]">{entry.coupleName}</span>:{' '}
                  <span className="text-rose-300">{entry.previousPoints} pts</span> →{' '}
                  <span className="text-emerald-300">{entry.newPoints} pts</span> ·{' '}
                  <span className="text-[#c8bda6]">{entry.reason}</span>
                </div>
                <span className="text-[11px] text-[#8c806a]">
                  {entry.actor} · {formatBrDate(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Turn-by-Turn Detail Modal */}
      {selectedRound && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[88vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl border border-[#4a3a14] bg-[#14110b] p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif-display text-xl font-bold text-[#f7f2e7]">
                  {selectedRound.title}
                </h3>
                <p className="text-xs text-[#b9ae98]">
                  {formatBrDate(selectedRound.eventDate || selectedRound.createdAt)} ·{' '}
                  {selectedRound.turns.length} perguntas jogadas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRound(null)}
                className="rounded-lg p-1 text-[#b9ae98] hover:text-[#f7f2e7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              {selectedRound.turns.map((turn) => (
                <div
                  key={turn.turnId}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-[#f5dc8e]">
                      #{turn.turnNumber} · {turn.answeringParticipantName} · {turn.bibleRefLabel}
                    </div>
                    <div className="text-xs text-[#f7f2e7]">{turn.questionPrompt}</div>
                    <div className="text-[11px] text-[#b9ae98]">
                      Resposta: {turn.questionAnswer} · Resultado: {turn.outcome}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-lg border border-[#3a3020] bg-[#1a150c] px-2.5 py-1 text-xs font-bold text-[#d9b24c]">
                      {turn.pointsAwarded >= 0 ? `+${turn.pointsAwarded}` : turn.pointsAwarded} pts
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTurn({
                            round: selectedRound,
                            turn,
                            newPoints: turn.pointsAwarded,
                            reason: '',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#4a3a14] px-2.5 py-1 text-xs text-[#f5dc8e] hover:bg-[#241d10]"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Corrigir</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Authorized Score Correction Modal */}
      {editingTurn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <form
            onSubmit={handleSubmitCorrection}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-6"
          >
            <h3 className="font-serif-display text-lg font-bold text-[#f7f2e7]">
              Correção Auditada de Pontuação
            </h3>
            <p className="text-xs text-[#b9ae98]">
              Casal: <strong>{editingTurn.turn.answeringParticipantName}</strong> · Pergunta #
              {editingTurn.turn.turnNumber} (atual: {editingTurn.turn.pointsAwarded} pts)
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                Nova Pontuação
              </label>
              <input
                type="number"
                min={-100}
                max={500}
                value={editingTurn.newPoints}
                onChange={(e) =>
                  setEditingTurn({ ...editingTurn, newPoints: Number(e.target.value) || 0 })
                }
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                Justificativa Obrigatória (Auditoria) *
              </label>
              <textarea
                required
                minLength={5}
                rows={2}
                value={editingTurn.reason}
                onChange={(e) => setEditingTurn({ ...editingTurn, reason: e.target.value })}
                placeholder="Ex.: Resposta oral estava correta conforme conferência bíblica."
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTurn(null)}
                className="rounded-xl border border-[#3a3020] px-4 py-2 text-xs text-[#b9ae98]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={editingTurn.reason.trim().length < 5}
                className="rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-bold text-[#0e0c08] disabled:opacity-45"
              >
                Confirmar e Auditar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
