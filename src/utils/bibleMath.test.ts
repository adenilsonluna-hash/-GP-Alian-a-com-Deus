import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampVerseNumber,
  filterBibleBooks,
  formatFullBibleSelectionLabel,
  parseBibleReference,
} from './bibleMath';

test('filterBibleBooks returns full testament counts when query is empty', () => {
  assert.equal(filterBibleBooks('', 'all').length, 66);
  assert.equal(filterBibleBooks('', 'AT').length, 39);
  assert.equal(filterBibleBooks('', 'NT').length, 27);
});

test('filterBibleBooks matches accent-insensitively across both testaments when searching', () => {
  // Even when AT is active, typing "joao" finds João and 1-3 João in NT
  const joaoMatches = filterBibleBooks('joao', 'AT');
  assert.ok(joaoMatches.some((b) => b.id === 'jo'));
  assert.ok(joaoMatches.some((b) => b.id === '1jo'));

  // Accent-insensitive AT search
  const genesisMatches = filterBibleBooks('genesis', 'NT');
  assert.equal(genesisMatches.length, 1);
  assert.equal(genesisMatches[0].id, 'gn');

  // Abbreviation match
  const corMatches = filterBibleBooks('1co', 'all');
  assert.ok(corMatches.some((b) => b.id === '1co'));
});

test('parseBibleReference parses book, chapter, and verse references accurately', () => {
  const jo316 = parseBibleReference('Jo 3:16');
  assert.ok(jo316);
  assert.equal(jo316.book.id, 'jo');
  assert.equal(jo316.chapter, 3);
  assert.equal(jo316.verseStart, 16);

  const rm828 = parseBibleReference('Romanos 8:28-39');
  assert.ok(rm828);
  assert.equal(rm828.book.id, 'rm');
  assert.equal(rm828.chapter, 8);
  assert.equal(rm828.verseStart, 28);
  assert.equal(rm828.verseEnd, 39);

  const sl23 = parseBibleReference('Salmos 23');
  assert.ok(sl23);
  assert.equal(sl23.book.id, 'sl');
  assert.equal(sl23.chapter, 23);
  assert.equal(sl23.verseStart, undefined);
});

test('formatFullBibleSelectionLabel formats book, chapter, and optional verse', () => {
  assert.equal(formatFullBibleSelectionLabel('João', 3, 16), 'João 3:16');
  assert.equal(formatFullBibleSelectionLabel('Salmos', 23, null), 'Salmos 23');
  assert.equal(formatFullBibleSelectionLabel('Salmos', 23), 'Salmos 23');
});

test('clampVerseNumber bounds verse numbers safely', () => {
  assert.equal(clampVerseNumber(16, 36), 16);
  assert.equal(clampVerseNumber(0, 36), 1);
  assert.equal(clampVerseNumber(99, 36), 36);
});
