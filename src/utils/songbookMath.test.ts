import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_SONGBOOK_ENTRIES,
  CORINHOS_TRADICIONAIS_CATALOG,
  PIB_CORINHOS_CATALOG,
} from '../data/songbookCatalog';
import {
  buildBananaCifrasUrl,
  buildCifraClubSearchUrl,
  buildYouTubeSearchUrl,
  clampSongbookFontSize,
  createCustomSongId,
  extractUniqueChords,
  filterAndSearchSongbook,
  formatChordProAsPlainTextWithChords,
  formatSetlistForWhatsApp,
  formatSongForWhatsApp,
  getEffectiveLyrics,
  getSemitoneDiff,
  hasChordProTags,
  isChordToken,
  isValidSongId,
  normalizeSongbookSearch,
  parseChordLineIntoWords,
  parseSongLyrics,
  stripChords,
  transposeChord,
  transposeChordPro,
  transposeKey,
} from './songbookMath';

test('catalog includes 175 built-in songs (38 classics + 137 PIB PDF songs), 100% chorded with zero unchorded songs', () => {
  assert.equal(CORINHOS_TRADICIONAIS_CATALOG.length, 38);
  assert.equal(PIB_CORINHOS_CATALOG.length, 137);
  assert.equal(BUILTIN_SONGBOOK_ENTRIES.length, 175);

  const ids = new Set<string>();
  for (const song of BUILTIN_SONGBOOK_ENTRIES) {
    assert.ok(isValidSongId(song.id), `Invalid song ID: ${song.id}`);
    assert.ok(!ids.has(song.id), `Duplicate song ID: ${song.id}`);
    ids.add(song.id);

    // Zero unchorded / Top 2026 commercial entries
    assert.notEqual(song.category, 'top-2026', `Unchorded top-2026 song found: ${song.title}`);
    assert.notEqual(song.isCommercial2026, true, `Commercial 2026 song found: ${song.title}`);

    // 100% of built-in songs MUST carry full plain lyrics AND valid inline guitar chords
    assert.ok(
      song.lyrics && song.lyrics.trim().length > 25,
      `Song missing plain lyrics: ${song.title}`
    );
    assert.ok(
      song.chordsLyrics && hasChordProTags(song.chordsLyrics),
      `Song missing inline guitar chords: ${song.title}`
    );
    const chords = extractUniqueChords(song.chordsLyrics);
    assert.ok(
      chords.length >= 2,
      `Song should have at least 2 distinct chords: ${song.title} (found ${chords.join(', ')})`
    );
    assert.ok(
      !hasChordProTags(song.lyrics),
      `Plain lyrics for ${song.title} should have chord tags stripped`
    );
  }

  // Ensure unchorded PDF song "O Senhor Me Tocou" (p. 94) was excluded
  const unchordedPdfSong = BUILTIN_SONGBOOK_ENTRIES.find(
    (s) => normalizeSongbookSearch(s.title) === 'o senhor me tocou'
  );
  assert.equal(unchordedPdfSong, undefined);
});

test('chord music-theory engine transposes standard and extended Brazilian chords accurately', () => {
  assert.equal(isChordToken('D'), true);
  assert.equal(isChordToken('A/C#'), true);
  assert.equal(isChordToken('Bm7'), true);
  assert.equal(isChordToken('G7M'), true);
  assert.equal(isChordToken('Em7(9)'), true);
  assert.equal(isChordToken('G6/9/B'), true);
  assert.equal(isChordToken('D7+/9'), true);
  assert.equal(isChordToken('C°(b13)'), true);
  assert.equal(isChordToken('A7/#9'), true);
  assert.equal(isChordToken('D4/7'), true);
  assert.equal(isChordToken('C7/4'), true);
  assert.equal(isChordToken('C#m7(13)'), true);
  assert.equal(isChordToken('F7+(9)'), true);
  assert.equal(isChordToken('coro'), false);
  assert.equal(isChordToken('ponte'), false);

  // +2 semitones from D -> E (sharps)
  assert.equal(transposeKey('D', 2), 'E');
  assert.equal(transposeChord('D', 2, false), 'E');
  assert.equal(transposeChord('A/C#', 2, false), 'B/D#');
  assert.equal(transposeChord('Bm7', 2, false), 'C#m7');
  assert.equal(transposeChord('G6/9/B', 2, false), 'A6/9/C#');
  assert.equal(transposeChord('D7+/9', 2, false), 'E7+/9');
  assert.equal(transposeChord('C°(b13)', 2, false), 'D°(b13)');
  assert.equal(transposeChord('A7/#9', 2, false), 'B7/#9');
  assert.equal(transposeChord('C#m7(13)', 1, false), 'Dm7(13)');

  // -2 semitones from G -> F (flats)
  assert.equal(transposeKey('G', -2), 'F');
  assert.equal(transposeChord('C', -2, true), 'Bb');
  assert.equal(transposeChord('G/B', -2, true), 'F/A');
  assert.equal(transposeChord('D4/7', -2, true), 'C4/7');

  // Minor keys
  assert.equal(transposeKey('Am', 2), 'Bm');
  assert.equal(transposeKey('Em', -2), 'Dm');
  assert.equal(getSemitoneDiff('D', 'E'), 2);
  assert.equal(getSemitoneDiff('G', 'F'), -2);

  // Full ChordPro transposition preserves [coro] and transposes every chord tag
  const sample = `[D]Deus está a[A/C#]qui, ale[Bm]luia\n\n[coro]\nTão [G]certo como o [A]ar`;
  const transposed = transposeChordPro(sample, 2, 'E');
  assert.match(transposed, /\[E\]Deus está a\[B\/D#\]qui, ale\[C#m\]luia/);
  assert.match(transposed, /\[coro\]/);
  assert.match(transposed, /Tão \[A\]certo como o \[B\]ar/);

  // Stripping chords removes [Chord] tags (including extended chords) while keeping [coro]
  const extendedSample = `[G]Que sejas meu Universo\n[C°(b13)]Não quero dar-Te só um pouco\n\n[coro]\n[G6/9/B]Atrai o meu coração`;
  const stripped = stripChords(extendedSample);
  assert.equal(
    stripped,
    'Que sejas meu Universo\nNão quero dar-Te só um pouco\n\n[coro]\nAtrai o meu coração'
  );
});

test('parseChordLineIntoWords keeps mid-word chords attached without splitting words', () => {
  const words = parseChordLineIntoWords('[D]Deus está a[A/C#]qui, ale[Bm]luia');
  assert.equal(words.length, 4);
  assert.deepEqual(words[0], [{ chord: 'D', text: 'Deus' }]);
  assert.deepEqual(words[1], [{ chord: undefined, text: 'está' }]);
  assert.deepEqual(words[2], [
    { chord: undefined, text: 'a' },
    { chord: 'A/C#', text: 'qui,' },
  ]);
  assert.deepEqual(words[3], [
    { chord: undefined, text: 'ale' },
    { chord: 'Bm', text: 'luia' },
  ]);
});

test('parseSongLyrics extracts numbered verses, chorus, and bridge stanzas cleanly', () => {
  const sample = `Primeira linha
Segunda linha

[coro]
Refrão glorioso
Louvai ao Senhor

[ponte]
Santo, Santo`;

  const parsed = parseSongLyrics(sample);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].type, 'verse');
  assert.equal(parsed[0].number, 1);
  assert.equal(parsed[1].type, 'chorus');
  assert.deepEqual(parsed[1].lines, ['Refrão glorioso', 'Louvai ao Senhor']);
  assert.equal(parsed[2].type, 'bridge');
});

test('filterAndSearchSongbook searches cleanly across classics and newly added PIB PDF chorded songs', () => {
  const byTitle = filterAndSearchSongbook(BUILTIN_SONGBOOK_ENTRIES, 'ao unico', 'all');
  assert.equal(byTitle[0]?.song.id, 'corinho_ao_unico');

  const byNewLyric = filterAndSearchSongbook(BUILTIN_SONGBOOK_ENTRIES, 'oceano do espirito', 'all');
  assert.equal(byNewLyric[0]?.song.id, 'corinho_eu_navegarei');
  assert.equal(byNewLyric[0]?.matchKind, 'lyrics');

  const pibSearchTitles = [
    ['a alianca', 'pib_a_alianca'],
    ['atrai o meu coracao', 'pib_atrai_o_meu_coracao'],
    ['deus de milagres', 'pib_deus_de_milagres'],
    ['deus de promessas', 'pib_deus_de_promessas'],
    ['meu universo', 'pib_meu_universo'],
    ['nada alem do sangue', 'pib_nada_alem_do_sangue'],
    ['quero te obedecer', 'pib_quero_te_obedecer'],
  ] as const;

  for (const [query, expectedId] of pibSearchTitles) {
    const matches = filterAndSearchSongbook(BUILTIN_SONGBOOK_ENTRIES, query, 'all');
    assert.ok(
      matches.some((m) => m.song.id === expectedId),
      `Expected search "${query}" to find ${expectedId}`
    );
  }

  const byLyric = filterAndSearchSongbook(BUILTIN_SONGBOOK_ENTRIES, 'montes de siao', 'cantico-biblico');
  assert.equal(byLyric.length, 1);
  assert.equal(byLyric[0].song.id, 'corinho_os_que_confiam');
  assert.equal(byLyric[0].matchKind, 'lyrics');
});

test('getEffectiveLyrics prefers user-saved custom GP override and strips ChordPro tags for plain lyric mode', () => {
  const song = BUILTIN_SONGBOOK_ENTRIES[0];
  const customMap = {
    [song.id]: { lyrics: '[G]Letra personalizada salva [C]pelo GP\n\n[coro]\n[D]Coro do nosso grupo' },
  };
  const resolved = getEffectiveLyrics(song, customMap);
  assert.match(resolved, /Letra personalizada salva pelo GP/);
  assert.ok(!resolved.includes('[G]'));
  assert.ok(resolved.includes('[coro]'));
});

test('WhatsApp formatting supports both plain lyrics and chord-over-lyric export, plus external links', () => {
  const corinho = CORINHOS_TRADICIONAIS_CATALOG[0];
  const pibSong = PIB_CORINHOS_CATALOG.find((s) => s.id === 'pib_meu_universo')!;
  assert.ok(pibSong, 'Expected pib_meu_universo in PIB_CORINHOS_CATALOG');

  const plainWhatsApp = formatSongForWhatsApp(
    corinho,
    corinho.chordsLyrics ?? '',
    'D',
    'GP Aliança com Deus',
    false
  );
  assert.match(plainWhatsApp, /\*Deus Está Aqui\*/);
  assert.match(plainWhatsApp, /Tom: D/);
  assert.match(plainWhatsApp, /\*Coro:\*/);
  assert.ok(!plainWhatsApp.includes('A/C#'));

  const chordedWhatsApp = formatSongForWhatsApp(
    corinho,
    transposeChordPro(corinho.chordsLyrics ?? '', 2, 'E'),
    'E',
    'GP Aliança com Deus',
    true
  );
  assert.match(chordedWhatsApp, /Tom: E/);
  assert.match(chordedWhatsApp, /Acordes: .*B\/D#/);
  assert.match(chordedWhatsApp, /Caderno de Corinhos Cifrado/);

  const plainTwoLine = formatChordProAsPlainTextWithChords('[D]Deus está a[A/C#]qui');
  const rows = plainTwoLine.split('\n');
  assert.equal(rows.length, 2);
  assert.match(rows[0], /^D\s+A\/C#$/);
  assert.equal(rows[1], 'Deus está aqui');

  const setlistMsg = formatSetlistForWhatsApp(
    [corinho, pibSong],
    { [corinho.id]: { customKey: 'E' } },
    'GP Aliança com Deus'
  );
  assert.match(setlistMsg, /1\. \*Deus Está Aqui\* .*Tom: E/);
  assert.match(setlistMsg, /2\. \*Meu Universo\* .*Tom: G/);
  assert.ok(!setlistMsg.includes('2026'));

  assert.equal(
    buildBananaCifrasUrl(corinho),
    'https://www.bananacifras.com/cifra/c/corinhos-evangelicos'
  );
  assert.ok(buildYouTubeSearchUrl(pibSong.title, pibSong.artist).startsWith('https://www.youtube.com/results?search_query='));
  assert.ok(buildCifraClubSearchUrl(pibSong.title, pibSong.artist).startsWith('https://www.cifraclub.com.br/?q='));
});

test('clampSongbookFontSize and createCustomSongId enforce safe bounds', () => {
  assert.equal(clampSongbookFontSize(8), 15);
  assert.equal(clampSongbookFontSize(99), 30);
  assert.equal(clampSongbookFontSize(22), 22);

  const customId = createCustomSongId('Corinho da Família Abençoada!', 1700000000000);
  assert.ok(isValidSongId(customId));
  assert.match(customId, /^meu_gp_corinho_da_familia/);
});

