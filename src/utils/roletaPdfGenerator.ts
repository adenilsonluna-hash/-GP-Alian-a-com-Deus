import { jsPDF } from 'jspdf';
import { ROLETA_MODALITY_BY_ID } from '../data/roletaSeed';
import { RoletaActiveRound, RoletaCategory } from '../types/roleta';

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
