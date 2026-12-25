import {
  Award,
  BookOpen,
  Calendar,
  Dices,
  FileDown,
  Heart,
  MapPin,
  Phone,
  Users,
  X,
} from 'lucide-react';
import { formatShortDate } from '../../utils/calendarMath';
import { exportCoupleIndividualPdf } from '../../utils/guideExport';
import { CoupleDetailProfile } from '../../utils/guideIntelligenceMath';

interface GuideCoupleDetailModalProps {
  profile: CoupleDetailProfile | null;
  groupName: string;
  periodLabel: string;
  onClose: () => void;
  onOpenInMembers?: (coupleId: string) => void;
  onNotify?: (message: string) => void;
}

export function GuideCoupleDetailModal({
  profile,
  groupName,
  periodLabel,
  onClose,
  onOpenInMembers,
  onNotify,
}: GuideCoupleDetailModalProps) {
  if (!profile) return null;

  const handleExportPdf = () => {
    const filename = exportCoupleIndividualPdf(groupName, profile, periodLabel);
    onNotify?.(`Relatório individual exportado: ${filename}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="couple-detail-modal-title"
      data-testid="guide-couple-detail-modal"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#d6c39a] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#0a0a0a]">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#efe6d2] bg-[#faf7f0] px-5 py-4 dark:border-[#2c220f] dark:bg-[#110e07]">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a6212] dark:text-[#d9b24c]">
              Painel Detalhado do Casal · {periodLabel}
            </p>
            <h3
              id="couple-detail-modal-title"
              className="font-serif-display mt-0.5 text-lg font-bold text-[#1e1b14] sm:text-xl dark:text-[#f5dc8e]"
            >
              {profile.couple.names}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
              <span className="rounded border border-[#d6c39a] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#7a540e] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]">
                {profile.statusLabel}
              </span>
              {profile.couple.registrationCode && (
                <span className="tabular-nums">Cadastro #{profile.couple.registrationCode}</span>
              )}
              {profile.couple.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" /> {profile.couple.phone}
                </span>
              )}
              {profile.couple.weddingDate && (
                <span className="inline-flex items-center gap-1">
                  <Heart className="h-3 w-3" /> Casamento: {profile.couple.weddingDate}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="couple-detail-export-pdf-btn"
              onClick={handleExportPdf}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>Gerar Relatório Individual (PDF)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel do casal"
              className="rounded-lg border border-[#d6c39a] p-1.5 text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:text-[#c8bfa8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* 4 Summary Metrics */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[#e6dcc6] bg-[#faf7f0]/70 p-3 dark:border-[#2e2410] dark:bg-[#111]">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Frequência</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
                {profile.evolution?.frequenciaPct !== null &&
                profile.evolution?.frequenciaPct !== undefined
                  ? `${profile.evolution.frequenciaPct}%`
                  : 'Sem registro'}
              </p>
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                {profile.evolution?.presencaCount ?? 0} de {profile.evolution?.meetingsEvaluated ?? 0}{' '}
                reuniões
              </p>
            </div>

            <div className="rounded-xl border border-[#e6dcc6] bg-[#faf7f0]/70 p-3 dark:border-[#2e2410] dark:bg-[#111]">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Roleta da Verdade</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {profile.roletaPoints} pts
              </p>
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                {profile.roletaRoundsParticipated} rodada(s) · {profile.roletaQuestionsAnswered}{' '}
                perg.
              </p>
            </div>

            <div className="rounded-xl border border-[#e6dcc6] bg-[#faf7f0]/70 p-3 dark:border-[#2e2410] dark:bg-[#111]">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Filhos e Familiares</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {profile.familyMembers.length}
              </p>
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                vinculados ao cadastro
              </p>
            </div>

            <div className="rounded-xl border border-[#e6dcc6] bg-[#faf7f0]/70 p-3 dark:border-[#2e2410] dark:bg-[#111]">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Convidados Trazidos</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {profile.evolution?.guestsBrought ?? 0}
              </p>
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                no período selecionado
              </p>
            </div>
          </div>

          {/* Address & Family Members */}
          <section className="rounded-xl border border-[#efe6d2] bg-white p-4 dark:border-[#2b220f] dark:bg-[#080808]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#7a540e] dark:text-[#d9b24c]">
                <Users className="h-3.5 w-3.5" />
                <span>Dados do Cadastro e Família</span>
              </h4>
              {onOpenInMembers && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInMembers(profile.couple.id);
                  }}
                  className="text-xs font-semibold text-[#8a6212] hover:underline dark:text-[#f5dc8e]"
                >
                  Abrir ficha em Membros
                </button>
              )}
            </div>

            <div className="mt-2.5 grid gap-2 text-xs text-[#3b3428] sm:grid-cols-2 dark:text-[#dcd3be]">
              <p>
                <strong>Integrantes:</strong> {profile.spouse1Name}
                {profile.spouse2Name ? ` e ${profile.spouse2Name}` : ''}
              </p>
              {profile.couple.address && (
                <p className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9a6f18]" />
                  <span>{profile.couple.address}</span>
                </p>
              )}
            </div>

            {profile.familyMembers.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {profile.familyMembers.map((fm) => (
                  <span
                    key={fm.id}
                    className="rounded-lg border border-[#e6dcc6] bg-[#faf7f0] px-2.5 py-1 text-xs text-[#3b3428] dark:border-[#3a2d10] dark:bg-black dark:text-[#e6dcc6]"
                  >
                    <strong>{fm.name}</strong> ({fm.relationship}
                    {fm.birthDate ? ` · ${fm.birthDate}` : ''})
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhum filho ou familiar adicional cadastrado.
              </p>
            )}
          </section>

          {/* Attendance History */}
          <section className="rounded-xl border border-[#efe6d2] bg-white p-4 dark:border-[#2b220f] dark:bg-[#080808]">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#7a540e] dark:text-[#d9b24c]">
              <Calendar className="h-3.5 w-3.5" />
              <span>Histórico de Presença nas Reuniões ({profile.meetingHistory.length})</span>
            </h4>
            {profile.meetingHistory.length === 0 ? (
              <p className="mt-2 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Sem reuniões avaliadas neste período.
              </p>
            ) : (
              <div className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {profile.meetingHistory.map((item) => (
                  <div
                    key={item.eventId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/50 px-3 py-1.5 text-xs dark:border-[#2b220f] dark:bg-black/50"
                  >
                    <span className="truncate text-[#1e1b14] dark:text-[#f5efe0]">
                      <strong className="tabular-nums">{formatShortDate(item.date)}</strong> ·{' '}
                      {item.title}
                    </span>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold ${
                        item.status === 'present'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : item.status === 'partial'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                            : item.status === 'absent'
                              ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                              : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400'
                      }`}
                    >
                      {item.status === 'present'
                        ? 'Presente'
                        : item.status === 'partial'
                          ? 'Parcial'
                          : item.status === 'absent'
                            ? 'Ausente'
                            : 'Sem registro'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Roleta & Biblical Projects */}
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-xl border border-[#efe6d2] bg-white p-4 dark:border-[#2b220f] dark:bg-[#080808]">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#7a540e] dark:text-[#d9b24c]">
                <Dices className="h-3.5 w-3.5" />
                <span>Roleta da Verdade</span>
              </h4>
              {profile.roletaQuestionsAnswered === 0 ? (
                <p className="mt-2 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                  Nenhuma participação registrada na Roleta neste período.
                </p>
              ) : (
                <div className="mt-2 space-y-2 text-xs">
                  <p className="text-[#3b3428] dark:text-[#dcd3be]">
                    Aproveitamento:{' '}
                    <strong>
                      {profile.roletaAccuracyPct !== null ? `${profile.roletaAccuracyPct}%` : '—'}
                    </strong>{' '}
                    ({profile.roletaHits}/{profile.roletaQuestionsAnswered} acertos)
                  </p>
                  {profile.biblicalProjects.roletaBiblicalCategories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {profile.biblicalProjects.roletaBiblicalCategories.slice(0, 5).map((c) => (
                        <span
                          key={c.name}
                          className="rounded border border-[#d6c39a] bg-[#faf7f0] px-2 py-0.5 text-[11px] text-[#7a540e] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
                        >
                          {c.name}: {c.count}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#efe6d2] bg-white p-4 dark:border-[#2b220f] dark:bg-[#080808]">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#7a540e] dark:text-[#d9b24c]">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Projetos Bíblicos e Observações</span>
              </h4>
              <p className="mt-2 text-xs text-[#3b3428] dark:text-[#dcd3be]">
                Leitura 365 Dias do grupo:{' '}
                <strong>
                  {profile.biblicalProjects.groupReadingCompletedDays}/365 (
                  {profile.biblicalProjects.groupReadingPct}%)
                </strong>
              </p>
              {profile.pastoralNotes ? (
                <p className="mt-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 text-xs text-[#3b3428] dark:border-[#2b220f] dark:bg-black/60 dark:text-[#dcd3be]">
                  {profile.pastoralNotes}
                </p>
              ) : (
                <p className="mt-2 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                  Sem observações pastorais registradas.
                </p>
              )}
            </section>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#efe6d2] bg-[#faf7f0] px-5 py-3 dark:border-[#2c220f] dark:bg-[#110e07]">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">
            <Award className="h-3.5 w-3.5 text-[#9a6f18]" />
            <span>Acompanhamento pastoral — GP Aliança com Deus</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-4 py-1 text-xs font-semibold text-[#5a5143] dark:border-[#3e3115] dark:bg-black dark:text-[#c8bfa8]"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
