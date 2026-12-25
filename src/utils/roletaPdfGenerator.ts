import { jsPDF } from 'jspdf';
import { ROLETA_MODALITY_BY_ID } from '../data/roletaSeed';
import { RoletaActiveRound, RoletaCategory } from '../types/roleta';
import { getTurnOutcomeLabel } from './roletaCorrections';
import type { AnnualRoletaReport, CoupleRoletaReport } from './roletaReportsMath';

function safeDateBr(iso?: string): string {
  if (!iso) return '-';
  const part = iso.slice(0, 10);
  const [y, m, d] = part.split('-');
  return d && m && y ? `${d}/${m}/${y}` : part;
}

export function exportRoletaRoundPdf(
  round: RoletaActiveRound,
  categories: RoletaCategory[],
  groupName: string
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  // Header
  doc.setFillColor(18, 16, 12);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setTextColor(217, 178, 76);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('ROLETA DA VERDADE · RELATÓRIO DA RODADA', 14, 14);
  doc.setTextColor(240, 234, 218);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${groupName} · ${round.title}`, 14, 22);
  doc.text(
    `Data: ${safeDateBr(round.eventDate || round.createdAt)} · Modalidade: ${
      ROLETA_MODALITY_BY_ID[round.modalityId]?.name ?? round.modalityId
    }`,
    14,
    28
  );

  y = 44;
  doc.setTextColor(25, 22, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Placar e Participação', 14, y);
  y += 6;

  const ranked = [...round.participants].sort(
    (a, b) => (round.scores[b.id] ?? 0) - (round.scores[a.id] ?? 0)
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  ranked.forEach((p, idx) => {
    const pTurns = round.turns.filter((t) => t.answeringParticipantId === p.id);
    const hits = pTurns.filter((t) => t.outcome === 'correct' || t.outcome === 'passed_correct').length;
    const total = pTurns.length;
    const pct = total > 0 ? Math.round((hits / total) * 100) : 0;
    const pts = round.scores[p.id] ?? 0;
    doc.text(
      `${idx + 1}º  ${p.name} — ${pts} pts  |  Acertos: ${hits}/${total} (${pct}%)`,
      16,
      y
    );
    y += 6;
  });

  if (round.cooperative?.enabled) {
    y += 2;
    doc.setFont('helvetica', 'bold');
    doc.text(
      `Modo Cooperativo: ${round.cooperative.currentPoints} / ${round.cooperative.targetPoints} pts (${
        round.cooperative.goalAchieved ? 'Meta atingida!' : 'Em progresso'
      })`,
      16,
      y
    );
    y += 7;
  }

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Histórico de Perguntas (${round.turns.length})`, 14, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  for (const turn of round.turns) {
    if (y > 268) {
      doc.addPage();
      y = 18;
    }
    const statusLabel =
      turn.outcome === 'correct' || turn.outcome === 'passed_correct'
        ? `ACERTO (+${turn.pointsAwarded} pts)`
        : turn.outcome === 'skipped'
        ? 'PULADA (0 pts)'
        : `ERRO (${turn.pointsAwarded} pts)`;

    doc.setFont('helvetica', 'bold');
    const head = `#${turn.turnNumber} · ${turn.answeringParticipantName} · ${catMap.get(turn.categoryId) ?? turn.categoryId} · ${statusLabel}`;
    doc.text(head, 14, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    const promptLines = doc.splitTextToSize(`P: ${turn.questionPrompt}`, pageWidth - 28);
    doc.text(promptLines, 16, y);
    y += promptLines.length * 4.2;

    const ansLines = doc.splitTextToSize(
      `R: ${turn.questionAnswer} (${turn.bibleRefLabel})`,
      pageWidth - 28
    );
    doc.text(ansLines, 16, y);
    y += ansLines.length * 4.2 + 3;
  }

  const filename = `roleta-da-verdade-${safeDateBr(round.eventDate || round.createdAt).replace(/\//g, '-')}.pdf`;
  doc.save(filename);
}

export function exportRoletaHistoryPdf(
  rounds: RoletaActiveRound[],
  filterSummary: string,
  groupName: string
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  doc.setFillColor(18, 16, 12);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(217, 178, 76);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('ROLETA DA VERDADE · RELATÓRIO HISTÓRICO', 14, 14);
  doc.setTextColor(240, 234, 218);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${groupName} · ${rounds.length} rodada(s) · ${filterSummary}`, 14, 23);

  y = 42;
  doc.setTextColor(25, 22, 18);
  for (const round of rounds) {
    if (y > 265) {
      doc.addPage();
      y = 18;
    }
    const hits = round.turns.filter((t) => t.outcome === 'correct' || t.outcome === 'passed_correct').length;
    const total = round.turns.length;
    const acc = total > 0 ? Math.round((hits / total) * 100) : 0;
    const top = [...round.participants].sort(
      (a, b) => (round.scores[b.id] ?? 0) - (round.scores[a.id] ?? 0)
    )[0];

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(`${safeDateBr(round.eventDate || round.createdAt)} · ${round.title}`, 14, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `Modo: ${round.mainMode === 'leitura365' ? 'Leitura 365' : 'Conhecimento Geral'} | Perguntas: ${total} | Aproveitamento: ${acc}% | Destaque: ${
        top ? `${top.name} (${round.scores[top.id] ?? 0} pts)` : '-'
      }`,
      16,
      y
    );
    y += 7;
  }

  doc.save(`historico-roleta-da-verdade.pdf`);
}

export function exportCoupleRoletaReportPdf(
  report: CoupleRoletaReport,
  groupName: string,
  showPoints: boolean
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  const ensureSpace = (needed = 14) => {
    if (y + needed > 278) {
      doc.addPage();
      y = 18;
    }
  };

  // Header
  doc.setFillColor(18, 16, 12);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setTextColor(217, 178, 76);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('RELATÓRIO INDIVIDUAL POR CASAL · ROLETA DA VERDADE', 14, 14);
  doc.setTextColor(240, 234, 218);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${groupName} · ${report.coupleName}`, 14, 22);
  doc.text(`Período: ${report.periodLabel}`, 14, 28);

  y = 44;
  doc.setTextColor(25, 22, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('Resumo Educativo de Participação', 14, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const summaryLines = [
    `Reuniões realizadas no período: ${report.meetingsHeldInPeriod} (Presença registrada: ${report.meetingsAttendedInPeriod} · ${report.meetingPresenceRatePct}%)`,
    `Atividades da Roleta no período: ${report.roletaActivitiesInPeriod} | Rodadas participadas: ${report.roundsParticipated}`,
    `Perguntas respondidas: ${report.questionsAnswered} | Acertos: ${report.hitsCount} (${report.accuracyPct}%) | Precisaram complementar: ${report.needsComplementCount}`,
  ];
  if (showPoints && report.hasScoringData) {
    summaryLines.push(`Pontuação acumulada (somente rodadas pontuadas): ${report.accumulatedPoints} pts`);
  }
  summaryLines.push(
    `Comparativo com ${report.previousPeriodComparison.previousPeriodLabel}: ${report.previousPeriodComparison.roundsDelta >= 0 ? '+' : ''}${report.previousPeriodComparison.roundsDelta} rodada(s), ${report.previousPeriodComparison.questionsDelta >= 0 ? '+' : ''}${report.previousPeriodComparison.questionsDelta} pergunta(s).`
  );

  for (const line of summaryLines) {
    ensureSpace(8);
    const wrapped = doc.splitTextToSize(line, pageWidth - 28);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.8;
  }

  y += 4;
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Categorias e Temas Bíblicos Estudados', 14, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (report.categoriesStudied.length === 0) {
    doc.text('Nenhuma categoria registrada neste período.', 14, y);
    y += 6;
  } else {
    for (const cat of report.categoriesStudied) {
      ensureSpace(6);
      doc.text(
        `• ${cat.categoryName}: ${cat.count} pergunta(s) (${cat.hits} acerto(s))`,
        16,
        y
      );
      y += 5;
    }
  }

  y += 4;
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Histórico de Participação (${report.participationHistory.length})`, 14, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  if (report.participationHistory.length === 0) {
    doc.text('Sem participações registradas na Roleta neste período.', 14, y);
    y += 6;
  } else {
    for (const item of report.participationHistory) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      const ptsSuffix =
        showPoints && item.scoringEnabled && !item.annulled
          ? ` · ${item.pointsAwarded} pts`
          : '';
      doc.text(
        `${safeDateBr(item.dateIso)} · ${item.roundTitle} · #${item.turnNumber} · ${item.categoryName} · ${getTurnOutcomeLabel(item.outcome)}${ptsSuffix}`,
        14,
        y
      );
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      const qLines = doc.splitTextToSize(
        `${item.prompt} (${item.bibleRefLabel})`,
        pageWidth - 28
      );
      doc.text(qLines, 16, y);
      y += qLines.length * 4.2 + 2;
    }
  }

  if (report.correctionsLog.length > 0) {
    y += 3;
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Correções e Ajustes Registrados (${report.correctionsLog.length})`, 14, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    for (const entry of report.correctionsLog) {
      ensureSpace(10);
      const lines = doc.splitTextToSize(
        `${safeDateBr(entry.timestamp)} · ${entry.fieldLabel || 'Ajuste'}: ${entry.previousValue ?? entry.previousPoints} → ${entry.correctedValue ?? entry.newPoints} | Motivo: ${entry.reason} (${entry.actor})`,
        pageWidth - 28
      );
      doc.text(lines, 14, y);
      y += lines.length * 4.2 + 1.5;
    }
  }

  const slug = report.coupleShortName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`relatorio-casal-${slug}-${report.period.year}.pdf`);
}

export function exportAnnualRoletaReportPdf(
  annual: AnnualRoletaReport,
  groupName: string
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  const ensureSpace = (needed = 14) => {
    if (y + needed > 278) {
      doc.addPage();
      y = 18;
    }
  };

  const sectionHeader = (num: string, title: string) => {
    y += 3;
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(122, 84, 14);
    doc.text(`${num}. ${title}`, 14, y);
    y += 5.5;
    doc.setTextColor(25, 22, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
  };

  // Cover banner
  doc.setFillColor(18, 16, 12);
  doc.rect(0, 0, pageWidth, 36, 'F');
  doc.setTextColor(217, 178, 76);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`RELATÓRIO ANUAL DA ROLETA DA VERDADE · ${annual.year}`, 14, 14);
  doc.setTextColor(240, 234, 218);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${groupName} · Registro Geral do Ano ${annual.year}`, 14, 22);
  doc.text(`Emitido em: ${safeDateBr(annual.generatedAt)}`, 14, 29);

  y = 44;

  // 1. Resumo geral
  sectionHeader('1', 'Resumo Geral das Atividades do Ano');
  doc.text(
    `Atividades válidas: ${annual.summary.validRounds} | Anuladas: ${annual.summary.annulledRounds} | Perguntas válidas: ${annual.summary.totalValidQuestions}`,
    14,
    y
  );
  y += 5;
  doc.text(
    `Casais alcançados: ${annual.summary.activeCouplesReached} de ${annual.summary.totalActiveCouples} ativo(s) | Aproveitamento geral: ${annual.summary.overallAccuracyPct}%`,
    14,
    y
  );
  y += 6;

  // 2. Reuniões com Roleta
  sectionHeader('2', 'Total de Reuniões Realizadas com a Roleta da Verdade');
  doc.text(
    `Reuniões distintas com Roleta em ${annual.year}: ${annual.meetingsWithRoleta.totalMeetingsWithRoleta}`,
    14,
    y
  );
  y += 5;
  for (const m of annual.meetingsWithRoleta.meetings) {
    ensureSpace(6);
    doc.text(
      `• ${safeDateBr(m.dateIso)} · ${m.title} (${m.questionsCount} pergunta(s), ${m.participantsCount} casal(is))`,
      16,
      y
    );
    y += 4.8;
  }

  // 3. Rodadas e perguntas aplicadas
  sectionHeader('3', 'Total de Rodadas e Perguntas Aplicadas');
  doc.text(
    `Rodadas válidas: ${annual.roundsAndQuestions.validRounds} | Perguntas válidas: ${annual.roundsAndQuestions.totalValidQuestions} | Perguntas anuladas: ${annual.roundsAndQuestions.annulledQuestions}`,
    14,
    y
  );
  y += 5;
  doc.text(
    `Acertos: ${annual.roundsAndQuestions.hitsCount} | Precisaram complementar: ${annual.roundsAndQuestions.needsComplementCount} | Não acertaram/Puladas: ${annual.roundsAndQuestions.wrongOrSkippedCount}`,
    14,
    y
  );
  y += 6;

  // 4. Participação geral do grupo e por casal
  sectionHeader('4', 'Participação Geral do Grupo e por Casal');
  for (const c of annual.participationByCouple) {
    ensureSpace(6);
    doc.text(
      `• ${c.coupleShortName}: ${c.roundsParticipated} rodada(s) | ${c.questionsAnswered} pergunta(s) | Acertos: ${c.hitsCount} (${c.accuracyPct}%) | Complementar: ${c.needsComplementCount}`,
      16,
      y
    );
    y += 4.8;
  }

  // 5. Categorias bíblicas mais trabalhadas
  sectionHeader('5', 'Categorias e Temas Bíblicos Mais Trabalhados');
  if (annual.topCategories.length === 0) {
    doc.text('Nenhuma categoria trabalhada neste ano.', 14, y);
    y += 5;
  } else {
    for (const cat of annual.topCategories) {
      ensureSpace(6);
      doc.text(`• ${cat.categoryName}: ${cat.count} pergunta(s) (${cat.percentage}%)`, 16, y);
      y += 4.8;
    }
  }

  // 6. Evolução mensal
  sectionHeader('6', 'Evolução Mensal');
  for (const m of annual.monthlyEvolution) {
    ensureSpace(5.5);
    doc.text(
      `${m.monthName}: ${m.roundsCount} atividade(s) | ${m.questionsCount} pergunta(s) | ${m.uniqueCouplesCount} casal(is) participante(s)`,
      16,
      y
    );
    y += 4.6;
  }

  // 7. Relatórios individuais por casal (resumo consolidado)
  sectionHeader('7', 'Relatórios Individuais por Casal');
  for (const rep of annual.individualReports) {
    ensureSpace(8);
    const topCat = rep.categoriesStudied[0]?.categoryName ?? 'Sem tema registrado';
    doc.text(
      `• ${rep.coupleShortName} — Presença em reuniões: ${rep.meetingsAttendedInPeriod}/${rep.meetingsHeldInPeriod} | Roleta: ${rep.roundsParticipated} rod., ${rep.questionsAnswered} perg. | Tema mais estudado: ${topCat}`,
      16,
      y
    );
    y += 5;
  }

  // 8. Correções e anulações
  sectionHeader('8', 'Correções e Anulações Registradas');
  doc.text(
    `Registros de auditoria: ${annual.correctionsAndAnnulments.auditEntries.length} | Rodadas anuladas: ${annual.correctionsAndAnnulments.annulledRounds.length} | Perguntas anuladas: ${annual.correctionsAndAnnulments.annulledTurnsCount}`,
    14,
    y
  );
  y += 5;
  for (const entry of annual.correctionsAndAnnulments.auditEntries.slice(0, 20)) {
    ensureSpace(9);
    const lines = doc.splitTextToSize(
      `• ${safeDateBr(entry.timestamp)} · ${entry.coupleName} (${entry.fieldLabel || 'Ajuste'}): ${entry.reason} — ${entry.actor}`,
      pageWidth - 28
    );
    doc.text(lines, 16, y);
    y += lines.length * 4.2 + 1;
  }

  // 9. Observações gerais do Guia do grupo
  sectionHeader('9', 'Observações Gerais do Guia do Grupo');
  const obsText =
    annual.guideObservations.trim() ||
    'Sem observações adicionais registradas pelo Guia para este ano.';
  const obsLines = doc.splitTextToSize(obsText, pageWidth - 28);
  ensureSpace(obsLines.length * 4.8 + 4);
  doc.text(obsLines, 14, y);

  doc.save(`relatorio-anual-roleta-da-verdade-${annual.year}.pdf`);
}

