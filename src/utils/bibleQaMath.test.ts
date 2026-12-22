import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { BibleQaDataset } from '../types/bibleQa';
import {
  buildBibleQaWhatsAppUrl,
  calculateQaReadingProgress,
  clampBibleQaFontSize,
  createDefaultBibleQaFilter,
  extractUniqueQaFacets,
  formatBibleQaShareText,
  makeQaKey,
  normalizeQaSearchText,
  parseBibleReferenceToTarget,
  pickRandomBibleQaItem,
  sanitizeBibleQaNoteContent,
  sanitizeBibleQaThemeTag,
  searchAndFilterBibleQa,
  splitQaHighlightSegments,
} from './bibleQaMath';

const datasetPath = resolve(process.cwd(), 'public/data/bible-qa-1001.json');
const dataset = JSON.parse(readFileSync(datasetPath, 'utf-8')) as BibleQaDataset;

test('dataset integrity: contains all 1001 contiguous questions (#1..#1001) preserving all 990 original PDF items plus 11 tagged editorial complements', () => {
  assert.equal(dataset.book.title, '1001 Perguntas e Respostas da Bíblia');
  assert.equal(dataset.book.author, 'Venâncio Josiel dos Santos');
  assert.equal(dataset.book.publisher, 'A.D. Santos Editora');
  assert.equal(dataset.items.length, 1001);
  assert.equal(dataset.book.totalItems, 1001);
  assert.equal(dataset.book.highestNumber, 1001);
  assert.deepEqual(dataset.book.skippedOriginalNumbers, [
    371, 372, 373, 374, 375, 376, 377, 378, 379, 380, 381,
  ]);
  assert.equal(dataset.introduction.paragraphs.length, 9);
  assert.equal(dataset.sections.length, 3);
  assert.equal(dataset.sections[0].count, 400);
  assert.equal(dataset.sections[1].count, 300);
  assert.equal(dataset.sections[2].count, 301);

  const seen = new Set<number>();
  for (let i = 0; i < dataset.items.length; i++) {
    const item = dataset.items[i];
    assert.equal(item.number, i + 1, `Expected contiguous question #${i + 1}, got #${item.number}`);
    assert.ok(!seen.has(item.number), `Duplicate question number #${item.number}`);
    assert.ok(item.question.trim().length >= 8, `Question #${item.number} too short`);
    assert.ok(item.answer.trim().length >= 3, `Answer #${item.number} too short`);
    assert.ok(!/^R[.:]\s/.test(item.answer), `Answer #${item.number} should strip leading R.`);
    seen.add(item.number);
  }

  const editorialComplements = dataset.items.filter((i) => i.isEditorialComplement);
  assert.equal(editorialComplements.length, 11);
  assert.deepEqual(
    editorialComplements.map((i) => i.number),
    [371, 372, 373, 374, 375, 376, 377, 378, 379, 380, 381]
  );

  // Spot-check boundary, complement & cleaned items across all 3 parts
  const q1 = dataset.items[0];
  const q19 = dataset.items[18];
  const q370 = dataset.items[369];
  const q371 = dataset.items[370];
  const q382 = dataset.items[381];
  const q401 = dataset.items[400];
  const q701 = dataset.items[700];
  const q1001 = dataset.items[1000];

  assert.equal(q1.question, 'Qual era o primeiro nome de Pedro?');
  assert.ok(q1.answer.includes('SIMÃO'));
  assert.ok(q19.answer.includes('de Ainoã'));
  assert.equal(q370.sectionId, 'conhecimentos-gerais');
  assert.equal(q371.sectionId, 'conhecimentos-gerais');
  assert.equal(q371.isEditorialComplement, true);
  assert.equal(q382.sectionId, 'conhecimentos-gerais');
  assert.equal(q401.sectionId, 'salvacao-igreja-missoes');
  assert.equal(q701.number, 701);
  assert.equal(q701.sectionId, 'conhece-sua-biblia');
  assert.equal(q1001.number, 1001);
  assert.equal(q1001.sectionId, 'conhece-sua-biblia');
  assert.ok(q1001.question.includes('Efésios 5.16'));
});

test('searchAndFilterBibleQa: supports accent-insensitive full-text search, number lookup, and facet filters', () => {
  // Exact number search bubbles #701 first
  const byNumber = searchAndFilterBibleQa(dataset.items, {
    ...createDefaultBibleQaFilter(),
    query: '701',
  });
  assert.equal(byNumber[0]?.number, 701);

  // Accent-insensitive search ("Moises" finds "Moisés")
  const byMoises = searchAndFilterBibleQa(dataset.items, {
    ...createDefaultBibleQaFilter(),
    query: 'Moises',
  });
  assert.ok(byMoises.length >= 5);
  assert.ok(byMoises.some((i) => i.number === 4));

  // Filter by section + book
  const bySectionAndBook = searchAndFilterBibleQa(dataset.items, {
    ...createDefaultBibleQaFilter(),
    sectionId: 'conhecimentos-gerais',
    book: 'Gênesis',
  });
  assert.ok(bySectionAndBook.length > 20);
  assert.ok(bySectionAndBook.every((i) => i.sectionId === 'conhecimentos-gerais' && i.books.includes('Gênesis')));

  // Filter by character
  const byChar = searchAndFilterBibleQa(dataset.items, {
    ...createDefaultBibleQaFilter(),
    character: 'Davi',
  });
  assert.ok(byChar.length >= 5);
  assert.ok(byChar.every((i) => i.characters.includes('Davi')));
});

test('splitQaHighlightSegments: highlights accent-insensitively without mutating original text', () => {
  const segs = splitQaHighlightSegments('De que tribo descendia Moisés?', 'moises');
  assert.equal(segs.map((s) => s.text).join(''), 'De que tribo descendia Moisés?');
  const highlighted = segs.filter((s) => s.highlighted);
  assert.equal(highlighted.length, 1);
  assert.equal(highlighted[0].text, 'Moisés');
});

test('parseBibleReferenceToTarget: maps Portuguese citations to BIBLE_BOOKS ids and chapters', () => {
  const r1 = parseBibleReferenceToTarget('Mateus 4.18');
  assert.deepEqual(r1, { bookId: 'mt', bookName: 'Mateus', chapter: 4, verse: 18 });

  const r2 = parseBibleReferenceToTarget('1 Reis 14.21');
  assert.deepEqual(r2, { bookId: '1rs', bookName: '1 Reis', chapter: 14, verse: 21 });

  const r3 = parseBibleReferenceToTarget('Salmos 119.105');
  assert.deepEqual(r3, { bookId: 'sl', bookName: 'Salmos', chapter: 119, verse: 105 });

  const r4 = parseBibleReferenceToTarget('Cantares de Salomão 7.10-12');
  assert.deepEqual(r4, { bookId: 'ct', bookName: 'Cantares', chapter: 7, verse: 10 });

  assert.equal(parseBibleReferenceToTarget('Texto sem livro'), null);
});

test('pickRandomBibleQaItem, progress calculation, share formatting, and sanitizers', () => {
  const subset = dataset.items.slice(0, 3);
  const picked = pickRandomBibleQaItem(subset, subset[0].number, () => 0);
  assert.equal(picked?.number, subset[1].number);

  const progress = calculateQaReadingProgress([1, 2, 2, 10, 50], 1001);
  assert.equal(progress.readCount, 4);
  assert.equal(progress.totalCount, 1001);
  assert.equal(progress.percent, 0);

  const q1 = dataset.items[0];
  const fullText = formatBibleQaShareText(q1, 'qa', 'GP Aliança com Deus');
  assert.ok(fullText.includes('#1'));
  assert.ok(fullText.includes('SIMÃO'));
  assert.ok(fullText.includes('GP Aliança com Deus'));

  const quizText = formatBibleQaShareText(q1, 'question-only', 'GP Aliança com Deus');
  assert.ok(quizText.includes('#1'));
  assert.ok(quizText.includes('Qual era o primeiro nome de Pedro?'));
  assert.ok(!quizText.includes('SIMÃO'));

  assert.ok(buildBibleQaWhatsAppUrl(quizText).startsWith('https://wa.me/?text='));
  assert.equal(makeQaKey(42), 'q_42');
  assert.equal(clampBibleQaFontSize(99), 28);
  assert.equal(clampBibleQaFontSize(4), 14);
  assert.equal(normalizeQaSearchText('  Salvação & Graça  '), 'salvacao & graca');
  assert.equal(sanitizeBibleQaNoteContent('  Estudo bom  '), 'Estudo bom');
  assert.equal(sanitizeBibleQaThemeTag('  Casais   em   Oração  '), 'Casais em Oração');

  const facets = extractUniqueQaFacets(dataset.items);
  assert.ok(facets.books.length >= 60);
  assert.ok(facets.characters.length >= 25);
  assert.ok(facets.themes.length >= 10);
});
