import { BibleBookMeta } from '../types/bible';

export const SBB_ARA_VERSION_NAME = 'Almeida Revista e Atualizada (ARA)';
export const SBB_ARA_COPYRIGHT_NOTICE =
  'Texto bíblico: Almeida Revista e Atualizada (ARA), 2ª edição. © 1993 Sociedade Bíblica do Brasil (SBB). Todos os direitos reservados.';

export const BIBLE_BOOKS: BibleBookMeta[] = [
  // Antigo Testamento (39 livros)
  { id: 'gn', usfm: 'GEN', name: 'Gênesis', abbrev: 'Gn', aliases: ['gen', 'genesis'], testament: 'AT', group: 'Pentateuco', chaptersCount: 50, order: 1 },
  { id: 'ex', usfm: 'EXO', name: 'Êxodo', abbrev: 'Êx', aliases: ['exo', 'exodo'], testament: 'AT', group: 'Pentateuco', chaptersCount: 40, order: 2 },
  { id: 'lv', usfm: 'LEV', name: 'Levítico', abbrev: 'Lv', aliases: ['lev', 'levitico'], testament: 'AT', group: 'Pentateuco', chaptersCount: 27, order: 3 },
  { id: 'nm', usfm: 'NUM', name: 'Números', abbrev: 'Nm', aliases: ['num', 'numeros'], testament: 'AT', group: 'Pentateuco', chaptersCount: 36, order: 4 },
  { id: 'dt', usfm: 'DEU', name: 'Deuteronômio', abbrev: 'Dt', aliases: ['deu', 'deuteronomio'], testament: 'AT', group: 'Pentateuco', chaptersCount: 34, order: 5 },
  { id: 'js', usfm: 'JOS', name: 'Josué', abbrev: 'Js', aliases: ['jos', 'josue'], testament: 'AT', group: 'Históricos', chaptersCount: 24, order: 6 },
  { id: 'jz', usfm: 'JDG', name: 'Juízes', abbrev: 'Jz', aliases: ['jdg', 'juizes'], testament: 'AT', group: 'Históricos', chaptersCount: 21, order: 7 },
  { id: 'rt', usfm: 'RUT', name: 'Rute', abbrev: 'Rt', aliases: ['rut', 'rute'], testament: 'AT', group: 'Históricos', chaptersCount: 4, order: 8 },
  { id: '1sm', usfm: '1SA', name: '1 Samuel', abbrev: '1Sm', aliases: ['1sa', '1samuel', 'i samuel'], testament: 'AT', group: 'Históricos', chaptersCount: 31, order: 9 },
  { id: '2sm', usfm: '2SA', name: '2 Samuel', abbrev: '2Sm', aliases: ['2sa', '2samuel', 'ii samuel'], testament: 'AT', group: 'Históricos', chaptersCount: 24, order: 10 },
  { id: '1rs', usfm: '1KI', name: '1 Reis', abbrev: '1Rs', aliases: ['1ki', '1reis', 'i reis'], testament: 'AT', group: 'Históricos', chaptersCount: 22, order: 11 },
  { id: '2rs', usfm: '2KI', name: '2 Reis', abbrev: '2Rs', aliases: ['2ki', '2reis', 'ii reis'], testament: 'AT', group: 'Históricos', chaptersCount: 25, order: 12 },
  { id: '1cr', usfm: '1CH', name: '1 Crônicas', abbrev: '1Cr', aliases: ['1ch', '1cronicas', 'i cronicas'], testament: 'AT', group: 'Históricos', chaptersCount: 29, order: 13 },
  { id: '2cr', usfm: '2CH', name: '2 Crônicas', abbrev: '2Cr', aliases: ['2ch', '2cronicas', 'ii cronicas'], testament: 'AT', group: 'Históricos', chaptersCount: 36, order: 14 },
  { id: 'ed', usfm: 'EZR', name: 'Esdras', abbrev: 'Ed', aliases: ['ezr', 'esdras'], testament: 'AT', group: 'Históricos', chaptersCount: 10, order: 15 },
  { id: 'ne', usfm: 'NEH', name: 'Neemias', abbrev: 'Ne', aliases: ['neh', 'neemias'], testament: 'AT', group: 'Históricos', chaptersCount: 13, order: 16 },
  { id: 'et', usfm: 'EST', name: 'Ester', abbrev: 'Et', aliases: ['est', 'ester'], testament: 'AT', group: 'Históricos', chaptersCount: 10, order: 17 },
  { id: 'job', usfm: 'JOB', name: 'Jó', abbrev: 'Jó', aliases: ['job'], testament: 'AT', group: 'Poéticos', chaptersCount: 42, order: 18 },
  { id: 'sl', usfm: 'PSA', name: 'Salmos', abbrev: 'Sl', aliases: ['psa', 'salmo', 'salmos', 'ps'], testament: 'AT', group: 'Poéticos', chaptersCount: 150, order: 19 },
  { id: 'pv', usfm: 'PRO', name: 'Provérbios', abbrev: 'Pv', aliases: ['pro', 'proverbios', 'pr'], testament: 'AT', group: 'Poéticos', chaptersCount: 31, order: 20 },
  { id: 'ec', usfm: 'ECC', name: 'Eclesiastes', abbrev: 'Ec', aliases: ['ecc', 'eclesiastes'], testament: 'AT', group: 'Poéticos', chaptersCount: 12, order: 21 },
  { id: 'ct', usfm: 'SNG', name: 'Cantares', abbrev: 'Ct', aliases: ['sng', 'cantares', 'cantico', 'canticos'], testament: 'AT', group: 'Poéticos', chaptersCount: 8, order: 22 },
  { id: 'is', usfm: 'ISA', name: 'Isaías', abbrev: 'Is', aliases: ['isa', 'isaias'], testament: 'AT', group: 'Profetas Maiores', chaptersCount: 66, order: 23 },
  { id: 'jr', usfm: 'JER', name: 'Jeremias', abbrev: 'Jr', aliases: ['jer', 'jeremias'], testament: 'AT', group: 'Profetas Maiores', chaptersCount: 52, order: 24 },
  { id: 'lm', usfm: 'LAM', name: 'Lamentações', abbrev: 'Lm', aliases: ['lam', 'lamentacoes'], testament: 'AT', group: 'Profetas Maiores', chaptersCount: 5, order: 25 },
  { id: 'ez', usfm: 'EZK', name: 'Ezequiel', abbrev: 'Ez', aliases: ['ezk', 'ezequiel'], testament: 'AT', group: 'Profetas Maiores', chaptersCount: 48, order: 26 },
  { id: 'dn', usfm: 'DAN', name: 'Daniel', abbrev: 'Dn', aliases: ['dan', 'daniel'], testament: 'AT', group: 'Profetas Maiores', chaptersCount: 12, order: 27 },
  { id: 'os', usfm: 'HOS', name: 'Oséias', abbrev: 'Os', aliases: ['hos', 'oseias'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 14, order: 28 },
  { id: 'jl', usfm: 'JOL', name: 'Joel', abbrev: 'Jl', aliases: ['jol', 'joel'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 3, order: 29 },
  { id: 'am', usfm: 'AMO', name: 'Amós', abbrev: 'Am', aliases: ['amo', 'amos'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 9, order: 30 },
  { id: 'ob', usfm: 'OBA', name: 'Obadias', abbrev: 'Ob', aliases: ['oba', 'obadias'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 1, order: 31 },
  { id: 'jn', usfm: 'JON', name: 'Jonas', abbrev: 'Jn', aliases: ['jon', 'jonas'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 4, order: 32 },
  { id: 'mq', usfm: 'MIC', name: 'Miquéias', abbrev: 'Mq', aliases: ['mic', 'miqueias'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 7, order: 33 },
  { id: 'na', usfm: 'NAM', name: 'Naum', abbrev: 'Na', aliases: ['nam', 'naum'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 3, order: 34 },
  { id: 'hc', usfm: 'HAB', name: 'Habacuque', abbrev: 'Hc', aliases: ['hab', 'habacuque'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 3, order: 35 },
  { id: 'sf', usfm: 'ZEP', name: 'Sofonias', abbrev: 'Sf', aliases: ['zep', 'sofonias'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 3, order: 36 },
  { id: 'ag', usfm: 'HAG', name: 'Ageu', abbrev: 'Ag', aliases: ['hag', 'ageu'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 2, order: 37 },
  { id: 'zc', usfm: 'ZEC', name: 'Zacarias', abbrev: 'Zc', aliases: ['zec', 'zacarias'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 14, order: 38 },
  { id: 'ml', usfm: 'MAL', name: 'Malaquias', abbrev: 'Ml', aliases: ['mal', 'malaquias'], testament: 'AT', group: 'Profetas Menores', chaptersCount: 4, order: 39 },

  // Novo Testamento (27 livros)
  { id: 'mt', usfm: 'MAT', name: 'Mateus', abbrev: 'Mt', aliases: ['mat', 'mateus'], testament: 'NT', group: 'Evangelhos', chaptersCount: 28, order: 40 },
  { id: 'mc', usfm: 'MRK', name: 'Marcos', abbrev: 'Mc', aliases: ['mrk', 'marcos'], testament: 'NT', group: 'Evangelhos', chaptersCount: 16, order: 41 },
  { id: 'lc', usfm: 'LUK', name: 'Lucas', abbrev: 'Lc', aliases: ['luk', 'lucas'], testament: 'NT', group: 'Evangelhos', chaptersCount: 24, order: 42 },
  { id: 'jo', usfm: 'JHN', name: 'João', abbrev: 'Jo', aliases: ['jhn', 'joao'], testament: 'NT', group: 'Evangelhos', chaptersCount: 21, order: 43 },
  { id: 'at', usfm: 'ACT', name: 'Atos', abbrev: 'At', aliases: ['act', 'atos', 'atos dos apostolos'], testament: 'NT', group: 'Histórico', chaptersCount: 28, order: 44 },
  { id: 'rm', usfm: 'ROM', name: 'Romanos', abbrev: 'Rm', aliases: ['rom', 'romanos'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 16, order: 45 },
  { id: '1co', usfm: '1CO', name: '1 Coríntios', abbrev: '1Co', aliases: ['1co', '1corintios', 'i corintios'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 16, order: 46 },
  { id: '2co', usfm: '2CO', name: '2 Coríntios', abbrev: '2Co', aliases: ['2co', '2corintios', 'ii corintios'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 13, order: 47 },
  { id: 'gl', usfm: 'GAL', name: 'Gálatas', abbrev: 'Gl', aliases: ['gal', 'galatas'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 6, order: 48 },
  { id: 'ef', usfm: 'EPH', name: 'Efésios', abbrev: 'Ef', aliases: ['eph', 'efesios'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 6, order: 49 },
  { id: 'fp', usfm: 'PHP', name: 'Filipenses', abbrev: 'Fp', aliases: ['php', 'filipenses', 'fl'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 4, order: 50 },
  { id: 'cl', usfm: 'COL', name: 'Colossenses', abbrev: 'Cl', aliases: ['col', 'colossenses'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 4, order: 51 },
  { id: '1ts', usfm: '1TH', name: '1 Tessalonicenses', abbrev: '1Ts', aliases: ['1th', '1tessalonicenses', 'i tessalonicenses'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 5, order: 52 },
  { id: '2ts', usfm: '2TH', name: '2 Tessalonicenses', abbrev: '2Ts', aliases: ['2th', '2tessalonicenses', 'ii tessalonicenses'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 3, order: 53 },
  { id: '1tm', usfm: '1TI', name: '1 Timóteo', abbrev: '1Tm', aliases: ['1ti', '1timoteo', 'i timoteo'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 6, order: 54 },
  { id: '2tm', usfm: '2TI', name: '2 Timóteo', abbrev: '2Tm', aliases: ['2ti', '2timoteo', 'ii timoteo'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 4, order: 55 },
  { id: 'tt', usfm: 'TIT', name: 'Tito', abbrev: 'Tt', aliases: ['tit', 'tito'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 3, order: 56 },
  { id: 'fm', usfm: 'PHM', name: 'Filemom', abbrev: 'Fm', aliases: ['phm', 'filemom', 'filemon'], testament: 'NT', group: 'Cartas de Paulo', chaptersCount: 1, order: 57 },
  { id: 'hb', usfm: 'HEB', name: 'Hebreus', abbrev: 'Hb', aliases: ['heb', 'hebreus'], testament: 'NT', group: 'Cartas Gerais', chaptersCount: 13, order: 58 },
  { id: 'tg', usfm: 'JAS', name: 'Tiago', abbrev: 'Tg', aliases: ['jas', 'tiago'], testament: 'NT', group: 'Cartas Gerais', chaptersCount: 5, order: 59 },
  { id: '1pe', usfm: '1PE', name: '1 Pedro', abbrev: '1Pe', aliases: ['1pe', '1pedro', 'i pedro'], testament: 'NT', group: 'Cartas Gerais', chaptersCount: 5, order: 60 },
  { id: '2pe', usfm: '2PE', name: '2 Pedro', abbrev: '2Pe', aliases: ['2pe', '2pedro', 'ii pedro'], testament: 'NT', group: 'Cartas Gerais', chaptersCount: 3, order: 61 },
  { id: '1jo', usfm: '1JN', name: '1 João', abbrev: '1Jo', aliases: ['1jn', '1joao', 'i joao'], testament: 'NT', group: 'Cartas Gerais', chaptersCount: 5, order: 62 },
  { id: '2jo', usfm: '2JN', name: '2 João', abbrev: '2Jo', aliases: ['2jn', '2joao', 'ii joao'], testament: 'NT', group: 'Cartas Gerais', chaptersCount: 1, order: 63 },
  { id: '3jo', usfm: '3JN', name: '3 João', abbrev: '3Jo', aliases: ['3jn', '3joao', 'iii joao'], testament: 'NT', group: 'Cartas Gerais', chaptersCount: 1, order: 64 },
  { id: 'jd', usfm: 'JUD', name: 'Judas', abbrev: 'Jd', aliases: ['jud', 'judas'], testament: 'NT', group: 'Cartas Gerais', chaptersCount: 1, order: 65 },
  { id: 'ap', usfm: 'REV', name: 'Apocalipse', abbrev: 'Ap', aliases: ['rev', 'apocalipse'], testament: 'NT', group: 'Profético', chaptersCount: 22, order: 66 },
];

export const BIBLE_BOOK_BY_ID: Record<string, BibleBookMeta> = Object.fromEntries(
  BIBLE_BOOKS.map((book) => [book.id, book])
);

export const TOTAL_BIBLE_BOOKS = BIBLE_BOOKS.length; // 66
export const TOTAL_BIBLE_CHAPTERS = BIBLE_BOOKS.reduce((sum, b) => sum + b.chaptersCount, 0); // 1189
