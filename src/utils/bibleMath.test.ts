import test from 'node:test';
import assert from 'node:assert/strict';
import { BIBLE_BOOKS, TOTAL_BIBLE_BOOKS, TOTAL_BIBLE_CHAPTERS } from '../data/bibleBooks';
import { VERIFIED_ARA_SAMPLE_CORPUS } from '../data/bibleAraSample';
import {
  buildWhatsAppShareUrl,
  clampBibleFontSize,
  countCorpusStats,
  findBookByQuery,
  formatVerseNumberList,
  formatVersesForSharing,
  makeVerseKey,
  parseBibleReference,
  parseLicensedAraJson,
  parseVerseKey,
  sanitizeBibleNoteContent,
  sanitizeRemoteVerseText,
  searchBibleCorpus,
} from './bibleMath';

test('canonical Bible catalog contains exact 66 books (39 AT + 27 NT) and 1189 chapters', () => {
  assert.equal(TOTAL_BIBLE_BOOKS, 66);
  assert.equal(TOTAL_BIBLE_CHAPTERS, 1189);
  assert.equal(BIBLE_BOOKS.filter((b) => b.testament === 'AT').length, 39);
  assert.equal(BIBLE_BOOKS.filter((b) => b.testament === 'NT').length, 27);
});

test('verified SBB ARA sample stays strictly under SBB non-commercial 500-verse limit', () => {
  const stats = countCorpusStats(VERIFIED_ARA_SAMPLE_CORPUS);
  assert.ok(stats.versesCount > 35 && stats.versesCount < 100);
  assert.equal(stats.isCompleteBible, false);
});

test('parseBibleReference resolves Portuguese names, abbreviations, chapters, and verse ranges', () => {
  const r1 = parseBibleReference('Salmos 23');
  assert.equal(r1?.book.id, 'sl');
  assert.equal(r1?.chapter, 23);
  assert.equal(r1?.verseStart, undefined);

  const r2 = parseBibleReference('1 Coríntios 13:4-7');
  assert.equal(r2?.book.id, '1co');
  assert.equal(r2?.chapter, 13);
  assert.equal(r2?.verseStart, 4);
  assert.equal(r2?.verseEnd, 7);

  const r3 = parseBibleReference('Rm 8:28');
  assert.equal(r3?.book.id, 'rm');
  assert.equal(r3?.chapter, 8);
  assert.equal(r3?.verseStart, 28);
  assert.equal(r3?.verseEnd, 28);

  const joao = parseBibleReference('Jo 3:16');
  assert.equal(joao?.book.id, 'jo');
  assert.equal(joao?.chapter, 3);
  assert.equal(joao?.verseStart, 16);

  const job = parseBibleReference('Job 1:1');
  assert.equal(job?.book.id, 'job');

  const invalid = parseBibleReference('Salmos 999');
  assert.equal(invalid, null);

  assert.equal(findBookByQuery('fp')?.id, 'fp');
  assert.equal(findBookByQuery('Efésios')?.id, 'ef');
});

test('searchBibleCorpus finds references, accent-insensitive text words, and thematic matches', () => {
  const byRef = searchBibleCorpus('Sl 23:1', VERIFIED_ARA_SAMPLE_CORPUS);
  assert.equal(byRef.results.length, 1);
  assert.equal(byRef.results[0].verseKey, 'sl_23_1');
  assert.equal(byRef.results[0].matchedBy, 'reference');

  const byText = searchBibleCorpus('cordao de tres dobras', VERIFIED_ARA_SAMPLE_CORPUS);
  assert.ok(byText.results.some((r) => r.verseKey === 'ec_4_12'));

  const byTheme = searchBibleCorpus('casamento', VERIFIED_ARA_SAMPLE_CORPUS);
  assert.ok(byTheme.results.some((r) => r.bookId === 'ef'));
});

test('formatVersesForSharing collapses contiguous ranges and generates valid WhatsApp URL', () => {
  assert.equal(formatVerseNumberList([4, 5, 6, 7]), '4-7');
  assert.equal(formatVerseNumberList([4, 6, 8, 13]), '4, 6, 8, 13');
  assert.equal(formatVerseNumberList([1, 2, 3, 7, 8]), '1-3, 7-8');

  const msg = formatVersesForSharing('1 Coríntios', 13, [
    { verse: 4, text: 'O amor é paciente, é benigno;' },
    { verse: 5, text: 'não se conduz inconvenientemente;' },
  ]);
  assert.match(msg, /\*1 Coríntios 13:4-5 \(ARA\)\*/);
  assert.match(msg, /Almeida Revista e Atualizada \(ARA\)/);

  const waUrl = buildWhatsAppShareUrl(msg);
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
});

test('parseLicensedAraJson validates and normalizes authorized ARA JSON structures', () => {
  const validPayload = [
    {
      abbrev: 'gn',
      name: 'Gênesis',
      chapters: [['No princípio, criou Deus os céus e a terra.']],
    },
    {
      abbrev: 'sl',
      name: 'Salmos',
      chapters: [
        ['Bem-aventurado o homem...'],
      ],
    },
  ];

  const parsed = parseLicensedAraJson(validPayload);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.stats.booksCount, 2);
    assert.equal(parsed.stats.versesCount, 2);
    assert.equal(parsed.corpus.gn[1][0].text, 'No princípio, criou Deus os céus e a terra.');
  }

  const invalid = parseLicensedAraJson({ foo: 'bar' });
  assert.equal(invalid.ok, false);
});

test('verse keys, blueprint sanitization, and remote HTML stripping enforce clean output', () => {
  const key = makeVerseKey('1co', 13, 4);
  assert.equal(key, '1co_13_4');
  assert.deepEqual(parseVerseKey(key), { bookId: '1co', chapter: 13, verse: 4 });
  assert.equal(parseVerseKey('bad;key'), null);

  assert.equal(clampBibleFontSize(10), 14);
  assert.equal(clampBibleFontSize(40), 28);
  assert.equal(sanitizeBibleNoteContent('a'.repeat(2500)).length, 2000);
  assert.equal(
    sanitizeRemoteVerseText('Porque o <mark>amor</mark> &amp; a paz<br/>permanecem.'),
    'Porque o amor & a paz permanecem.'
  );
});
