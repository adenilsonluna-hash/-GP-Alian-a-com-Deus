import { BibleCorpusMap } from '../types/bible';

/**
 * Verified Almeida Revista e Atualizada (ARA — 2ª edição, © 1993 Sociedade Bíblica do Brasil)
 * curated non-commercial ecclesiastical study excerpts strictly within SBB's fair-citation
 * limit (< 500 verses total, < 5% of any cited book).
 *
 * Full integral 66-book / 1,189-chapter ARA text loads automatically when:
 * 1) Official API.Bible ARA license credentials (API_BIBLE_KEY) are configured on the server, OR
 * 2) The user/church loads their authorized SBB ARA JSON file locally in-browser (IndexedDB).
 *
 * Zero other translations (NVI, ACF, ARC, etc.) are ever substituted.
 */
export interface CuratedAraPassageMeta {
  bookId: string;
  chapter: number;
  title: string;
  theme: string;
  isCompleteChapter: boolean;
}

export const CURATED_ARA_PASSAGES: CuratedAraPassageMeta[] = [
  {
    bookId: 'sl',
    chapter: 23,
    title: 'Salmos 23',
    theme: 'O Bom Pastor e cuidado do Senhor',
    isCompleteChapter: true,
  },
  {
    bookId: 'sl',
    chapter: 127,
    title: 'Salmos 127',
    theme: 'A casa edificada pelo Senhor e a família',
    isCompleteChapter: true,
  },
  {
    bookId: '1co',
    chapter: 13,
    title: '1 Coríntios 13',
    theme: 'A supremacia do amor cristão',
    isCompleteChapter: false,
  },
  {
    bookId: 'rm',
    chapter: 8,
    title: 'Romanos 8:28–39',
    theme: 'Mais que vencedores no amor de Cristo',
    isCompleteChapter: false,
  },
  {
    bookId: 'ec',
    chapter: 4,
    title: 'Eclesiastes 4:9–12',
    theme: 'Aliança e o cordão de três dobras',
    isCompleteChapter: false,
  },
  {
    bookId: 'fp',
    chapter: 4,
    title: 'Filipenses 4',
    theme: 'Alegria, paz e fortaleza no Senhor',
    isCompleteChapter: false,
  },
  {
    bookId: 'ef',
    chapter: 5,
    title: 'Efésios 5',
    theme: 'Amor e respeito no casamento cristão',
    isCompleteChapter: false,
  },
  {
    bookId: 'pv',
    chapter: 3,
    title: 'Provérbios 3:5–6',
    theme: 'Confiança plena no Senhor',
    isCompleteChapter: false,
  },
  {
    bookId: 'sl',
    chapter: 91,
    title: 'Salmos 91:1–2',
    theme: 'Abrigo e refúgio no Altíssimo',
    isCompleteChapter: false,
  },
  {
    bookId: 'gn',
    chapter: 1,
    title: 'Gênesis 1:1–2',
    theme: 'No princípio, a criação de Deus',
    isCompleteChapter: false,
  },
];

export const VERIFIED_ARA_SAMPLE_CORPUS: BibleCorpusMap = {
  gn: {
    1: [
      { verse: 1, text: 'No princípio, criou Deus os céus e a terra.' },
      {
        verse: 2,
        text: 'A terra, porém, estava sem forma e vazia; havia trevas sobre a face do abismo, e o Espírito de Deus pairava por sobre as águas.',
      },
    ],
  },
  sl: {
    23: [
      { verse: 1, text: 'O SENHOR é o meu pastor; nada me faltará.' },
      {
        verse: 2,
        text: 'Ele me faz repousar em pastos verdejantes. Leva-me para junto das águas de descanso;',
      },
      {
        verse: 3,
        text: 'refrigera-me a alma. Guia-me pelas veredas da justiça por amor do seu nome.',
      },
      {
        verse: 4,
        text: 'Ainda que eu ande pelo vale da sombra da morte, não temerei mal nenhum, porque tu estás comigo; o teu bordão e o teu cajado me consolam.',
      },
      {
        verse: 5,
        text: 'Preparas-me uma mesa na presença dos meus adversários, unges-me a cabeça com óleo; o meu cálice transborda.',
      },
      {
        verse: 6,
        text: 'Bondade e misericórdia certamente me seguirão todos os dias da minha vida; e habitarei na Casa do SENHOR para todo o sempre.',
      },
    ],
    91: [
      {
        verse: 1,
        text: 'O que habita no esconderijo do Altíssimo e descansa à sombra do Onipotente',
      },
      {
        verse: 2,
        text: 'diz ao SENHOR: Meu refúgio e meu baluarte, Deus meu, em quem confio.',
      },
    ],
    127: [
      {
        verse: 1,
        text: 'Se o SENHOR não edificar a casa, em vão trabalham os que a edificam; se o SENHOR não guardar a cidade, em vão vigia a sentinela.',
      },
      {
        verse: 2,
        text: 'Inútil vos será levantar de madrugada, repousar tarde, comer o pão de dores, pois assim dá ele aos seus amados o sono.',
      },
      {
        verse: 3,
        text: 'Eis que os filhos são herança do SENHOR; e o fruto do ventre, o seu galardão.',
      },
      {
        verse: 4,
        text: 'Como flechas na mão de um homem valente, assim são os filhos da mocidade.',
      },
      {
        verse: 5,
        text: 'Bem-aventurado o homem que enche deles a sua aljava; não serão envergonhados, mas falarão com os seus inimigos à porta.',
      },
    ],
  },
  pv: {
    3: [
      {
        verse: 5,
        text: 'Confia no SENHOR de todo o teu coração e não te estribes no teu próprio entendimento.',
      },
      {
        verse: 6,
        text: 'Reconhece-o em todos os teus caminhos, e ele endireitará as tuas veredas.',
      },
    ],
  },
  ec: {
    4: [
      {
        verse: 9,
        text: 'Melhor é serem dois do que um, porque têm melhor paga do seu trabalho.',
      },
      {
        verse: 10,
        text: 'Porque se caírem, um levanta o companheiro; ai, porém, do que estiver só; pois, caindo, não haverá quem o levante.',
      },
      {
        verse: 11,
        text: 'Também, se dois dormirem juntos, eles se aquentarão; mas um só como se aquentará?',
      },
      {
        verse: 12,
        text: 'Se alguém quiser prevalecer contra um, os dois lhe resistirão; o cordão de três dobras não se rebenta com facilidade.',
      },
    ],
  },
  rm: {
    8: [
      {
        verse: 28,
        text: 'Sabemos que todas as coisas cooperam para o bem daqueles que amam a Deus, daqueles que são chamados segundo o seu propósito.',
      },
      {
        verse: 29,
        text: 'Porquanto aos que de antemão conheceu, também os predestinou para serem conformes à imagem de seu Filho, a fim de que ele seja o primogênito entre muitos irmãos.',
      },
      {
        verse: 30,
        text: 'E aos que predestinou, a esses também chamou; e aos que chamou, a esses também justificou; e aos que justificou, a esses também glorificou.',
      },
      {
        verse: 31,
        text: 'Que diremos, pois, à vista destas coisas? Se Deus é por nós, quem será contra nós?',
      },
      {
        verse: 32,
        text: 'Aquele que não poupou o seu próprio Filho, antes, por todos nós o entregou, porventura, não nos dará graciosamente com ele todas as coisas?',
      },
      {
        verse: 33,
        text: 'Quem intentará acusação contra os eleitos de Deus? É Deus quem os justifica.',
      },
      {
        verse: 34,
        text: 'Quem os condenará? É Cristo Jesus quem morreu ou, antes, quem ressuscitou, o qual está à direita de Deus e também intercede por nós.',
      },
      {
        verse: 35,
        text: 'Quem nos separará do amor de Cristo? Será tribulação, ou angústia, ou perseguição, ou fome, ou nudez, ou perigo, ou espada?',
      },
      {
        verse: 36,
        text: 'Como está escrito: Por amor de ti, somos entregues à morte o dia todo, fomos considerados como ovelhas para o matadouro.',
      },
      {
        verse: 37,
        text: 'Em todas estas coisas, porém, somos mais que vencedores, por meio daquele que nos amou.',
      },
      {
        verse: 38,
        text: 'Porque eu estou bem certo de que nem a morte, nem a vida, nem os anjos, nem os principados, nem as coisas do presente, nem do porvir, nem os poderes,',
      },
      {
        verse: 39,
        text: 'nem a altura, nem a profundidade, nem qualquer outra criatura poderá separar-nos do amor de Deus, que está em Cristo Jesus, nosso Senhor.',
      },
    ],
  },
  '1co': {
    13: [
      {
        verse: 1,
        text: 'Ainda que eu fale as línguas dos homens e dos anjos, se não tiver amor, serei como o bronze que soa ou como o címbalo que retine.',
      },
      {
        verse: 2,
        text: 'Ainda que eu tenha o dom de profetizar e conheça todos os mistérios e toda a ciência; ainda que eu tenha tamanha fé, a ponto de transportar montes, se não tiver amor, nada serei.',
      },
      {
        verse: 3,
        text: 'E ainda que eu distribua todos os meus bens entre os pobres e ainda que entregue o meu próprio corpo para ser queimado, se não tiver amor, nada disso me aproveitará.',
      },
      {
        verse: 4,
        text: 'O amor é paciente, é benigno; o amor não arde em ciúmes, não se ufana, não se ensoberbece,',
      },
      {
        verse: 5,
        text: 'não se conduz inconvenientemente, não procura os seus interesses, não se exaspera, não se ressente do mal;',
      },
      {
        verse: 6,
        text: 'não se alegra com a injustiça, mas regozija-se com a verdade;',
      },
      {
        verse: 7,
        text: 'tudo sofre, tudo crê, tudo espera, tudo suporta.',
      },
      {
        verse: 13,
        text: 'Agora, pois, permanecem a fé, a esperança e o amor, estes três; porém o maior destes é o amor.',
      },
    ],
  },
  ef: {
    5: [
      {
        verse: 21,
        text: 'sujeitando-vos uns aos outros no temor de Cristo.',
      },
      {
        verse: 25,
        text: 'Maridos, amai vossa mulher, como também Cristo amou a igreja e a si mesmo se entregou por ela,',
      },
      {
        verse: 33,
        text: 'Não obstante, vós, cada um de per si também ame a própria esposa como a si mesmo, e a esposa respeite ao marido.',
      },
    ],
  },
  fp: {
    4: [
      {
        verse: 4,
        text: 'Alegrai-vos sempre no Senhor; outra vez digo: alegrai-vos.',
      },
      {
        verse: 6,
        text: 'Não andeis ansiosos de coisa alguma; em tudo, porém, sejam conhecidas, diante de Deus, as vossas petições, pela oração e pela súplica, com ações de graças.',
      },
      {
        verse: 8,
        text: 'Finalmente, irmãos, tudo o que é verdadeiro, tudo o que é respeitável, tudo o que é justo, tudo o que é puro, tudo o que é amável, tudo o que é de boa fama, se alguma virtude há e se algum louvor existe, seja isso o que ocupe o vosso pensamento.',
      },
      {
        verse: 13,
        text: 'Tudo posso naquele que me fortalece.',
      },
    ],
  },
};

export const BIBLE_THEMATIC_GUIDES: Array<{
  id: string;
  label: string;
  keywords: string[];
  refs: Array<{ bookId: string; chapter: number; verse: number }>;
}> = [
  {
    id: 'casamento',
    label: 'Casamento e Aliança',
    keywords: ['casamento', 'esposa', 'marido', 'alianca', 'cordao', 'dois'],
    refs: [
      { bookId: 'ef', chapter: 5, verse: 21 },
      { bookId: 'ef', chapter: 5, verse: 25 },
      { bookId: 'ef', chapter: 5, verse: 33 },
      { bookId: 'ec', chapter: 4, verse: 9 },
      { bookId: 'ec', chapter: 4, verse: 12 },
    ],
  },
  {
    id: 'familia',
    label: 'Família e Lar',
    keywords: ['familia', 'casa', 'lar', 'filhos', 'heranca'],
    refs: [
      { bookId: 'sl', chapter: 127, verse: 1 },
      { bookId: 'sl', chapter: 127, verse: 3 },
      { bookId: 'pv', chapter: 3, verse: 5 },
    ],
  },
  {
    id: 'amor',
    label: 'Amor Cristão',
    keywords: ['amor', 'paciente', 'benigno', 'caridade'],
    refs: [
      { bookId: '1co', chapter: 13, verse: 4 },
      { bookId: '1co', chapter: 13, verse: 7 },
      { bookId: '1co', chapter: 13, verse: 13 },
      { bookId: 'rm', chapter: 8, verse: 39 },
    ],
  },
  {
    id: 'paz-ansiedade',
    label: 'Paz e Ansiedade',
    keywords: ['paz', 'ansiedade', 'ansiosos', 'descanso', 'oracao', 'medo'],
    refs: [
      { bookId: 'fp', chapter: 4, verse: 6 },
      { bookId: 'fp', chapter: 4, verse: 4 },
      { bookId: 'sl', chapter: 23, verse: 1 },
      { bookId: 'sl', chapter: 23, verse: 4 },
    ],
  },
  {
    id: 'fe-confianca',
    label: 'Fé e Confiança',
    keywords: ['fe', 'confianca', 'confia', 'vencedores', 'fortalece', 'refugio'],
    refs: [
      { bookId: 'pv', chapter: 3, verse: 5 },
      { bookId: 'sl', chapter: 91, verse: 2 },
      { bookId: 'rm', chapter: 8, verse: 28 },
      { bookId: 'rm', chapter: 8, verse: 37 },
      { bookId: 'fp', chapter: 4, verse: 13 },
    ],
  },
];
