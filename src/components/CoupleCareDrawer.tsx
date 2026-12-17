import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  Check,
  HeartHandshake,
  Lock,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActionStatus,
  CoupleCareProfile,
  CoupleIntegrationLevel,
  GroupCouple,
  LeadershipConfig,
  PastoralFollowUpRecord,
  PastoralRecordKind,
} from '../types/calendar';
import { formatShortDate } from '../utils/calendarMath';
import {
  CoupleAttendanceInsight,
  INTEGRATION_LEVEL_LABELS,
  getCurrentLeaders,
} from '../utils/pastoralMath';

interface CoupleCareDrawerProps {
  couple: GroupCouple;
  insight?: CoupleAttendanceInsight;
  leadership: LeadershipConfig;
  canEdit: boolean;
  onSaveCareProfile: (coupleId: string, profile: CoupleCareProfile) => void;
  onClose: () => void;
}

const KIND_LABELS: Record<PastoralRecordKind, string> = {
  visita: 'Visita ao casal',
  contato: 'Contato / Mensagem',
  oracao: 'Momento de oração',
  acolhimento: 'Acolhimento',
  incentivo: 'Incentivo à participação',
  outro: 'Outro acompanhamento',
};

const STATUS_LABELS: Record<ActionStatus, string> = {
  planejada: 'Planejada',
  pendente: 'Pendente',
  realizada: 'Realizada',
};

export function CoupleCareDrawer({
  couple,
  insight,
  leadership,
  canEdit,
  onSaveCareProfile,
  onClose,
}: CoupleCareDrawerProps) {
  const { guia, aprendiz } = getCurrentLeaders(leadership);
  const defaultResponsible = guia?.name || aprendiz?.name || 'Guia do Grupo';

  const currentCare: CoupleCareProfile = couple.careProfile ?? {
    integrationLevel: 'integrado',
    participationNotes: '',
    needsAttentionNotes: '',
    records: [],
  };

  const [integrationLevel, setIntegrationLevel] = useState<CoupleIntegrationLevel>(
    currentCare.integrationLevel
  );
  const [participationNotes, setParticipationNotes] = useState(
    currentCare.participationNotes ?? ''
  );
  const [needsAttentionNotes, setNeedsAttentionNotes] = useState(
    currentCare.needsAttentionNotes ?? ''
  );

  // New follow-up record form
  const [date, setDate] = useState('2027-01-15');
  const [kind, setKind] = useState<PastoralRecordKind>('visita');
  const [status, setStatus] = useState<ActionStatus>('planejada');
  const [responsible, setResponsible] = useState(defaultResponsible);
  const [situation, setSituation] = useState('');
  const [plannedAction, setPlannedAction] = useState('');
  const [outcome, setOutcome] = useState('');
  const [formError, setFormError] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  const handleSaveProfileMeta = (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    onSaveCareProfile(couple.id, {
      ...currentCare,
      integrationLevel,
      participationNotes: participationNotes.trim() || undefined,
      needsAttentionNotes: needsAttentionNotes.trim() || undefined,
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2000);
  };

  const handleAddRecord = (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!situation.trim() || !plannedAction.trim()) {
      setFormError('Informe a situação identificada e a ação planejada.');
      return;
    }

    const nextRecord: PastoralFollowUpRecord = {
      id: `care-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: date || '2027-01-15',
      kind,
      situation: situation.trim(),
      plannedAction: plannedAction.trim(),
      responsible: responsible.trim() || defaultResponsible,
      status,
      outcome: outcome.trim() || undefined,
    };

    onSaveCareProfile(couple.id, {
      integrationLevel,
      participationNotes: participationNotes.trim() || undefined,
      needsAttentionNotes: needsAttentionNotes.trim() || undefined,
      records: [nextRecord, ...currentCare.records].sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
    });

    setSituation('');
    setPlannedAction('');
    setOutcome('');
    setFormError('');
  };

  const handleUpdateRecordStatus = (recordId: string, nextStatus: ActionStatus) => {
    if (!canEdit) return;
    onSaveCareProfile(couple.id, {
      ...currentCare,
      integrationLevel,
      participationNotes: participationNotes.trim() || undefined,
      needsAttentionNotes: needsAttentionNotes.trim() || undefined,
      records: currentCare.records.map((r) =>
        r.id === recordId ? { ...r, status: nextStatus } : r
      ),
    });
  };

  const handleRemoveRecord = (recordId: string) => {
    if (!canEdit) return;
    onSaveCareProfile(couple.id, {
      ...currentCare,
      integrationLevel,
      participationNotes: participationNotes.trim() || undefined,
      needsAttentionNotes: needsAttentionNotes.trim() || undefined,
      records: currentCare.records.filter((r) => r.id !== recordId),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="care-drawer-title"
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#8f6f22] bg-black shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#4a3a14] bg-black px-5 py-4">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#d9b24c]">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Acompanhamento Pastoral · Restrito à liderança</span>
            </p>
            <h2
              id="care-drawer-title"
              className="font-serif-display mt-0.5 truncate text-2xl font-bold text-[#f5dc8e]"
            >
              {couple.names}
            </h2>
            <p className="mt-0.5 text-xs text-[#c8bfa8]">
              Informações privadas de cuidado e aproximação — não aparecem na agenda pública.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar acompanhamento pastoral"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* 1. Automatic Attendance Summary from Chamada */}
          <section className="rounded-xl border border-[#4a3a14] bg-black/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#f5dc8e]">
                Frequência e participação nas reuniões
              </h3>
              {insight?.needsOutreach && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#ff9a1f]/60 bg-black px-2 py-0.5 text-[11px] font-medium text-[#ffc069]">
                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                  <span>{insight.outreachReason}</span>
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 tabular-nums">
              <div className="rounded-lg border border-[#2c220d] bg-black px-3 py-2">
                <p className="text-[11px] text-[#c8bfa8]">Frequência</p>
                <p className="font-sans text-xl font-semibold tracking-tight text-[#f5dc8e]">
                  {insight ? `${insight.attendanceRatePct}%` : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-[#2c220d] bg-black px-3 py-2">
                <p className="text-[11px] text-[#c8bfa8]">Presenças</p>
                <p className="font-sans text-xl font-semibold tracking-tight text-[#72e0a1]">
                  {insight?.presentCount ?? 0}
                </p>
              </div>
              <div className="rounded-lg border border-[#2c220d] bg-black px-3 py-2">
                <p className="text-[11px] text-[#c8bfa8]">Justificadas</p>
                <p className="font-sans text-xl font-semibold tracking-tight text-[#ffc069]">
                  {insight?.partialCount ?? 0}
                </p>
              </div>
              <div className="rounded-lg border border-[#2c220d] bg-black px-3 py-2">
                <p className="text-[11px] text-[#c8bfa8]">Faltas</p>
                <p className="font-sans text-xl font-semibold tracking-tight text-[#f5efe0]">
                  {insight?.absentCount ?? 0}
                </p>
              </div>
            </div>
          </section>

          {/* 2. Integration & Care Overview */}
          <form
            onSubmit={handleSaveProfileMeta}
            className="space-y-3 rounded-xl border border-[#4a3a14] bg-black/70 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5dc8e]">
                <HeartHandshake className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
                <span>Situação atual e integração com o grupo</span>
              </h3>
              {profileSaved && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#72e0a1]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salvo</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="care-integration-level"
                  className="mb-1 block text-xs font-medium text-[#f5efe0]"
                >
                  Integração com o grupo
                </label>
                <select
                  id="care-integration-level"
                  disabled={!canEdit}
                  value={integrationLevel}
                  onChange={(e) =>
                    setIntegrationLevel(e.target.value as CoupleIntegrationLevel)
                  }
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none disabled:opacity-60"
                >
                  {(
                    Object.entries(INTEGRATION_LEVEL_LABELS) as [
                      CoupleIntegrationLevel,
                      string,
                    ][]
                  ).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="care-participation-notes"
                  className="mb-1 block text-xs font-medium text-[#f5efe0]"
                >
                  Participação nas atividades
                </label>
                <input
                  id="care-participation-notes"
                  type="text"
                  disabled={!canEdit}
                  value={participationNotes}
                  onChange={(e) => setParticipationNotes(e.target.value)}
                  placeholder="Ex: Participam dos estudos e confraternizações"
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="care-needs-notes"
                className="mb-1 block text-xs font-medium text-[#f5efe0]"
              >
                Necessidade de aproximação, acolhimento e observações
              </label>
              <textarea
                id="care-needs-notes"
                rows={2}
                disabled={!canEdit}
                value={needsAttentionNotes}
                onChange={(e) => setNeedsAttentionNotes(e.target.value)}
                placeholder="Ex: Novo casal precisando de visita de boas-vindas, apoio em oração ou incentivo à comunhão..."
                className="w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none disabled:opacity-60"
              />
            </div>

            {canEdit && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#d9b24c] bg-black px-3.5 py-1.5 text-xs font-medium text-[#f5dc8e] transition-colors hover:bg-[#d9b24c] hover:text-black"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salvar situação do casal</span>
                </button>
              </div>
            )}
          </form>

          {/* 3. Register New Visit / Contact / Follow-Up */}
          {canEdit && (
            <form
              onSubmit={handleAddRecord}
              noValidate
              className="space-y-3 rounded-xl border border-[#8f6f22]/75 bg-black p-4"
            >
              <h3 className="text-xs font-semibold text-[#f5dc8e]">
                Registrar visita, contato ou acompanhamento
              </h3>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="care-rec-kind"
                    className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                  >
                    Tipo
                  </label>
                  <select
                    id="care-rec-kind"
                    value={kind}
                    onChange={(e) => setKind(e.target.value as PastoralRecordKind)}
                    className="h-9 w-full rounded-lg border border-[#4a3a14] bg-black px-2.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                  >
                    {(Object.entries(KIND_LABELS) as [PastoralRecordKind, string][]).map(
                      ([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="care-rec-date"
                    className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                  >
                    Data do contato / atividade
                  </label>
                  <input
                    id="care-rec-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#4a3a14] bg-black px-2.5 text-xs text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="care-rec-status"
                    className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                  >
                    Situação
                  </label>
                  <select
                    id="care-rec-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ActionStatus)}
                    className="h-9 w-full rounded-lg border border-[#4a3a14] bg-black px-2.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                  >
                    <option value="planejada">Planejada</option>
                    <option value="pendente">Pendente</option>
                    <option value="realizada">Realizada</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="care-rec-situation"
                    className="mb-1 block text-[11px] font-medium text-[#f5efe0]"
                  >
                    Situação identificada *
                  </label>
                  <input
                    id="care-rec-situation"
                    type="text"
                    value={situation}
                    onChange={(e) => {
                      setSituation(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Ex: Ausência nos últimos 2 encontros"
                    className="h-9 w-full rounded-lg border border-[#4a3a14] bg-black px-3 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="care-rec-responsible"
                    className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                  >
                    Responsável pelo acompanhamento
                  </label>
                  <input
                    id="care-rec-responsible"
                    type="text"
                    value={responsible}
                    onChange={(e) => setResponsible(e.target.value)}
                    placeholder="Nome do Guia ou Aprendiz"
                    className="h-9 w-full rounded-lg border border-[#4a3a14] bg-black px-3 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="care-rec-action"
                  className="mb-1 block text-[11px] font-medium text-[#f5efe0]"
                >
                  Ação planejada *
                </label>
                <input
                  id="care-rec-action"
                  type="text"
                  value={plannedAction}
                  onChange={(e) => {
                    setPlannedAction(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="Ex: Marcar um café na casa deles e convidar para o próximo estudo"
                  className="h-9 w-full rounded-lg border border-[#4a3a14] bg-black px-3 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="care-rec-outcome"
                  className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                >
                  Resultado e observações (opcional)
                </label>
                <textarea
                  id="care-rec-outcome"
                  rows={2}
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  placeholder="Anote como foi a conversa, visita ou próximo passo..."
                  className="w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs text-[#ffc069]">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#d9b24c] px-4 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Registrar acompanhamento</span>
              </button>
            </form>
          )}

          {/* 4. History of Visits & Follow-ups */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#f5dc8e]">
                Histórico de ações e acompanhamentos ({currentCare.records.length})
              </h3>
            </div>

            {currentCare.records.length === 0 ? (
              <div className="rounded-xl border border-[#2c220d] bg-black/50 p-6 text-center text-xs text-[#c8bfa8]">
                Nenhum contato ou visita registrado ainda para este casal.
              </div>
            ) : (
              <ul className="space-y-2.5" data-testid="couple-care-history">
                {currentCare.records.map((rec) => (
                  <li
                    key={rec.id}
                    className="rounded-xl border border-[#3a2d10] bg-black p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#f5dc8e]">
                          {KIND_LABELS[rec.kind]}
                        </span>
                        <span className="mx-1.5 text-[#a69d88]">·</span>
                        <span className="text-[#ffc069] tabular-nums">
                          {formatShortDate(rec.date)}
                        </span>
                        <span className="mx-1.5 text-[#a69d88]">·</span>
                        <span className="text-[#c8bfa8]">Resp.: {rec.responsible}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {canEdit ? (
                          <select
                            aria-label={`Alterar situação de ${rec.situation}`}
                            value={rec.status}
                            onChange={(e) =>
                              handleUpdateRecordStatus(
                                rec.id,
                                e.target.value as ActionStatus
                              )
                            }
                            className={`h-7 rounded-md border px-2 text-[11px] font-medium focus:outline-none ${
                              rec.status === 'realizada'
                                ? 'border-[#1e7f46] bg-black text-[#72e0a1]'
                                : rec.status === 'pendente'
                                  ? 'border-[#ff9a1f]/70 bg-black text-[#ffc069]'
                                  : 'border-[#4a3a14] bg-black text-[#f5dc8e]'
                            }`}
                          >
                            <option value="planejada">Planejada</option>
                            <option value="pendente">Pendente</option>
                            <option value="realizada">Realizada</option>
                          </select>
                        ) : (
                          <span className="text-[11px] text-[#c8bfa8]">
                            {STATUS_LABELS[rec.status]}
                          </span>
                        )}

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRecord(rec.id)}
                            aria-label={`Remover registro ${rec.situation}`}
                            className="flex h-7 w-7 items-center justify-center rounded text-[#a69d88] hover:text-[#ffc069]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-[#f5efe0]">
                      <strong className="text-[#c8bfa8]">Situação:</strong> {rec.situation}
                    </p>
                    <p className="mt-1 text-[#f5efe0]">
                      <strong className="text-[#c8bfa8]">Ação planejada:</strong>{' '}
                      {rec.plannedAction}
                    </p>
                    {rec.outcome && (
                      <p className="mt-1 text-[#cfc6b0]">
                        <strong className="text-[#c8bfa8]">Resultado:</strong> {rec.outcome}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
