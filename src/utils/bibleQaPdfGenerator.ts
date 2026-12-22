import { jsPDF } from 'jspdf';
import coverImageUrl from '../assets/images/bible_qa_1001_cover_1797950217074.jpg';
import { BibleQaDataset } from '../types/bibleQa';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Falha ao ler capa'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateEnhancedBibleQaPdf(
  dataset: BibleQaDataset,
  onProgress?: (percent: number, stage: string) => void
): Promise<string> {
  onProgress?.(5, 'Preparando capa restaurada...');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const marginX = 20;
  const contentW = pageW - marginX * 2;

  // 1. Cover Page
  const coverData = await loadImageAsDataUrl(coverImageUrl);
  if (coverData) {
    // Full bleed A4 cover with dark navy backdrop
    pdf.setFillColor(12, 18, 34);
    pdf.rect(0, 0, pageW, pageH, 'F');
    const coverW = 178;
    const coverH = (coverW * 4) / 3; // 3:4 aspect ratio
    const cx = (pageW - coverW) / 2;
    const cy = (pageH - coverH) / 2;
    pdf.addImage(coverData, 'JPEG', cx, cy, coverW, coverH, undefined, 'FAST');
  } else {
    pdf.setFillColor(18, 15, 11);
    pdf.rect(0, 0, pageW, pageH, 'F');
    pdf.setTextColor(217, 178, 76);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(28);
    pdf.text(dataset.book.title, pageW / 2, 110, { align: 'center' });
    pdf.setFontSize(14);
    pdf.setTextColor(240, 232, 214);
    pdf.text(dataset.book.author, pageW / 2, 128, { align: 'center' });
  }

  // 2. Credits / Ficha Catalográfica Page
  onProgress?.(12, 'Montando página de créditos e sumário...');
  pdf.addPage();
  pdf.setTextColor(34, 28, 20);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(20);
  pdf.text(dataset.book.title, marginX, 34);

  pdf.setFont('times', 'italic');
  pdf.setFontSize(11);
  pdf.setTextColor(90, 78, 58);
  const subLines = pdf.splitTextToSize(dataset.book.subtitle, contentW);
  pdf.text(subLines, marginX, 44);

  let y = 44 + subLines.length * 6 + 10;
  pdf.setDrawColor(180, 148, 76);
  pdf.setLineWidth(0.4);
  pdf.line(marginX, y, pageW - marginX, y);
  y += 10;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(34, 28, 20);
  pdf.text('CRÉDITOS E FICHA EDITORIAL', marginX, y);
  y += 8;

  const credits = [
    `Autor: ${dataset.book.author}`,
    `Editora: ${dataset.book.publisher} (${dataset.book.city})`,
    `Edição original: ${dataset.book.edition} · ISBN: ${dataset.book.isbn} · CDD: ${dataset.book.cdd}`,
    `Capa original: ${dataset.book.coverCredit} · Coordenação editorial: ${dataset.book.editorialCoordination}`,
    `Diagramação de epub: ${dataset.book.epubLayout}`,
    `Acervo digital pesquisável: ${dataset.book.totalItems} questões originais (#1 a #${dataset.book.highestNumber})`,
  ];

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(55, 48, 38);
  for (const line of credits) {
    const wrapped = pdf.splitTextToSize(line, contentW);
    pdf.text(wrapped, marginX, y);
    y += wrapped.length * 5.2 + 1.5;
  }

  y += 6;
  pdf.setFillColor(248, 243, 232);
  pdf.setDrawColor(208, 184, 128);
  const noteLines = pdf.splitTextToSize(
    `Nota de fidelidade editorial: ${dataset.book.skippedNumbersNote}`,
    contentW - 10
  );
  pdf.roundedRect(marginX, y, contentW, noteLines.length * 5 + 8, 2, 2, 'FD');
  pdf.setFontSize(9.5);
  pdf.setTextColor(92, 68, 22);
  pdf.text(noteLines, marginX + 5, y + 6.5);

  // 3. Sumário Page
  pdf.addPage();
  pdf.setFont('times', 'bold');
  pdf.setFontSize(22);
  pdf.setTextColor(122, 84, 14);
  pdf.text('Sumário', marginX, 34);
  pdf.setDrawColor(180, 148, 76);
  pdf.line(marginX, 39, pageW - marginX, 39);

  let tocY = 54;
  pdf.setFont('times', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(34, 28, 20);
  pdf.text('Introdução — Palavras do Autor', marginX, tocY);
  tocY += 12;

  for (let i = 0; i < dataset.sections.length; i++) {
    const sec = dataset.sections[i];
    pdf.setFont('times', 'bold');
    pdf.setFontSize(12.5);
    pdf.setTextColor(34, 28, 20);
    const titleLines = pdf.splitTextToSize(`${i + 1}. ${sec.title}`, contentW);
    pdf.text(titleLines, marginX, tocY);
    tocY += titleLines.length * 5.8;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(102, 88, 66);
    pdf.text(
      `Questões #${sec.startNumber} a #${sec.endNumber} (${sec.count} questões)`,
      marginX + 4,
      tocY
    );
    tocY += 5.5;
    const descLines = pdf.splitTextToSize(sec.description, contentW - 4);
    pdf.text(descLines, marginX + 4, tocY);
    tocY += descLines.length * 4.8 + 8;
  }

  // 4. Introdução Page
  pdf.addPage();
  pdf.setFont('times', 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(122, 84, 14);
  pdf.text(dataset.introduction.title, marginX, 34);
  pdf.setDrawColor(180, 148, 76);
  pdf.line(marginX, 39, pageW - marginX, 39);

  let introY = 50;
  pdf.setFont('times', 'normal');
  pdf.setFontSize(11.5);
  pdf.setTextColor(34, 28, 20);
  for (const p of dataset.introduction.paragraphs) {
    const pLines = pdf.splitTextToSize(p, contentW);
    if (introY + pLines.length * 5.6 > pageH - 24) {
      pdf.addPage();
      introY = 26;
    }
    pdf.text(pLines, marginX, introY);
    introY += pLines.length * 5.6 + 4.5;
  }
  pdf.setFont('times', 'italic');
  pdf.text(dataset.introduction.signature, marginX, introY + 4);

  // 5. All Sections & Questions
  const totalItems = dataset.items.length;
  let processed = 0;

  for (const sec of dataset.sections) {
    pdf.addPage();
    pdf.setFillColor(249, 244, 232);
    pdf.rect(0, 0, pageW, 44, 'F');
    pdf.setDrawColor(180, 148, 76);
    pdf.line(marginX, 44, pageW - marginX, 44);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(139, 94, 18);
    pdf.text(
      `QUESTÕES #${sec.startNumber} A #${sec.endNumber} · ${sec.count} PERGUNTAS`,
      marginX,
      18
    );

    pdf.setFont('times', 'bold');
    pdf.setFontSize(18);
    pdf.setTextColor(28, 24, 18);
    const secTitleLines = pdf.splitTextToSize(sec.title, contentW);
    pdf.text(secTitleLines, marginX, 27);

    let cursorY = 54;
    const secItems = dataset.items.filter((it) => it.sectionId === sec.id);

    for (const item of secItems) {
      pdf.setFont('times', 'bold');
      pdf.setFontSize(11);
      const qLines = pdf.splitTextToSize(`${item.number}) ${item.question}`, contentW);

      pdf.setFont('times', 'normal');
      pdf.setFontSize(10.5);
      const cleanAnswer = item.answer.replace(/\n\n+/g, '\n');
      const aLines = pdf.splitTextToSize(`R. ${cleanAnswer}`, contentW - 3);

      const blockHeight = qLines.length * 5 + aLines.length * 4.8 + 8;

      if (cursorY + blockHeight > pageH - 20) {
        pdf.addPage();
        cursorY = 24;
      }

      pdf.setFont('times', 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(28, 24, 18);
      pdf.text(qLines, marginX, cursorY);
      cursorY += qLines.length * 5 + 1.5;

      pdf.setFont('times', 'normal');
      pdf.setFontSize(10.5);
      pdf.setTextColor(60, 52, 42);
      pdf.text(aLines, marginX + 3, cursorY);
      cursorY += aLines.length * 4.8 + 5.5;

      processed++;
      if (processed % 120 === 0) {
        const pct = Math.min(92, 15 + Math.round((processed / totalItems) * 77));
        onProgress?.(pct, `Diagramando questão #${item.number}...`);
        // Yield briefly to keep UI responsive
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  }

  // Add subtle running headers/footers on all content pages (skip cover p. 1)
  onProgress?.(95, 'Numerando páginas e finalizando PDF...');
  const totalPages = pdf.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(130, 118, 98);
    pdf.text('1001 Perguntas e Respostas da Bíblia · Venâncio Josiel dos Santos', marginX, pageH - 10);
    pdf.text(`Página ${p} de ${totalPages}`, pageW - marginX, pageH - 10, { align: 'right' });
  }

  const filename = '1001_Perguntas_e_Respostas_da_Biblia_Digital_Aprimorado.pdf';
  pdf.save(filename);
  onProgress?.(100, 'PDF digital aprimorado gerado com sucesso.');
  return filename;
}
