import { SongbookEntry } from '../types/songbook';
import { PIB_CORINHOS_SEEDS } from './pibCorinhosData';

type ChordedEntryInput = Omit<SongbookEntry, 'lyrics' | 'chordsLyrics'> & {
  chordsLyrics: string;
};

const CHORD_STRIP_REGEX =
  /\[([A-G][#b]?(?:m|maj|min|dim|aug|sus|add|M|º|°|\+|[0-9]|\/[#b]?[0-9]+|\([#b0-9+]+\))*(?:\/[A-G][#b]?)?)\]/g;

function withChords(input: ChordedEntryInput): SongbookEntry {
  const plainLyrics = input.chordsLyrics
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      if (/^\[(coro|refrão|refrao|ponte)\]$/i.test(trimmed)) return trimmed;
      const hadChord = CHORD_STRIP_REGEX.test(line);
      CHORD_STRIP_REGEX.lastIndex = 0;
      const cleaned = line.replace(CHORD_STRIP_REGEX, '').replace(/\s{2,}/g, ' ').trim();
      if (hadChord && !cleaned) return null;
      return cleaned;
    })
    .filter((line): line is string => line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    ...input,
    lyrics: plainLyrics,
    chordsLyrics: input.chordsLyrics.trim(),
  };
}

export const CORINHOS_TRADICIONAIS_CATALOG: SongbookEntry[] = [
  withChords({
    id: 'corinho_deus_esta_aqui',
    title: 'Deus Está Aqui',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'abertura',
    keySignature: 'D',
    rhythmLabel: 'Adoração suave · 4/4',
    bibleReference: 'Mateus 18:20',
    liturgicalNote: 'Excelente para a abertura da reunião de casais, convidando o grupo à oração inicial.',
    chordsLyrics: `[D]Deus está a[A/C#]qui, ale[Bm]luia [Bm/A]
Tão [G]certo como o [A]ar que eu res[D]piro [D7]
Tão [G]certo como a ma[A]nhã que se le[F#m]van[Bm]ta
Tão [Em]certo como [A]eu te falo e [D]podes me ouvir

[coro]
[D]Deus está a[A/C#]qui [Bm] [Bm/A]
Tão [G]certo como o [A]ar que eu res[D]piro [D7]
Tão [G]certo como a ma[A]nhã que se le[F#m]van[Bm]ta
Tão [Em]certo como [A]eu te falo e [D]podes me ouvir

[D]Deus está em [A/C#]nós, ale[Bm]luia [Bm/A]
Tão [G]certo como a [A]paz que nos en[D]volve [D7]
Tão [G]certo como a [A]graça que nos [F#m]guar[Bm]da
Tão [Em]certo como o [A]Seu amor que [D]não tem fim`,
  }),
  withChords({
    id: 'corinho_alegria_coracao',
    title: 'A Alegria Está no Coração',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'celebracao',
    keySignature: 'G',
    rhythmLabel: 'Alegre · Violão congregacional',
    bibleReference: 'Filipenses 4:4',
    liturgicalNote: 'Clássico descontraído para acolhimento, aniversariantes e momentos de confraternização.',
    chordsLyrics: `A ale[G]gria está no coração
De quem já co[C]nhece a Je[G]sus
A verdadeira paz só tem a[Em]quele
Que já co[A7]nhece a Je[D7]sus

[coro]
O senti[G]mento mais precioso
Que vem do nosso Se[C]nhor [Cm]
É o a[G]mor que só [Em]tem
Quem já co[Am]nhece a [D7]Je[G]sus

Ale[G]luia, amém
Posso pisar numa tropa e saltar as mu[C]ralhas
Aleluia, ale[G]luia
Cristo é a rocha da minha salva[Em]ção
Com [Am]Ele não há [D7]mais condena[G]ção`,
  }),
  withChords({
    id: 'corinho_bom_estarmos_aqui',
    title: 'Bom Estarmos Aqui',
    artist: 'Corinho de Comunhão · Tradicional',
    category: 'corinho-tradicional',
    moment: 'comunhao',
    keySignature: 'E',
    rhythmLabel: 'Comunhão · 4/4',
    bibleReference: 'Salmos 133:1',
    liturgicalNote: 'Ideal para acolher os casais na sala de casa antes do estudo bíblico.',
    chordsLyrics: `[E]Bom estarmos a[F#m]qui
[B7]Louvando a [E]Deus [B/D#] [C#m]
Po[F#m]dendo exal[B7]tar Seu santo [E]nome [E7]

[coro]
[A]Tempo para [B/A]isso
[G#m]Tempo para lou[C#m]varmos a Deus
Num [F#m]só amor, num [B7]só Es[E]pírito [E7]

[A]Deus, venha nos a[B/A]bençoar
E [G#m]que esta uni[C#m]ão
[F#m]Nunca [B7]falte para [E]nós`,
  }),
  withChords({
    id: 'corinho_ao_unico',
    title: 'Ao Único',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'C',
    rhythmLabel: 'Adoração congregacional · 4/4',
    bibleReference: 'Apocalipse 5:12-13',
    liturgicalNote: 'Um dos corinhos de adoração mais cantados nas igrejas evangélicas do Brasil.',
    chordsLyrics: `Ao [C]único que é [G/B]digno de rece[Am]ber [Am/G]
A [F]honra e a [C/E]glória
A [Dm]força e o po[G]der
Ao [C]Rei eterno, imor[G/B]tal
Invi[Am]sível, mas re[Am/G]al
A [F]Ele minis[G]tramos o lou[C]vor [G]

[coro]
Co[Am]ro[Em]amos a [F]Ti, ó [C]Rei Jesus
Co[Am]ro[Em]amos a [F]Ti, ó [G]Rei Jesus
Ado[F]ramos o Teu [G]nome
Nos ren[E7]demos aos Teus [Am]pés
Consa[Dm]gramos todo o [G]nosso ser a [C]Ti`,
  }),
  withChords({
    id: 'corinho_nao_ha_deus_maior',
    title: 'Não Há Deus Maior',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'celebracao',
    keySignature: 'G',
    rhythmLabel: 'Congregacional · 4/4',
    bibleReference: 'Êxodo 15:11; Salmos 86:8',
    liturgicalNote: 'Corinho vibrante de fé e proclamação; excelente para cantar com palmas no GP.',
    chordsLyrics: `Não há Deus mai[G]or [D/F#]
Não há Deus me[Em]lhor [Em/D]
Não há Deus tão [C]grande [G/B]
Como o [Am]nosso [D7]Deus

[coro]
Cri[G]ou os céus, cri[D/F#]ou a terra
Cri[Em]ou o sol e as es[Bm]trelas
Tudo [C]Ele fez, tudo [G/B]criou
Tudo for[Am]mou para o Seu lou[D7]vor

Para o Seu lou[G]vor, para o Seu lou[Em]vor
Para o Seu, para o Seu, para o [Am]Seu [D7]lou[G]vor`,
  }),
  withChords({
    id: 'corinho_eu_navegarei',
    title: 'Eu Navegarei',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'Am',
    rhythmLabel: 'Adoração · 4/4',
    bibleReference: 'Ezequiel 47:5; João 4:24',
    liturgicalNote: 'Clássico de entrega e intimidade com o Espírito Santo, com progressão simples no violão.',
    chordsLyrics: `Eu navega[Am]rei no oceano do Es[G]pírito
E ali adora[F]rei ao Deus do meu a[E7]mor
Eu navega[Am]rei no oceano do Es[G]pírito
E ali adora[F]rei ao Deus do meu a[E7]mor

[coro]
Es[Am]pírito, Espírito
Que desce como [G]fogo
Vem como em Pente[F]costes
E enche-me de [E7]novo

Eu adora[Am]rei ao Deus da minha [G]vida
Que me compreen[F]deu sem nenhuma explica[E7]ção
Eu servi[Am]rei ao meu Deus fi[G]el
Ao meu Liberta[F]dor, Aquele que ven[E7]ceu`,
  }),
  withChords({
    id: 'corinho_vem_com_josue',
    title: 'Vem com Josué Lutar em Jericó',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'celebracao',
    keySignature: 'Em',
    rhythmLabel: 'Alegre · Marcha congregacional',
    bibleReference: 'Josué 6:2-20',
    liturgicalNote: 'Muito animado para momentos de celebração, jovens, famílias e cultos de vitória.',
    chordsLyrics: `[coro]
[Em]Vem com Josué lutar em Jericó
Jericó, Jeri[B7]có
Vem com Josué lutar em Jericó
E as muralhas ru[Em]irão

Suba nos [Em]montes devagar
Que o Senhor vai guerre[B7]ar
Cerquem os [Am]muros para [B7]mim
Pois Jericó chegou ao [Em]fim

As trom[Em]betas soarão
Abalando céu e [B7]chão
Cerquem os [Am]muros para [B7]mim
Pois Jericó chegou ao [Em]fim`,
  }),
  withChords({
    id: 'corinho_em_espirito_em_verdade',
    title: 'Em Espírito, em Verdade (Meu Prazer)',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'D',
    rhythmLabel: 'Adoração suave · 4/4',
    bibleReference: 'João 4:23-24',
    liturgicalNote: 'Prepara o ambiente do GP para um tempo profundo de adoração e oração.',
    chordsLyrics: `Em es[D]pírito, em ver[A/C#]dade
Te ado[Bm]ramos, Te ado[F#m]ramos
Em es[G]pírito, em ver[D/F#]dade
Te ado[Em]ramos, Te ado[A]ramos

[coro]
Rei dos [Bm]reis e Se[F#m]nhor
Te entre[G]gamos nosso vi[D]ver [A/C#]
Rei dos [Bm]reis e Se[F#m]nhor
Te entre[Em]gamos nosso vi[A]ver

Pra Te ado[G]rar, ó Rei dos [A]reis
Foi que eu nas[F#m]ci, ó Rei Je[Bm]sus
Meu pra[Em]zer é Te lou[A]var
Meu pra[Em]zer é estar nos [A]átrios do Se[D]nhor`,
  }),
  withChords({
    id: 'corinho_porque_ele_vive',
    title: 'Porque Ele Vive',
    artist: 'Corinho Evangélico Clássico',
    category: 'corinho-tradicional',
    moment: 'consagracao',
    keySignature: 'G',
    rhythmLabel: 'Adoração clássica · 4/4',
    bibleReference: 'João 14:19; 1 Coríntios 15:20',
    liturgicalNote: 'Hino e corinho amado por todas as gerações; traz esperança viva para as famílias.',
    chordsLyrics: `Deus envi[G]ou Seu Filho a[C]mado
Para mor[G]rer no meu lu[D7]gar
Na cruz so[G]freu por meus pe[C]cados
Mas o se[G]pulcro vazio es[D7]tá porque Ele [G]vive [D7]

[coro]
Porque Ele [G]vive, posso crer no ama[C]nhã
Porque Ele [G]vive, temor não [D7]há
Mas eu bem [G]sei, eu sei que a minha [C]vida
Está nas [G]mãos do meu Je[D7]sus que vivo es[G]tá

E quando en[G]fim chegar a [C]hora
Em que a [G]morte enfren[D7]tarei
Sem medo en[G]tão terei vi[C]tória
Verei na [G]glória o meu Je[D7]sus que vivo es[G]tá`,
  }),
  withChords({
    id: 'corinho_rompendo_em_fe',
    title: 'Rompendo em Fé',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'celebracao',
    keySignature: 'G',
    rhythmLabel: 'Celebração · 4/4',
    bibleReference: 'Romanos 8:37; 1 João 5:4',
    liturgicalNote: 'Proclamação de fé e renovação espiritual para começar a semana com coragem.',
    chordsLyrics: `Cada [G]vez que a minha fé é pro[D/F#]vada
Tu me [Em]dás a chance de cres[Bm]cer um pouco mais
As mon[C]tanhas e vales, de[G/B]sertos e mares
Que atra[Am]vesso me levam pra perto de [D]Ti

Minhas [G]provações não são mai[D/F#]ores que o meu Deus
E não vão [Em]me impedir de cami[Bm]nhar
Se di[C]ante de mim não se a[G/B]brir o mar
Deus vai me [Am]fazer andar por sobre as [D]águas

[coro]
Rom[G]pendo em fé [D/F#]
Minha [Em]vida se revestirá do Teu po[Bm]der
Rom[C]pendo em fé [G/B]
Com ou[Am]sadia vou mover o sobrena[D]tural
Vou lu[C]tar e ven[D]cer, vou plan[Bm]tar e co[Em]lher
A cada [Am]dia vou vi[D]ver rompendo em [G]fé`,
  }),
  withChords({
    id: 'corinho_alfa_e_omega',
    title: 'Alfa e Ômega',
    artist: 'Corinho de Adoração · Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'G',
    rhythmLabel: 'Adoração · 4/4',
    bibleReference: 'Apocalipse 22:13',
    liturgicalNote: 'Corinho sereno e majestoso, ideal para momentos de ceia e adoração em reverência.',
    chordsLyrics: `Não há [G]outro como [D/F#]Tu
Sobe[Em]rano e fi[Bm]el
Não há [C]outro como [G/B]Tu
Rei dos [Am]reis, Senhor dos se[D]nhores

[coro]
[G]Alfa, [D/F#]Ômega
Prin[Em]cípio e [Bm]Fim
Es[C]trela da ma[G/B]nhã
Filho de [Am]Deus, Te ado[D]ramos

[G]Santo, [D/F#]digno
Cor[Em]deiro que ven[Bm]ceu
A [C]Ti seja a [G/B]honra
E a [Am]glória pa[D]ra sem[G]pre`,
  }),
  withChords({
    id: 'corinho_maravilhoso_quao_formoso',
    title: 'Quão Formoso És (Maravilhoso)',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'C',
    rhythmLabel: 'Adoração clássica · 4/4',
    bibleReference: 'Salmos 45:2; Isaías 9:6',
    liturgicalNote: 'Corinho clássico de contemplação e exaltação à beleza de Cristo.',
    chordsLyrics: `Quão for[C]moso [G/B]és, Rei do uni[Am]verso [Am/G]
Tua [F]glória enche a [C/E]terra e enche os [Dm]céus [G]
Tua [F]glória enche a [G]terra
Tua [E7]glória enche os [Am]céus
Tua [Dm]glória enche minha [G]vida, Se[C]nhor [G]

[coro]
Mara[C]vilhoso é es[G/B]tar em Tua pre[Am]sença [Am/G]
Mara[F]vilhoso é po[C/E]der Te ado[Dm]rar [G]
Mara[F]vilhoso é to[G]car nas Tuas [E7]vestes [Am]
Mara[Dm]vilhoso é Te con[G]templar, Se[C]nhor`,
  }),
  withChords({
    id: 'corinho_sonda_me_usa_me',
    title: 'Sonda-me, Usa-me',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'consagracao',
    keySignature: 'G',
    rhythmLabel: 'Adoração devocional · 4/4',
    bibleReference: 'Salmos 139:23-24',
    liturgicalNote: 'Oração cantada de quebrantamento e serviço; ótima após o estudo da Palavra.',
    chordsLyrics: `[G]Sonda-me, Se[D/F#]nhor, e me co[Em]nhece [Em/D]
Que[C]branta o meu [G/B]coração
Trans[Am]forma-me con[D]forme a Tua Pa[G]lavra [D/F#]
E [Em]enche-me a[Bm]té que em mim
Se a[C]che só a [G/B]Ti
En[Am]tão usa-me, Se[D]nhor, usa-[G]me

[coro]
Como um fa[G]rol que brilha à [D/F#]noite
Como [Em]ponte sobre as [Bm]águas
Como a[C]brigo no de[G/B]serto
Como [Am]flecha que acerta o [D]alvo
Eu quero [G]ser usado da ma[D/F#]neira que Te a[Em]grade
Em qual[C]quer hora e em qual[G/B]quer lugar
Eis a[Am]qui a minha [D]vida, usa-me, Se[G]nhor`,
  }),
  withChords({
    id: 'corinho_com_oleo_de_alegria',
    title: 'Com Óleo de Alegria',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'celebracao',
    keySignature: 'D',
    rhythmLabel: 'Celebração · Ritmado',
    bibleReference: 'Isaías 61:3',
    liturgicalNote: 'Corinho alegre de gratidão para levantar o ânimo do grupo em noites festivas.',
    chordsLyrics: `O Se[D]nhor nos deu vestes de lou[G]vor
Em lu[A]gar de espírito angusti[D]ado [A]
O Se[D]nhor nos deu óleo de ale[G]gria
Em lu[A]gar de pranto e dor [D] [D7]

[coro]
[G]Te louvo, ó [A]Deus, de todo cora[F#m]ção [Bm]
Com [Em]júbilo e [A]cânticos de grati[D]dão [D7]
[G]Te louvo, ó [A]Deus, porque Tu és [F#m]bom [Bm]
E a [Em]Tua mise[A]ricórdia dura para [D]sempre`,
  }),
  withChords({
    id: 'corinho_alvo_mais_que_a_neve',
    title: 'Alvo Mais Que a Neve',
    artist: 'Corinho Clássico de Redenção',
    category: 'corinho-tradicional',
    moment: 'consagracao',
    keySignature: 'G',
    rhythmLabel: 'Clássico congregacional · 3/4',
    bibleReference: 'Salmos 51:7; Isaías 1:18',
    liturgicalNote: 'Clássico congregacional de confissão e purificação pelo sangue de Cristo.',
    chordsLyrics: `Ben[G]dito seja o Cor[C]deiro
Que na [D7]cruz por nós pade[G]ceu
Ben[G]dito seja o Seu [C]sangue
Que por [D7]nós, pecadores, ver[G]teu

[coro]
[G]Alvo mais que a [C]neve
[D7]Alvo mais que a [G]neve
Sim, [G]nesse sangue la[C]vado
Mais [D7]alvo que a neve se[G]rei

Se [G]nós a Ti confes[C]sarmos
E se[D7]guirmos na Tua [G]luz
Tu [G]não somente per[C]doas
Puri[D7]ficas também, ó Je[G]sus`,
  }),
  withChords({
    id: 'corinho_derrama_o_teu_amor',
    title: 'Derrama o Teu Amor Aqui',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'abertura',
    keySignature: 'G',
    rhythmLabel: 'Adoração alegre · 4/4',
    bibleReference: 'Romanos 5:5',
    liturgicalNote: 'Excelente corinho de abertura que une o grupo em oração pelo derramar do amor de Deus.',
    chordsLyrics: `Se[G]nhor, eu quero obede[D/F#]cer a Tua [Em]voz [D]
Der[C]rama o Teu Es[G/B]pírito sobre [Am]todos [D]nós
Se[G]nhor, eu quero mergu[D/F#]lhar, me comprome[Em]ter [D]
En[C]trar na intimi[G/B]dade do Teu [Am]cora[D]ção

[coro]
Der[G]rama o Teu a[D/F#]mor aqui
Der[Em]rama o Teu a[Bm]mor aqui
Faz cho[C]ver sobre [G/B]nós água [Am]viva [D]
Der[G]rama o Teu a[D/F#]mor aqui
Der[Em]rama o Teu a[Bm]mor aqui
Vem res[C]taurar [D]nossa [G]vida`,
  }),
  withChords({
    id: 'corinho_ele_e_exaltado',
    title: 'Ele É Exaltado',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'G',
    rhythmLabel: 'Adoração majestosa · 6/8',
    bibleReference: 'Salmos 97:9; Filipenses 2:9',
    liturgicalNote: 'Hino congregacional de exaltação, muito fácil de cantar a uma só voz.',
    chordsLyrics: `[G]Ele é exaltado, o Rei é exal[G/B]tado nos [C]céus
Eu O louva[D]rei
[G]Ele é exaltado, pra sempre exal[G/B]tado
O Seu [C]nome lou[D]va[E]rei

[coro]
[Am]Ele é o Se[G/B]nhor
Sua ver[C]dade vai [G/B]sempre rei[D]nar
[Am]Terra e [G/B]céus
Glori[C]ficam Seu [G/B]santo [D]nome
[Am]Ele é exal[C]tado, o Rei é exal[D]tado nos [G]céus`,
  }),
  withChords({
    id: 'corinho_espirito_enche_minha_vida',
    title: 'Espírito, Enche a Minha Vida',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'C',
    rhythmLabel: 'Adoração suave · 4/4',
    bibleReference: 'Efésios 5:18',
    liturgicalNote: 'Corinho simples, profundo e memorável para momentos de oração pelos casais.',
    chordsLyrics: `Es[C]pírito, enche a minha [F]vida
Enche-me do [G]Teu poder
Pois de [F]Ti eu quero [C]ser
Es[C]pírito, enche o meu [F]ser

[coro]
As minhas [F]mãos eu quero levan[G]tar
E em lou[Em]vor Te ado[Am]rar
Meu cora[Dm]ção eu quero derra[G]mar
Diante do [C]Teu altar [C7]`,
  }),
  withChords({
    id: 'corinho_quero_louvar_te',
    title: 'Quero Louvar-Te',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'abertura',
    keySignature: 'E',
    rhythmLabel: 'Congregacional · 4/4',
    bibleReference: 'Salmos 34:1',
    liturgicalNote: 'Um dos corinhos mais tradicionais da igreja brasileira, ótimo para começar o louvor.',
    chordsLyrics: `[E]Quero louvar-Te sempre mais e mais
[C#m]Quero louvar-Te sempre mais e mais
Bus[A]car o Teu querer, Tua [F#m]graça conhecer
Quero lou[B7]var-Te

[coro]
As [E]aves do céu cantam para Ti
As [C#m]feras do campo refletem Teu poder
[A]Quero cantar, quero [F#m]levantar as minhas [B7]mãos a [E]Ti

[E]Quero amar-Te sempre mais e mais
[C#m]Quero amar-Te sempre mais e mais
Bus[A]car o Teu querer, Tua [F#m]graça conhecer
Quero a[B7]mar-Te`,
  }),
  withChords({
    id: 'corinho_rendei_gracas',
    title: 'Rendei Graças ao Senhor',
    artist: 'Cântico Bíblico · Salmo 136',
    category: 'cantico-biblico',
    moment: 'celebracao',
    keySignature: 'D',
    rhythmLabel: 'Celebração · 4/4',
    bibleReference: 'Salmos 136:1-3',
    liturgicalNote: 'Salmo responsorial perfeito para gratidão em família — metade do grupo pode responder o refrão.',
    chordsLyrics: `Ren[D]dei graças ao Se[A/C#]nhor
Porque [Bm]Ele é [F#m]bom
Porque a [G]Sua miseri[D/F#]córdia
Dura [Em]para [A]sempre

[coro]
Ren[D]dei graças ao [G]Deus dos deuses
[A]Sua graça dura para [D]sempre
Ren[D]dei graças ao Se[G]nhor dos senhores
Porque a [A]Sua misericórdia dura para [D]sempre

Ao [D]único que faz [A/C#]grandes mara[Bm]vilhas [F#m]
Que com [G]sabedoria [D/F#]fez os céus
E [Em]estendeu a [A]terra sobre as [D]águas`,
  }),
  withChords({
    id: 'corinho_lampada_para_meus_pes',
    title: 'Lâmpada Para os Meus Pés',
    artist: 'Cântico Bíblico · Salmo 119:105',
    category: 'cantico-biblico',
    moment: 'abertura',
    keySignature: 'C',
    rhythmLabel: 'Devocional · 4/4',
    bibleReference: 'Salmos 119:105',
    liturgicalNote: 'Excelente transição antes da abertura da Bíblia e do estudo semanal do GP.',
    chordsLyrics: `[coro]
[C]Lâmpada para os meus [G/B]pés
É [F]Tua pala[G]vra
E [F]luz para o [G]meu ca[C]minho

Quando es[Am]tou em afli[Em]ção
E me [F]sinto sem di[C]reção
Tua Pa[F]lavra traz consolo ao cora[G]ção
E ilu[F]mina cada [G]passo que eu [C]der`,
  }),
  withChords({
    id: 'corinho_tu_es_soberano',
    title: 'Tu És Soberano',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'E',
    rhythmLabel: 'Adoração · 4/4',
    bibleReference: 'Salmos 97:9; 1 Crônicas 29:11',
    liturgicalNote: 'Corinho de reverência muito amado no repertório acústico de pequenos grupos.',
    chordsLyrics: `[E]Tu és sobe[B/D#]rano sobre a [C#m]terra
Sobre os [A]céus Tu és Se[F#m]nhor absolu[B]to
[E]Tudo o que exis[B/D#]te e acon[C#m]tece
Tu o [A]sabes muito [F#m]bem, Tu és tre[B]mendo

[coro]
E a[A]pesar dessa [B/A]glória que [G#m]Tens [C#m]
Tu Te im[F#m]portas co[B]migo tam[E]bém [E7]
E esse a[A]mor tão [B/A]grande
Ele[G#m]va-me, a[C#m]marra-me a [F#m]Ti [B]
Tu és tre[E]mendo`,
  }),
  withChords({
    id: 'corinho_aclame_ao_senhor',
    title: 'Aclame ao Senhor',
    artist: 'Corinho de Adoração · Clássico',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'A',
    rhythmLabel: 'Adoração congregacional · 4/4',
    bibleReference: 'Salmos 98:4; 18:2',
    liturgicalNote: 'Clássico mundial nas igrejas evangélicas brasileiras; ótimo fechamento do louvor.',
    chordsLyrics: `Meu Je[A]sus, Salva[E]dor
Outro i[F#m]gual não [E]há [D]
Todos os [A/C#]dias quero lou[D]var
As mara[F#m]vilhas de Teu [G]amor [D/F#] [E]

Conso[A]lo, abri[E]go
Força e [F#m]refúgio é o Se[E]nhor [D]
Com todo o meu [A/C#]ser, com tudo o que [D]sou
Sempre Te [F#m]adora[G]rei [D/F#] [E]

[coro]
A[A]clame ao Se[F#m]nhor toda a [D]terra e can[E]temos
Po[A]der, majes[F#m]tade e lou[D]vores ao [E]Rei
Mon[F#m]tanhas se prostrem e [D]rujam os mares
Ao [E]som do Teu [F#m]nome [E]
A[A]legre Te [F#m]louvo por [D]Teus grandes [E]feitos
Fir[A]mado esta[F#m]rei, sempre [D]Te ama[E]rei
Incom[F#m]paráveis são Tuas pro[D]messas pra [E]mim, Se[A]nhor`,
  }),
  withChords({
    id: 'corinho_os_que_confiam',
    title: 'Os Que Confiam no Senhor',
    artist: 'Cântico Bíblico · Salmo 125',
    category: 'cantico-biblico',
    moment: 'consagracao',
    keySignature: 'Em',
    rhythmLabel: 'Congregacional · 4/4',
    bibleReference: 'Salmos 125:1-2',
    liturgicalNote: 'Fortalece a confiança familiar nas promessas de proteção do Senhor.',
    chordsLyrics: `[Em]Os que confiam no Senhor
São como os [Am]montes de Si[Em]ão
Que não se a[B7]balam
Mas permanecem para [Em]sempre

Como em [Em]volta de Jerusalém
Estão os [Am]montes [Em]
Assim o Se[B7]nhor em volta do Seu [Em]povo

[coro]
Autori[Em]dade e poder
O do[Am]mínio em Suas [Em]mãos
Pois o Se[B7]nhor é Deus
O Senhor é Rei dos [Em]povos

Calem-se di[Em]ante dEle a terra
Dobrem os jo[Am]elhos, ergam as [Em]mãos
Pois o Se[B7]nhor é Deus
O Senhor é Rei dos [Em]povos`,
  }),
  withChords({
    id: 'corinho_senhor_minha_luz',
    title: 'O Senhor É a Minha Luz',
    artist: 'Cântico Bíblico · Salmo 27',
    category: 'cantico-biblico',
    moment: 'adoracao',
    keySignature: 'G',
    rhythmLabel: 'Adoração · 4/4',
    bibleReference: 'Salmos 27:1, 4',
    liturgicalNote: 'Cântico congregacional direto do Salmo 27, excelente para momentos de intercessão.',
    chordsLyrics: `O Se[G]nhor é a minha [D/F#]luz e a minha salva[Em]ção [Em/D]
A quem teme[C]rei? [D]
O Se[G]nhor é a forta[D/F#]leza da minha [Em]vida [Em/D]
De quem me recea[C]rei? [D]

[coro]
Uma [C]coisa pe[D]di ao Se[G]nhor e a busca[Em]rei
Que eu [C]possa mo[D]rar na casa do Se[G]nhor [G7]
Todos os [C]dias da minha [D]vida
Para contem[Bm]plar a beleza do Se[Em]nhor
E medi[Am]tar no [D]Seu [G]templo

Es[G]pera no Se[D/F#]nhor, anima-[Em]te [Em/D]
E Ele forta[C]lecerá o teu cora[D]ção
Es[Am]pera, [D]pois, no Se[G]nhor`,
  }),
  withChords({
    id: 'corinho_grandes_coisas',
    title: 'Grandes Coisas Fez o Senhor',
    artist: 'Cântico Bíblico · Salmo 126',
    category: 'cantico-biblico',
    moment: 'celebracao',
    keySignature: 'D',
    rhythmLabel: 'Júbilo · Violão',
    bibleReference: 'Salmos 126:2-3',
    liturgicalNote: 'Ótimo para cultos de ação de graças, testemunhos e celebração de aniversários.',
    chordsLyrics: `Quando o Se[D]nhor restaurou a sorte de Si[G]ão
Ficamos como quem [D]sonha [A]
Então a nossa [D]boca se encheu de [G]riso
E a nossa [A]língua de júbi[D]lo

[coro]
[G]Grandes coisas [A]fez o Se[F#m]nhor por [Bm]nós
Por [Em]isso es[A]tamos ale[D]gres [D7]
[G]Grandes coisas [A]fez o Se[F#m]nhor por [Bm]nós
Por [Em]isso es[A]tamos ale[D]gres

Os que com [D]lágrimas se[G]meiam
Com júbilo ceifa[A]rão
Quem sai an[D]dando e chorando en[G]quanto semeia
Volta[A]rá com júbilo trazendo os seus [D]feixes`,
  }),
  withChords({
    id: 'corinho_buscai_primeiro',
    title: 'Buscai Primeiro o Reino de Deus',
    artist: 'Cântico Bíblico · Mateus 6:33',
    category: 'cantico-biblico',
    moment: 'consagracao',
    keySignature: 'C',
    rhythmLabel: 'Calmo · Cânone congregacional',
    bibleReference: 'Mateus 6:33; 4:4; 7:7',
    liturgicalNote: 'Pode ser cantado em duas vozes (esposos e esposas) durante o encerramento do estudo.',
    chordsLyrics: `Bus[C]cai pri[G/B]meiro o [Am]Reino de [Em]Deus
E a [F]Sua jus[C]ti[G]ça
E [C]todas estas [G/B]coisas vos se[Am]rão acrescen[Em]tadas
Ale[F]luia, [C]ale[G]lu[C]ia

[coro]
Ale[C]lu[G/B]ia, [Am]ale[Em]luia
Ale[F]lu[C]ia, [G]ale[C]luia

Não [C]só de [G/B]pão o [Am]homem vive[Em]rá
Mas de [F]toda pa[C]la[G]vra
Que pro[C]cede da [G/B]boca [Am]de [Em]Deus
Ale[F]luia, [C]ale[G]lu[C]ia

Pe[C]di, pe[G/B]di e [Am]dar-se-vos-[Em]á
Bus[F]cai e [C]acha[G]reis
Ba[C]tei, ba[G/B]tei e a[Am]brir-se-vos-[Em]á
Ale[F]luia, [C]ale[G]lu[C]ia`,
  }),
  withChords({
    id: 'corinho_a_ele_a_gloria',
    title: 'A Ele a Glória',
    artist: 'Cântico Bíblico · Romanos 11:36',
    category: 'cantico-biblico',
    moment: 'adoracao',
    keySignature: 'G',
    rhythmLabel: 'Adoração solene · 4/4',
    bibleReference: 'Romanos 11:36',
    liturgicalNote: 'Clássico de exaltação para encerrar o momento de louvor em profunda reverência.',
    chordsLyrics: `Porque [Em]dEle e por [C]Ele
Para [D]Ele são todas as [Em]coisas
Porque [Em]dEle e por [C]Ele
Para [D]Ele são todas as [Em]coisas

[coro]
A Ele a [C]glória
A Ele a [D]glória
A Ele a [Bm]glória [Em]
Pra [C]sempre, [D]a[Em]mém

Quão pro[Em]fundas ri[C]quezas
O sa[D]ber e o conhecer de [Em]Deus
Quão in[Em]sondáveis [C]
Seus ju[D]ízos e Seus ca[Em]minhos`,
  }),
  withChords({
    id: 'corinho_grande_e_o_senhor',
    title: 'Grande É o Senhor',
    artist: 'Cântico Bíblico · Salmo 48',
    category: 'cantico-biblico',
    moment: 'adoracao',
    keySignature: 'A',
    rhythmLabel: 'Adoração congregacional · 4/4',
    bibleReference: 'Salmos 48:1-2',
    liturgicalNote: 'Muito fácil de acompanhar no violão e muito conhecido por toda a igreja.',
    chordsLyrics: `[A]Grande é o Senhor
E mui [D]digno de louvor
Na ci[E]dade do nosso Deus
Seu [F#m]santo monte
Alegria de toda [D]terra [E]

[A]Grande é o Senhor
Em quem nós [D]temos a vitória
E que nos a[E]juda contra o inimigo
Por isso di[F#m]ante dEle nos pros[D]tramos [E]

[coro]
Que[A]remos o Teu nome engran[C#m]decer
E agrade[D]cer-Te por Tua obra em nossas [E]vidas
Confi[A]amos em Teu infinito a[C#m]mor
Pois só Tu [D]és o Deus eterno
Sobre [E]toda terra e [A]céus`,
  }),
  withChords({
    id: 'corinho_celebrai_com_jubilo',
    title: 'Celebrai com Júbilo ao Senhor',
    artist: 'Cântico Bíblico · Salmo 100',
    category: 'cantico-biblico',
    moment: 'celebracao',
    keySignature: 'E',
    rhythmLabel: 'Celebração · Ritmado',
    bibleReference: 'Salmos 100:1-5',
    liturgicalNote: 'Perfeito para iniciar a noite com gratidão e alegria congregacional.',
    chordsLyrics: `Cele[E]brai com júbilo ao Se[A]nhor
Todos os mora[B]dores da [E]terra
Servi ao Se[E]nhor com ale[A]gria
Apresentai-vos a [B]Ele com [E]cântico

Sa[C#m]bei que o Se[G#m]nhor é Deus
Foi [A]Ele quem nos fez e dEle [B]somos
[C#m]Somos o [G#m]Seu povo
E re[A]banho do Seu pasto[B]reio

[coro]
En[E]trai por Suas portas com ações de [A]graças
E nos Seus [B]átrios com hinos de lou[E]vor
Ren[C#m]dei-Lhe graças e bendizei o Seu [A]nome
Porque o Se[B]nhor é bom
E a Sua miseri[A]córdia [B]dura para [E]sempre`,
  }),
  withChords({
    id: 'corinho_renova_me',
    title: 'Renova-me',
    artist: 'Corinho de Consagração · Tradicional',
    category: 'corinho-tradicional',
    moment: 'consagracao',
    keySignature: 'D',
    rhythmLabel: 'Balada devocional · 4/4',
    bibleReference: 'Salmos 51:10; Romanos 12:2',
    liturgicalNote: 'Excelente após a ministração da Palavra para entrega e oração em casal.',
    chordsLyrics: `Re[D]nova-me, [G]Senhor Je[A]sus [D]
Já [G]não quero ser i[Em]gual [A]
Re[D]nova-me, [G]Senhor Je[A]sus [D]
Põe [G]em mim Teu cora[Em]ção [A]

[coro]
Porque [D]tudo o que há [A/C#]dentro de [Bm]mim [Bm/A]
Neces[G]sita ser mu[Em]dado, Se[A]nhor
Porque [D]tudo o que há [A/C#]dentro do meu cora[Bm]ção [Bm/A]
Neces[G]sita [A]mais de [D]Ti`,
  }),
  withChords({
    id: 'corinho_consagracao',
    title: 'Consagração (Ao Rei dos Reis)',
    artist: 'Corinho de Adoração · Tradicional',
    category: 'corinho-tradicional',
    moment: 'consagracao',
    keySignature: 'A',
    rhythmLabel: 'Adoração · 4/4',
    bibleReference: 'Romanos 12:1',
    liturgicalNote: 'Clássico das igrejas batistas brasileiras para momentos de entrega do lar a Deus.',
    chordsLyrics: `Ao [A]Rei dos reis con[E/G#]sagro tudo o que [F#m]sou [F#m/E]
De [D]gratos lou[A/C#]vores transborda o meu cora[Bm]ção [E]
A [A]minha vida eu en[E/G#]trego nas Tuas [F#m]mãos, meu Senhor [F#m/E]
Pra [D]Te exal[E]tar com todo meu a[A]mor [E]

Eu [A]Te louva[E/G#]rei conforme a Tua jus[F#m]tiça [F#m/E]
E [D]cantarei lou[A/C#]vores pois Tu és al[Bm]tíssimo [E]

[coro]
Celebra[D]rei a Ti, ó [E]Deus, com meu vi[C#m]ver [F#m]
Canta[Bm]rei e conta[E]rei as Tuas [A]obras [A7]
Pois por Tuas [D]mãos foram cri[E]ados terra, [C#m]céu e [F#m]mar
E [Bm]todo ser que [E]neles [A]há

Toda a [D]terra ce[E]lebra a [C#m]Ti [F#m]
Com [Bm]cânticos de [E]júbilo [A] [A7]
Pois Tu [D]és o [E]Deus cria[A]dor`,
  }),
  withChords({
    id: 'corinho_oferta_de_amor',
    title: 'Oferta de Amor',
    artist: 'Corinho de Adoração · Tradicional',
    category: 'corinho-tradicional',
    moment: 'consagracao',
    keySignature: 'G',
    rhythmLabel: 'Adoração suave · 4/4',
    bibleReference: 'Efésios 5:2',
    liturgicalNote: 'Muito cantado em reuniões de pequenos grupos e vigílias de oração.',
    chordsLyrics: `[G]Venho, Senhor, minha [D/F#]vida oferecer
Como o[Em]ferta de a[Bm]mor e sacri[C]fício [D]
[G]Quero a minha vida a [D/F#]Ti entregar
Como o[Em]ferta [Bm]viva em Teu al[C]tar [D]

[coro]
Pois pra Te ado[G]rar [D/F#]foi que eu nas[Em]ci [Bm]
Cumpre em [C]mim o Teu que[G/B]rer
Faça o [Am]que está em Teu cora[D]ção
E que a cada [G]dia eu queira [D/F#]mais e [Em]mais
Es[C]tar ao Teu [D]lado, Se[G]nhor`,
  }),
  withChords({
    id: 'corinho_corpo_e_familia',
    title: 'Corpo e Família',
    artist: 'Corinho de Comunhão · Tradicional',
    category: 'corinho-tradicional',
    moment: 'comunhao',
    keySignature: 'A',
    rhythmLabel: 'Comunhão · 4/4',
    bibleReference: '1 Coríntios 12:12-27',
    liturgicalNote: 'Tema central de aliança e unidade — ideal para receber novos casais no GP.',
    chordsLyrics: `Rece[A]bi um novo cora[E/G#]ção do Pai [F#m]
Coração regene[D]rado, coração transfor[Bm]mado [E]
Coração que é inspi[D]rado por Je[E]sus

Como [A]fruto deste novo [E/G#]coração [F#m]
Eu declaro a paz de [D]Cristo
Te aben[Bm]çoo, meu ir[E]mão
Preci[D]osa é a [E]nossa comun[A]hão [A7]

[coro]
Somos as[D]sim, [E]corpo e fa[C#m]mília [F#m]
Vi[Bm]vendo a mesma [E]fé, o mesmo a[A]mor [A7]
U[D]nidos em Je[E]sus, o nosso [C#m]Salva[F#m]dor
Com um [Bm]só cora[E]ção diante do Se[A]nhor`,
  }),
  withChords({
    id: 'corinho_alto_preco',
    title: 'Alto Preço',
    artist: 'Corinho de Adoração · Tradicional',
    category: 'corinho-tradicional',
    moment: 'adoracao',
    keySignature: 'E',
    rhythmLabel: 'Adoração · 4/4',
    bibleReference: '1 Pedro 1:18-19',
    liturgicalNote: 'Relembra o valor da cruz e fortalece a comunhão entre os irmãos.',
    chordsLyrics: `Eu [Em]sei que foi pago um alto [B7]preço
Para que contigo eu fosse [Em]um, meu irmão
Quando Je[Em]sus derramou Sua [B7]vida
Ele pensava em ti, Ele pensava em mim
Pensava em [Em]nós [E7]

[coro]
E nos [Am]via redi[D]midos por Seu [G]sangue [C]
Lu[Am]tando o bom com[B7]bate do Se[Em]nhor [E7]
Lado a [Am]lado traba[D]lhando, Sua I[G]greja edifi[C]cando
E rom[Am]pendo as bar[B7]reiras pelo a[Em]mor

E na [E]força do Es[B/D#]pírito [C#m]Santo
Nós procla[A]mamos a[B]qui
Que paga[G#m]remos o [C#m]preço de [A]sermos
Um só cora[B]ção no Se[E]nhor`,
  }),
  withChords({
    id: 'corinho_eu_te_louvarei_salmo138',
    title: 'Eu Te Louvarei de Todo o Meu Coração',
    artist: 'Cântico Bíblico · Salmo 138',
    category: 'cantico-biblico',
    moment: 'celebracao',
    keySignature: 'D',
    rhythmLabel: 'Alegre · Congregacional',
    bibleReference: 'Salmos 138:1-2',
    liturgicalNote: 'Cântico curto e vibrante de gratidão, excelente para abrir a roda de louvor.',
    chordsLyrics: `Eu Te louva[D]rei, Se[A/C#]nhor
De todo o meu cora[Bm]ção [Bm/A]
Na pre[G]sença dos pode[D/F#]rosos
A [Em]Ti canta[A]rei lou[D]vores

[coro]
Incli[G]nar-me-[A]ei para o Teu [F#m]santo [Bm]templo
E louva[Em]rei o Teu [A]nome [D] [D7]
Por [G]causa da [A]Tua miseri[F#m]córdia [Bm]
E da [Em]Tua fide[A]lidade [D]

No dia em que eu cla[D]mei, Tu me acu[G]diste
E alen[A]taste a força da minha [D]alma`,
  }),
  withChords({
    id: 'corinho_salmo_23',
    title: 'O Senhor É o Meu Pastor (Salmo 23)',
    artist: 'Cântico Bíblico · Salmo 23',
    category: 'cantico-biblico',
    moment: 'adoracao',
    keySignature: 'G',
    rhythmLabel: 'Devocional · 3/4',
    bibleReference: 'Salmos 23:1-6',
    liturgicalNote: 'Cântico reconfortante para visitas pastorais e oração pelas famílias do grupo.',
    chordsLyrics: `O Se[G]nhor é o meu pas[D/F#]tor
Nada me falta[Em]rá [Em/D]
Em verdes [C]pastos me faz repou[G/B]sar
E con[Am]duz-me às águas tran[D]quilas

Refri[G]gera a minha [D/F#]alma
Guia-me pelas ve[Em]redas da jus[Bm]tiça
Por a[C]mor do [D]Seu [G]nome

[coro]
Ainda que eu [C]ande pelo [D]vale da [Bm]sombra da [Em]morte
Não teme[C]rei mal ne[D]nhum
Porque [G]Tu estás co[Em]migo
O Teu bor[Am]dão e o Teu ca[D]jado me con[G]solam

Bon[G]dade e misericórdia certa[D/F#]mente me segui[Em]rão
Todos os [C]dias da minha [D]vida
E habita[G]rei na casa do Se[Em]nhor
Para [Am]todo o [D]sem[G]pre`,
  }),
  withChords({
    id: 'corinho_nosso_general',
    title: 'O Nosso General É Cristo',
    artist: 'Corinho Evangélico Tradicional',
    category: 'corinho-tradicional',
    moment: 'celebracao',
    keySignature: 'Am',
    rhythmLabel: 'Marcha congregacional · 4/4',
    bibleReference: 'Efésios 6:10-18',
    liturgicalNote: 'Corinho clássico de vitória e intercessão pela família e igreja.',
    chordsLyrics: `Pelo Se[Am]nhor marchamos sim
O Seu exército pode[F]roso é
E Sua [Dm]glória será [E7]vista em toda [Am]terra

Vamos can[Am]tar o canto da vitória
Glória a Deus, ven[F]cemos a batalha
Toda [Dm]arma contra [E7]nós perece[Am]rá

[coro]
O nosso gene[F]ral é [C]Cristo
Se[F]guimos os Seus [C]passos
Ne[F]nhum ini[Dm]migo nos resis[E7]ti[Am]rá`,
  }),
];

/**
 * 137 corinhos e louvores cifrados extraídos integralmente do "Livro de Corinhos"
 * da Primeira Igreja Batista de Cruzeiro do Sul (revisado em 18/01/2022, distribuição gratuita).
 * Apenas músicas com cifras completas foram incluídas.
 */
export const PIB_CORINHOS_CATALOG: SongbookEntry[] = PIB_CORINHOS_SEEDS.map((seed) =>
  withChords(seed)
);

/**
 * Acervo completo 100% cifrado (175 corinhos e cânticos bíblicos), ordenado de A a Z.
 * Músicas sem cifras foram removidas do caderno.
 */
export const BUILTIN_SONGBOOK_ENTRIES: SongbookEntry[] = [
  ...CORINHOS_TRADICIONAIS_CATALOG,
  ...PIB_CORINHOS_CATALOG,
].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
