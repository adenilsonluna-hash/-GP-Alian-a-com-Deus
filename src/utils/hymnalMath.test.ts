import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHymnWhatsAppUrl,
  CANTOR_CRISTAO_BY_ID,
  CANTOR_CRISTAO_HYMNS,
  CURATED_CANTOR_CRISTAO_CLASSICS,
  formatHymnForSharing,
  formatHymnSetlistForWhatsApp,
  makeHymnKey,
  parseHymnLyrics,
  parseHymnNumberQuery,
  searchHymns,
  TOTAL_CANTOR_CRISTAO_HYMNS,
} from './hymnalMath';

test('Cantor Cristão catalog contains all 581 complete hymns sequentially with no empty lyrics', () => {
  assert.equal(CANTOR_CRISTAO_HYMNS.length, TOTAL_CANTOR_CRISTAO_HYMNS);
  assert.equal(CANTOR_CRISTAO_HYMNS[0].id, 1);
  assert.equal(CANTOR_CRISTAO_HYMNS[580].id, 581);

  for (let i = 1; i <= 581; i++) {
    const hymn = CANTOR_CRISTAO_BY_ID[i];
    assert.ok(hymn, `Hymn #${i} should exist`);
    assert.ok(hymn.title.length > 0, `Hymn #${i} should have a non-empty title`);
    assert.ok(hymn.stanzas.length > 0, `Hymn #${i} should have parsed stanzas`);
    assert.ok(hymn.firstLine.length > 0, `Hymn #${i} should have a first line`);
  }

  for (const classic of CURATED_CANTOR_CRISTAO_CLASSICS) {
    assert.ok(CANTOR_CRISTAO_BY_ID[classic.id], `Curated classic #${classic.id} must exist`);
  }
});

test('parseHymnLyrics separates numbered verses and [coro] chorus blocks accurately', () => {
  const h15 = CANTOR_CRISTAO_BY_ID[15];
  assert.ok(h15);
  assert.equal(h15.hasChorus, true);
  assert.equal(h15.stanzas[0].type, 'verse');
  assert.equal(h15.stanzas[0].number, 1);
  assert.equal(h15.stanzas[1].type, 'chorus');
  assert.equal(h15.stanzas[1].number, undefined);
  assert.ok(h15.stanzas[1].lines[0].toLowerCase().includes('exultai'));
  assert.equal(h15.stanzas[2].type, 'verse');
  assert.equal(h15.stanzas[2].number, 2);

  const synthetic = parseHymnLyrics('Linha A\nLinha B\n\n[CORO]\nRefrão 1\nRefrão 2\n\nLinha C');
  assert.equal(synthetic.length, 3);
  assert.equal(synthetic[0].number, 1);
  assert.equal(synthetic[1].type, 'chorus');
  assert.equal(synthetic[2].number, 2);
});

test('parseHymnNumberQuery and searchHymns find hymns by number, title, and accent-insensitive lyrics', () => {
  assert.equal(parseHymnNumberQuery('15'), 15);
  assert.equal(parseHymnNumberQuery('#323'), 323);
  assert.equal(parseHymnNumberQuery('hino 581'), 581);
  assert.equal(parseHymnNumberQuery('582'), null);
  assert.equal(parseHymnNumberQuery('0'), null);

  const byNum = searchHymns(CANTOR_CRISTAO_HYMNS, '#323');
  assert.equal(byNum[0].hymn.id, 323);
  assert.equal(byNum[0].matchKind, 'number');

  const byTitle = searchHymns(CANTOR_CRISTAO_HYMNS, 'castelo forte');
  assert.equal(byTitle[0].hymn.id, 323);
  assert.equal(byTitle[0].matchKind, 'title');

  const byLyric = searchHymns(CANTOR_CRISTAO_HYMNS, 'a deus demos gloria');
  assert.ok(byLyric.some((r) => r.hymn.id === 15));

  const byRange = searchHymns(CANTOR_CRISTAO_HYMNS, '', '501-581');
  assert.equal(byRange.length, 81);
  assert.equal(byRange[0].hymn.id, 501);
  assert.equal(byRange[byRange.length - 1].hymn.id, 581);
});

test('formatHymnForSharing, WhatsApp URL, setlist formatter, and makeHymnKey produce valid output', () => {
  const h15 = CANTOR_CRISTAO_BY_ID[15];
  const shared = formatHymnForSharing(h15);
  assert.ok(shared.includes('*Cantor Cristão · Hino 15 — Exultação*'));
  assert.ok(shared.includes('_Coro:_'));
  assert.ok(shared.includes('1891'));

  const waUrl = buildHymnWhatsAppUrl(shared);
  assert.ok(waUrl.startsWith('https://wa.me/?text='));

  const setlist = formatHymnSetlistForWhatsApp(
    [CANTOR_CRISTAO_BY_ID[1], CANTOR_CRISTAO_BY_ID[323]],
    'GP Aliança com Deus'
  );
  assert.ok(setlist.includes('Hino 1'));
  assert.ok(setlist.includes('Hino 323'));

  assert.equal(makeHymnKey(15), 'hino_15');
  assert.equal(makeHymnKey(999), 'hino_581');
});
