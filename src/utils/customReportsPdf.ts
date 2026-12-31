import { jsPDF } from 'jspdf';
import {
  CustomReportBundle,
  CustomReportSectionId,
} from './customReportsMath';

export interface GeneratedPdfResult {
  filename: string;
  blob: Blob;
  file: File | null;
}

function buildSafeFile(blob: Blob, filename: string): File | null {
  try {
    if (typeof File !== 'undefined') {
      return new File([blob], filename, { type: 'application/pdf' });
    }
  } catch {
    // Fallback to null if File constructor unavailable
  }
  return null;
}

function createPdfBuilder(title: string, subtitle: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 14;
  const maxWidth = 182;
  let y = 16;

  const drawHeader = () => {
    doc.setFillColor(250, 246, 236);
    doc.setDrawColor(190, 155, 65);
    doc.roundedRect(margin, 11, maxWidth, 21, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(35, 28, 12);
    doc.text(title.slice(0, 82), margin + 4, 19);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(92, 83, 66);
    doc.text(subtitle.slice(0, 105), margin + 4, 26.5);
    y = 39;
  };

  drawHeader();

  const ensureSpace = (needed = 10) => {
    if (y + needed > 280) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionHeading = (num: number, heading: string, countLabel?: string) => {
    ensureSpace(16);
    doc.setDrawColor(210, 180, 105);
    doc.setFillColor(246, 239, 222);
    doc.roundedRect(margin, y, maxWidth, 8.5, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(92, 62, 12);
    doc.text(`${num}. ${heading}`, margin + 3, y + 5.7);
    if (countLabel) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(110, 96, 70);
      doc.text(countLabel, margin + maxWidth - 3, y + 5.7, { align: 'right' });
    }
    y += 12;
  };

  const addWrappedLines = (
    text: string,
    options?: { indent?: number; bold?: boolean; fontSize?: number; color?: [number, number, number] }
  ) => {
    const indent = options?.indent ?? 0;
    const fontSize = options?.fontSize ?? 9;
    doc.setFont('helvetica', options?.bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    const [r, g, b] = options?.color ?? [35, 32, 25];
    doc.setTextColor(r, g, b);
    const wrapped = doc.splitTextToSize(text, maxWidth - indent) as string[];
    for (const line of wrapped) {
      ensureSpace(5.2);
      doc.text(line, margin + indent, y);
      y += fontSize >= 9.5 ? 4.8 : 4.4;
    }
  };

  const addDivider = () => {
    ensureSpace(4);
    doc.setDrawColor(232, 222, 200);
    doc.line(margin, y, margin + maxWidth, y);
    y += 3.5;
  };

  const finalize = (filename: string, autoDownload: boolean): GeneratedPdfResult => {
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(125, 115, 95);
      doc.text(`Página ${p} de ${totalPages}`, margin + maxWidth, 290, { align: 'right' });
    }
    const blob = doc.output('blob');
    if (autoDownload) {
      doc.save(filename);
    }
    return { filename, blob, file: buildSafeFile(blob, filename) };
  };

  return { doc, ensureSpace, addSectionHeading, addWrappedLines, addDivider, finalize, addGap: (mm = 3) => { y += mm; } };
}

export function generateCustomReportsPdf(
  bundle: CustomReportBundle,
  options?: { download?: boolean }
): GeneratedPdfResult {
  const dateStr = new Date(bundle.generatedAtIso).toLocaleDateString('pt-BR');
  const selected = new Set<CustomReportSectionId>(bundle.selectedSections);
  const pdf = createPdfBuilder(
    `Relatório Personalizado — ${bundle.groupName}`,
    `Ano ${bundle.calendarYear} · ${bundle.selectedSections.length} seção(ões) selecionada(s) · Gerado em ${dateStr}`
  );

  let sectionNumber = 0;

  if (selected.has('cadastro_casal')) {
    sectionNumber += 1;
    pdf.addSectionHeading(sectionNumber, 'Cadastro do Casal', `${bundle.coupleRows.length} casal(is)`);
    if (bundle.coupleRows.length === 0) {
      pdf.addWrappedLines('Nenhum casal encontrado com o filtro atual.', { color: [110, 100, 82] });
    } else {
      for (const c of bundle.coupleRows) {
        pdf.ensureSpace(16);
        pdf.addWrappedLines(`[#${c.codes}] ${c.spouse1Name} e ${c.spouse2Name} — ${c.statusLabel}`, {
          bold: true,
          fontSize: 9.5,
        });
        pdf.addWrappedLines(
          `1º Cônjuge: ${c.spouse1Name}${c.spouse1Birth ? ` · Nasc.: ${c.spouse1Birth}` : ''}${c.spouse1Phone ? ` · WhatsApp: ${c.spouse1Phone}` : ''}`,
          { indent: 3, fontSize: 8.5, color: [75, 68, 54] }
        );
        pdf.addWrappedLines(
          `2º Cônjuge: ${c.spouse2Name}${c.spouse2Birth ? ` · Nasc.: ${c.spouse2Birth}` : ''}${c.spouse2Phone ? ` · WhatsApp: ${c.spouse2Phone}` : ''}`,
          { indent: 3, fontSize: 8.5, color: [75, 68, 54] }
        );
        const extras = [
          c.weddingDate ? `Casamento: ${c.weddingDate}` : '',
          c.joinedDate ? `Início GP: ${c.joinedDate}` : '',
          c.address ? `Endereço: ${c.address}` : '',
        ].filter(Boolean);
        if (extras.length > 0) {
          pdf.addWrappedLines(extras.join(' · '), { indent: 3, fontSize: 8.2, color: [95, 86, 70] });
        }
        pdf.addDivider();
      }
    }
    pdf.addGap(2);
  }

  if (selected.has('cadastro_familia')) {
    sectionNumber += 1;
    pdf.addSectionHeading(
      sectionNumber,
      'Cadastro Completo da Família',
      `${bundle.familyRows.length} família(s)`
    );
    if (bundle.familyRows.length === 0) {
      pdf.addWrappedLines('Nenhuma família encontrada com o filtro atual.', { color: [110, 100, 82] });
    } else {
      for (const f of bundle.familyRows) {
        pdf.ensureSpace(16);
        pdf.addWrappedLines(
          `[#${f.codes}] ${f.familyLabel} — ${f.statusLabel} (${f.totalMembers} integrante(s))`,
          { bold: true, fontSize: 9.5 }
        );
        for (const head of f.heads) {
          pdf.addWrappedLines(
            `• #${head.code} ${head.name}${head.birth ? ` · Nasc.: ${head.birth}` : ''}${head.phone ? ` · ${head.phone}` : ''}`,
            { indent: 3, fontSize: 8.5, color: [65, 58, 46] }
          );
        }
        if (f.familyMembers.length > 0) {
          const famText = f.familyMembers
            .map((m) => `${m.name} (${m.relationship}${m.birth ? `, ${m.birth}` : ''})`)
            .join('; ');
          pdf.addWrappedLines(`Filhos/Familiares: ${famText}`, {
            indent: 3,
            fontSize: 8.4,
            color: [95, 70, 20],
          });
        }
        const meta = [
          f.weddingDate ? `Casamento: ${f.weddingDate}` : '',
          f.joinedDate ? `No GP desde: ${f.joinedDate}` : '',
          f.address ? `Endereço: ${f.address}` : '',
          f.notes ? `Obs.: ${f.notes}` : '',
        ].filter(Boolean);
        if (meta.length > 0) {
          pdf.addWrappedLines(meta.join(' · '), { indent: 3, fontSize: 8.2, color: [95, 86, 70] });
        }
        pdf.addDivider();
      }
    }
    pdf.addGap(2);
  }

  if (selected.has('relacao_membros_familia')) {
    sectionNumber += 1;
    pdf.addSectionHeading(
      sectionNumber,
      'Relação de Membros da Família (Filhos e Familiares)',
      `${bundle.dependentRows.length} familiar(es)`
    );
    if (bundle.dependentRows.length === 0) {
      pdf.addWrappedLines('Nenhum filho ou familiar cadastrado para o filtro selecionado.', {
        color: [110, 100, 82],
      });
    } else {
      for (const d of bundle.dependentRows) {
        pdf.addWrappedLines(
          `• ${d.name} (${d.relationship}) — Família: ${d.familyLabel}${d.birth ? ` · Nasc.: ${d.birth}` : ''}`,
          { fontSize: 8.8 }
        );
      }
    }
    pdf.addGap(3);
  }

  if (selected.has('relacao_todos_membros')) {
    sectionNumber += 1;
    pdf.addSectionHeading(
      sectionNumber,
      'Relação Geral de Todos os Membros',
      `${bundle.allMemberRows.length} integrante(s)`
    );
    for (const m of bundle.allMemberRows) {
      pdf.addWrappedLines(
        `${m.code !== '—' ? `#${m.code} · ` : '• '}${m.name} (${m.roleLabel}) — Família: ${m.familyLabel}${m.birth ? ` · Nasc.: ${m.birth}` : ''}${m.phone ? ` · ${m.phone}` : ''} [${m.statusLabel}]`,
        { fontSize: 8.4 }
      );
    }
    pdf.addGap(3);
  }

  if (selected.has('aniversariantes_datas')) {
    sectionNumber += 1;
    pdf.addSectionHeading(
      sectionNumber,
      'Aniversariantes e Datas de Casamento',
      `${bundle.birthdayRows.length} data(s)`
    );
    if (bundle.birthdayRows.length === 0) {
      pdf.addWrappedLines('Nenhuma data cadastrada.', { color: [110, 100, 82] });
    } else {
      for (const b of bundle.birthdayRows) {
        pdf.addWrappedLines(
          `• ${b.dateLabel} — ${b.name} (${b.kind})${b.note ? ` · ${b.note}` : ''}`,
          { fontSize: 8.7 }
        );
      }
    }
    pdf.addGap(3);
  }

  if (selected.has('frequencia_assiduidade')) {
    sectionNumber += 1;
    pdf.addSectionHeading(
      sectionNumber,
      'Frequência e Assiduidade',
      `Média geral: ${bundle.averageAttendancePct}%`
    );
    for (const a of bundle.attendanceRows) {
      pdf.addWrappedLines(
        `• ${a.fullName} [${a.statusLabel}] — ${a.attendancePct}% (${a.couplePresent} presentes, ${a.partialPresent} parciais, ${a.absent} ausências em ${a.meetingsEvaluated} reunião(ões))`,
        { fontSize: 8.6 }
      );
    }
    pdf.addGap(3);
  }

  if (selected.has('calendario_planejamento')) {
    sectionNumber += 1;
    pdf.addSectionHeading(
      sectionNumber,
      `Calendário e Planejamento ${bundle.calendarYear}`,
      `${bundle.meetingRows.length} encontro(s)`
    );
    if (bundle.monthThemes.length > 0) {
      pdf.addWrappedLines('Temas Mensais:', { bold: true, fontSize: 9, color: [92, 62, 12] });
      for (const t of bundle.monthThemes) {
        pdf.addWrappedLines(
          `• Mês ${String(t.month).padStart(2, '0')}: ${t.title}${t.mainVerse ? ` (${t.mainVerse})` : ''}`,
          { indent: 2, fontSize: 8.5 }
        );
      }
      pdf.addGap(2);
    }
    pdf.addWrappedLines('Encontros Programados:', { bold: true, fontSize: 9, color: [92, 62, 12] });
    for (const m of bundle.meetingRows) {
      pdf.addWrappedLines(
        `• ${m.dateLabel} ${m.time} — ${m.title} (${m.statusLabel}) · Anfitrião: ${m.host}${m.location ? ` · Local: ${m.location}` : ''}`,
        { indent: 2, fontSize: 8.4 }
      );
    }
    pdf.addGap(3);
  }

  if (selected.has('lideranca_acoes')) {
    sectionNumber += 1;
    pdf.addSectionHeading(
      sectionNumber,
      'Liderança e Ações Pastorais',
      `${bundle.leaders.length} líder(es) · ${bundle.actions.length} ação(ões)`
    );
    if (bundle.leaders.length > 0) {
      pdf.addWrappedLines('Liderança Atual:', { bold: true, fontSize: 9, color: [92, 62, 12] });
      for (const l of bundle.leaders) {
        pdf.addWrappedLines(`• ${l.roleLabel}: ${l.name}${l.phone ? ` · ${l.phone}` : ''}`, {
          indent: 2,
          fontSize: 8.6,
        });
      }
      pdf.addGap(2);
    }
    if (bundle.actions.length > 0) {
      pdf.addWrappedLines('Ações Pastorais:', { bold: true, fontSize: 9, color: [92, 62, 12] });
      for (const act of bundle.actions) {
        pdf.addWrappedLines(
          `• [${act.statusLabel}] ${act.title} — ${act.dateLabel} (Resp.: ${act.responsible})`,
          { indent: 2, fontSize: 8.5 }
        );
      }
    }
    pdf.addGap(3);
  }

  const slug = bundle.groupName
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '');
  const filename = `relatorio-personalizado-${slug || 'grupo'}-${bundle.calendarYear}.pdf`;
  return pdf.finalize(filename, options?.download !== false);
}
