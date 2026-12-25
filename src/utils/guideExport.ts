import { jsPDF } from 'jspdf';
import {
  COUPLE_STATUS_LABELS,
  GuideReportDataset,
  MEETING_STATUS_LABELS,
} from './guidePlannerMath';
import { formatShortDate } from './calendarMath';
import type { CoupleDetailProfile, GuideUnifiedIntelligence } from './guideIntelligenceMath';

function sanitizeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (str.includes(';') || str.includes('"') || str.includes(',')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates an Excel-compatible UTF-8 CSV (semicolon-delimited for pt-BR Excel)
 * containing full group indicators, couple participation, meetings, themes, and studies.
 */
export function buildGuideReportExcelCsv(
  groupName: string,
  dataset: GuideReportDataset
): string {
  const lines: string[] = [];
  lines.push(`Relatório Gerencial — ${groupName}`);
  lines.push(`Período;${sanitizeCsvCell(dataset.rangeLabel)}`);
  lines.push(`Casais cadastrados;${dataset.totalCouples}`);
  lines.push(`Casais ativos;${dataset.activeCouples}`);
  lines.push(`Casais afastados/inativos;${dataset.inactiveCouples}`);
  lines.push(`Reuniões realizadas;${dataset.completedMeetings.length}`);
  lines.push(`Reuniões canceladas (excluídas da média);${dataset.canceledMeetings.length}`);
  lines.push(`Frequência média;${dataset.averageAttendancePct}%`);
  lines.push(`Visitantes/Convidados confirmados;${dataset.totalGuestsConfirmed}`);
  lines.push('');

  lines.push('PARTICIPAÇÃO DOS CASAIS E CÔNJUGES');
  lines.push(
    'Casal;Situação;Reuniões Avaliadas;Casal Presente;Só Esposo;Só Esposa;Ausências;Frequência (%);1º Cônjuge (%);2º Cônjuge (%)'
  );
  for (const row of dataset.coupleParticipation) {
    lines.push(
      [
        row.fullName,
        COUPLE_STATUS_LABELS[row.status],
        row.meetingsEvaluated,
        row.couplePresentCount,
        row.spouse1OnlyCount,
        row.spouse2OnlyCount,
        row.absentCount,
        `${row.attendancePct}%`,
        `${row.spouse1Pct}%`,
        `${row.spouse2Pct}%`,
      ]
        .map(sanitizeCsvCell)
        .join(';')
    );
  }
  lines.push('');

  lines.push('REUNIÕES NO PERÍODO');
  lines.push('Data;Horário;Título;Anfitrião;Local;Ministração;Situação');
  for (const evt of dataset.meetingsInPeriod) {
    lines.push(
      [
        evt.date,
        evt.time,
        evt.title,
        evt.host || 'A definir',
        evt.location || 'A definir',
        evt.minister || '',
        MEETING_STATUS_LABELS[evt.status ?? 'planejada'],
      ]
        .map(sanitizeCsvCell)
        .join(';')
    );
  }
  lines.push('');

  lines.push('TEMAS MENSAIS TRABALHADOS');
  lines.push('Ano/Mês;Tema;Versículo Principal;Situação');
  for (const t of dataset.themesWorked) {
    lines.push(
      [`${String(t.month).padStart(2, '0')}/${t.year}`, t.title, t.mainVerse, t.status]
        .map(sanitizeCsvCell)
        .join(';')
    );
  }
  lines.push('');

  lines.push('ESTUDOS REALIZADOS E PLANEJADOS');
  lines.push('Mês/Ano;Ordem;Data;Título;Texto Bíblico;Ministrante;Situação');
  for (const s of dataset.studiesConducted) {
    lines.push(
      [
        `${String(s.month).padStart(2, '0')}/${s.year}`,
        s.order,
        s.date ?? 'Sem data',
        s.title,
        s.mainBibleText,
        s.minister,
        s.status,
      ]
        .map(sanitizeCsvCell)
        .join(';')
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function exportGuideReportExcel(groupName: string, dataset: GuideReportDataset): string {
  const csv = buildGuideReportExcelCsv(groupName, dataset);
  const slug = dataset.rangeLabel.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const filename = `relatorio-guia-${slug || 'periodo'}.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

export function exportGuideReportPdf(groupName: string, dataset: GuideReportDataset): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 14;
  let y = 18;

  const ensurePage = (neededHeight = 14) => {
    if (y + neededHeight > 282) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(35, 28, 12);
  doc.text(`Relatório do Painel do Guia — ${groupName}`, margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 82, 65);
  doc.text(`Período: ${dataset.rangeLabel} · Gerado em ${new Date().toLocaleDateString('pt-BR')}`, margin, y);
  y += 8;

  // Summary block
  doc.setDrawColor(190, 155, 65);
  doc.setFillColor(250, 246, 236);
  doc.roundedRect(margin, y, 182, 24, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(40, 32, 14);
  doc.text(`Casais cadastrados: ${dataset.totalCouples} (${dataset.activeCouples} ativos · ${dataset.inactiveCouples} inativos)`, margin + 4, y + 7);
  doc.text(`Reuniões realizadas: ${dataset.completedMeetings.length} · Canceladas: ${dataset.canceledMeetings.length}`, margin + 4, y + 14);
  doc.text(`Frequência média: ${dataset.averageAttendancePct}% · Convidados confirmados: ${dataset.totalGuestsConfirmed}`, margin + 4, y + 21);
  y += 32;

  // Participation Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('1. Participação dos Casais e Cônjuges', margin, y);
  y += 6;

  doc.setFontSize(8.5);
  doc.setTextColor(90, 82, 65);
  doc.text('Casal', margin, y);
  doc.text('Situação', margin + 74, y);
  doc.text('Casal', margin + 108, y);
  doc.text('Parcial', margin + 125, y);
  doc.text('Aus.', margin + 142, y);
  doc.text('Freq.', margin + 162, y);
  y += 3;
  doc.line(margin, y, 196, y);
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(35, 32, 25);
  for (const row of dataset.coupleParticipation) {
    ensurePage(7);
    doc.text(row.shortName.slice(0, 36), margin, y);
    doc.text(COUPLE_STATUS_LABELS[row.status].slice(0, 14), margin + 74, y);
    doc.text(String(row.couplePresentCount), margin + 108, y);
    doc.text(String(row.spouse1OnlyCount + row.spouse2OnlyCount), margin + 125, y);
    doc.text(String(row.absentCount), margin + 142, y);
    doc.text(`${row.attendancePct}%`, margin + 162, y);
    y += 5.5;
  }

  y += 6;
  ensurePage(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(40, 32, 14);
  doc.text('2. Temas Mensais e Estudos no Período', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  for (const theme of dataset.themesWorked) {
    ensurePage(7);
    doc.text(
      `${String(theme.month).padStart(2, '0')}/${theme.year} — ${theme.title}${theme.mainVerse ? ` (${theme.mainVerse})` : ''}`,
      margin,
      y
    );
    y += 5;
  }

  y += 5;
  ensurePage(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('3. Reuniões no Período', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (const evt of dataset.meetingsInPeriod) {
    ensurePage(7);
    const st = MEETING_STATUS_LABELS[evt.status ?? 'planejada'];
    const line = `${formatShortDate(evt.date)} ${evt.time} · ${evt.title} (${st})${evt.host ? ` — Anfitrião: ${evt.host}` : ''}`;
    doc.text(line.slice(0, 105), margin, y);
    y += 5;
  }

  const slug = dataset.rangeLabel.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const filename = `relatorio-guia-${slug || 'periodo'}.pdf`;
  doc.save(filename);
  return filename;
}

function formatNullableMetric(value: number | null, suffix = ''): string {
  return value === null ? 'Sem registro' : `${value}${suffix}`;
}

export function buildUnifiedOverviewExcelCsv(
  groupName: string,
  intel: GuideUnifiedIntelligence
): string {
  const lines: string[] = [];
  lines.push(`Visão Geral e Relatório Consolidado — ${groupName}`);
  lines.push(`Período;${sanitizeCsvCell(intel.range.label)}`);
  lines.push(`Casais cadastrados;${intel.kpis.totalCouplesRegistered}`);
  lines.push(`Casais ativos;${intel.kpis.activeCouplesRegistered}`);
  lines.push(`Integrantes cadastrados;${intel.kpis.totalMembersRegistered}`);
  lines.push(`Filhos e familiares cadastrados;${intel.kpis.totalFamilyMembers}`);
  lines.push(`Reuniões realizadas;${intel.kpis.meetingsHeldCount}`);
  lines.push(`Atividades planejadas;${intel.kpis.plannedActivitiesCount}`);
  lines.push(`Média geral de presença;${formatNullableMetric(intel.kpis.averagePresencePct, '%')}`);
  lines.push(`Percentual de participação;${formatNullableMetric(intel.kpis.participationRatePct, '%')}`);
  lines.push(`Pontuação acumulada Roleta da Verdade;${formatNullableMetric(intel.kpis.roletaAccumulatedPoints, ' pts')}`);
  lines.push(`Projetos bíblicos;${formatNullableMetric(intel.kpis.biblicalProjectsParticipationPct, '%')}`);
  lines.push(`Convidados recebidos;${intel.kpis.guestsReceivedCount}`);
  lines.push('');

  lines.push('EVOLUÇÃO DOS CASAIS');
  lines.push(
    'Casal;Situação;Presenças;Reuniões Avaliadas;Frequência (%);Roleta Rodadas;Roleta Pontos;Acerto Roleta (%);Projetos;Convidados Trazidos;Evolução (%)'
  );
  for (const row of intel.coupleEvolutionSeries) {
    lines.push(
      [
        row.fullName,
        row.statusLabel,
        row.presencaCount,
        row.meetingsEvaluated,
        formatNullableMetric(row.frequenciaPct, '%'),
        row.roletaRounds,
        row.roletaPoints,
        formatNullableMetric(row.roletaAccuracyPct, '%'),
        row.projetosCount,
        row.guestsBrought,
        row.evolucaoDeltaPct === null
          ? 'Sem base anterior'
          : `${row.evolucaoDeltaPct > 0 ? '+' : ''}${row.evolucaoDeltaPct}%`,
      ]
        .map(sanitizeCsvCell)
        .join(';')
    );
  }
  lines.push('');

  lines.push('EVOLUÇÃO POR INTEGRANTE');
  lines.push('Integrante;Casal;Vínculo;Presenças;Frequência (%);Roleta Pontos');
  for (const m of intel.memberEvolutionSeries) {
    lines.push(
      [
        m.memberName,
        m.coupleShortName,
        m.roleLabel,
        m.presencaCount,
        formatNullableMetric(m.frequenciaPct, '%'),
        m.roletaPoints,
      ]
        .map(sanitizeCsvCell)
        .join(';')
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function exportUnifiedOverviewExcel(
  groupName: string,
  intel: GuideUnifiedIntelligence
): string {
  const csv = buildUnifiedOverviewExcelCsv(groupName, intel);
  const slug = intel.range.label.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const filename = `visao-geral-${slug || 'periodo'}.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

export function exportUnifiedOverviewPdf(
  groupName: string,
  intel: GuideUnifiedIntelligence
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 14;
  let y = 18;

  const ensurePage = (needed = 14) => {
    if (y + needed > 282) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(35, 28, 12);
  doc.text(`Painel do Guia · Visão Geral — ${groupName}`, margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(90, 82, 65);
  doc.text(
    `Período: ${intel.range.label} · Gerado em ${new Date().toLocaleDateString('pt-BR')}`,
    margin,
    y
  );
  y += 7;

  doc.setDrawColor(190, 155, 65);
  doc.setFillColor(250, 246, 236);
  doc.roundedRect(margin, y, 182, 34, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(40, 32, 14);
  doc.text(
    `Casais: ${intel.kpis.totalCouplesRegistered} (${intel.kpis.activeCouplesRegistered} ativos) · Integrantes: ${intel.kpis.totalMembersRegistered} · Filhos/Familiares: ${intel.kpis.totalFamilyMembers}`,
    margin + 4,
    y + 7
  );
  doc.text(
    `Reuniões realizadas: ${intel.kpis.meetingsHeldCount} · Planejadas: ${intel.kpis.plannedActivitiesCount} · Convidados: ${intel.kpis.guestsReceivedCount}`,
    margin + 4,
    y + 14
  );
  doc.text(
    `Presença média: ${formatNullableMetric(intel.kpis.averagePresencePct, '%')} · Participação: ${formatNullableMetric(intel.kpis.participationRatePct, '%')} · Roleta: ${formatNullableMetric(intel.kpis.roletaAccumulatedPoints, ' pts')}`,
    margin + 4,
    y + 21
  );
  doc.text(
    `Projetos bíblicos: ${formatNullableMetric(intel.kpis.biblicalProjectsParticipationPct, '%')} · Leitura 365 dias: ${intel.biblicalProjectsSummary.readingCompletedDays}/365 (${intel.biblicalProjectsSummary.readingPct}%)`,
    margin + 4,
    y + 28
  );
  y += 42;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Evolução Comparativa dos Casais', margin, y);
  y += 6;

  doc.setFontSize(8.2);
  doc.setTextColor(90, 82, 65);
  doc.text('Casal', margin, y);
  doc.text('Pres.', margin + 74, y);
  doc.text('Freq.', margin + 94, y);
  doc.text('Roleta', margin + 116, y);
  doc.text('Proj.', margin + 142, y);
  doc.text('Evolução', margin + 162, y);
  y += 3;
  doc.line(margin, y, 196, y);
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(35, 32, 25);
  for (const row of intel.coupleEvolutionSeries) {
    ensurePage(6.5);
    doc.text(row.shortName.slice(0, 36), margin, y);
    doc.text(`${row.presencaCount}/${row.meetingsEvaluated}`, margin + 74, y);
    doc.text(formatNullableMetric(row.frequenciaPct, '%'), margin + 94, y);
    doc.text(`${row.roletaPoints} pts`, margin + 116, y);
    doc.text(String(row.projetosCount), margin + 142, y);
    const evoStr =
      row.evolucaoDeltaPct === null
        ? '—'
        : `${row.evolucaoDeltaPct > 0 ? '+' : ''}${row.evolucaoDeltaPct}%`;
    doc.text(evoStr, margin + 162, y);
    y += 5.5;
  }

  y += 6;
  ensurePage(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(40, 32, 14);
  doc.text('2. Roleta da Verdade e Projetos Bíblicos', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Rodadas registradas: ${intel.roletaSummary.roundsCount} · Perguntas respondidas: ${intel.roletaSummary.questionsAnswered} · Aproveitamento: ${formatNullableMetric(intel.roletaSummary.accuracyPct, '%')}`,
    margin,
    y
  );
  y += 5.5;
  doc.text(
    `Estudos publicados: ${intel.biblicalProjectsSummary.studiesPublished} · Ações realizadas: ${intel.biblicalProjectsSummary.actionsCompleted} · Pendentes: ${intel.biblicalProjectsSummary.actionsPending}`,
    margin,
    y
  );

  const slug = intel.range.label.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const filename = `visao-geral-${slug || 'periodo'}.pdf`;
  doc.save(filename);
  return filename;
}

export function exportCoupleIndividualPdf(
  groupName: string,
  profile: CoupleDetailProfile,
  periodLabel: string
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 14;
  let y = 18;

  const ensurePage = (needed = 12) => {
    if (y + needed > 282) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(35, 28, 12);
  doc.text(`Relatório Individual do Casal — ${groupName}`, margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(90, 82, 65);
  doc.text(
    `Período: ${periodLabel} · Gerado em ${new Date().toLocaleDateString('pt-BR')}`,
    margin,
    y
  );
  y += 8;

  // Identity card
  doc.setDrawColor(190, 155, 65);
  doc.setFillColor(250, 246, 236);
  doc.roundedRect(margin, y, 182, 30, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(35, 28, 12);
  doc.text(profile.couple.names.slice(0, 75), margin + 4, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Situação: ${profile.statusLabel} · Cadastro: ${profile.couple.registrationCode || '—'} · Telefone: ${profile.couple.phone || 'Não informado'}`,
    margin + 4,
    y + 14
  );
  doc.text(
    `Casamento: ${profile.couple.weddingDate || 'Não informado'} · Filhos/Familiares: ${profile.familyMembers.length}`,
    margin + 4,
    y + 21
  );
  doc.text(
    `Frequência: ${formatNullableMetric(profile.evolution?.frequenciaPct ?? null, '%')} · Roleta: ${profile.roletaPoints} pts (${profile.roletaRoundsParticipated} rodadas)`,
    margin + 4,
    y + 27
  );
  y += 37;

  if (profile.familyMembers.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('1. Filhos e Familiares Vinculados', margin, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const fm of profile.familyMembers) {
      ensurePage(6);
      doc.text(
        `• ${fm.name} (${fm.relationship})${fm.birthDate ? ` — Nasc.: ${fm.birthDate}` : ''}`,
        margin + 2,
        y
      );
      y += 5;
    }
    y += 4;
  }

  ensurePage(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('2. Histórico de Presença nas Reuniões', margin, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (profile.meetingHistory.length === 0) {
    doc.text('Sem reuniões avaliadas neste período.', margin + 2, y);
    y += 6;
  } else {
    for (const item of profile.meetingHistory.slice(0, 30)) {
      ensurePage(6);
      const statusTxt =
        item.status === 'present'
          ? 'Presente'
          : item.status === 'partial'
            ? 'Parcial'
            : item.status === 'absent'
              ? 'Ausente'
              : 'Sem registro';
      doc.text(
        `${formatShortDate(item.date)} · ${item.title.slice(0, 46)} — ${statusTxt}${item.guestsConfirmed > 0 ? ` (+${item.guestsConfirmed} conv.)` : ''}`,
        margin + 2,
        y
      );
      y += 5;
    }
  }

  y += 4;
  ensurePage(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('3. Roleta da Verdade e Projetos Bíblicos', margin, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Rodadas: ${profile.roletaRoundsParticipated} · Perguntas: ${profile.roletaQuestionsAnswered} · Acertos: ${profile.roletaHits} (${formatNullableMetric(profile.roletaAccuracyPct, '%')}) · Pontuação: ${profile.roletaPoints} pts`,
    margin + 2,
    y
  );
  y += 5.5;
  doc.text(
    `Leitura Bíblica 365 Dias (grupo): ${profile.biblicalProjects.groupReadingCompletedDays}/365 dias (${profile.biblicalProjects.groupReadingPct}%)`,
    margin + 2,
    y
  );
  y += 6;

  if (profile.pastoralNotes) {
    ensurePage(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('4. Observações Pastorais', margin, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const wrapped = doc.splitTextToSize(profile.pastoralNotes, 178) as string[];
    for (const line of wrapped) {
      ensurePage(5.5);
      doc.text(line, margin + 2, y);
      y += 5;
    }
  }

  const slug = profile.shortName.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const filename = `relatorio-casal-${slug || 'individual'}.pdf`;
  doc.save(filename);
  return filename;
}

