import { useMemo, useState } from 'react';
import {
  CheckSquare,
  Copy,
  Download,
  FileText,
  Filter,
  Share2,
  Square,
} from 'lucide-react';
import {
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  MonthlyThemePlan,
} from '../../types/calendar';
import {
  CUSTOM_REPORT_SECTIONS,
  CustomReportSectionId,
  CustomReportStatusFilter,
  buildCustomReportBundle,
  buildCustomReportShareText,
} from '../../utils/customReportsMath';
import { generateCustomReportsPdf } from '../../utils/customReportsPdf';

interface GuideCustomReportsTabProps {
  calendarYear: number;
  groupName: string;
  couples: GroupCouple[];
  birthdays: BirthdayMember[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  monthlyThemes: Record<string, MonthlyThemePlan>;
  monthThemesMap?: Record<number, string>;
  leadership: LeadershipConfig;
  actions: GroupAction[];
  onNotify?: (message: string) => void;
}

const DEFAULT_SELECTED: CustomReportSectionId[] = [
  'cadastro_casal',
  'cadastro_familia',
  'relacao_todos_membros',
];

const STATUS_FILTER_OPTIONS: { id: CustomReportStatusFilter; label: string }[] = [
  { id: 'all', label: 'Todas as famílias' },
  { id: 'active', label: 'Somente ativas' },
  { id: 'new_visitor', label: 'Novas e visitantes' },
  { id: 'inactive', label: 'Inativas / afastadas' },
];

export function GuideCustomReportsTab({
  calendarYear,
  groupName,
  couples,
  birthdays,
  events,
  attendance,
  monthlyThemes,
  monthThemesMap,
  leadership,
  actions,
  onNotify,
}: GuideCustomReportsTabProps) {
  const [selectedIds, setSelectedIds] = useState<CustomReportSectionId[]>(DEFAULT_SELECTED);
  const [statusFilter, setStatusFilter] = useState<CustomReportStatusFilter>('all');
  const [feedback, setFeedback] = useState<string>('');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const bundle = useMemo(
    () =>
      buildCustomReportBundle({
        groupName,
        calendarYear,
        selectedSections: selectedIds,
        statusFilter,
        couples,
        birthdays,
        events,
        attendance,
        monthlyThemes,
        monthThemesMap,
        leadership,
        actions,
      }),
    [
      groupName,
      calendarYear,
      selectedIds,
      statusFilter,
      couples,
      birthdays,
      events,
      attendance,
      monthlyThemes,
      monthThemesMap,
      leadership,
      actions,
    ]
  );

  const countForSection = (id: CustomReportSectionId): string => {
    switch (id) {
      case 'cadastro_casal':
        return `${bundle.coupleRows.length} casal(is)`;
      case 'cadastro_familia':
        return `${bundle.familyRows.length} família(s)`;
      case 'relacao_membros_familia':
        return `${bundle.dependentRows.length} familiar(es)`;
      case 'relacao_todos_membros':
        return `${bundle.allMemberRows.length} integrante(s)`;
      case 'aniversariantes_datas':
        return `${bundle.birthdayRows.length} data(s)`;
      case 'frequencia_assiduidade':
        return `Média ${bundle.averageAttendancePct}%`;
      case 'calendario_planejamento':
        return `${bundle.meetingRows.length} encontro(s)`;
      case 'lideranca_acoes':
        return `${bundle.leaders.length} líder(es) · ${bundle.actions.length} ação(ões)`;
    }
  };

  const toggleSection = (id: CustomReportSectionId) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const pushFeedback = (msg: string) => {
    setFeedback(msg);
    onNotify?.(msg);
  };

  const handleSavePdf = () => {
    if (selectedIds.length === 0) {
      pushFeedback('Marque pelo menos um relatório antes de gerar o PDF.');
      return;
    }
    const result = generateCustomReportsPdf(bundle, { download: true });
    pushFeedback(`PDF salvo com sucesso: ${result.filename}`);
  };

  const handleCopyWhatsApp = async () => {
    if (selectedIds.length === 0) {
      pushFeedback('Marque pelo menos um relatório antes de copiar.');
      return;
    }
    const text = buildCustomReportShareText(bundle);
    try {
      await navigator.clipboard.writeText(text);
      pushFeedback('Resumo personalizado copiado! Pronto para colar no WhatsApp.');
    } catch {
      pushFeedback('Não foi possível copiar automaticamente. Use o botão Salvar PDF.');
    }
  };

  const handleShare = async () => {
    if (selectedIds.length === 0) {
      pushFeedback('Marque pelo menos um relatório antes de compartilhar.');
      return;
    }
    const text = buildCustomReportShareText(bundle);
    const pdfResult = generateCustomReportsPdf(bundle, { download: false });

    try {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        pdfResult.file &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [pdfResult.file] })
      ) {
        await navigator.share({
          title: `Relatório ${groupName} (${calendarYear})`,
          text: `Relatório personalizado do ${groupName} (${selectedIds.length} seções).`,
          files: [pdfResult.file],
        });
        pushFeedback('Relatório em PDF compartilhado com sucesso.');
        return;
      }

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `Relatório ${groupName} (${calendarYear})`,
          text,
        });
        pushFeedback('Relatório compartilhado com sucesso.');
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
    }

    // Clean desktop fallback: copy formatted WhatsApp summary + trigger PDF download
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ignore clipboard failure
    }
    generateCustomReportsPdf(bundle, { download: true });
    pushFeedback('Resumo copiado para WhatsApp e PDF baixado para compartilhamento.');
  };

  return (
    <div className="space-y-5 pb-8 pt-1" data-testid="guide-custom-reports-tab">
      {/* Header + Action Bar */}
      <section className="rounded-[14px] border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#4a3a14] dark:bg-black">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-serif-display flex items-center gap-2 text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              <FileText className="h-5 w-5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <span>Central de Relatórios Personalizados</span>
            </h2>
            <p className="mt-1 text-xs text-[#6f6655] dark:text-[#a69d88]">
              Marque as caixas dos relatórios desejados para visualizar na hora, salvar em PDF ou
              compartilhar no WhatsApp. Todos os registros exibem o nome completo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="custom-reports-save-pdf-btn"
              onClick={handleSavePdf}
              disabled={selectedIds.length === 0}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Salvar PDF ({selectedIds.length})</span>
            </button>

            <button
              type="button"
              data-testid="custom-reports-share-btn"
              onClick={handleShare}
              disabled={selectedIds.length === 0}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#b88928] bg-[#faf7f0] px-3.5 py-2 text-xs font-semibold text-[#7a540e] transition-colors hover:bg-[#f2e8cf] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#d9b24c] dark:bg-[#141008] dark:text-[#f5dc8e] dark:hover:bg-[#1f180b]"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Compartilhar</span>
            </button>

            <button
              type="button"
              data-testid="custom-reports-copy-whatsapp-btn"
              onClick={handleCopyWhatsApp}
              disabled={selectedIds.length === 0}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3.5 py-2 text-xs font-medium text-[#4f483b] transition-colors hover:border-[#8f6f22] hover:text-[#7a540e] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copiar para WhatsApp</span>
            </button>
          </div>
        </div>

        {/* Filter & Quick Selection Presets */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ece3cf] pt-3.5 dark:border-[#2c220d]">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-[#6f6655] dark:text-[#c8bfa8]">
              <Filter className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <span>Filtro de famílias:</span>
            </span>
            <select
              aria-label="Filtrar famílias para o relatório"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as CustomReportStatusFilter)}
              className="h-8 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0]"
            >
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setSelectedIds(CUSTOM_REPORT_SECTIONS.map((s) => s.id))}
              className="inline-flex items-center gap-1 rounded-md border border-[#d6c39a] bg-[#faf7f0] px-2.5 py-1 text-[11px] font-medium text-[#7a540e] hover:border-[#8f6f22] dark:border-[#3a2d10] dark:bg-[#0d0a04] dark:text-[#f5dc8e]"
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Selecionar todos</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setSelectedIds([
                  'cadastro_casal',
                  'cadastro_familia',
                  'relacao_membros_familia',
                  'relacao_todos_membros',
                ])
              }
              className="inline-flex items-center gap-1 rounded-md border border-[#d6c39a] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5c5342] hover:border-[#8f6f22] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:text-[#f5dc8e]"
            >
              <span>Pacote Famílias e Membros</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setSelectedIds([
                  'frequencia_assiduidade',
                  'calendario_planejamento',
                  'lideranca_acoes',
                ])
              }
              className="inline-flex items-center gap-1 rounded-md border border-[#d6c39a] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5c5342] hover:border-[#8f6f22] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:text-[#f5dc8e]"
            >
              <span>Pacote Reuniões e Gestão</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="inline-flex items-center gap-1 rounded-md border border-[#e3d7be] bg-white px-2.5 py-1 text-[11px] font-medium text-[#6f6655] hover:border-[#8f6f22] dark:border-[#2c220d] dark:bg-black dark:text-[#a69d88]"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Limpar</span>
            </button>
          </div>
        </div>

        {/* Checkbox Grid of All 9 Report Possibilities */}
        <div
          className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
          data-testid="custom-reports-checkbox-grid"
        >
          {CUSTOM_REPORT_SECTIONS.map((section) => {
            const checked = selectedSet.has(section.id);
            const checkboxId = `report-check-${section.id}`;
            return (
              <label
                key={section.id}
                htmlFor={checkboxId}
                data-testid={`report-option-${section.id}`}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                  checked
                    ? 'border-[#b88928] bg-[#fbf6ea] dark:border-[#d9b24c] dark:bg-[#141008]'
                    : 'border-[#e3d7be] bg-white hover:border-[#cbb78c] dark:border-[#2f2510] dark:bg-[#060606] dark:hover:border-[#5a4518]'
                }`}
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSection(section.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#9a6f18] dark:accent-[#d9b24c]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-1">
                    <span className="text-xs font-bold text-[#1e1b14] dark:text-[#f5efe0]">
                      {section.title}
                    </span>
                    <span className="text-[11px] font-medium tabular-nums text-[#8a6010] dark:text-[#d9b24c]">
                      {countForSection(section.id)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#6f6655] dark:text-[#a69d88]">
                    {section.description}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        {feedback && (
          <p
            role="status"
            className="mt-3 text-xs font-medium text-emerald-700 dark:text-[#72e0a1]"
          >
            {feedback}
          </p>
        )}
      </section>

      {/* Live Preview of Selected Sections */}
      {selectedIds.length === 0 ? (
        <section className="rounded-[14px] border border-dashed border-[#d6c39a] bg-[#faf7f0]/60 px-6 py-10 text-center dark:border-[#3f3112] dark:bg-[#080808]">
          <FileText className="mx-auto h-7 w-7 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
            Nenhum relatório marcado ainda
          </p>
          <p className="mt-1 text-xs text-[#6f6655] dark:text-[#a69d88]">
            Marque uma ou mais caixas acima para montar a prévia instantânea, gerar PDF ou
            compartilhar.
          </p>
        </section>
      ) : (
        <div className="space-y-4" data-testid="custom-reports-preview">
          {selectedSet.has('cadastro_casal') && (
            <section className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black">
              <div className="flex items-center justify-between border-b border-[#ece3cf] bg-[#faf7f0] px-4 py-3 dark:border-[#2c220d] dark:bg-[#0b0905]">
                <h3 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Cadastro do Casal
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#6f6655] dark:text-[#a69d88]">
                  {bundle.coupleRows.length} casal(is)
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#ece3cf] text-[11px] text-[#6f6655] dark:border-[#241c0b] dark:text-[#a69d88]">
                      <th className="px-4 py-2 font-semibold">Códigos</th>
                      <th className="px-4 py-2 font-semibold">1º Cônjuge</th>
                      <th className="px-4 py-2 font-semibold">2º Cônjuge</th>
                      <th className="px-4 py-2 font-semibold">Casamento</th>
                      <th className="px-4 py-2 font-semibold">Endereço</th>
                      <th className="px-4 py-2 font-semibold">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efe7d6] dark:divide-[#1f180b]">
                    {bundle.coupleRows.map((row) => (
                      <tr key={row.coupleId}>
                        <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-[#8a6010] dark:text-[#d9b24c]">
                          {row.codes}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                            {row.spouse1Name}
                          </div>
                          <div className="text-[11px] text-[#6f6655] dark:text-[#a69d88]">
                            {[row.spouse1Birth, row.spouse1Phone].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                            {row.spouse2Name}
                          </div>
                          <div className="text-[11px] text-[#6f6655] dark:text-[#a69d88]">
                            {[row.spouse2Birth, row.spouse2Phone].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-[#4f483b] dark:text-[#cfc6b0]">
                          {row.weddingDate || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-[#4f483b] dark:text-[#cfc6b0]">
                          {row.address || '—'}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#7a540e] dark:text-[#f5dc8e]">
                          {row.statusLabel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {selectedSet.has('cadastro_familia') && (
            <section className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black">
              <div className="flex items-center justify-between border-b border-[#ece3cf] bg-[#faf7f0] px-4 py-3 dark:border-[#2c220d] dark:bg-[#0b0905]">
                <h3 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Cadastro Completo da Família
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#6f6655] dark:text-[#a69d88]">
                  {bundle.familyRows.length} família(s)
                </span>
              </div>
              <div className="divide-y divide-[#efe7d6] dark:divide-[#1f180b]">
                {bundle.familyRows.map((fam) => (
                  <div key={fam.coupleId} className="px-4 py-3 text-xs">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        <span className="mr-1.5 font-mono text-[11px] text-[#8a6010] dark:text-[#d9b24c]">
                          #{fam.codes}
                        </span>
                        {fam.familyLabel}
                      </p>
                      <span className="text-[11px] font-medium text-[#6f6655] dark:text-[#a69d88]">
                        {fam.totalMembers} integrante(s) · {fam.statusLabel}
                      </span>
                    </div>
                    <div className="mt-1.5 grid gap-1 text-[11px] text-[#4f483b] sm:grid-cols-2 dark:text-[#cfc6b0]">
                      {fam.heads.map((h) => (
                        <div key={h.code + h.name}>
                          <strong>#{h.code}</strong> {h.name}
                          {h.birth ? ` · Nasc.: ${h.birth}` : ''}
                          {h.phone ? ` · ${h.phone}` : ''}
                        </div>
                      ))}
                    </div>
                    {fam.familyMembers.length > 0 && (
                      <p className="mt-1.5 text-[11px] text-[#7a540e] dark:text-[#f5dc8e]">
                        <strong>Filhos e familiares:</strong>{' '}
                        {fam.familyMembers
                          .map((m) => `${m.name} (${m.relationship}${m.birth ? `, ${m.birth}` : ''})`)
                          .join(', ')}
                      </p>
                    )}
                    {(fam.address || fam.weddingDate || fam.notes) && (
                      <p className="mt-1 text-[11px] text-[#6f6655] dark:text-[#a69d88]">
                        {[
                          fam.weddingDate ? `Casamento: ${fam.weddingDate}` : '',
                          fam.address ? `Endereço: ${fam.address}` : '',
                          fam.notes ? `Obs.: ${fam.notes}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {selectedSet.has('relacao_membros_familia') && (
            <section className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black">
              <div className="flex items-center justify-between border-b border-[#ece3cf] bg-[#faf7f0] px-4 py-3 dark:border-[#2c220d] dark:bg-[#0b0905]">
                <h3 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Relação de Membros da Família (Filhos e Familiares)
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#6f6655] dark:text-[#a69d88]">
                  {bundle.dependentRows.length} familiar(es)
                </span>
              </div>
              {bundle.dependentRows.length === 0 ? (
                <p className="px-4 py-5 text-xs text-[#6f6655] dark:text-[#a69d88]">
                  Nenhum filho ou familiar cadastrado para este filtro.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#ece3cf] text-[11px] text-[#6f6655] dark:border-[#241c0b] dark:text-[#a69d88]">
                        <th className="px-4 py-2 font-semibold">Nome Completo</th>
                        <th className="px-4 py-2 font-semibold">Parentesco</th>
                        <th className="px-4 py-2 font-semibold">Família</th>
                        <th className="px-4 py-2 font-semibold">Nascimento</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#efe7d6] dark:divide-[#1f180b]">
                      {bundle.dependentRows.map((d, idx) => (
                        <tr key={`${d.familyLabel}-${d.name}-${idx}`}>
                          <td className="px-4 py-2 font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                            {d.name}
                          </td>
                          <td className="px-4 py-2 text-[#4f483b] dark:text-[#cfc6b0]">
                            {d.relationship}
                          </td>
                          <td className="px-4 py-2 text-[#4f483b] dark:text-[#cfc6b0]">
                            {d.familyLabel}
                          </td>
                          <td className="px-4 py-2 tabular-nums text-[#4f483b] dark:text-[#cfc6b0]">
                            {d.birth || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {selectedSet.has('relacao_todos_membros') && (
            <section className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black">
              <div className="flex items-center justify-between border-b border-[#ece3cf] bg-[#faf7f0] px-4 py-3 dark:border-[#2c220d] dark:bg-[#0b0905]">
                <h3 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Relação de Todos os Membros
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#6f6655] dark:text-[#a69d88]">
                  {bundle.allMemberRows.length} integrante(s)
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#ece3cf] text-[11px] text-[#6f6655] dark:border-[#241c0b] dark:text-[#a69d88]">
                      <th className="px-4 py-2 font-semibold">Cód.</th>
                      <th className="px-4 py-2 font-semibold">Nome Completo</th>
                      <th className="px-4 py-2 font-semibold">Vínculo</th>
                      <th className="px-4 py-2 font-semibold">Nascimento</th>
                      <th className="px-4 py-2 font-semibold">WhatsApp</th>
                      <th className="px-4 py-2 font-semibold">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efe7d6] dark:divide-[#1f180b]">
                    {bundle.allMemberRows.map((m, idx) => (
                      <tr key={`${m.code}-${m.name}-${idx}`}>
                        <td className="px-4 py-2 font-mono text-[11px] font-bold text-[#8a6010] dark:text-[#d9b24c]">
                          {m.code}
                        </td>
                        <td className="px-4 py-2 font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          {m.name}
                        </td>
                        <td className="px-4 py-2 text-[#4f483b] dark:text-[#cfc6b0]">
                          {m.roleLabel}
                        </td>
                        <td className="px-4 py-2 tabular-nums text-[#4f483b] dark:text-[#cfc6b0]">
                          {m.birth || '—'}
                        </td>
                        <td className="px-4 py-2 tabular-nums text-[#4f483b] dark:text-[#cfc6b0]">
                          {m.phone || '—'}
                        </td>
                        <td className="px-4 py-2 text-[#7a540e] dark:text-[#f5dc8e]">
                          {m.statusLabel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {selectedSet.has('aniversariantes_datas') && (
            <section className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black">
              <div className="flex items-center justify-between border-b border-[#ece3cf] bg-[#faf7f0] px-4 py-3 dark:border-[#2c220d] dark:bg-[#0b0905]">
                <h3 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Aniversariantes e Datas de Casamento
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#6f6655] dark:text-[#a69d88]">
                  {bundle.birthdayRows.length} data(s)
                </span>
              </div>
              <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
                {bundle.birthdayRows.map((b, idx) => (
                  <div
                    key={`${b.dateLabel}-${b.name}-${idx}`}
                    className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 px-3 py-2 text-xs dark:border-[#2b220f] dark:bg-[#080808]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#8a6010] dark:text-[#d9b24c]">
                        {b.dateLabel}
                      </span>
                      <span className="text-[11px] text-[#6f6655] dark:text-[#a69d88]">
                        {b.kind}
                      </span>
                    </div>
                    <p className="mt-0.5 font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      {b.name}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {selectedSet.has('frequencia_assiduidade') && (
            <section className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black">
              <div className="flex items-center justify-between border-b border-[#ece3cf] bg-[#faf7f0] px-4 py-3 dark:border-[#2c220d] dark:bg-[#0b0905]">
                <h3 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Frequência e Assiduidade
                </h3>
                <span className="text-xs font-semibold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
                  Média geral: {bundle.averageAttendancePct}%
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#ece3cf] text-[11px] text-[#6f6655] dark:border-[#241c0b] dark:text-[#a69d88]">
                      <th className="px-4 py-2 font-semibold">Família</th>
                      <th className="px-4 py-2 font-semibold">Situação</th>
                      <th className="px-4 py-2 font-semibold">Presente</th>
                      <th className="px-4 py-2 font-semibold">Parcial</th>
                      <th className="px-4 py-2 font-semibold">Ausências</th>
                      <th className="px-4 py-2 font-semibold">Freq.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efe7d6] dark:divide-[#1f180b]">
                    {bundle.attendanceRows.map((a) => (
                      <tr key={a.coupleId}>
                        <td className="px-4 py-2 font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          {a.fullName}
                        </td>
                        <td className="px-4 py-2 text-[#4f483b] dark:text-[#cfc6b0]">
                          {a.statusLabel}
                        </td>
                        <td className="px-4 py-2 tabular-nums text-emerald-700 dark:text-[#72e0a1]">
                          {a.couplePresent}
                        </td>
                        <td className="px-4 py-2 tabular-nums text-[#4f483b] dark:text-[#cfc6b0]">
                          {a.partialPresent}
                        </td>
                        <td className="px-4 py-2 tabular-nums text-[#4f483b] dark:text-[#cfc6b0]">
                          {a.absent}
                        </td>
                        <td className="px-4 py-2 font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
                          {a.attendancePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {selectedSet.has('calendario_planejamento') && (
            <section className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black">
              <div className="flex items-center justify-between border-b border-[#ece3cf] bg-[#faf7f0] px-4 py-3 dark:border-[#2c220d] dark:bg-[#0b0905]">
                <h3 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Calendário e Planejamento {calendarYear}
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#6f6655] dark:text-[#a69d88]">
                  {bundle.meetingRows.length} encontro(s)
                </span>
              </div>
              <div className="divide-y divide-[#efe7d6] dark:divide-[#1f180b]">
                {bundle.meetingRows.slice(0, 25).map((m, idx) => (
                  <div
                    key={`${m.date}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="mr-2 font-mono font-bold text-[#8a6010] dark:text-[#d9b24c]">
                        {m.dateLabel} {m.time}
                      </span>
                      <span className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        {m.title}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#6f6655] dark:text-[#a69d88]">
                      Anfitrião: {m.host} · {m.statusLabel}
                    </span>
                  </div>
                ))}
                {bundle.meetingRows.length > 25 && (
                  <p className="px-4 py-2 text-[11px] text-[#6f6655] dark:text-[#a69d88]">
                    + {bundle.meetingRows.length - 25} encontro(s) adicional(is) incluído(s) no PDF
                    completo.
                  </p>
                )}
              </div>
            </section>
          )}

          {selectedSet.has('lideranca_acoes') && (
            <section className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black">
              <div className="flex items-center justify-between border-b border-[#ece3cf] bg-[#faf7f0] px-4 py-3 dark:border-[#2c220d] dark:bg-[#0b0905]">
                <h3 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Liderança e Ações Pastorais
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#6f6655] dark:text-[#a69d88]">
                  {bundle.leaders.length} líder(es) · {bundle.actions.length} ação(ões)
                </span>
              </div>
              <div className="grid gap-4 p-4 md:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold text-[#8a6010] dark:text-[#d9b24c]">
                    Liderança Atual
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {bundle.leaders.map((l, idx) => (
                      <li key={`${l.name}-${idx}`} className="text-[#1e1b14] dark:text-[#f5efe0]">
                        <strong>{l.roleLabel}:</strong> {l.name}
                        {l.phone ? ` · ${l.phone}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#8a6010] dark:text-[#d9b24c]">
                    Ações Pastorais
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {bundle.actions.length === 0 ? (
                      <li className="text-[#6f6655] dark:text-[#a69d88]">
                        Nenhuma ação pastoral registrada.
                      </li>
                    ) : (
                      bundle.actions.map((a, idx) => (
                        <li key={`${a.title}-${idx}`} className="text-[#1e1b14] dark:text-[#f5efe0]">
                          <strong>[{a.statusLabel}]</strong> {a.title} ({a.dateLabel} ·{' '}
                          {a.responsible})
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
