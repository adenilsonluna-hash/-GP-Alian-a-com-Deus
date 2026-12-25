import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { MONTHS_2027 } from '../../data/calendar2027';
import {
  AttendanceMap,
  CalendarEvent,
  CalendarPublishPeriodFilter,
  CalendarPublishPeriodType,
} from '../../types/calendar';
import { formatShortDate } from '../../utils/calendarMath';
import {
  CalendarPublishDiff,
  computeCalendarPublishDiff,
} from '../../utils/calendarPlanningPublish';
import {
  PublishAuthStatusResponse,
  fetchPublishAuthStatus,
  setupPublishAuthPassword,
  verifyPublishAuthPassword,
} from '../../utils/publishAuthClient';

interface GuidePublishCalendarModalProps {
  isOpen: boolean;
  initialMode?: 'review' | 'publish';
  calendarYear: number;
  periodFilter: CalendarPublishPeriodFilter;
  onChangePeriodFilter: (next: CalendarPublishPeriodFilter) => void;
  draftEvents: CalendarEvent[];
  officialEvents: CalendarEvent[];
  attendance: AttendanceMap;
  defaultPublisherName: string;
  onClose: () => void;
  onAuthorizedPublish: (params: {
    periodFilter: CalendarPublishPeriodFilter;
    publishedBy: string;
  }) => void;
}

const PERIOD_TYPE_LABELS: Record<CalendarPublishPeriodType, string> = {
  month: 'Mensal',
  quarter: 'Trimestral',
  semester: 'Semestral',
  year: 'Anual',
  custom: 'Personalizado',
};

export function GuidePublishCalendarModal({
  isOpen,
  initialMode = 'publish',
  calendarYear,
  periodFilter,
  onChangePeriodFilter,
  draftEvents,
  officialEvents,
  attendance,
  defaultPublisherName,
  onClose,
  onAuthorizedPublish,
}: GuidePublishCalendarModalProps) {
  const [authStatus, setAuthStatus] = useState<PublishAuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  // Verify mode fields
  const [password, setPassword] = useState('');
  const [publisherName, setPublisherName] = useState(defaultPublisherName || 'Guia');
  const [confirmedReview, setConfirmedReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // First-run setup mode fields (when no exclusive publish password exists yet on server)
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [setupRecovery, setSetupRecovery] = useState('');
  const [setupSuccessMsg, setSetupSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setPassword('');
    setConfirmedReview(false);
    setSetupPassword('');
    setSetupConfirm('');
    setSetupRecovery('');
    setSetupSuccessMsg(null);
    setPublisherName(defaultPublisherName || 'Guia');

    let cancelled = false;
    setLoadingStatus(true);
    fetchPublishAuthStatus()
      .then((st) => {
        if (!cancelled) setAuthStatus(st);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('Não foi possível conectar ao servidor de validação da senha.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, defaultPublisherName]);

  const diff: CalendarPublishDiff = useMemo(
    () =>
      computeCalendarPublishDiff({
        draftEvents,
        officialEvents,
        attendance,
        periodFilter,
      }),
    [draftEvents, officialEvents, attendance, periodFilter]
  );

  if (!isOpen) return null;

  const handleSetupPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (setupPassword.trim().length < 6) {
      setErrorMsg('A senha exclusiva de publicação deve ter no mínimo 6 caracteres.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setErrorMsg('A confirmação da senha não confere.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await setupPublishAuthPassword({
        password: setupPassword,
        recoveryPhrase: setupRecovery.trim() || undefined,
        updatedBy: publisherName.trim() || 'Guia',
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Erro ao cadastrar senha exclusiva.');
        return;
      }
      setAuthStatus(
        res.status ?? {
          configured: true,
          source: 'store',
          hasRecoveryPhrase: Boolean(setupRecovery.trim()),
        }
      );
      setPassword(setupPassword);
      setSetupSuccessMsg(
        'Senha exclusiva de publicação cadastrada com segurança no servidor. Confirme abaixo para aplicar o planejamento.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPublish = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!confirmedReview) {
      setErrorMsg('Marque a caixa de confirmação após revisar a prévia do período.');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Informe a senha exclusiva de publicação do Guia.');
      return;
    }

    setSubmitting(true);
    try {
      const verification = await verifyPublishAuthPassword(password);
      if (!verification.ok) {
        setErrorMsg(verification.error || 'Senha de publicação incorreta.');
        return;
      }
      onAuthorizedPublish({
        periodFilter,
        publishedBy: publisherName.trim() || 'Guia',
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-calendar-modal-title"
      data-testid="guide-publish-calendar-modal"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#d6c39a] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#0a0a0a]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#efe6d2] bg-[#faf7f0] px-5 py-4 dark:border-[#2c220f] dark:bg-[#110e07]">
          <div className="flex items-start gap-2.5">
            {initialMode === 'review' ? (
              <Eye className="mt-0.5 h-5 w-5 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
            ) : (
              <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
            )}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a6212] dark:text-[#d9b24c]">
                Publicação Segura no Calendário Oficial
              </p>
              <h3
                id="publish-calendar-modal-title"
                className="font-serif-display text-lg font-bold text-[#1e1b14] sm:text-xl dark:text-[#f5dc8e]"
              >
                Revisar e Aplicar Planejamento ({diff.range.label})
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg border border-[#d6c39a] p-1.5 text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:text-[#c8bfa8] dark:hover:bg-[#1d170b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Period Selector */}
          <section className="rounded-xl border border-[#e6dcc6] bg-[#faf7f0]/70 p-3.5 dark:border-[#2e2410] dark:bg-black/70">
            <p className="mb-2 text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Período a revisar e aplicar no Calendário oficial
            </p>
            <div className="grid gap-2 sm:grid-cols-4">
              <select
                aria-label="Tipo de período"
                data-testid="publish-period-type-select"
                value={periodFilter.periodType}
                onChange={(e) =>
                  onChangePeriodFilter({
                    ...periodFilter,
                    periodType: e.target.value as CalendarPublishPeriodType,
                    year: periodFilter.year || calendarYear,
                    month: periodFilter.month ?? 1,
                    quarter: periodFilter.quarter ?? 1,
                    semester: periodFilter.semester ?? 1,
                  })
                }
                className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                {(Object.keys(PERIOD_TYPE_LABELS) as CalendarPublishPeriodType[]).map((key) => (
                  <option key={key} value={key}>
                    {PERIOD_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>

              {periodFilter.periodType === 'month' && (
                <select
                  aria-label="Mês do período"
                  value={periodFilter.month ?? 1}
                  onChange={(e) =>
                    onChangePeriodFilter({ ...periodFilter, month: Number(e.target.value) })
                  }
                  className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  {MONTHS_2027.map((m) => (
                    <option key={m.month} value={m.month}>
                      {String(m.month).padStart(2, '0')} · {m.name}
                    </option>
                  ))}
                </select>
              )}

              {periodFilter.periodType === 'quarter' && (
                <select
                  aria-label="Trimestre"
                  value={periodFilter.quarter ?? 1}
                  onChange={(e) =>
                    onChangePeriodFilter({
                      ...periodFilter,
                      quarter: Number(e.target.value) as 1 | 2 | 3 | 4,
                    })
                  }
                  className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  <option value={1}>1º Trimestre (Jan–Mar)</option>
                  <option value={2}>2º Trimestre (Abr–Jun)</option>
                  <option value={3}>3º Trimestre (Jul–Set)</option>
                  <option value={4}>4º Trimestre (Out–Dez)</option>
                </select>
              )}

              {periodFilter.periodType === 'semester' && (
                <select
                  aria-label="Semestre"
                  value={periodFilter.semester ?? 1}
                  onChange={(e) =>
                    onChangePeriodFilter({
                      ...periodFilter,
                      semester: Number(e.target.value) as 1 | 2,
                    })
                  }
                  className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  <option value={1}>1º Semestre (Jan–Jun)</option>
                  <option value={2}>2º Semestre (Jul–Dez)</option>
                </select>
              )}

              {periodFilter.periodType === 'custom' && (
                <>
                  <input
                    type="date"
                    aria-label="Data inicial"
                    value={periodFilter.startDate ?? `${calendarYear}-01-01`}
                    onChange={(e) =>
                      onChangePeriodFilter({ ...periodFilter, startDate: e.target.value })
                    }
                    className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                  <input
                    type="date"
                    aria-label="Data final"
                    value={periodFilter.endDate ?? `${calendarYear}-12-31`}
                    onChange={(e) =>
                      onChangePeriodFilter({ ...periodFilter, endDate: e.target.value })
                    }
                    className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                </>
              )}

              <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#6b5f4d] sm:col-span-2 dark:text-[#c8bfa8]">
                <span>Intervalo:</span>
                <strong className="whitespace-nowrap tabular-nums">{diff.range.startDate}</strong>
                <span>a</span>
                <strong className="whitespace-nowrap tabular-nums">{diff.range.endDate}</strong>
              </div>
            </div>
          </section>

          {/* Diff Summary Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5" data-testid="publish-diff-summary">
            <div className="rounded-xl border border-[#e6dcc6] bg-[#faf7f0] p-3 dark:border-[#2e2410] dark:bg-[#111]">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Planejadas</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {diff.totalPlannedInPeriod}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/70 p-3 dark:bg-emerald-950/25">
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300">Novas</p>
              <p
                data-testid="publish-diff-added-count"
                className="mt-0.5 text-xl font-bold tabular-nums text-emerald-800 dark:text-emerald-300"
              >
                +{diff.added.length}
              </p>
            </div>
            <div className="rounded-xl border border-amber-500/35 bg-amber-50/70 p-3 dark:bg-amber-950/25">
              <p className="text-[11px] text-amber-900 dark:text-amber-300">Alteradas</p>
              <p
                data-testid="publish-diff-modified-count"
                className="mt-0.5 text-xl font-bold tabular-nums text-amber-900 dark:text-amber-300"
              >
                {diff.modified.length}
              </p>
            </div>
            <div className="rounded-xl border border-red-500/30 bg-red-50/70 p-3 dark:bg-red-950/25">
              <p className="text-[11px] text-red-800 dark:text-red-300">Removidas</p>
              <p
                data-testid="publish-diff-removed-count"
                className="mt-0.5 text-xl font-bold tabular-nums text-red-800 dark:text-red-300"
              >
                {diff.removed.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#e6dcc6] bg-white p-3 dark:border-[#2e2410] dark:bg-black">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Sem alteração</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-[#5a5143] dark:text-[#c8bfa8]">
                {diff.unchanged.length}
              </p>
            </div>
          </div>

          {/* Safety Alerts: Conflicts, Duplicates, Pending Fields, Protected Completed */}
          {(diff.duplicates.length > 0 ||
            diff.conflicts.length > 0 ||
            diff.pendingIssues.length > 0 ||
            diff.protectedCompletedRemovals.length > 0) && (
            <div className="space-y-2">
              {diff.protectedCompletedRemovals.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>Histórico protegido:</strong> {diff.protectedCompletedRemovals.length}{' '}
                    atividade(s) já realizada(s) com registro de presença/Roleta será(ão) mantida(s)
                    automaticamente no Calendário oficial.
                  </span>
                </div>
              )}

              {diff.duplicates.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-red-400/50 bg-red-50/80 px-3.5 py-2.5 text-xs text-red-900 dark:bg-red-950/30 dark:text-red-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong>Duplicidades detectadas ({diff.duplicates.length}):</strong>{' '}
                    {diff.duplicates.map((d) => `${formatShortDate(d.date)} (${d.reason})`).join(' · ')}
                  </div>
                </div>
              )}

              {diff.conflicts.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-400/50 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong>Conflitos de data ({diff.conflicts.length}):</strong>{' '}
                    {diff.conflicts
                      .slice(0, 4)
                      .map((c) => `${formatShortDate(c.date)} (${c.events.length} atividades)`)
                      .join(' · ')}
                  </div>
                </div>
              )}

              {diff.pendingIssues.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-[#d6c39a] bg-[#fffaf0] px-3.5 py-2.5 text-xs text-[#7a540e] dark:border-[#4a3a14] dark:bg-[#141007] dark:text-[#f5dc8e]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong>Pendências de preenchimento ({diff.pendingIssues.length}):</strong>{' '}
                    {diff.pendingIssues
                      .slice(0, 3)
                      .map(
                        (p) =>
                          `${formatShortDate(p.date)} "${p.title}" (falta: ${p.missingFields.join(', ')})`
                      )
                      .join(' · ')}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Detailed Diff List */}
          <section className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7a540e] dark:text-[#d9b24c]">
              Resumo detalhado das alterações
            </h4>

            {!diff.hasChanges ? (
              <div className="rounded-xl border border-dashed border-[#d6c39a] bg-[#faf7f0]/60 px-4 py-5 text-center text-xs text-[#6b5f4d] dark:border-[#3e3115] dark:bg-black/50 dark:text-[#c8bfa8]">
                <CheckCircle2 className="mx-auto mb-1.5 h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                Nenhuma diferença pendente entre o rascunho e o Calendário oficial neste período.
              </div>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {diff.added.map((evt) => (
                  <div
                    key={`add-${evt.id}`}
                    className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-50/50 px-3 py-2 text-xs dark:bg-emerald-950/20"
                  >
                    <PlusCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        [Nova] {formatShortDate(evt.date)} {evt.time} · {evt.title}
                      </p>
                      <p className="text-[11px] text-[#5a5143] dark:text-[#c8bfa8]">
                        {evt.label} · {evt.host || evt.location || 'Local a definir'}
                      </p>
                    </div>
                  </div>
                ))}

                {diff.modified.map((item) => (
                  <div
                    key={`mod-${item.id}`}
                    className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-50/50 px-3 py-2 text-xs dark:bg-amber-950/20"
                  >
                    <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        [Alterada] {formatShortDate(item.after.date)} · {item.after.title}
                        {item.isCompletedActivity && (
                          <span className="ml-1.5 rounded bg-emerald-600/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                            Histórico preservado
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#5a5143] dark:text-[#c8bfa8]">
                        {item.summary}
                      </p>
                    </div>
                  </div>
                ))}

                {diff.removed.map((evt) => (
                  <div
                    key={`rem-${evt.id}`}
                    className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-50/50 px-3 py-2 text-xs dark:bg-red-950/20"
                  >
                    <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1e1b14] line-through dark:text-[#f5efe0]">
                        [Removida] {formatShortDate(evt.date)} {evt.time} · {evt.title}
                      </p>
                      <p className="text-[11px] text-[#5a5143] dark:text-[#c8bfa8]">
                        Atividade futura sem registros de presença — será removida do calendário.
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Server-Side Exclusive Publication Password Authorization */}
          <section className="rounded-xl border border-[#d6c39a] bg-[#faf7f0] p-4 dark:border-[#4a3a14] dark:bg-[#110e07]">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" />
              <h4 className="text-sm font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                Autorização Exclusiva do Guia para Publicação
              </h4>
            </div>
            <p className="mt-1 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
              A senha de publicação é exclusiva para aplicar planejamentos no Calendário oficial,
              validada no servidor e independente do acesso comum.
            </p>

            {loadingStatus ? (
              <p className="mt-3 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Verificando proteção no servidor...
              </p>
            ) : authStatus && !authStatus.configured ? (
              <form
                onSubmit={handleSetupPassword}
                className="mt-3 space-y-3 rounded-lg border border-[#d6c39a] bg-white p-3.5 dark:border-[#3e3115] dark:bg-black"
                data-testid="publish-password-first-setup-form"
              >
                <div className="flex items-start gap-2 text-xs text-[#7a540e] dark:text-[#f5dc8e]">
                  <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>Primeiro acesso:</strong> ainda não há senha exclusiva cadastrada. Crie
                    agora sua senha de publicação (mínimo 6 caracteres) para proteger o Calendário.
                  </span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="setup-publish-pass"
                      className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                    >
                      Nova senha exclusiva de publicação
                    </label>
                    <input
                      id="setup-publish-pass"
                      data-testid="setup-publish-password-input"
                      type="password"
                      autoComplete="new-password"
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-publish-confirm"
                      className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                    >
                      Confirmar senha
                    </label>
                    <input
                      id="setup-publish-confirm"
                      data-testid="setup-publish-password-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={setupConfirm}
                      onChange={(e) => setSetupConfirm(e.target.value)}
                      placeholder="Repita a senha"
                      className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="setup-publish-recovery"
                    className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                  >
                    Frase de recuperação (opcional — permite redefinir a senha depois)
                  </label>
                  <input
                    id="setup-publish-recovery"
                    data-testid="setup-publish-recovery-input"
                    type="text"
                    value={setupRecovery}
                    onChange={(e) => setSetupRecovery(e.target.value)}
                    placeholder="Ex.: Palavra-chave secreta do Guia"
                    className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                  />
                </div>
                {errorMsg && (
                  <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-400">
                    {errorMsg}
                  </p>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    data-testid="setup-publish-password-submit"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] disabled:opacity-60 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>{submitting ? 'Salvando...' : 'Cadastrar senha e continuar'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form
                id="publish-calendar-confirm-form"
                onSubmit={handleConfirmPublish}
                className="mt-3 space-y-3"
                data-testid="publish-password-verify-form"
              >
                {setupSuccessMsg && (
                  <p className="rounded-lg border border-emerald-500/40 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                    {setupSuccessMsg}
                  </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="publish-guide-password"
                      className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                    >
                      Senha exclusiva de publicação do Guia
                    </label>
                    <input
                      id="publish-guide-password"
                      data-testid="publish-guide-password-input"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Digite a senha exclusiva"
                      className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="publish-guide-name"
                      className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                    >
                      Responsável pela publicação (registro de histórico)
                    </label>
                    <input
                      id="publish-guide-name"
                      type="text"
                      value={publisherName}
                      onChange={(e) => setPublisherName(e.target.value)}
                      placeholder="Nome do Guia"
                      className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#e6dcc6] bg-white p-2.5 text-xs text-[#3b3428] dark:border-[#2e2410] dark:bg-black dark:text-[#e6dcc6]">
                  <input
                    type="checkbox"
                    data-testid="publish-confirm-checkbox"
                    checked={confirmedReview}
                    onChange={(e) => setConfirmedReview(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#9a6f18] accent-[#9a6f18]"
                  />
                  <span>
                    Confirmo que revisei o planejamento de <strong>{diff.range.label}</strong> e
                    autorizo a atualização do Calendário oficial, preservando integralmente o
                    histórico de presenças, pontuações e reuniões já realizadas.
                  </span>
                </label>

                {errorMsg && (
                  <p
                    role="alert"
                    data-testid="publish-password-error"
                    className="text-xs font-semibold text-red-700 dark:text-red-400"
                  >
                    {errorMsg}
                  </p>
                )}
              </form>
            )}
          </section>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#efe6d2] bg-[#faf7f0] px-5 py-3.5 dark:border-[#2c220f] dark:bg-[#110e07]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-4 py-1.5 text-xs font-semibold text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:bg-black dark:text-[#c8bfa8]"
          >
            Cancelar
          </button>

          {authStatus?.configured && (
            <button
              type="submit"
              form="publish-calendar-confirm-form"
              disabled={submitting || !diff.hasChanges}
              data-testid="publish-confirm-apply-btn"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#9a6f18] px-5 py-2 text-xs font-bold uppercase tracking-[0.04em] text-white shadow-sm transition-colors hover:bg-[#7a540e] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <CalendarCheck2 className="h-4 w-4" />
              <span>
                {submitting ? 'Validando e aplicando...' : 'Aplicar Planejamento no Calendário'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
