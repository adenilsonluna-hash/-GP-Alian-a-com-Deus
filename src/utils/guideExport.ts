import { jsPDF } from 'jspdf';
import {
  COUPLE_STATUS_LABELS,
  GuideReportDataset,
  MEETING_STATUS_LABELS,
} from './guidePlannerMath';
import { formatShortDate } from './calendarMath';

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
