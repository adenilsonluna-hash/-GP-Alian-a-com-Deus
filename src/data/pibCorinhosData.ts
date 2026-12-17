import { SongbookCategory, SongbookMoment } from '../types/songbook';

export interface PibChordedSongSeed {
  id: string;
  title: string;
  artist: string;
  category: SongbookCategory;
  moment: SongbookMoment;
  keySignature: string;
  rhythmLabel: string;
  chordsLyrics: string;
}

/**
 * Acervo cifrado extraído integralmente do "Livro de Corinhos" (Revisado em 18/01/2022)
 * da Primeira Igreja Batista de Cruzeiro do Sul (Caixa Postal 32, Cruzeiro do Sul/AC · www.pibczs.com.br).
 * Distribuição gratuita autorizada mediante citação da fonte.
 * Contém exclusivamente músicas com cifra completa (músicas sem cifra foram removidas).
 */
export const PIB_CORINHOS_SEEDS: PibChordedSongSeed[] = [
  {
    "id": "pib_a_alianca",
    "title": "A Aliança",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 8",
    "chordsLyrics": "[C]Como é pre[Am]cioso, irmão\nEs[Dm]tar bem junto a [G]Ti\nE [C]juntos, lado [Am]a lado\nAn[Dm]darmos com [G]Jesus\n\nE expre[Am]ssarmos o [Em]amor\nQue um [F]di[G]a Ele no[C]s deu\nPelo [Am]sangue no [Dm]calvário\nSua [F]vida [G]trouxe a [C]nós\n\nA [Am]aliança do Se[Em]nhor\nEu [F]tenho [G]com [C]você\nNão [Am]existem mais [Dm]barreiras\nEm [G]meu se[E]r\n\nEu so[Am]u livre pra te [Em]amar\nPra te [F]aceit[Fm]ar e par[C]a te pedir:\nPerd[Dm]oa-m[G]e ir[C]mão[C7]!\n\nEu sou [F]um com [E]você\nNo a[Am]mor do nosso [F]Pai\nSomo[C]s um no [G]amor de [C]Jes[C7]us\n\n[F]...Somos [C]um no [G]amor de J[F]es[Em]us [Dm] [C]"
  },
  {
    "id": "pib_a_minha_esperanca",
    "title": "A minha Esperança",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 110",
    "chordsLyrics": "Intro: [G] [F] [C] [A]\n\n[G]Não vivo o que o mundo [D]diz\nNão faço o que o mundo [Em]faz\nSou peregrino aq[C]ui\nCumprindo uma miss[G]ão\n\nPois Jesus Cristo me ung[D]iu\nPra as boas novas procla[Em]mar\nMinha maior motivaç[C]ão\nÉ ter certeza do [D4]amanhã [D]\n\n[G]A minha esper[D]ança está em Cristo\n[Em]A minha esper[F]ança está em Cr[G]isto\nA minha esper[D]ança está em Cristo\n[Em]Eu não me guio por [C7(9)]vista\nEu me guio por [G]Ele."
  },
  {
    "id": "pib_a_terra",
    "title": "A Terra",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 11",
    "chordsLyrics": "A [F]terra vai um dia cont[Dm]emplar\nÀ[Bb]quel[Gm]e que um dia vir[C]á.\nE [F]com autoridade reina[Dm]rá.\nToda [Bb]a ter[Gm]ra se ajoelha[C]rá[C7].\n\nOh, Alel[F]uia! Ele voltará[Dm]!\nOh, Alelu[Bb]ia! [Gm]Para [C]me levar!\n\n[F]Uma nova terra aqu[Dm]i será,\nE a [Bb]paz [Gm]nunca se findar[C]á.\n[F]Oh! Como será maravilh[Dm]oso\nContem[Bb]plar [Gm]o meu Sal[C]vad[C7]or."
  },
  {
    "id": "pib_abraca_me",
    "title": "Abraça-me",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 63",
    "chordsLyrics": "INTRO: [G] [Am7] [D] [C]\n\n[G]Quero ser como cri[Am7]ança\n[D]Te amar pelo que [G]És [D/F#] [Em]\nVoltar a inoc[C]ência [D]e acreditar em Ti\n[G]Mas às vezes sou le[Am7]vado\n[D]Pela vontade de cresc[G]e[D/F#]r [Em]\nTorno-me independ[Am7]ente\nE [D]deixo de simplesmente [C]crer [Am] [D]\n\nNão posso viv[C]er\nLonge do Teu am[Am]or, Senh[D]or\nNão posso viv[C]er\nLonge do Teu [Am]afago, Sen[D]hor\nNão posso viv[C]er\nLonge do Teu ab[Am]raço, Sen[D]hor\n\nAbraça-m[C]e, [D]Abraça-m[G]e[D/F#], [Em]\nAbraça-m[C]e, [D]\nCom Teus braços de am[G]or\n\nAbraça-m[C]e, [D]Abraça-m[G]e[D/F#], [Em]\nAbraça-m[C]e, [D]\nCom Teus braços de am[G]or\n\nQuero ser como criança...\n\nNão posso viver... )2x\n\nAbraça-me! Abraça-me!\nAbraça-me, com Teus braços de amor\nAbraça-me! Abraça-me!\nAbraça-me, com Teus braços de amor"
  },
  {
    "id": "pib_abre_senhor_os_meus_olhos",
    "title": "Abre, Senhor, os meus Olhos",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 64",
    "chordsLyrics": "Intro: [E] [C#m] [B] [A]\n\n[E]Abre, Senhor, os meus olhos\n[B]Olhos do meu coração\nQuero Te [A]ver, Senhor.\nQuero Te [E]ver. (2x)\n\n[coro]\n[B]Exaltado sobre os [C#m]céus\nBril[A]hando em nós a luz da [B]Tua glória\n[B]Derramando amor e [C#m]poder\nQuando can[A]tamos: Santo! [B]Santo!\n\n[E]Abre, Senhor, os meus olhos...\n\n(Canta refrão 2X)\n\n[E]Santo! Santo! Santo!\n[B]Santo! Santo! Santo!\n[A]Santo! Santo! Santo!\nQuero Te [E]ver, Senhor."
  },
  {
    "id": "pib_adoramos_o_cordeiro",
    "title": "Adoramos o Cordeiro",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 66",
    "chordsLyrics": "[D]Adoramo[A]s o Cordeiro.\n[D]Adoramos o [A]Rei do[F#/A#]s reis. [Bm]\nAdoramo[E/G#]s o Cordei[G]ro.\nAd[G/A]oramos o [D]Rei.\n\nCom nossas mãos lev[A]antadas,\nRe[G/A]ndemos lo[D]uvor.\nCom nossas mãos lev[A]antadas,\nNos [G/A]regoz[D]ijamos.\n\nCom nossa[D/F#]s mãos\nLevan[G]tadas ao [D/F#]céu\nNós [F#/A#]dizemos ao [Bm]mundo\nQue [G]amamos [G/A]o nosso [D]Rei.\n\nFinal:\n\nÔ,[D/F#]Ô,Ô...\n\nNós [G]amamos [G/A]o noss[D]o Rei."
  },
  {
    "id": "pib_agnus_dei",
    "title": "Agnus Dei",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 66",
    "chordsLyrics": "Intro: [A] [D] [E] [D/F#]\n[A] [D] [E] [D/F#] [E/G#] [D]\n[E] [D] [A]\n\n[A]A-[D]-A-[E]-le[D/F#]-lu--i[E/G#]a\n[A]A-[D]-A-[E]-le[D/F#]-lu--u[E/G#]--ia [D]\nPode[E]roso é o Se[D]nhor Nosso [A]Deus\n\n[A]A-[D]-A-[E]-le[D/F#]-lu---u[E/G#]---ia [D]\nSan[A]to! Santo!\nÉ o Senhor [E]Deus, Poderoso\nDigno de lo[D]uvor, Digno de louvor\nAm[A]ém"
  },
  {
    "id": "pib_amizade",
    "title": "Amizade",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "F#",
    "rhythmLabel": "Cifra completa · p. 67",
    "chordsLyrics": "Intro: [F#] [C#] [B] [Ebm] [C#]\n\n[F#]Que bom [C#]te ter aqui [B]com[Ebm]igo [C#]\n[F#]Pra conve[C#]rsar e te con[B]he[Ebm]cer [C#]\n[F#]Entra na [C#]roda e vem [B]com[Ebm]igo [C#]\n[F#]Só é [C#]feliz quem tem [B]amig[Ebm]os [C#]\n\n[B9]Aproveitar esse [F#]momento lindo\n[G#m]Cantar, sorrir, [C#]fazer amigos\n[B9]Celebrando a Deus qu[F#]e nos uniu\n[G#m]Como foi bom te [C#]conhecer.\n\n[F#]Que bom [F#/Bb]te conhecer\n[B]Pra mim fo[C#]i um prazer\n[F#]Viver em [F#/Bb]comunhão\nAm[B]igos [F#]mais [G#m]chegado[C#]s que [F#]irmãos."
  },
  {
    "id": "pib_amor_de_cristo",
    "title": "Amor de Cristo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 9",
    "chordsLyrics": "[G]Quem nos separar[Bm]á [C]do amor de\n[D]Cristo? Ser[G]á tribulaç[Bm]ão,\nAn[C]gústia ou perse[D]guição?\n\n[G]Fome [Bm]ou nudez, [C]perigo ou esp[D]ada?\nPo[G]rque eu estou bem [Bm]certo\nDe [C]que nem morte, nem vi[D]da,\nNem [G]anjos, nem princi[Bm]pados,\nNem [C]coisas do presente\nE nem do [D]porvir.\n\nNem p[Em]oderes,\nNem [Bm]alturas, nem pr[C]ofundida[D]de,\nNem qual[Em]quer outra [Bm]criatura\n[C]Poderá nos [D]separar...\n\nDo [G]amor de [Bm]Deus * [C]Que está\nEm Jesus [D]Cristo, Noss[G]o senho[Bm]r...\nQue e[C]stá em [D]Jesus Cristo.\n\n[G]Nada, [Bm]nada, [C]poderá nos [D]separar\n[G]Nada, [Bm]nada, [C]poderá nos [D]separar\n\nDo [G]amor de [Bm]Deus..."
  },
  {
    "id": "pib_ao_nosso_deus",
    "title": "Ao nosso Deus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 7",
    "chordsLyrics": "[C]Ao nosso [F]Deus,\nQue se as[G]senta no [C]trono,\n[Am]E ao Cor[Dm]deiro pert[G]ence a salvaç[C]ão.\n\n[C7]E o louv[F]or, e a [G]glória, [Em]e a sabed[Am]oria,\n[F]E as ações de [G]graça, e a [C]hon[C7]ra,\nE o pod[F]er e a [G]força\n[Em]Sejam ao [E]nosso [Am]Deus.\nPelos [F]séculos dos [G]séculos. A[C]mém[F]! [C]"
  },
  {
    "id": "pib_aquele_que_esta_feliz",
    "title": "Aquele que Está Feliz",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 67",
    "chordsLyrics": "Intro: [A] [Bm] [C#m] [Bm] (6x)\n\nAq[A]uele que es[Bm]tá fe[C#m]liz,\n[Bm]Diga: [A]Amém[Bm]! [C#m] [Bm]\n[A]Aquele que [Bm]está [C#m]feliz,\n[Bm]Grite: Ale[A]lui[Bm]a! [C#m] [Bm]\n[A]Aquele que e[Bm]stá [C#m]feliz\n[Bm]Bata [A]palmas assim..[Bm]. [C#m] [Bm]\nA[A]quele que [Bm]está [C#m]feliz\n[Bm]Cante com[A]igo assim: [A] [G#m] [F#m]\n\n[F#m]Com Jesus no coração a gente [C#m]é feliz\n[Bm]Com Jesus na condu[D]ção\nTudo é muito [E]bom.\n\nJesus é [A]alegria[F#m], euforia,\n[Bm]Companhia, [D]todo dia[E].\nJesus é o mo[E]tivo da nossa alegria[A]."
  },
  {
    "id": "pib_assim_como_a_corca",
    "title": "Assim Como a Corça",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 68",
    "chordsLyrics": "Intro: [Bm] [G] [D] [A] / [Bm] [G] [D] [A] / [G]\n\nAs[D]sim como a corça\nAns[A]eia por [Bm]águas\n[G]Como terra [D/F#]seca prec[Em]isa da ch[A]uva\nMeu [G]coraç[A]ão tem [D/F#]sede de [G]ti\nRei m[D]eu e Deus [A]meu\n(Repete)\n\nFaz cho[Bm]ver [G]Senho[D]r Jes[A]us\nDerrama a [Bm]chuva [G]neste lug[A]ar\nE com teu [Bm]rio, [G]Senh[D]or Jes[A]us\nInun[Bm]dar o m[G]eu coraç[A]ão\n\n(Repete do início)"
  },
  {
    "id": "pib_atrai_o_meu_coracao",
    "title": "Atrai o meu Coração",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 68",
    "chordsLyrics": "Intro: [D9] [D7+/9] [D4/9] [G6/9/B]\n\n[D]Tu és minha [G]vida, Jes[A/C#]us\nÉs meu Am[D]igo\nE a Tua vont[G]ade, Doce Esp[A/C#]írito\nMeu alim[D]ento\n\nSem [G]Ti, não há valor em [D/F#]mim\nSou como um vaso de [Em]barro\nPronto a ser quebr[G]ado\nPara ser o que qu[A4]eres de mim [A]\n\nA Tua pres[G]ença é tudo que eu pre[D/F#]ciso\nA tua pres[G]ença é o meu maior val[D/F#]or\n\nAtrai o meu [G]coração\nAtrai o meu [Em]coração\nÉs tudo que eu [D]quero\nAtrai o meu [G]coração\nAtrai o meu [Em]coração\nEu posso Te to[D]car\n[G] [A/C#] [G/B] [A4/7] [D]"
  },
  {
    "id": "pib_bem_aventurado",
    "title": "Bem-Aventurado",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 12",
    "chordsLyrics": "[G]Bem-aventurado [C]o homem\nQue nã[G]o an[C]d[D]a\nSe[G]gundo o co[C]nselho [D]dos ímpios.\n[Am]Não se detém\nNo caminho d[Bm]os pe[C]cado[C]re[Bm]s,\n[Am]Nem se assenta\nNa [D]roda dos escarne[G]cedo[C]re[D]s.\n\n[G]Antes, o seu [C]prazer\nEstá na Lei do [G]Senhor.\n[G]E, na Sua Lei, [C]medita, dia [D]e noite.\n[Am]Ele será como [Bm]árvore pl[C]ant[C]ad[Bm]a\n[Am]Junto a ri[D]beiros [G]de água.\n\nA [D]qual dá o se[C]u fruto\nNa est[D]ação apr[G]opriada\nE cujas [D]folhas nã[C]o caem.\nTudo quanto [D]fizer, pros[G]per[C]a[D]rá."
  },
  {
    "id": "pib_celebrai_a_cristo",
    "title": "Celebrai à Cristo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "celebracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 14",
    "chordsLyrics": "[F]Celeb[Bb]rai a [C]Cristo! [F]Celebrai! (4x)\n\nRessusc[C]itou! Ressu[Dm]scitou!\nE hoje [C]vive, par[Dm]a sempre.\n\n[C]Vamos celebra[F]r! [Bb]Oh! Oh!!\n[C]Vamos celebra[F]r! [Bb]Oh! Oh!!\n[C]Vamos celebrar!\nRessus[Bb]cito[C]u o [F]Senho[Bb]r. [C]"
  },
  {
    "id": "pib_certeza_da_vitoria",
    "title": "Certeza da Vitória",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 15",
    "chordsLyrics": "Intro: [A] [F#m] [A] [F#m]\n\n[A]Há uma incerteza [C#m]em cad[F#m]a olhar,\nUm es[C#m]pinho na garganta\n[D]De quem quer gritar:\n“Estou [C#m]feliz com meu país”.\n\n[A]Mas, é preciso [C#m]confiar [F#m]em Deus.\nEle [C#m]ama muito mais\nQue [D]nós este país.\n\nPor iss[C#m]o, vamos dar as mãos,\nAb[D]rir o [Bm]cor[E]ação e, juntos...\n\n[A]Vamos libe[C#m]rtar o Br[F#m]asil, pelo\n[C#m]Evang[D]elh[C#m]o, [Bm]através da [E]pregação.\n\nVamos [A]colocar a [C#m]nossa [F#m]nação\nAos pé[C#m]s do Se[D]nho[C#m]r,\n[Bm]E ter a ce[E]rteza da [A]vitória.\n\n[A]Há uma inseguran[C#m]ça pe[F#m]lo ar,\nUma [C#m]esperança viva * E[D]m cada\ncoração * que qu[C#m]er lutar pelo país.\n\n[A]Mas, é preciso [C#m]confiar [F#m]em Deus,\nEl[C#m]e ama muito mais\nQue [D]nós este país.\nPor iss[C#m]o vamos dar as mãos,\nA[D]brir o [Bm]cora[E]ção e, juntos...\n\n(refrão)"
  },
  {
    "id": "pib_com_cristo_e_ceu_cc_490",
    "title": "Com Cristo É Céu (CC 490)",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 12",
    "chordsLyrics": "[D]Depois que Cristo me [Bm]salvou,\n[G]Em céu o [Em]mundo se [A]tornou;\n[D]Até no meio do [Bm]sofrer,\n[G]É céu a [Em]Cristo conh[A]ecer.\n\n[D]|: Oh! Aleluia! Sim, [G]é céu!\nÉ [A]céu! É [D]céu! :| 2 vezes\n(Fr[D]uir per[G]dão aqui);\nEm [D]terra ou [A]mar, o [G]mesmo é...\nCom o Sen[D]hor! (Com o Se[A]nhor!)\nCom o Sen[G]hor... É [A]céu! É [D]céu!\n\nPra mim, mui longe estava o céu;\nMas, quando Cristo me valeu,\nFeliz, senti meu coração.\nEntrar no céu da retidão.\n\n[D]Bem pouco importa eu [Bm]ir morar\n[G]Em alto [Em]monte, à beira[A]-mar,\n[D]Em casa ou gruta, boa [Bm]ou ruim,\n[G]Com Cristo [Em]aí é céu pr[A]a mim."
  },
  {
    "id": "pib_coracao_igual_ao_teu",
    "title": "Coração Igual ao Teu",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "Bb",
    "rhythmLabel": "Cifra completa · p. 69",
    "chordsLyrics": "Intro: [Bb2] [F/A] [Dm] [Am7] [Bb]\n[Bb/D] [Eb/G] [F]\n\nSe Tu [Bb]olhares, Senhor,\nPra dentro de [F]mim,\nNada e[Gm7]ncontrarás [C]de bom.\nMas [Bb]um desejo [C/Bb]eu tenho:\nDe [F]se[C/E]r transf[Dm7]ormado.\nPr[Gm7]eciso tanto [F/A]do Teu perdão.\n[Bb]Dá-me um nov[Csus]o coraçã[C]o.\n\n[F]Dá-me um co[Fsus]ração [F/A]igual [Bb]ao Teu,\nMe[Gm7]u Mes[C]tre.\n[F]Dá-me um co[Eb/G]ração [F/A]igual ao [Bb]Teu.\nCora[Csus]ção di[C/Bb]sposto a [Am7]obed[Dm7]ecer,\nCum[Am7]prir todo o Teu [Dm7]querer.\n\n[Gm7]Dá-me um cor[Bb/C]ação igual ao [F]Teu.\n\nREPETE DO INÍCIO\n\nEn[C/E]sina-me a [C]amar o me[Dm7]u irmão,\nA ol[C]har com Teus olhos,\nPerd[F]oar com Teu perdão.\n\n[Bb]Enche-me com [C/Bb]Teu Espírito,\n[Am]Endireita os [Dm7]meus caminhos,\n[C]Oh [Bb]Deus!\n[Bb/C] [F]\nDá-me um novo cora[C/D]ção. [D]\n\n[G]Dá-me um co[Gsus]ração [G/B]igual a[C]o Teu,\nMe[Am7]u Me[D]stre.\n[G]Dá-me um cor[F/A]ação [G/B]igual ao [C]Teu.\n\n[Dsus]Coraçã[D/C]o dispos[Bm7]to a [Em7]obedecer,\nCu[Bm7]mprir todo o Teu [Em7]querer.\n[Am7]Dá-me um cor[C/D]ação igual a[G]o Te[Em]u.\n\n[Am7]Dá-me um cor[C/D]ação igual ao [G]Teu.\n\n[Dsus]Coraçã[D/C]o dispos[Bm7]to a [Em7]obedecer,\nCu[Bm7]mprir todo o Teu [Em7]querer.\n[Am7]Dá-me um cor[C/D]ação igual a[G]o Te[Em]u."
  },
  {
    "id": "pib_correndo_pros_teus_bracos",
    "title": "Correndo pros Teus Braços",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 71",
    "chordsLyrics": "Intro: [E] [B/D#] [A/C#]\n\nQuã[E9]o dista[B/D#]nte eu [A/C#]pude chegar\nTão [E9]cansa[B/D#]do e fer[A/C#]ido estou\nQue [A9]saudad[E/G#]e de ou[F#m7]vir Tua voz\nQue [A9]vonta[E/G#]de de [F#m7]te abraçar\nEstou [E/A]voltando pr[B]os teu[E9]s braços, Senhor\n\nD[E9]ecidid[B/D#]o estou [A/C#]em retornar\nA [E9]distância [B/D#]não vai [A/C#]me impedir\nCor[A9]rerei as [E/G#]montanh[F#m7]as e os vales\nCom[A9]o a cor[E/G#]ça em b[F#m7]usca das águas\nMin[E/A]ha sed[B]e é ma[E9]ior qu[B]e o mar\n\nRefrão 2 vezes\n\nCorrendo [F#m7]pros Teu[A9]s braços\nPra nunca [E9]mais [B/D#]me afastar\nEstou [F#m7]arrepen[A9]dido\nE dispos[E9]to a me [B/D#]humilhar\nPrefiro [F#m7]Tua presença mai[Am7]s que todos os\nbens\nQue Tu p[E9]ossa[B/D#]s me dar"
  },
  {
    "id": "pib_cremos_sim",
    "title": "Cremos, Sim",
    "artist": "Paul D. Creiglow · Livro de Corinhos PIB",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 17",
    "chordsLyrics": "Cremos, [A]sim! E [D]sabemos!\nCremos, [A]sim! Tu és [E]Cristo, Salvador.\nCremos, [A]sim! E [D]sabemos!\nTu és [E]Cristo o Salvador. Tu [A]és D[E]eus.\n\nCremos, sim! (cremos, sim!)\nE sabemos! (e sabemos!)\nCremos, sim! (cremos, sim!)\nTu és Cristo, o Salvador.\nCremos, sim! (cremos, sim!)\nE sabemos! (e sabemos!)\nTu és Cristo, Salvador. Tu és Deus.\n\nE a [D]Bíblia diz “O Seu [A]nome será:\nMaravi[E]lhoso, Cons[D]elheiro,\nDeus forte, [A]Pai da eternidade,\nPríncipe da [E]paz.[D]” [E]\n\nCremos sim! (cremos, sim!)..."
  },
  {
    "id": "pib_cristo",
    "title": "Cristo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 18",
    "chordsLyrics": "[F]Cri[Gm]sto, [Bb] [C]maravilhoso és [F] [A]Tu. [Dm]\nTu és tã[Gm]o bo[Bb]m, [C]tão cheio [F]de [Am]am[Dm]or.\nBri[Gm]lhai[Bb]s [C]como o brilho [F]do [A]sol[Dm].\nCr[Gm]isto[Bb], [C]maravilhoso [F]és [Bb]Tu. [F]"
  },
  {
    "id": "pib_cristo_quero_te_exaltar",
    "title": "Cristo, Quero Te Exaltar",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 18",
    "chordsLyrics": "[G]Cristo, [C]quero Te [D]exalt[C]a[D]r\n[G]E can[C]tar o Teu [D]louvo[C]r[D].\n[G]Tu [C]vieste me s[D]alva[C]r[D].\n[G]Sou tão [C]grato pel[D]o Teu amor.\n\n[G]Deixaste a [C]glória dos [D]céus\nPra m[C]e ens[G]inar.\nE da [C]terra até a [D]cruz\nPra [C]me sal[G]var.\nE da [C]cruz até a [D]morte\nPra, e[Em]ntão, ressusc[C]itar.\nCristo, [D]quero Te exa[G]ltar[C]. [D]"
  },
  {
    "id": "pib_de_a_sua_vida",
    "title": "Dê a Sua Vida",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 17",
    "chordsLyrics": "[G]Dê a sua vida [C]inteiramente a [G]Jesus.\n[G]Ele é o cami[G]nh[Ab]o, [A]a verdade e [D]a luz.\n\n[G]Se você não [G7]quiser,\nNão [C]sabe o que vai [G]perder.\nEu disse [G]dê o [Em]quê?\n[Am]A sua [D]vida, in[C]teirament[D]e a [G]Jesus.\n\nJá [G]dei a minha vida,\nIn[C]teiramente a [G]Jesus.\n[G]Ele é o cami[G]nh[Ab]o, [A]a verdade e [D]a luz.\n\n[G]Se você não [G7]quiser ..."
  },
  {
    "id": "pib_de_volta_a_inocencia",
    "title": "De Volta à Inocência",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "Bb",
    "rhythmLabel": "Cifra completa · p. 76",
    "chordsLyrics": "Intro: [D#] [F] [Gm] [Dm] [D#] [F] [Gm] [F]\n\n[Bb9]Sabe, Senhor\nTenho andado [Dm7]meio sem rumo\nPer[Eb9]di a visão, pe[Ebm]rdi o temor, não fui [Bb9]sábio [F]\n\n[Bb9]Sabe, Senhor, eu pensei que [Dm7]Te conhecia\nMas enga[Gm]nei a mim mesmo\nManch[F/A]ei a pureza\nE [Bb/D]fui pra bem longe de [Eb9]Ti\nMas estou de [Cm7]volta[F4], [F]pra [Bb9]Ti [F4] [F]\n\n[coro]\nAo tempo da ino[Bb9]cência eu quero voltar\nAo tempo da pur[F]eza eu quero voltar\nDa simplici[Gm]dade com o Pai\nHumild[Eb9]ade com Deus\nSer cu[Bb9]rado do que o mundo me [F4]fez [F]\nOuvir a Tua [Bb9]voz como sempre ouvi\nAmar Tua pal[F]avra com todo o meu ser\n\nOh, Deus, tô com sau[Gm]dades de Ti\nSaud[Eb9]ades de Ti, Saud[Bb9]ades de [F]Ti\n\n[D#] [F] [Gm] [Dm] [D#] [F] [Gm] [F]\n\nSabe, Senhor, eu pensei que Te\nconhecia...\n\n(Canta o coro)\n\n[D/F#]Oh, Deus, tô com sau[Gm]dades de Ti\nSau[Eb9]dades de Ti, Sau[Bb9]dades de [F]Ti\nOh, Deus, tô com sau[Am]dades de Ti\nSaud[F]ades de Ti, Saud[C]ades de [G]Ti\n(4X)\n\nFinal: [F] [G] [Am] [Em] [F] [G] [Am] [G] [C]"
  },
  {
    "id": "pib_deixo_vos_a_paz",
    "title": "Deixo-vos a Paz",
    "artist": "Paul D. Creiglow · Livro de Corinhos PIB",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 19",
    "chordsLyrics": "Intro: [C] [Em] [F] [Dm] [G] [C]\n\n[C]Deixo-vos [Em]a paz\nA [F]minha paz vo[G]s dou\n[C]Não vo-l[Em]a dou como [F]o mund[G]o a dá.\n\n[Eb]Não se turbe o [F]vosso c[Eb]oração\nNem se [G]atemorize\n[C]Deixo-vos [Em]a paz\nA [F]minha [G]paz vo[C]s [Em]dou[F]. [Dm] [G] [C]\n\n[C]Deixo-vos o [Em]amor\nO [F]meu amor vo[G]s dou\n[C]Não vo-l[Em]o dou como [F]o mund[G]o o dá.\n\n[Eb]Não se turbe o [F]vosso c[Eb]oração\nNem se [G]atemorize\n[C]Deixo-vos o [Em]amor\nO [F]meu a[G]mor vos [C]do[Em]u. [F] [Dm] [G] [C]"
  },
  {
    "id": "pib_deus_cuida_de_mim",
    "title": "Deus Cuida de Mim",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 72",
    "chordsLyrics": "[A9] [B/A] [G#m7] [C#m] [F#m7] [A/B] [A/E] [E9]\n\nEu pr[E9]eciso aprender um pou[B/Eb]co aqui\nEu [C#m7]preciso aprender um [C#m7/B]pouco ali\nEu pre[A]ciso aprender mais [F#m]de Deus\nPorque [A]Ele é quem cuida [B6]de [B]mim.\n\nSe uma [E]porta se fecha aqui\nOutras [G#m7]portas se abre[A]m ali\nEu pre[E/G#]ciso apren[G#m]der mais de [C#m]Deus\nPorque [A]Ele é quem c[B]uida de [F#m7]mim [C#m]\nD[A]eus [A/B]cuida de [E]mim.\n\n[A/B]Deus cuida de [E]mim\nNa [A]sombra das sua[G#m7]s asas\nDeus cuida [C#m7]de mim\nEu [G#]amo a sua [C#m]casa\nE não [A]ando sozinho\nNão [E/G#]estou soz[B]inho,\nPois [A]sei: [F#m]Deus cuida de [B]mim.\n\nPois [F#m]sei: [A]Deus [B]cuida [E]de mim.\n\nSe na [E9]vida não tenho dire[B/Eb]ção\nE [C#m7]preciso tomar decis[C#m7/B]ão\n[A]Eu sei que existe [F#m]alguém que me ama\n[A]Ele quer me dar [B6]a m[B]ão.\nSe uma [E]porta se fecha aqui\nOutras [G#m7]portas se abre[A]m ali\nEu pr[E/G#]eciso aprender mais [C#m]de Deus\nPorque [A]Ele é que[F#m7]m cuida [C#m]de mim\n[A]Deus [A/B]cuida de [E]mim."
  },
  {
    "id": "pib_deus_de_milagres",
    "title": "Deus de Milagres",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 73",
    "chordsLyrics": "Intro: [C#m7(13)] [D9(13)] [C7M(9)]\n[D/F#] [D] [Am]\n\nQuem é [A]este que faz o mar [D]se acalmar\nE a tempe[Bm]stade obedece a Su[C#m]a voz\nQuem é [F#m7]este que anda sobre [F#m7/E]as águas\nE, por [Bm7]onde passa, tudo pode [E/G#]transformar\n\nQuem é [A]este\nQue todas as coisa[Bm7]s pode ver\nE o cor[D2]ação do homem pode [E]sondar\nQuem é [F#m7]este que [F#m7/E]cura as [C#m7]doen - [D]ças\nE o [Bm7]corpo e a alma pode rest[E]aurar\n\nO seu [Bm7]nome é Jesus, [C#m7]o Filho de Deus\nMor[D2]reu na cruz em meu [E]lugar\nMas a [D]morte venceu [A/C#]e ressuscitou\n[F#m7] [E/G#] [D/A] [Bm7] [Bm7/A] [E/G#]\nIgual ao meu Deus não há\n\n[coro]\n\n[D/E]O meu [A]Deus é um deus de [Asus]milagres\nNão há li[A]mites para [C#7]o Seu pod[F#m]er agir\n\nReal[D]iza o impo[E/D]ssível\nPara [C#m7]Ele nada é tão [F#sus]difícil [F#]\nE o [Bm7]maior [D/E]milagr[Fdim]e já op[F#m7]erou em [F#m7/E]mim\nE o [Bm7]maior milagr[D/E]e quer op[E]erar...\n\nEstrofe: [Bm7] [Bm7/A] [E/G#] [Em/G]\nCoro: [D/F#]Bm7 [E]Bm7/A E/G#\nFinal: [C13/9] [A]\n...Em ti\n\nQuem é [A]este que fecha a boc[Bm7]a dos leões\nE na fo[D2]rnalha ardente pode ca[E]minhar\nQuem é [F#m7]este que ressuscita [F#m7/E]os mortos\nE uma [Bm7]nova vida\nFaz o homem e[E/G#]xperimentar\n\nQuem é [A]este\nQue abre as porta[Bm7]s das prisões\nE em libe[D2]rdade faz seus servos ca[E]minhar\nQuem é [F#m7]este que [F#m7/E]diz: Venho se[C#m7]m dem[D]ora\nPra minha [Bm7]amada noiva bu[E]scar\n\n(Ponte)\n\nCANTA REFRÃO"
  },
  {
    "id": "pib_deus_de_promessas",
    "title": "Deus de Promessas",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "Bm",
    "rhythmLabel": "Cifra completa · p. 74",
    "chordsLyrics": "Intro: [D] [A/C#] [Bm7] [E]\n\n[Bm]Sei que os teu[E/G#]s olhos\nSempre [A9]atentos per[E/G#]manecem [D]em mim\n[Bm]E os teus [E/G#]ouvidos\nEstão se[A9]nsíveis pa[E/G#]ra ouvir [F#m7]meu clamor\nPosso [A/C#]até ch[Bm7]orar [E/G#]\nMas a al[A9]egri[E/G#]a vem de [F#m7]manhã\n[D]És Deus d[A/C#]e perto [Bm7]e não de [E]longe\n[D]Nunca m[A/C#]udaste, [Bm7]Tu és [G9]fiel[D/F#]! [E]\n\n[E/G#]Deus de [A/C#]aliança, [E/G#]Deus de pr[F#m7]omessas\n[E/G#]Deus que não [A/C#]é home[Bm7]m pra m[E]entir\n[E/G#]Tudo po[A9]de passa[E/G#]r, tudo [F#m7]pode mudar\nMas Tua [Bm7]palavra vai se cu[E]mprir\n\n[Bm]Sei que os teu[E/G#]s olhos...\n\nREFRÃO 2X\n\n[F#m7]Posso enfre[E]ntar o qu[D]e for,\nEu sei quem [E]luta [F#m7]por mim\nSeus plano[E]s não po[D]dem ser fru[E]strados\n[F#m7]Minha espe[E]rança [D]está\nNas mãos do [E]grande [F#m7]Eu sou\nMeus olhos [E]vão ver [G9]o impo[D/F#]ssíve[E]l\nacontecer...\n\n[E/G#]Deus de [A/C#]aliança, [E/G#]Deus de pr[F#m7]omessas\n[E/G#]Deus que não [A/C#]é home[Bm7]m pra m[E]entir\n[E/G#]Tudo po[A9]de passa[E/G#]r, tudo [F#m7]pode mudar\nMas Tua [Bm7]palavra vai se cu[E]mprir"
  },
  {
    "id": "pib_deus_do_impossivel",
    "title": "Deus do Impossível",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Bb",
    "rhythmLabel": "Cifra completa · p. 110",
    "chordsLyrics": "Quando [Bb]tudo diz que não\nSua voz me encor[F]aja a prosseguir\nQuando [Bb]tudo diz que não\nOu parece que o m[F]ar não vai se abrir\n\nSei que não [Gm]estou só\nE o que [Bb]dizes sobre mim\nNão pode [Dm]se frustrar\nVenha em [Gm]meu favor\nE [Bb]cumpra em mim, Teu que[C]rer\n\nO Deus do imposs[F]ível\nNão desistiu de [C]mim\nSua destra me sus[Gm]tenta\nE me [Bb]faz prevalec[C]er\n(Repete)\n\nO Deus do impos[Bb]sível\nO Deus do impos[Dm]sível"
  },
  {
    "id": "pib_deus_forte",
    "title": "Deus Forte",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 75",
    "chordsLyrics": "Intro: [C] [D] [A] [G] [F] [C] [D] [D] [C] [G] [A] [A] [G] [F] [C] [D]\n\nÓ [F]Deus, Tu és o meu Deus forte\nO G[C]rande El-Shaddai\n[Dm]Todo-pod[Am]eroso, Ad[Bb]onai\n\nTeu nome [F]é Marav[C]ilhoso\nConse[Dm]lheiro, Prínci[Bb]pe da Paz\nYes[F]huarama[C]shia, Deus [Bb]Emanuel\n\n[F]O Pastor de Israel, o [C]Guarda de Sião\n[Dm]A Brilhante [Am]Estrela da M[Bb]anhã\nJesus, Teu [F]nome é pre[C]cioso\nMeu Se[Dm]nhor e Crist[Bb]o\nO [F]nome sobre [C]todos pel[Bb]o qual existo\n\nJir[F]êh, o [C]Deus da minh[Dm]a provisã[Bb]o\nSha[F]lom, [C]o Senhor é [Dm]a minha paz\nSha[Gm]mar, Deus presen[Gm7]te sempre [C]está\nEl-[Gm]elion, [Bb]outro igual não [C]h[Bb]á [C]\n\n[F]Jeovah Rafa, [C]meu [Dm]Senhor,\nQue cura toda dor\n[Bb]Tsedeke[F/A]nu Y[Gm]aveh, minha ju[C]stiç[F]a é\nElohim, Elohim, Deu[Dm]s no controle [C]está.\nMeu [Bb]Deu[C/Bb]s tudo go[F]verna."
  },
  {
    "id": "pib_deus_supremo_es",
    "title": "Deus Supremo És",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 20",
    "chordsLyrics": "[G]Deus su[C]prem[D]o és,\n[C]Soberano em [G]glória.\n[C]És in[D]comp[G]aráv[C]el em [Am]Sua ma[D]jestade;\n[C]És in[D]comp[G]aráv[C]el em [Am]Sua for[D]mosura.\n\n[G]Não há [C]outr[Em]o deus [D]como Je[G]ová;\nNão há [C]outr[Em]o deus\n[D]Além do Sen[G]hor.\n\nNão [D]há no [C]céu,\nNão [D]há na [G]terra.\nNão [D]há no [C]mar,\n[D]Deus como Jeo[G]vá[D]. [C]"
  },
  {
    "id": "pib_deus_supremo_pai",
    "title": "Deus, Supremo Pai",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 20",
    "chordsLyrics": "[F]Deus, sup[C]remo Pa[Dm]i\nRe[C]cebe o meu louv[Bb]or,\n[F]Por miseri[C]córdia[Bb]. [C7]\n\n[F]Recebe a [C]minha adora[Dm]ção\nQue é fru[C]to de Tua [Bb]graça\n[Gm]E do Teu a[C]mor. [C7]\n\n[Bb]Recebe o [C]meu louvo[Dm]r!\n[Bb]Recebe o [C]meu louvo[Dm]r!\n[Bb]Recebe o [C]meu louvor,\nQue é fru[Am]to d[A]e Tua gr[Dm]aça,\nQue é fr[Gm]uto de Tua gr[C]aça em mim. [F]"
  },
  {
    "id": "pib_diante_de_ti",
    "title": "Diante de Ti",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 77",
    "chordsLyrics": "INTRO: [E] - [E4]\n\n[E]Vem [E4]senhor enc[E]her [E]est[E4]e lugar. Ve[E]m\nsenhor encher este lugar.\nCom [B]tua gl[A9]ória, c[E]om tua [B]glória, [A9]com tu[E]a\nglória, com tua glória.\n[E]Fal[E4]a-me eu qu[E]ero [E4]te ou[E]vir. [E4]Toca-m[E]e\neu quero te sentir.\nVem [B]e abraça-[A9]me, [E]vem e a[B]braça[A9]-me, [E]vem\ne abraça-me, vem e abraça-me.\n[B]Todo di[C#m]a é dia [A9]de adora[E]r ao senhor.\nEu [B]conto [C#m]os segundo[A9]s só [E4]para [E]ti\nencontrar.\nQuan[F#m]do est[E/G#]ou em [B]tua presença\nDa vonta[E]de [B]de pular, [C#m]da von[A9]tade de\ndançar,\nDa vontad[E]e [B]de gritar, da [C#m]vont[A9]ade de\ncorrer.\nDiante [E]de ti...\n\nDa vonta[B]de de pular, [C#m]da vontade de\ndançar,\nDa vontad[A9]e de gritar, da [E]vontade de\ncorrer,\nDa vontad[B]e de pular, [C#m]da vont[A9]ade de\ndançar.\n\nHe, ie... (E - E4)\n\nFala-me..."
  },
  {
    "id": "pib_dom_de_amar",
    "title": "Dom de Amar",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 78",
    "chordsLyrics": "Intro: [E] [D] / [C#m] [A] (2 vezes)\n\n[E]Quero te [E]ama[C#m]r,\nQuero a[B]mar sem dist[A]inção\nE preco[G#m]nceitos, sem [F#m]intrigas,\nEm per[B]feita comu[E]nhão.\n\nE vi[E]ver [B]o [C#m]amor, pois [B]só ele é [A]capaz\nDe esp[G#m]erar, e compre[F#m]ender\nE cob[B]rir imperfe[E]ições.\n\n[E]Quero an[E]da[C#m]r,\nLado a [B]lado, com [A]você\nE na a[G#m]ngústia, ver[F#m]dadeiramente,\n[B]Ser o seu ir[E]mão.\n\nE vi[E]ver o [B]pe[C#m]rdão\nQue vem de [B]Deus pra nos [A]unir\nEm um só [B]corpo no Se[E]nhor.\n\n[coro]\n\nQue me [E]uni a [C#m]você e no[B]s faz pe[A]rceber\nQue esse [G#m]amor vem [F#m]de Deus,\nQue nos [B]deu o dom de [E]amar.\n\nPara [E]comp[B]art[C#m]ilhar\nE estar [B]pronto a [A]ajudar\nObed[G#m]ecendo a [F#m]Deus\nQue no[B]s ensinou o amor.\n\nQuero andar...\n\n(Canta refrão)\n...nos [B]ensinou o am[A]or[E]. [A] [C#m] [B] [A]\n\n(Canta refrão - 2 vezes)\n\nFinal: [G#m] [F#m]\nQue nos [B]deu o dom de [E]a[A]ma[C#m]r. [B] [F#m]\nQue no[B]s ensinou o [E]amor."
  },
  {
    "id": "pib_ele_e_o_leao",
    "title": "Ele É o Leão",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "Em",
    "rhythmLabel": "Cifra completa · p. 21",
    "chordsLyrics": "[Em]|: Ele é o Leã[Em]o [D] [C]da tribo de [B]Judá.:|\nEle é o [Em]Leão da tribo de Judá\nJesus que[D]brou nossas cadeias\n\nE nos libertou\n[C]Ele é a roch[Am]a da nossa [B]vitória\n\nA noss[Em]a força em tempo de fraqueza\nUma [D]torre em tempo de guerra\n[C]Oh, Esp[B]erança de [Em]Israel"
  },
  {
    "id": "pib_entao_se_vera",
    "title": "Então se Verá",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 24",
    "chordsLyrics": "Então se [G]verá * o Filho [D]do homem\n\nVindo sobre as nuvens\nCom poder e [G]glóri[D]a.\n\n[G7]Porque as[C]sim\nComo um [Cm]relâmpago\nQue sai do [G]oriente\nE se mostra no [Em]ocidente;\nAssim há de [Am]ser\nA [D]vinda do Filho d[G]o homem[D]."
  },
  {
    "id": "pib_estou_seguindo_a_cristo",
    "title": "Estou Seguindo a Cristo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 24",
    "chordsLyrics": "Estou seguindo a [D]Cristo\nNo santo [Bm]caminho que vai par[Em]a o céu.\nPassei por outros c[A]aminhos,\nMas felicidade, eu não en[D]con[Am]trei.\n\nNão tenho [D7]mais sau[G]dades\nDos tristes ca[A]minhos por onde [F#m]passei.\n[B]Pois a feli[Em]cidade que eu al[A]mejava\nAgora, enco[D]ntre[Am]i.\n\nNão tenho [D7]mais sa[G]udades\nPorque neste [A]mundo só tem [F#m]ilus[B7]ão.\nFelicidade é [Em]Cristo e, hoje, El[A]e mora\nNo meu cora[D]ção[A].\n\nAntigamente eu [D]via\nUm mundo fl[Bm]orido e cheio [Em]de cor.\nMas era fanta[A]sia e eu logo via\nQue não tinha [D]valo[Am]r.\n\n(canta refrão)\n\nE, [Bm]hoje, Ele [Em]mora no [A]meu cor[D]ação."
  },
  {
    "id": "pib_estou_so",
    "title": "Estou Só",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 111",
    "chordsLyrics": "Intro: [E] [B/C#] [D#m] [E/G#] [D] [E/G#] [G#m]\n[E] [B/C#] [D#m] [E/G#] [D] [C7+] [D/B]\n\nEst[E]ou só, posso ouv[A]ir a Tua voz\nMeu [E]coração é Teu\nQuero [C#m]em Teus braços descans[B]ar [A]\nSou Teu [E]filho\nE é [A]bom estar contigo como um [E]filho\nQue [B]sente a presença do Pai ao seu [F#m]redor\n\n[E/G#] [A] [B]\n\n[E]Vou olhar em Teus [F#m]olhos\nVou jogar-me em Teus [C#m]braços\nComo cri[A]ança me [B]gira no ar\n[E]Este é o instante que eu es[F#m]pero\nEste é o momento que eu [C#m]mais quero\nA [A]hora de T[B]e encont[E]rar"
  },
  {
    "id": "pib_eu_quero_ser_uma_bencao",
    "title": "Eu Quero Ser uma Bênção",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 25",
    "chordsLyrics": "Não [A]quero viv[C#m]er, para mim mesmo.\nEu [D]quero s[E]ervir e o [A]am[F#m]ar irmão.\nCom[Bm]parti[E]lhar [C#m]e di[F#m]vidir\n[D]Tudo o qu[Bm]e tenho com [E]você.\n\nO [A]meu amor, m[C#m]eu coração,\nMeu [D]lar e [E]até [A]o [F#m]pão.\nO [Bm]amor é ma[E]ior [C#m]e, em [F#m]Jesus,\n[B]Eu e [B7]você somo[E]s u[E7]m.\n\nEu quero [D]ser uma [E]benção pr[A]a [A7]você,\nO ace[D]itando [E]assim co[F#m]mo é[F#].\nPois a vo[D]ntade d[E]e Deus,\nRev[C#m]elada em [F#m]Jesus,\n[B]É que [B7]sejamo[E]s um.\n\nEu quero [D]ser uma [E]benção pr[A]a [A7]você,\nEm compro[D]misso [E]e de[F#m]dicaçã[F#]o.\nO amor é [D]dom de [E]Deus,\nPra semp[C#m]re vou [F#m]dizer:\n\n[B]Em Je[B7]sus, [D]eu a[E]mo [A]você...\n[B]Em Je[B7]sus, [D]eu [E]amo [A]você."
  },
  {
    "id": "pib_eu_te_agradeco_deus",
    "title": "Eu Te Agradeço, Deus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 79",
    "chordsLyrics": "Intro: [F/A] [Bb] [F/A] [C/E] [Dm] [C/E] [F] [Bb]\n\n[F]Eu Te agradeço, D[C]eus\nPor se lembrar de [Dm]mim e pelo Teu fa[Bb]vor\nE o que me faz cresc[F]er\nEu vivo pela [C]fé, e não vacilo\n[Dm]Eu não paro, eu não desisto\n[Bb]Eu sou de Deus, eu sou de Cristo\n\nSolo: [F] [C] [Dm] [Bb] (2x)\n\n[F]Eu Te agradeço, D[C]eus\nPor se lembrar de [Dm]mim e pelo Teu fa[Bb]vor\nE o que me faz cresc[F]er\nEu vivo pela [C]fé, e não vacilo\n[Dm]Eu não paro, eu não desisto\n[Bb]Eu sou de Deus, eu sou de Cristo\n\n[F]Você mudou [C]a minha história\n[Dm]E fez o que ninguém [Bb]podia imaginar\n[F]Você acredit[C]ou e isso é tu[Dm]do\nSó vivo pra você\n[Bb]Não sou do mundo, não\n\n[coro]\n[F]A honra, [C]a glória[Dm], a força\n[Bb]O louvor a Deus\n\n[F]E o levan[C]tar das minhas [Dm]mãos\nÉ pra dizer [Bb]que Te pertenço, D[F]eus\n\n[F]Eu Te agradeço, D[C]eus\nQue no dese[Dm]rto\nNão me deixou mor[Bb]rer e nem desanimar\n[F]E como aquela m[C]ãe que não desiste\n[Dm]Você não se esque[Bb]ceu, Você insiste\n\n[F]Você mudou [C]a minha história...\n\n(Canta o coro)\n(Solo)\n\nVocê mudou...\n\nA honra, a glória...\n(Repete)"
  },
  {
    "id": "pib_exaltai",
    "title": "Exaltai",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Gm",
    "rhythmLabel": "Cifra completa · p. 26",
    "chordsLyrics": "[Gm]Entrarei em Tua pr[C9]esença\n[Gm]Com sacrifícios de [C9]louvor\n[Bbm7]Com canções eu Te [Eb]exaltarei\n[Bbm7]Bendito seja o Se[C7/4]nhor\n\n[Gm]Toda glória eu [C9]Te darei\n[Gm]Do pecado me [C9]livraste\n[Bbm7]Agora estou justi[Eb]ficado\n[Bbm7]Bendito seja o Se[C7/4]nhor\n\n[F]E - [Am]xal - [Dm7]tai\nEn[Gm7]grandecei Se[C7]u nome\n[F]E - [Am]xal - [Dm7]tai\n[Gm7]Ao Senhor lou[C7]vai\n[F]E [Am]xal ta[Dm7]i\nEn[Bbm7]grandecei Seu [Eb]nome\nA [Bbm7]Ele [Eb]sim lo[Gm]uvai\n\nA Ele [E7+]sim lo[Eb7]uvai,\nExa[G#7+]ltai"
  },
  {
    "id": "pib_exaltar_te_ei",
    "title": "Exaltar-Te-ei",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "Dm",
    "rhythmLabel": "Cifra completa · p. 27",
    "chordsLyrics": "|: Exaltar-t[Dm]e-ei,\nOh, Deus [Gm]meu [Dm]e Rei\n[Gm]E bend[Dm]irei o Teu [A]n[Dm]ome :|\n\n[D]Todos [Gm]os dias [C]Te be[Dm]ndirei\n[Gm]E louv[Dm]arei o Teu [A]no[Dm]me,\n[D]Para [Gm]sempre Te [C]be[Dm]ndirei\n[Gm]E louv[Dm]arei o Teu [A]no[Dm]me.\n\n[Dm]Levantai as portas às vossas\n\ncabeças. Levantai-vos,\nÓ portais etern[C]o[F]s. Para que entre\n\nO Rei, o Rei da glória.\n\nQuem é o Rei?\nQuem é o Rei da glóri[A]a?\n\n[Dm]O Senhor forte e poderoso Senhor,\nPoderoso nas batalh[C]as,\n[F]O Senhor dos exércitos.\nEle é o Rei, Ele é o Rei da gló[A]ria.\n\n[Dm]Lá, lá, lá, lá... He[C]i ! 3x\n[F]Lá, lá, lá, lá... ...[Dm]lá !"
  },
  {
    "id": "pib_faca_o_melhor",
    "title": "Faça o Melhor",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 80",
    "chordsLyrics": "Intro: [F] [G] [Em] [Am] [F] [G] [C] [C7]\n[F] [G] [Em] [Am] [F] [G] [C]\n\n[C]Can[C9]te, [G]Can[G9]te,\n[Am]Cante ao S[Am/G]enhor pra [F]sempr[G]e\n[C]Can[C9]te, [G]Can[G9]te,\n[Am]Cante ao Se[Am/G]nhor e [F]faça o seu melh[G]or\n\n[coro]\n[F]Faço o melh[G]or, [Em]faça o mel[Am]hor\n[F]Faço o melh[G]or pra D[C]eu[C7]s\n[F]Faço o melh[G]or, [Em]faça o mel[Am]hor\n[F]Faço o melh[G]or pra D[C]eu[C7]s\n\nApl[C]aud[C9]a, Apl[G]au[G9]da,\nAp[Am]lauda ao Se[Am/G]nhor pra [F]semp[G]re\nApl[C]aud[C9]a, Apl[G]au[G9]da,\nApl[Am]auda ao Se[Am/G]nhor e fa[F]ça o seu melh[G]or\n\n(Canta o coro)\n\n[C]Pul[C9]e, [G]Pule[G9],\n[Am]Pule ao Se[Am/G]nhor pra s[F]emp[G]re\n[C]Pul[C9]e, [G]Pule[G9],\n[Am]Pule ao Se[Am/G]nhor e [F]faça o seu melh[G]or\n\n(Canta o coro)\n\n(Solo)\n[C] [G] [Am] [F] [F/G]\n[C] [G] [Am] [F] [G]\n\nTe [C]am[C9]o, Te [G]a[G9]mo,\nTe [Am]amo, meu [Am/G]Senhor, pra [F]semp[G]re\n(Repete)\n\nTe [C]am[C9]o, Te [G]a[G9]mo,\nTe [Am]amo e por [Am/G]isso Te [F]dou o meu melh[G]or\n\n(Repete o coro)"
  },
  {
    "id": "pib_faz_chover",
    "title": "Faz Chover",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Am",
    "rhythmLabel": "Cifra completa · p. 71",
    "chordsLyrics": "Intro: [Am] [F7M] [C9] [G4] [G]\n\nEu [Am7]vejo uma pequena nuvem\nDo ta[F7+(9)]manho da mão de um homem\nMas [C9]este é o sinal\nQue a Tua [Gsus2]chuva vai de[G]scer.\n\n[Am]Faz [Em/A]chover, [Am7] [Am]faz [Em/G]chover. [F2] [C/F]\n[C9]Abre as comportas [Gsus2]do céu.\n\nSe [Am7]pedirmos Jesus [F7+(9)]virá.\nComo [C9]chuva des[Gsus2]cerá.\nSe [Am7]pedirmos Jesus [F7+(9)]virá.\nEntão [C2]clame, ent[Gsus]ão grite,\nEntão [G]chame por Ele."
  },
  {
    "id": "pib_faz_um_milagre_em_mim",
    "title": "Faz um Milagre em Mim",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 111",
    "chordsLyrics": "Intro: [C] [Gadd9] [B] [Em] (2x)\n\n[G]Como Za[D/F#]queu, eu quero su[Em]bir\nO mais [C]alto que eu pu[G/B]der\nSó pra Te [D/F#]ver, olhar para [Em]Ti\nE cha[C/E]mar sua atenção para [G/B]mim\nEu preciso de [C]Ti, Senho[G/B]r\nEu preciso de [C]Ti, ó Pai\n[G/B]Sou pequeno dem[Am]ais, me [Am/G]dá a Tua p[F]az\nLargo [C/E]tudo pra te se[D/F#]guir [G]\n\n[G]Entra na minha [D/F#]casa\nEntra na minha [Em]vida\nMexe com minha estr[C]utura\nSara [C/E]todas as fe[G/B]ridas\nMe ensina a ter santi[D/F#]dade\nQuero amar somente a [Em]Ti\nPorque o Senhor é o meu Bem Mai[C]or\n[C/D]Faz um milagre em [G]mim [D/F#] [Em] [C]"
  },
  {
    "id": "pib_fico_feliz",
    "title": "Fico Feliz",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 28",
    "chordsLyrics": "[C]Fico feliz e[F]m vir em tua casa\nErg[C]uer minha voz e [G]cantar. (aleluia)\n[C]Fico feliz, [F]em vir em Tua casa\nErg[C]uer minhas [G]mãos e [C]ad[G]orar.\n\nBen[C]dito é o nome do Se[F]nhor\nBen[C]dito é o nome do Se[G]nhor\nBen[C]dito é o nome do Se[F]nhor...\nPra [G]sem[C]pre."
  },
  {
    "id": "pib_flui_em_mim",
    "title": "Flui em Mim",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 29",
    "chordsLyrics": "[C]Flui em mim, [Em]Senhor, a Tu[Am]a graça.\n[F]Flui em mim, [Dm]Senhor, o Te[G]u amor;\n[C]Flui em mim, [Em]Senhor, a Tu[Am]a vida.\n[F]Flui em mim, S[G]enhor, o Teu [C]perdão.\n\n[C7]\n[F]Para Te ad[C]orar\nE [F]decl[G]arar Teu [C]amor[C7].\n[F]Para Te cor[C]oar me[Am]u Rei,\nSe[Dm]nhor da [G]minha [C]vida."
  },
  {
    "id": "pib_foi_na_cruz",
    "title": "Foi na Cruz",
    "artist": "Letra: Hino 396 do CC · Música: Paul D. Creiglow · Livro de Corinhos PIB",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 30",
    "chordsLyrics": "[C]Oh, tã[Dm]o cego eu [C]andei,\nE pe[Dm]rdido va[C]guei\nLonge[Dm], longe [F]do meu sal[G]vador;\n[C]Mas, d[Dm]a glória de[C]sceu\nE seu [Dm]sangue [C]verteu\nPra s[Dm]alvar um tã[F]o pobre pe[G]cador.\n\n[coro]\nFoi na [F]cruz, onde [C]um dia eu vi\nMeu [Em]pecado ca[C7]stigado em [F]Jesus;\nFoi [Dm]ali, pel[G]a fé, que me[Dm]us olho[G]s abri,\nE eu [Dm]agora me [F]alegro em Su[G]a luz.\n\nFoi na [C]cruz (foi na [F]cruz)\nFoi na [C]cruz (foi na [F]cruz)\n...[Dm]Foi [G]na [C]cruz.\n\n[C]Oh, que [Dm]grande praz[C]er,\nInun[Dm]dou o meu [C]ser,\nConhe[Dm]cendo esse [F]tão grande a[G]mor;\n[C]Que le[Dm]vou meu Jes[C]us\nA so[Dm]frer lá na cr[C]uz\nPra sa[Dm]lvar um tão [F]pobre pecad[G]or!\n\n(Refrão)"
  },
  {
    "id": "pib_geracao_de_adoradores",
    "title": "Geração de Adoradores",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F#m",
    "rhythmLabel": "Cifra completa · p. 29",
    "chordsLyrics": "Intro: [A] [F#m] [D] [E] / [A] [F#m] [D] [E]\n\n[F#m]Que não passe de n[F#m/E]ós\nO Teu Es[D]pírito.\nQue tudo o que [Bm]foi dito a [Bm/A]nós\nVenha se cum[E]prir.\nQue não seja [Bm]preciso que se [E]levante\nOutra gera[A]ção [G#m]e vá [F#m]avante,\nVenha sobr[Bm]e nós\nE rea[E]lize o Teu [F#m]querer.\n\n[F#]\nGeração de ado[Bm]radores [Bm/A]queremos [E]ser\nSacerdócio [A]santo pra [G#m]Te ofe[F#m]recer\nO perfeito [Bm]louvo[Bm/A]r e em nossa[E]s vidas\nFluir o Teu qu[A]erer."
  },
  {
    "id": "pib_geracao_que_danca",
    "title": "Geração que Dança",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 81",
    "chordsLyrics": "Intro: [D] / [D] / [Bm] / [Bm]\n\nA [D]Tua graça nos faz dançar\n[D/B]Com toda força celebrar\n[G]Dançaremos [D]gratos por Teu amor\n\nA [D]Tua glória nos faz cantar\n[D/B]Por toda a terra Te exaltar\n[G]Cantaremos [D]glórias a Ti, Senhor\n\nÉ o [Em]transbordar\nPor [D/F#]nos perdoar\nPor [G]Te conhecer\nNã[Asus]o podemos [A7]nos calar\n\nE [D]seremos a geração que dança\nPor [Em]causa da Tua mise[G]ricórdia, ó Deus\nTua miseric[D]órd[Dsus]ia, ó [D]Deus\n\nE [D]seremos a geração que canta\n[Em]E que celebra a Tua [G]glória, ó Deus\nA Tua glo[D]ria, ó Deus"
  },
  {
    "id": "pib_gloria_pra_sempre",
    "title": "Glória pra Sempre",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 31",
    "chordsLyrics": "[E]Glória pr[C#m]a sempre\nAo Co[F#m]rdeiro de [B7]Deus\nA Je[E]sus, o [C#m]Senhor, ao [F#m]Leão de [B7]Judá\nÀ R[E]aiz de [C#m]Davi,\nQue ve[A]nceu e [B]o livro [E]abr[A]ir[E]á\n\nOs [E]céus, [A]a ter[B]ra e [E]o mar\nE [E]tudo [C#m]que nele[B]s há,\nO [E]ado[E7]rarão [A]e [G#m]confes[F#m]sarão\nQue [E]Jesus Cris[B]to é o [E]Senhor.\n\nEle é o [B7]Senhor, Ele é o [E]Sen[A]ho[E]r\nRess[E]urreto dentre [C#m]os mortos,\nEle é o [B7]Senhor\n\nTodo [E]joelho se d[E7]obrará,\nToda [A]língua [G#m]confes[F#m]sará\nQue [E]Jesus Cris[B]to é o [E]Senhor."
  },
  {
    "id": "pib_gracas_te_damos",
    "title": "Graças Te Damos",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 32",
    "chordsLyrics": "[G]Graças Te [D]damos , Senhor [C]Deus, [D]\nTodo poder[G]oso, que [Bm]era, [Em]que [C]é. [D](bis)\n\n[C]Pois tomaste o teu grande pod[D]er\n(mulheres repetem)\n[C]E desceste [Am]pra rein[D]ar.\n\n[G]Reino do [Em]mundo\nSe torn[C]ou o do Sen[D]hor,\n[G]E do seu [Em]Cristo, e [C]Ele reina[D]rá,\n\nPelos [G]séculos dos [Bm]séculos,\n[C]Ele é o Sen[D]hor. Pelos [G]séculos\ndos [Bm]séculos, [C]Ele reinar[D]á."
  },
  {
    "id": "pib_grande_e_o_senhor_digno_de_louvor",
    "title": "Grande É o Senhor (Digno de Louvor)",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 81",
    "chordsLyrics": "Intro: [Em] [C] [G] [D] ) 2X\n\nG[G]rande é o Sen[C]hor[G], digno de [C]Louvor\n[Em]Venha o Teu re[C]ino sob[D]re [G]nós\n\nGrande é a [Em]Tua mise[C]ricórdia\nGrande é o [G]Teu amor p[C]or mim\n[Em]Leva-me nov[C]amente à sala [D]do trono\n\nContigo eu [Em]danç[C]arei, a Ti [G]eu ca[D]ntarei\n[Em]Beijarei Teus [C]pés meu [D]amado\n\n(Intro)\n(Repete do início)\n\nFinal:\n[Em] [A] [Em] [A]"
  },
  {
    "id": "pib_ha_instantes",
    "title": "Há Instantes",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 31",
    "chordsLyrics": "[C]Há instantes na vida, que a gente\nse esquece que Deu[G]s existe.\n\nE nem sequer uma prece consegue\nfazer, por estar semp[C]re triste.\n\nSe pra você, tudo em volta parece\nSem [C7]graça e sem muito [F]valor...\n\n|: [F]Falta em você uma [C]coisa\nQue é muito imp[G]ortante,\nE se chama [C]amor. [C7]:|\n\nSó o [C]amor que [G]resiste.\nSem o amor tudo [C]é triste.\nTudo em [C7]volta é sem [F]valor.\n(refrão)"
  },
  {
    "id": "pib_ha_poder_neste_nome",
    "title": "Há Poder neste Nome",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 82",
    "chordsLyrics": "Vo[E9]cê não precisa [A]saber com[E9]o orar\nVo[E9]cê só precisa [A]saber como [E9]chamar\nEste nome de [B9]Je-[F#m7]sus, [A9]Je-[E9]sus.\n\nBra[E9]dando em fervor\nOu sussu[A]rrando em [E9]temor\nEm [E9]meio à multidões\nOu à [A]sós com o S[E9]enhor,\nDiga: [B9]Je-[F#m7]sus, [A9]Je-s[E9]us. [A9] [E9]\n\nJe[A9]sus, como eu amo este nome\nJe[E9]sus, Ele é [C#m7]o mesmo a cada dia\nJe[B9]sus, é o [F#m7]amado [B9]da min[E9]h’alm[A]a[E9].\n\nJe[A9]sus, há poder neste nome\nJe[E9]sus, a min[C#m7]ha vida transformou\nJe[B9]sus, meu sal[F#m7]vador [B9]e meu [E9]Senhor."
  },
  {
    "id": "pib_ha_um_futuro",
    "title": "Há um Futuro",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 83",
    "chordsLyrics": "[E]O que Deus [B/E]pensa sobre mim\n[A/E]São pensa[B/E]mentos de paz\n[E]Eu sei que [B/E]Tua vontade\n[A/E]É o que [B/E]eu mais quero\n[C#m7]Há [B9]um fu[A9]turo\nEu sei que [C#m7]há [B9]um fu[A9]turo\n\n[E]Tua von[B/E]tade é [A/E]perfeita e [B/E]agradável\n[E]Eu sei que [B/E]os Teus planos\n[A/E]Jamais ser[B/E]ão frustrados\n\n[C#m7]Há [B9]um fu[A9]turo\nEu sei que [C#m7]há [B9]um fu[A9]turo\n\n[coro]\n[E]Se eu ab[B9]rir meu cora[C#m7]ção\nE bus[A9]car ao meu Senh[E]or\nFico tranq[B9]üilo, pois eu [F#m7]sei\nQue o céu se [A9]abre ao meu fav[E]or\n(Repete)\n\nTua vontade é...\n\n(Repete o coro)"
  },
  {
    "id": "pib_ha_uma_uncao",
    "title": "Há uma Unção",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 82",
    "chordsLyrics": "[G]Há uma un[C]çã[D]o, [D#º]já posso [Em]sentir\nVerdadeira[C]me[D]nte Deus está [G]aqui\n\nEu prefiro e[C]star na Tu[D]a casa ó [Em]Senhor\nOnde flui [Bm]um rio de [C]amor\nOnde flui a [D]benção do S[G]enhor\nEu prefiro [C]estar\nNo meio [D]da co[D#º]ngreg[Em]ação\nE no meio [Bm]desta comu[C]nhão\nServindo ao meu [D]Deus\nE aos meus [Em]irmãos\nAh!! [Bm]Ah!! Ah[C]!! Ah!!\nComo é bom [D]viver [D#º]em un[Em]ião\nAh!! [Bm]Ah!! Ah[C]!! Ah!!\nComo és pre[D]cioso, meu [G]irmão"
  },
  {
    "id": "pib_hoje_e_tempo_de_louvar_a_deus",
    "title": "Hoje É Tempo de Louvar a Deus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 33",
    "chordsLyrics": "[D]Hoje é tempo [G]de louvar [D]a De[G]us\nEm [D]nós agora [G]habita o seu [A]Esp[A7]írito.\n\nEn[G]tão é [A]só ca[D]ntar e [G]a Cri[A]sto [D]exaltar\nE sua [G]glória en[Em]cherá esse [A]lu[A7]gar\n\nVem lou[D]var! (Sim[G], vem lo[A]uv[A7]ar!) 3x\nVem lou[D]var!\n\nNo [D]meio dos lo[G]uvores Deu[D]s h[G]abita\nE é [D]Seu prazer cu[G]mprir o que [A]nos diz."
  },
  {
    "id": "pib_homem_de_guerra",
    "title": "Homem de Guerra",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "celebracao",
    "keySignature": "Em",
    "rhythmLabel": "Cifra completa · p. 35",
    "chordsLyrics": "[Em]Homem de gue[D]rra é Jeov[Em]á. [C] [D]\nSeu [Em]nome é [D]temido [Em]na ter[C]r[D]a.\nA [Em]todos os [D]seus [B]inimigos [Em]venceu.\nDeus [C]grande [D]benigno em [Em]louvores.\n\n[Am]Quem é como o Se[Em]nhor,\nEntre os [D]deuses [B]sobre [Em]a terra?\nQue me [Am]livra do [Em]mal,\nQue m[Am]e dá p[Em]oder [D]para guer[B]rear."
  },
  {
    "id": "pib_jesus_em_tua_presenca",
    "title": "Jesus, em Tua Presença",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 34",
    "chordsLyrics": "Je[D]sus, em tua pr[G]esença\nReu[A]nimo-nos [D]aqui\nContem[D]plamos tu[G]a face\nE ren[A]demo-nos [D]a Ti.\n\nPois um [Bm]dia tu[F#m]a morte\nTrouxe [G]vida [A]a todo[D]s nós,\nE nos [D]deu completo [G]acesso\nAo [A]coração do [D]Pai.\n\nE o [Bm]véu que se[F#m]parava\nJá [G]não s[A]epara [Bm]mais,\nA [Bm]luz que, outror[F#m]a, apagada,\nA[G]gora brilha e [A]cada dia bril[Bm]ha m[B]ais.\n\n[G]Só pra T[A]e ad[D]ora[C#m]r. [Bm]\nE fa[G]zer Teu [A]nom[Bm]e grande.\n[G]E Te [A]dar o lou[D]vor [Bm]que é [E]devido...\nEs[D]tamos [A]nós [D]aqui."
  },
  {
    "id": "pib_leva_me_alem",
    "title": "Leva-me Além",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 84",
    "chordsLyrics": "Intro: [D9] [A/C#] [Bm7] [G] [A9]\n[D9] [A/C#] [G] [G/B] [A/C#]\n\nRen[D9]der a ti ado[A/C#]ração\nE [Bm7]derramar meu [G]se[D/F#]r\nÉ [Em7]o que meu c[A9]oração\nDe[G]seja [Em7]toda ma[A9]nh[G/B]ã [A/C#]\n\nTe [D9]imaginar é [A/C#]me inspirar\nPra [G]te dizer: Estou a[A/C#]paixonado\nCada [F#m]vez mais [Bm7]por ti\nSenhor, [Em7]Tu és inco[D/F#]mparável\nTeu [G]nome é mar[G/A]avilho[A9]so\n\n[coro]\n[G/B] [A/C#]\nLeva-me [D9]alé[A/D]m, [D9] [A/D]\n[D/F#]Leva-me [G]al[D/F#]ém [G]\n[D/F#]A um n[Em7]ível mais pr[D/F#]ofundo\nDe [G]intimidade contig[A9]o Ó! [G/B]Sen[A/C#]hor\n\n[G/B] [A/C#]\nLeva-me [D9]alé[A/D]m, [D9] [A/D]\n[D/F#]Leva-me [G]al[D/F#]ém [G]\n\n[D/F#]Que a minh[Em7]a vida flu[D/F#]a mais\nDa Tua U[G]nção\nM[A9]ais do Teu [D9]Pode[D4]r [D9] [D4]"
  },
  {
    "id": "pib_louve_te",
    "title": "Louve-Te",
    "artist": "Paul D. Creiglow · Livro de Corinhos PIB",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "Eb",
    "rhythmLabel": "Cifra completa · p. 10",
    "chordsLyrics": "[Eb]Louve-Te, Oh Deus, o [Ab]Teu povo.\n[Eb]Alegrem-se e cantem as [Bb]nações.\n\n[Eb]Louvem-Te, Oh Deus,\nOs povo[Cm]s todo[Fm]s. Louvem-Te\nde [Bb]todos os seus c[Eb]orações.\n\n[Db]Eu te louvarei, Oh meu [Eb]Criador.\nEm [Cm]Ti me alegrarei\nE [Fm]cantarei louvores ao [Bb]Senhor.\n\n[Eb]O Senhor se agrada do [Ab]seu Filho.\n[Bb]Eu te amo[Ab], ó meu Salv[Eb]ador."
  },
  {
    "id": "pib_maior_e_jesus",
    "title": "Maior É Jesus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 34",
    "chordsLyrics": "[D]Tudo o que Jesus conq[A]uistou na cruz,\nÉ [G]direito nosso, [A]é nossa herança.\n[D]Todas as bênçãos [A]que deu pra nós\nTom[G]amos posse, é [A]nossa herança.\n\n[Bm]Toda vida, todo [F#m]poder,\n[G]Tudo o que De[Em]us tem pa[A]ra [F#]dar.\n[Bm]Abrimos nossas vidas [F#m]pra receber,\nE [G]nada [Em]mais nos [A]resi[A7]stirá.\n\nMa[D]ior é o que está e[F#m]m nós,\nDo [G]que o que [Em]está no [A]mun[A7]do.\nBem ma[D]ior é o que está [F#m]em nós,\nDo [G]que o que [Em]está no [A]mundo."
  },
  {
    "id": "pib_mandamento_de_amor",
    "title": "Mandamento de Amor",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "comunhao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 35",
    "chordsLyrics": "Oh, quão [F]bom e agra[Bb]dável\n[C]É viverem [Bb]juntos os irmão[C]s.\nAli [F]Deus dete[Bb]rmina\nSua [C]benção, [Bb]Sua un[C]ção. [F]\n\nJesus nos [C]deu\nUm manda[Bb]mento de amor[F]:\nDe [C]amarmos uns aos [Bb]outros,\nNo Se[F]nhor.\nAssim co[Dm]mo Ele am[Am]ou,\nO [Bb]mundo nos ver[F]á,\nE sab[Bb]erá que [C]somos povo [F]do Senhor.\n\nMeu irmã[F]o, minha irmã, somo[Bb]s um.\nResta[F]urados pe[Dm]la graça e[C]m amor.\nComo o or[Dm]valho de Hermo[Am]m,\nNos [Bb]montes em [F]Sião,\nSobre [Bb]ti [C]está a bençã[F]o do Senhor.\n\nSobre [Bb]ti [C]está a bençã[F]o do Senhor. (Final)"
  },
  {
    "id": "pib_marca_da_promessa",
    "title": "Marca da Promessa",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Em",
    "rhythmLabel": "Cifra completa · p. 112",
    "chordsLyrics": "Intro: [Em9] [C9] [G9] [D/F#]\n\n[Em7]Se tentam destruir-me\n[C9]Zombando da minha fé\nE [G9]até tramam contra [D/F#]mim\n[Em7]Querem entulhar meus poços\n[C9]Querem frustrar meus sonhos\n[G9]E me fazer desis[D/F#]tir\n\nMas quem vai apa[Em7]gar\nO selo que há em [Am7]mim,\nA marca da prom[G9]essa que Ele me [D/F#]fez?\nE quem vai me impe[Em7]dir\nSe decidido es[Am7]tou?\nPois quem me prome[G]teu\nÉ fiel pra cump[D9]rir\n\n[coro]\n[G]O meu [D/F#]Deus nunca falha[Em7]rá\nEu sei que [C9]chegará minha [G]vez\nMinha [D/F#]sorte Ele muda[Em7]rá\nDiante dos meus [C9]olhos\n\nSe tentam destruir-me...\n\n(Canta o coro)\n\n[Em7]Eu tenho a marca da prom[C9]essa\n[G]Eu tenho a marca da prom[D/F#]essa\nQue Ele me fez\n(Repete)\n\nMas quem vai apagar...\n\n(Repete o coro)"
  },
  {
    "id": "pib_marca_de_cristo",
    "title": "Marca de Cristo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 85",
    "chordsLyrics": "Nenhum só [C]plan[D]o teu, [G]Senhor\nDeix[C]ará de [D]se c[Em]umprir\nO que tua p[C]alavra [D]diz\nA re[Bm]speito de [Em]mim ja[A]mais ir[D]á cair\n\nToda a [C]cria[D]ção [G]espera\nVer tua [C]glória em [D]nós [Em]brilhar\nNisto eu e[C]mpenho [D]a mi[Bm]nha [Em]vida\n[Am]Nenhuma [Bm]pedra [C]vai\nClamar em [D]meu [G]luga[C]r [D]\n\n[C]Eu te[D]nho a [G]marca d[C]e Cristo [D]em mim\n[C]Em m[D]eu cor[G]ação est[C]á escrit[D]o Seu nome\nSe[Bm]guir os Seus [Em]passos é [A]desejo [D]meu\nE [C]correspo[G]nder ao ch[C]amado [D]de Deus\n\n[C]Eu te[D]nho a [G]marca d[C]e Cristo [D]em mim\n[C]Pross[D]igo ve[G]ncendo com[C]o Ele [D]venceu\nPe[Bm]rsigo o d[Em]estino [A]escrito pr[D]a mim\nDe he[C]rdar o Se[G]u reino\nAn[C]dando em [G]vitória\nE [C]correspo[G]ndendo ao [C]chama[D]do [A]de Deus\n\nToda a [C]cria[D]ção es[G]pera...\n\n(Canta o coro)\n\nNa [Eb]minha fraqueza, [Bb]me fortaleci\nNa [F]tua presença, Se[C]nhor\nNa [Eb]tua palavra [F]encontro poder\nPra [C]ser mais do que ven[D]cedor\n\n(Repete o coro)\n\n(Final)\n\nDe he[C]rdar o Se[G]u reino\nAn[C]dando em [G]vitória\nE [C]correspo[G]ndendo ao [C]chama[D]do [A]de Deus"
  },
  {
    "id": "pib_me_leva",
    "title": "Me Leva",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 86",
    "chordsLyrics": "Intro: [C] [G] [Am] [D] [G]\n\nMeu [G9]Jesus, me leva pra perto de ti\nMe [G]leva onde eu possa ouvir\nA tua voz\nPois quando eu es[C9]cutar\nDe todo coração, obede[G]cerei\n\n[G]Cura meu coração,\nFaz de [G4]mim tua [G]vontade\nPois [G]só, na tua vontade\nEu posso me comp[C9]letar\nEu posso me com[G9]pletar\n\nMe leva onde eu possa [C9]ouvir tua voz\nMe leva onde eu possa [G/B]ouvir tua voz\nMe leva onde eu possa [Am]ouvir tua voz\nAos teus [G9]pés\nMe leva onde eu possa [C9]ouvir tua voz\nMe leva onde eu possa [G/B]ouvir tua voz\nMe leva onde eu possa [Am]ouvir tua [D]voz\nAos teus [G9]pés."
  },
  {
    "id": "pib_meu_bom_pastor",
    "title": "Meu Bom Pastor",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 36",
    "chordsLyrics": "Meu [G]Bom Pastor é Cristo.\nCom [D7]Ele eu and[G]arei.\nCon[G]duz-me às calmas águas.\nCom [D7]Ele eu and[G]arei.\n\n|: [G]Sempre, sempre,\nCom [D7]Ele eu anda[G]rei :|"
  },
  {
    "id": "pib_meu_melhor",
    "title": "Meu Melhor",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 87",
    "chordsLyrics": "Intro: [C] [F] [Am] [G] (4x)\n\nMeu me[C]lhor [Em7]a Ti, [F]eu [G]darei\nPois [C]dono [Em7]de nada [F]sou\n[F]Não im[F/G]porta [Em7]o ama[F]nhã\nSe o [Dm7]futuro [Dm7/C]é somente [G]Te[F/G]u\n\nMinha [C]moti[Em7]vaçã[F]o é [G]saber\nQue [C]nada [Em7]me fal[F]tará\n[F]Pois eu [F/G]sei q[Em7]ue o meu [F]Deus\nEm [Dm7]tudo me [F]sup[G]rir[F/G]á\n\nO meu coraç[C]ão se enche [F]de gra[G]tidão\nPela [C]Tua [F]fide[G]lidade\nPor s[F#º]aber\nQue as [Fm6]janelas [Em7]dos céus es[Am7]tão abertas\nPara [Dm7]que em minha vida\nVenha a [Em7]maior pro[F]visã[F/G]o\nO gafan[C]hoto nã[F]o [G]tocará\nEm nenhuma p[C]orção\nDo que o Se[F]nhor pre[G]parou\nPara [F/G]ser a minha [C]herança [F]ah [G]ah ah\n\nSOLO\n\nRepete do início\n\nREFRÃO 1X\n\nSobre a [Eb]minha cabeça ex[Gm]istem [F]bênçãos\nMuito [Cm]mais além do que eu possa\n[Gm]Imagi[F]nar\nMas esto[Dm7]u certo que [Em7]os meus celeiros\n[Ab]Serão farto[C/G]s do [F/G]melhor\nDos [C]frutos dest[F]a ter[G]ra\n\nREPETE REFRÃO"
  },
  {
    "id": "pib_meu_universo",
    "title": "Meu Universo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 113",
    "chordsLyrics": "Intro: [G] [C°(b13)] [G] [C°(b13)] [Am] [D]\n\nQue sejas meu Univ[G]erso\nNão quero [C°(b13)]dar-Te só um pouco\nDo meu [G]tempo\nNão quero d[C°(b13)]ar-Te um dia [G/B]apenas\nDa se[Am]mana [D]\n\nQue sejas meu Univ[G]erso\nNão quero [C°(b13)]dar-Te as palavras como [G]gotas\nQuero que [C°(b13)]saia um dilúvio de [G/B]bênçãos\nDa minha [Am]boca [D]\n\nQue sejas meu Univ[G]erso\nQue sejas [C°(b13)]tudo o que sinto e o que [G]penso\nQue de manh[C°(b13)]ã sejas o pri[G/B]meiro\nPensa[Am]mento\nE [Am/G]a luz em minha jan[D]ela [C] [D]\n\nQue sejas meu Univ[G]erso\nQue enchas [C°(b13)]cada um dos meus\nPensam[G]entos\nQue a Tua pre[C°(b13)]sença e o Teu po[G/B]der\nSejam ali[Am]mento\nJes[Am/G]us, este é o [D]meu des[C]ejo [D]\n\nQue sejas meu Univ[G]erso\nNão quero [C°(b13)]dar-Te só uma parte\nDos meus [G]anos\nTe quero [C°(b13)]dono do meu [G/B]tempo\nE dos [Am]meus planos [D]\nQue sejas meu Univ[G]erso\nNão quero [C°(b13)]a minha vontade\nQuero [G]agradar-Te\nE cada [C°(b13)]sonho que há em [G/B]mim [Am]\nQuero entreg[D]ar-te [C]\n\n(Canta o coro)"
  },
  {
    "id": "pib_milagre",
    "title": "Milagre",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Dm",
    "rhythmLabel": "Cifra completa · p. 88",
    "chordsLyrics": "Intro: [Am7] [G/B] [C9] [C/E] [F] [Am7] [G/B] [F]\n[Dm7]\n\nPosso [Am9]crer que em minha [Am9/G]vida\nO milagre [F/C]vai aconte[C9]cer\nPosso [Am9]ver as pro[Am9/G]messas\nSendo libe[F/C]radas sobre [C9/E]mim\nSendo libe[Dm7]radas sobre [G4]mim [G]\n(Repete)\n\nHoje o meu mil[F]agre [G]vai che[Am7]gar\n[C9/E]Eu vou crer, não [F]vou [G]duvi[Am7]dar\nO [C/E]preço que foi pa[F]go [G]ali na [Am7]cruz\nMe [G/B]dá vi[F/A]tória nesta [G4]hora [G]\n\nSolo: [F] [G4] [F/A] [G/B] [Dm7]\n[C/E] [F] [G] [Am7] [G/B]\n\nTua [Am7]morte, tua [Am7/G]cruz, teu sangue\nDerram[F]ado no cal[C9]vário\nEstá se[Am7]lado, foi consu[Am7/G]mado\nVivo, hoje [F]livre do pe[C9/E]cado\nVivo as prom[Dm7]essas dos mi[G4]lagr[G]es\n(Repete)\n\nHoje o meu mil[F]agre [G]vai che[Am7]gar\n[C9/E]Eu vou crer, não [F]vou [G]duvi[Am7]dar\nO [C/E]preço que foi pa[F]go [G]ali na [Am7]cruz\nMe [G/B]dá vi[F/A]tória nesta [G/B]hora\nMe dá vi[F/C]tória nesta [Gsus]hora\n[Bb9] [Gsus] [Bb9] [Gsus]\n\n[Am7]Hoje [G/B]o [C9]me_[Dm7]____[C/E]_u mila[F]gre va[G]i che[Am7]gar\n[C9/E]Eu vou crer, não [F]vou [G]duvi[Am7]dar\nO [C/E]preço que foi pa[F]go [G]ali na [Am7]cruz\nMe [G/B]dá vi[F/A]tória nesta [G/B]hora\n(Repete)\n\nMe dá vi[F/C]tória nesta [Gsus]hora\nMe dá vi[Am7]tória nesta [G/B]hora\nMe dá vi[F/C]tória nesta [Gsus]hora\nMe dá vi[F/A]tória nesta [G/B]hora\nMe dá vi[F/C]tória nesta [Gsus]hora\nMe dá vi[Am7]tória nesta [G/B]hora\nMe dá v[Bb9]itória [Eb9] [C9]"
  },
  {
    "id": "pib_minha_esperanca",
    "title": "Minha Esperança",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Bb",
    "rhythmLabel": "Cifra completa · p. 89",
    "chordsLyrics": "INTRO: [Bb9] [Bb7/9] [Eb/Bb]\n\nMinha Espe[Bb9]rança está no Senh[F]or\nDesde [Bb9]agora e para [Eb9]sempre\nMinha Espe[Bb9/D]rança está no Senh[F]or\nSó no Sen[Bb9]hor [Bb9] [Bb9/7] [Eb7+]\n\nEu me en[Bb9]trego na pre[Bb9/4]sença do Sen[Bb9]hor\nO que co[Gm]nhece o co[Gm/F]meço e o [Eb7+]fim\nO venda[Cm7]val diante dEle se acalm[F]ou\nEle mor[Eb7+]reu por nós\nPor voc[Bb/D]ê e por [F]mim\n\nMinha Espe[C9]rança está no Senh[G]or\nDesde [C/E]agora e para [F7+]sempre\nMinha Espe[C/E]rança está no Senh[G]or\nSó no Sen[C]hor [C4] [C]\n\nSua mi[Bb9]sericórdia [Bb4/9]vem no amanhe[Bb9]cer\n[Gm] [Gm/F]\n[Eb7+]Para encontrar aquele que se arrependeu\nTraz o perd[Cm7]ão, liberta o coraç[F]ão\nE quem nE[Eb7+]le confiar\nA paz [Eb7+/D]encontrar[F]á\n\n(Canta o coro)\n\n(Instrumental)\n[Bb9] [Bb9/D] [Eb4] [Eb7+] [Eb7+/G]\n[Ab] [Bb] [Ab/C] [Bb/D] [C/E]"
  },
  {
    "id": "pib_minha_vida_com_cristo",
    "title": "Minha Vida com Cristo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 37",
    "chordsLyrics": "No mo[C]mento em que [G7]aceitei\nAo meu Je[C]sus,\nMinha vida lo[Em]go se m[Dm]odificou.\n[Dm]Encontrei a [G]pa[Dm]z. Encontrei [G]o amor.\nE, [Dm]hoje, já nã[G]o tenho mais [C]ran[G]cor.\n\nApre[C]ndi a amar [G7]o próximo [C]também.\nPerdoar aquel[Em]e que me [Dm]ofendeu.\n[Dm]Deus ama v[G]ocê, [Dm]e eu amo ta[G]mbém.\nPo[Dm]r isso, é que eu [G]estou\nSempre a ca[C]ntar... A [C7]cantar...\n\nEsta[F]rás...com [G]Cristo,\nMeu Senhor, sempre a [Em]andar.\nCom [Am]Cristo, eu aprendi a per[Dm]doar.\nCom [G7]Cristo, para sempre viv[C]erei...\nVive[C7]rás. E vo[F]cê,\nQue [G]anda neste mundo sem [Em]razão,\n[Am]Aprenda a perdoar o seu [Dm]irmão.\nVive[C]rei... Vive[G]rás.\n\nLá, lá, [C]lá, lá, lá, lá[G], lá, [C]lá..[Em]. [Dm] [G]\n\nDeus ama você..."
  },
  {
    "id": "pib_mover_do_espirito",
    "title": "Mover do Espírito",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 38",
    "chordsLyrics": "[C]Quero que va[F]lorize o que [C]você tem.\nVocê é um [F]ser, [G]você é [C]alguém\nTão imp[Dm]ortante par[G]a Deus.\n\n[C]Nada de ficar [F]sofrendo angúst[C]ia e dor\nNesse seu co[F]mplexo [C]interior\nDizendo, às [F]vezes,\nQue não é ni[G]nguém.\n\nEu venho [F]falar\nDo valor que vo[C]cê tem.\n[C7]Oh, eu venho [F]falar\nDo [G]valor que voc[C]ê te[F]m[G].\n\n[C]Ele está em [F]você. O Espíri[C]to Santo\nSe [F]move em você, até com [C]ge[Am]midos,\nInexpri[C]mí[Am]veis, inexp[G]rimíve[F]is[G].\n\n[C]Daí, você pode [F]então perceber\nQue pr[C]a Ele há algo im[F]portante em\nvocê. [C]Por isso, levan[Am]te e cante,\nExalte ao Se[G]nhor.\n\n|: Você tem [Am]um valor:\nO Espírito [F]Santo se move em [G]você :|"
  },
  {
    "id": "pib_nada_alem_do_sangue",
    "title": "Nada Além do Sangue",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "Bb",
    "rhythmLabel": "Cifra completa · p. 114",
    "chordsLyrics": "Intro: [Bb] [Gm]\n\nTeu [Bb]sangue, leva-me [Gm]além\nDe todas as al[Bb]turas, onde ouço a Tua [Gm]voz\nFala de Tua jus[F]tiça, pela minha [Eb]vida\nJesus, este é o Teu [Bb]sangue [Eb/G] [F/A]\nTua [Bb]cruz, mostra Tua [Gm]graça\nFala do amor do [Bb]Pai\nQue prepara para [Gm]nós\nO caminho para [F]Ele\nOnde posso me ache[Eb]gar\nSomente pelo [Bb]sangue [Eb/G] [F/A]\n\n[Bb]Que nos lava dos pecados\n[Gm]Que nos traz restauração\n[F]Nada além do sangue\n[Eb]Nada além do sangue de [Bb]Jesus [F] [Eb]\n\n[Bb]Que nos faz brancos como a neve\n[Gm]Aceitos como amigos de DEUS\n[F]Nada além do sangue\n[Eb]Nada além do sangue de [Bb]Jesus [F] [Eb]\n\n[Bb]Eu sou livre! [Gm]Eu sou livre!\n[F]Nada além do sangue\n[Eb]Nada além do sangue de [Bb]Jesus [F] [Eb]\n\n[Bb]Alvo mais que a [F]neve\n[Cm]Alvo mais que a [F]nev[Gm]e\n[Bb/D]Sim, neste sangue la[Eb]vado\n[C/E]Mais [Bb]alvo que a ne[F]ve se[Bb]rei\n(Repete)"
  },
  {
    "id": "pib_nao_posso_pagar",
    "title": "Não Posso Pagar",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 90",
    "chordsLyrics": "Intro: [G] [F] [C/E] [Eb7M] [D9] (2x)\n\n[G]Como eu nasci?\n[G/F]Como cheguei aqui?\n[C/E]Para onde vou?\nAs res[Eb7M]postas encon[D9]trei no Salvador\n(Repete)\n\n[G]Não posso pagar,\n[Am7]Não posso pagar\nTudo o que eu [C]faço é tão pouco\nDiante do [Cm7/Eb]preço que foi [D9]pago\nPra me salvar\n(Repete)\n\nIntro: [G] [F] [C/E] [Eb7M] [F9] (2x)\n\n[G]Jesus se entregou\n[G/F]Por mim se humilhou\n[C/E]Pagou a minha dívida na cruz\nE ali [Eb7M]me curou e m[D]e salvou\n(Repete)\n\n(Canta o coro)\n\n(Solo)\n[C9] [D] [Em7] [C9] [G/B] [Am7] [D9]\n\n[C9]Hoje sei por que nasci\n[Bm]A razão do meu existir\n[Am7]É maior do que eu mesmo\n[Bm7]É di – vi – no, nã[B]o te[A]m fi[G]m\n[C9]Fui comprado pelo preço\n[Bm/D]Mais caro deste mundo\n[Am7/E]A cada dia estou mais [B]pre[C]so [D]\n[D]Na liberdade que hoje tenho\n\n(Repete o coro)"
  },
  {
    "id": "pib_nao_tenho_outro_bem",
    "title": "Não Tenho Outro Bem",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 91",
    "chordsLyrics": "Intro: [G] [Dm7/9] [Am7] [D] (2X)\n\n[G]Não importa o que sou\n[Dm7/9]Nem o que tenho\n[Am7]Diante do que Tu [D9]és\n[G]Trago minhas vestes\n[Dm7/9]Minha coroa\n[Am7]E ofereço a [D9]Ti\n\nComo os [Am7]vinte quatro [G/B]anciãos\nE a entr[C]ada em Jerusa[D]lém\nA mulh[Am7]er na casa [G/B]de Simão\nEu me [C]lanço aos Teus [D9]pés\n\nNão tenho outro b[G]em além de Ti\nNão tenho outro [Am7]bem além de Ti\nNão [G/B]tenho outro b[C]em além de Ti\nSenh[D9]or. [C/D]\n(Repete)\n\nSOLO: [G] [Dm7/9] [Am7] [D]\n\nNão importa o que sou...\n\n(Canta o coro)\n\nEu Te [G]amo, eu Te [Am7]quero\nEu [G/B]Te - [C]adoro, meu Sen[D9]hor [C/D]\n\n(Solo)\n\nComo os vinte e quatro anciãos...\n\n(Repete o coro)"
  },
  {
    "id": "pib_nao_tenho_pressa",
    "title": "Não Tenho Pressa",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 83",
    "chordsLyrics": "[E]Não tenho pr[A]essa\nDe s[B]air da Tua pres[A]ença\n[E]A cada [A]dia que se passa eu Te [B]amo mais\n[E]Te ador[A]ar e Te louv[B]ar é o meu pra[A]zer\n[E]És o meu [A]bem maior\nSem [B]Ti eu não po[F#m]sso [E/G#]viver [A]\n(Repete)\n\n[E]Eu louvar[B]ei o Teu [C#m]nome [A]\n[E]Celebrar[B]ei dia[C#m]nte de [A]Ti\n[E]Tu és o [B]meu [C#m]amado [A]\nBend[E]ito é [B]o senh[A]or\n(Repete)\n\n(Repete do início)\n\n[C#m]Mais vale um [A]dia\n[E9]Nos Teus [B]átrios\n[C#m]Do que [A9]mil Em [E9]outro lug[B]ar\n(Repete)\n\n(Repete o coro)"
  },
  {
    "id": "pib_nas_estrelas",
    "title": "Nas Estrelas",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Bb",
    "rhythmLabel": "Cifra completa · p. 40",
    "chordsLyrics": "[Bb]Nas es[Gm]trelas vejo [Cm]a Sua [F]mão\n[Bb]E no [Gm]vento ouço [Cm]a Sua [F]voz.\n[Bb]Deus d[Bb7]omina sob[Eb]re terra e mar.\n[F]O que Ele é pr[Bb]a mim[Eb]. [F]\n\n[Bb]Eu sei [Gm]o sentid[Cm]o do [F]natal\n[Bb]Pois na hi[Gm]stória tem [Cm]o seu [F]lugar\n[Bb]Cristo [Bb7]veio para [Eb]nos salvar.\n[F]O que Ele é pr[Bb]a mim[Eb]. [F] [Bb] [C] [D]\n\n[coro]\n[Eb]‘Té que um dia Seu amor senti\n[Dm]Sua imensa graça receb[C#m]i\n[Cm]Descobri, então, que Deus não vive\n[F]Longe lá no céu,\nSem [F7]se importar comigo.\n\n[Bb]Hoje [Gm]Ele ao me[Cm]u lado [F]está.\n[Bb]Dia a [Gm]dia sinto [Cm]o Seu cu[F]ida[Bb]r.\nAju[Bb7]dando-me a [Eb]caminhar.\n[Cm]Tudo Ele [F]é par[Bb]a mim.\n\n(Canta o coro)\n\n[Bb]Mas [Gm]agora ao me[Cm]u lado [F]está,\n[Bb]Cada [Gm]dia onde [Cm]quer que e[F]u [Bb]vá,\nAju[Bb7]dando-me a [Eb]caminhar.\n[Cm]Tudo Ele [F]é par[Bb]a mim."
  },
  {
    "id": "pib_no_mundo",
    "title": "No Mundo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 41",
    "chordsLyrics": "No [D]mundo a gent[Bm]e chora d[Em]e tristeza.\nNo [G]mundo a gen[A]te ri pra não [D]c[A]horar.\nO [D]mundo não [Bm]conhece\nO que é o [Em]amor. (o que é o amor)\nO [G]mundo não c[A]onhece o qu[D]e é [D7]paz.\n\n[G]Há um lindo [A]país,\n[F#m]Onde existe [Bm]amor[B],\n[Em]Onde não há [A]guerras e nem [D]dor.\n(e nem [D7]dor, porque...)\n[G]Há um lindo [A]país...\n\n[D]Quando a gent[Bm]e crê no sa[Em]lvador\n[G]E recebe [A]dEle a salv[D]açã[A]o.\n\n[D]A felic[Bm]idade vem [Em]morar\n(sim, vem morar)\n[G]Para sempre em [A]nosso c[D]oraç[D7]ão.\n\n[G]Vivo na c[A]erteza [F#m]de ter um [Bm]novo [B]lar,\nE [Em]com Jesus, pr[A]a sempre, ali [D]morar.\nAli m[D7]orar, pra sempre.\n\n[G]Há um lindo [A]país ..."
  },
  {
    "id": "pib_no_teu_altar",
    "title": "No Teu Altar",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "Dm",
    "rhythmLabel": "Cifra completa · p. 39",
    "chordsLyrics": "[Dm]Nada encontrarás de bom\n\nEm mim, Senhor.\nNada que [Gm]eu possa [Bb]colocar\nNo [A]Teu altar.\n\n[Dm]Nada tenho para Te oferecer\nComo [Gm]oferta de [Bb]amor\nA [A]Ti, Senhor.\n\n[Gm]Um coração fiel a [C]Ti,\n[Am]Isso quero para Te [Dm]oferecer.\nE[Gm]ntrego-me a Ti, Senhor Je[A]sus,\nNo [Dm]Teu altar... No [A]Teu altar."
  },
  {
    "id": "pib_nova_criatura",
    "title": "Nova Criatura",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "B",
    "rhythmLabel": "Cifra completa · p. 92",
    "chordsLyrics": "Intro: [B] [B4] [B] [F#] [F#7] [F#] [A] [A4] [A] [E] 2x\n\n[B]A minha vida, [F#]é tua vida\n[A]Tudo o que sou é [E]totalmente Teu,\nSenhor\n[B]O meu presente\nE [F#]meu futuro Te entreguei\n[A]E o meu passado [E]afoguei\nNo m[B]ar do esq[B4]ue[B]cimento [F#]do [F#7]Senh[F#]or\n[A]Nov[A4]a cr[A]iatura sou, [E]nova criatura\n\n[B]Eu não sou tudo o que vo[F#]cê precisa\nAinda n[A]ão sou tudo aquilo que eu qu[E]eria\nser\nMas [B]um[B4]a [B]coisa eu so[F#]u, [F#7]não [F#]abro mão\nnão\n[A]Nov[A4]a cr[A]iatura sou, [E]nova criatura\n\n[coro]\n[B]Ah[F#]! Eu sou [G#m]nova criatura, [E]nova criatura\n(repete) ...eu sou\n\n(Intro)\n\nA minha vida...\n\n[B]Ah! Aq[F#]uele que está em [G#m]Cristo\nJá mor[E]reu pro mundo\n[B]Ah! Aq[F#]uele que está em [G#m]Cristo\nVive pr[E]a Deus sim\n\n(Repete o coro)"
  },
  {
    "id": "pib_o_caminho_de_deus",
    "title": "O Caminho de Deus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "Dm",
    "rhythmLabel": "Cifra completa · p. 42",
    "chordsLyrics": "O c[Dm]aminho de Deus é perfeito,\nA [Bb]palavra do SENHOR é poder.\nEle [Gm]é arma e escudo\nDe [A]todos os que nEle [Dm]confiam.\n\nEle é [Dm]minha fortaleza\nE a minha força. Co[Bb]m Ele,\n\nPasso pelo meio de um batalhão.\nEle [Gm]adestra minhas mãos,\nMe pr[A]epara para g[Dm]uerrear.\n\n[F]Porque quem [C]é Deus,\n[G]Senão o SE[Bb]NHOR?\n[F]E quem é ro[C]chedo,\n[G]Senão noss[Bb]o Deus[A]?\n\nAl[Dm]eluia, al[Bb]eluia, [Gm]alelui[A]a...\n\nPerse[Dm]gui os inimigos e os alcancei,\n[Bb]Os consumi, os atravessei.\nSob os [Gm]pés do SENHOR [A]caíram,\nNão mais se le[Dm]vantaram."
  },
  {
    "id": "pib_o_ceu",
    "title": "O Céu",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 42",
    "chordsLyrics": "O [C]céu é u[G]m lindo [C]lugar,\nCheio de graça se[G]m par.\n[C]Meu Jesus vo[F]u encontrar.\nO [C]céu é u[G]m lindo [C]lug[A]ar. [B]"
  },
  {
    "id": "pib_o_espirito_de_deus",
    "title": "O Espírito de Deus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 43",
    "chordsLyrics": "Intro: [C] [G/B] [Am] [Am/G] [F] [Dm] [G]\n\nO Es[C]pírito de [Em]Deus está [Am]aqui,\n[F]Operando em [G]nossos [Am]corações,\nTra[F]zendo Sua [G]vida e [F]poder,\nMini[Dm]strando Sua [G]graça e [E]amor.\n\nOs [Am]feridos [Em]de alma são [F]curados,\nOs [Dm]cativos e op[G]rimidos livre[E]s são.\nOs [Am]enfermos e [Em]doentes são [E]sa[Am]rados,\nPois o Es[F]pírito [G]de Deus est[C]á [F]aq[G]ui.\n\n[Em]Pai, eu quero conte[F]mplar\n[Em]Sua glória e maj[F]estade.\n[Em]Pai, eu quero Te [F]adorar\n[Em]Em espírito e em [F]verdade.\n\nNão [F]apenas [G]no átrio,\nOu n[Am]o santo lugar.\nEu [F]quero Te [Dm]entronizar\nEntre os que[G]rubins.\n\nOh, [C]leva-me à sala [Dm]do trono\nPelo [G]novo e vivo c[C]aminho\n\nPelo [Am]sangue de Je[Em]sus,\n[F]Eterno e [Dm]sumo sace[G]rdote.\nOh, [C]leva-me [Em]à sala d[F]o trono,\nPra [Dm]Te ado[G]rar, SEN[C]HOR. [G]\nFinal: [Ab] [Bb] [C]"
  },
  {
    "id": "pib_o_meu_deus_e_soberano",
    "title": "O meu Deus É Soberano",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 94",
    "chordsLyrics": "Intro: [Eb] [F] [G] / [Eb] [F] [G] / [Eb] [F] [G]\n\nO [G]Deus de Abraão, de [C]Isaque e Jacó\nÉ o mesm[Am]o ho[D]je\nO [G]Deus de Moisés[C], de Josué\nÉ o mesm[Am]o ho[D]je\n[Bm]Ele levanta [Em]os mortos\n[Bm]Sara e cura os [Em]feridos\n|: [Am]Deus que desde a ete[C]rnidade\nEstá no con[D]trole :| 2x\n\nO meu [G]Deu[D/F#]s é so[Em]berano\nO meu [G]Deu[D/F#]s é so[Em]berano\nSe o [Am]meu coração [C]parar de bater\nEle [Am]sopra em minhas [D]narinas\nE me traz de volta [C]a [D] [G]vida\n\n[G] [F] [Eb] [F] [G]\n\nFinal: [G] [F] [Eb] [F] [G] (2x)"
  },
  {
    "id": "pib_o_pai_iluminou",
    "title": "O Pai Iluminou",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 44",
    "chordsLyrics": "O [E]Pai [B]ilum[C#m]inou o[E]s noss[B]os [C#m]corações\nNos [A]libertou[F#m], através da verdade.\nCo[A]briu-nos com seu [B]amor.\nO [E]Pai [B]ilu[C#m]minou\nO [E]nosso [B]ente[C#m]ndimento.\nEm [A]Sua grande e [F#m]perfeita vontade,\n[A]Ele fez-no[B]s um.\n\nPra que o [E]mundo [C#m]reconheça\nQue Je[A]sus é o [B]Senhor.\nPara [E]que a igre[C#m]ja cresça,\nProcl[A]amando Seu [B]amor.\n\nMeu [C#m]irmão, de c[G#m]oração,\nPosso [A]ver Jesus em [G#m]você.\n\nE, no [A]amor de nos[G#m]so Pai,\n[A]Unidos, vamo[G#m]s caminhar.\nE o [F#m]mundo conh[G#m]ecerá\nQue Crist[A]o viv[B]e e[E]m nós."
  },
  {
    "id": "pib_o_profeta",
    "title": "O Profeta",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 44",
    "chordsLyrics": "Quem não q[F]uer[Dm]ia ser um [Bb]profeta?\nUm redi[C]mido fiel no [F]Sen[C]hor.\nOh, est[F]ari[Dm]a junto co[Bb]m Ele,\nNa mult[C]idão que O acomp[F]anhou.\n\nÉ impos[C]sí[C]vel [B] [Bb] [C]voltar [F]no te[Dm]mpo,\nViver a [C]vida qu[C7]e já se pa[F]ssou.\nMas o c[C]am[C]in[B]ho [Bb] [C]pra ir [F]a Cri[Dm]sto\nÉ a pa[C]lavra que Ele [F]deixou.\n\nO céu que [F]ta[Dm]nto, eu tanto [Bb]anseio\nOnde em [C]breve nó[F]s vamos [C]morar,\nÉ mais b[F]oni[Dm]to que a [Bb]aurora\nAnunc[C]iando que o sol vai [F]chegar."
  },
  {
    "id": "pib_olha_pra_mim",
    "title": "Olha pra Mim",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Am",
    "rhythmLabel": "Cifra completa · p. 93",
    "chordsLyrics": "INTRO: [Am7] [G/B] [C] [Cm6] [D] (2x)\n\nEu me humilhare[Am7]i\nTeu nome gritare[G/B]i\nComo criança eu serei [C]\nMas olha pra mi[D]m\n\nTuas vestes tocare[Am7]i\nNa figueira subire[G/B]i\nAos Teus pés eu chorarei [C]\nMas olha pra mi[D]m\n\n(Repete do início)\n\nOlha pra m[Am]im, Senho[Bm]r.\nOlha pra m[Am]im, [Bm] [Em]\nOlha pra m[Am]im (pois eu preci[Bm]so)\nPois eu preciso do Teu olhar [C] [D]\n\n(Repete do início)\n\nEu farei o que for precis[Am]o\nPara Te [G/B]ver\nPois não posso deixar que siga[C]s\nSem me [Bm]perceb[Em]er\nNão importa a multidã[Am]o\nSó eu sei do que eu precis[G/B]o\nE eu preciso do Teu olhar [C]\nDo Teu olhar\nDo Teu olha[D]r\n(Repete)\n\n(Repete o coro)"
  },
  {
    "id": "pib_ouve_se_o_jubilo",
    "title": "Ouve-se o Júbilo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "Dm",
    "rhythmLabel": "Cifra completa · p. 45",
    "chordsLyrics": "[Dm]Ouve-se o júbilo de todos os povos\nOs [C]reis se dobraram ao Senhor.\n[Bb]Ouve-se um bra[Gm]do de vitória.\nO [A]dia do Senhor chegou.\n[Dm]Ouve-se em todos os povos\nQue o [C]novo Rei surgiu.\nIm[Bb]périos rec[Gm]onhecem\nQue Sua [A]destra reinará.\n\n|: Leão de J[Dm]udá, leão de Ju[C]dá,\nLeão de Ju[Bb]dá, [Gm]prevale[A]ceu.:|\n\nE os [Bb]povos [C]verão e [Dm]virão\nÀ [Bb]Sião apren[C]der Su[Dm]a lei.\nPois a [Bb]Sua just[Gm]iça, gover[A]nará."
  },
  {
    "id": "pib_pai_da_criacao",
    "title": "Pai da Criação",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 95",
    "chordsLyrics": "Em [E9]Tua presença\n[A/F#]Viemos Te lo[B/D#]uvar\nCom [A/F#]cânticos [A/B]de honra\nPois a vit[A]óri[E/G#]a Tu [A/F#]nos dás. [E9] [A/B]\n\nMe [E9]deste vida plena\nTe [A/F#]amo, meu Se[B/D#]nhor\nE ag[A/F#]ora meu pr[A/B]azer\nÉ Te entregar [A]o [E/G#]meu [A/F#]louvor. [E9]\n\n[B/D#]És o Pai [C#m7]da criação\nCord[B/G#]eiro de Deus\nÉs aq[A9]uele que morreu\nMas a [E9]morte venceu\n\n[B/D#]Teu am[C#m7]or nos libertou\nNos [B/G#]fez Teu povo\nContigo an[A9]darei\n[B9]Cada dia em que eu viver.\n\n(Repete Refrão)\n\nRepete do início\n\nCanta refrão – 3 vezes"
  },
  {
    "id": "pib_pai_de_amor",
    "title": "Pai de Amor",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 46",
    "chordsLyrics": "Pai de [F]amor, Gos[Bb]to tanto [F]de Ti.\nPai de amor, gos[Dm]to tanto [Gm]de [C7]Ti.\nTe [F]amo, te [F7]quero [Bb]e, prostra[Bbm]do, te adoro.\nPai de [F]amor, gost[C]o tanto [F]de [G]Ti.\n\nMeu Jesus, amoroso Tu és.\nMeu Jesus, amoroso Tu és.\nMinh’alma já limpaste,\nO Espírito enviaste.\nMeu Jesus, amoroso Tu és.\n\nSanto Espírito, Consolador,\nSanto Espírito, Consolador,\nTu nos santificas,\nEm nós, sempre habitas.\nSanto Espírito, Consolador.\n\n(Sobe o tom)\n\nPai de [G]amor, Gost[C]o tanto [G]de Ti.\nPai de amor, gos[Em]to tanto [Am]de [D7]Ti.\nTe [G]amo, te [G7]quero e, [C]prostra[Cm]do, te adoro.\nPai de [G]amor, gost[D]o tanto [G]de Ti.\n\nMeu Jesus, amoroso...\n\nSanto Espírito, Consolador..."
  },
  {
    "id": "pib_perto_quero_estar",
    "title": "Perto Quero Estar",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Bb",
    "rhythmLabel": "Cifra completa · p. 96",
    "chordsLyrics": "Intro: [G] [C] [G] [C] [F] [Bb]\n\n[Bb9]Perto quero [Eb]estar,\n[F]Junto aos Teus [Bb9]pés.\n[F/A]Pois prazer ma[Eb]ior não há,\n[Gm]Que [Gm/F]me render e T[Eb]e ador[Eb/F]ar\n\n[Bb9]Tudo o que há e[Eb]m mim,\n[F]Quero Te o[Bb9]fertar.\n[F/A]Mas, ainda é [Eb]pouco, eu sei,\n[Gm]Se [Gm/F]comparado ao [Eb]que ganh[Eb/F]ei.\n[Bb9]Não sou apenas [Eb/Bb]servo,\nTeu am[F]igo me tor[Bb9]nei. [Eb/G] [F/A]\n\n[Bb9]Te [F/Bb]louvar[Eb/Bb]ei,\n[Bb9]Não imp[F/A]ortam as [Eb]circuns[Eb/F]tâncias.\n[Bb9]A - [F/Bb]dora - [Eb/Bb]rei,\n[Gm7]Somente a [F/A]Ti, Je[Bb9]sus. [Eb] [Eb/F]"
  },
  {
    "id": "pib_plano_perfeito",
    "title": "Plano Perfeito",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 97",
    "chordsLyrics": "[C]Como ov[F]elha m[G]uda\nFoi le[C]vado ao [F]matad[G]ouro\nPor [C]causa dos m[F]eus pec[G]ados\nJ[Am]esus se entre[F]gou por [G]mim\nMas Seu [C]plano é um pl[F]ano perf[G]eito\nSobre a [C]morte Ele [F]triunf[G]ou\nEstá assent[C]ado a [F]destra do [G]Pai\nJe[Am]sus ress[F]uscit[G]ou\n[C]Como ov[F]elha m[G]uda\nFoi le[C]vado ao [F]matad[G]ouro\nPor [C]causa dos m[F]eus pec[G]ados\nJ[Am]esus se entre[F]gou por [G]mim\n\nGlória ao Cord[C]eiro que foi morto\nGlóri[G/B]a ao Cord[Am]eiro que foi morto\nGlória ao Cord[F]eiro que ressuscit[G]ou\n(repete)\n\nMas Seu [C]plano é um pl[F]ano perf[G]eito\nSobre a [C]morte Ele [F]triunf[G]ou\nEstá assent[C]ado a [F]destra do [G]Pai\nJe[Am]sus ress[F]uscit[G]ou\n\nGlória ao Cord[C]eiro que foi morto\nGlóri[G/B]a ao Cord[Am]eiro que foi morto\nGlória ao Cord[F]eiro que ressuscit[G]ou\n(repete)"
  },
  {
    "id": "pib_poder_do_teu_amor",
    "title": "Poder do Teu Amor",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 98",
    "chordsLyrics": "Intro: [G] [D] [C] [G] [D] [C] [G]\n\n[G]Senhor[D/F#], eis-me [Em]aqui\nVem transfo[D]rmar m[Em]eu ser\n[D/F#]No fluir da [C]graça\nQue encon[D]trei [Em]em T[D]i\n[G]Senhor [D/F#]desco[Em]bri\nQue as fraquezas qu[D]e há [Em]em mim\n[D/F#]Podem ser venc[C]-i-d[D]as\nNo poder do teu [C]a[G]mo[F#m]r [Em] [D]\n\n[C]J-u[Em]-n-to a [D]Ti\nTeu amor me en[C]vol[G]ve [F#m] [Em] [D]\nAtr[C]a..[Em].i - [D]me\nPra ao Teu lad[G]o es[Am]tar [Bm] [F/A] [G/B]\nEs[C]per[Em]o em [D]Ti e subo como [C]ág[G]uia.\nNas [F#5]asas do Es[Em]pírito, con[D]tigo voa[C]rei\nNo po[D]der do Teu [C]amor.\n\n[G]Face [D/F#]a face[Em],\nQuero ver-Te, [D]meu Sen[Em]hor\nE [Em]con[D/F#]hecer o a[C]mor que ha[D]bita em [Em]mim[D].\n[G]Vem [D/F#]renov[Em]ar\nMinha mente em [D]Teu que[Em]rer.\nMeus [Em]dias [D/F#]viver[C]ei [D]\nNo poder do Teu am[C]or[G]. [F#m] [Em] [D]\n\n[C]J-u[Em]-n-to a [D]Ti\nTeu amor me en[C]vol[G]ve [F#m] [Em] [D]\nAtr[C]a..[Em].i - [D]me\nPra ao Teu lad[G]o es[Am]tar [Bm] [F/A] [G/B]\nEs[C]per[Em]o em [D]Ti e subo como [C]ág[G]uia.\n\nNas [F#5]asas do Es[Em]pírito, con[D]tigo voa[C]rei\nNo po[D]der do Teu [C]amor.\n\n(repete)"
  },
  {
    "id": "pib_poderoso_deus",
    "title": "Poderoso Deus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 96",
    "chordsLyrics": "Intro: [D] [D9] [D] [Bm] [Bm6] [Bm] [G]\n[G7] [Em7/G] [D/A] [A]\n\nAo que es[D]tá [D9]asse[D]ntado [Bm] [Bm6]no tron[Bm]o\nE ao [G]Cor[G7]deiro [Em7/G]seja o [D/A]louvor[A].\n[D] [D9] [D] [Bm] [Bm6] [Bm]\n[G]Seja [G7]a [Em7/G]honra, seja a glória, seja\no domínio\npelos sécul[D/A]os dos sécu[A]los.\n\nPode[D]ros[D9]o [D]Deus... [Bm]Poder[Bm6]oso [Bm]Deus...\nPode[G]roso [G7]Deu[Em7/G]s... minh'alma [D/A]anseia [A]por\nTi!\n\nMinh'alma [Em7]anseia por Ti!\nMinh'al[D/F#]ma ans[G]eia por Ti!\nMinh'alma [A]anseia por Ti! (Minh'alma\nanseia por Ti!)\n\nComo a corsa [Em7]suspi[D/F#]ra pe[G]las águas\nMinh'alma [A]anseia por Ti. (Minh'alma\nanseia por Ti!)\n\nAbro minha [Em7]boca [D/F#]e [G]suspiro.\nPois tenho [A]sede de Ti."
  },
  {
    "id": "pib_pra_ressuscitar_meus_sonhos",
    "title": "Pra Ressuscitar meus Sonhos",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 99",
    "chordsLyrics": "Intro: [Bb] [F] [Ab] [Eb9] 4X [G9]\n\nQuando as [G9]aflições d[D/G]a vida tentam [F/G]sufocar meus [C]sonhos [Am]\nOu minar as [G/B]minhas força[C]s pra continu[D]ar\n[G9]A Tua p[D/G]alavra me res[F/G]taura a confi[C]ança [Am]de que a ale[G/B]gria [C]vem pela man[D]hã\nCada [Em]lágrima que cai dos meus olhos, [G]rega uma semente de esperanç[C9]a\nDaquilo que [Am7]creio com todo [C/D]coraçã[D]o\n\nEu [G]sei que o meu [D/G]Redentor [Em]vive\nE por m[C]inha causa [Am]Ele se le[D]vantará\nTambém [G]sei que o [D/G]Deus em que eu tenho [Em]crido\nÉ [C]fiel e poder[G]oso para res[B/D#]suscitar meus [Em]sonhos\nE tam[Am]bém para os re[D]alizar [G] [D/G] [F9] [C9]\n\nO que [Eb]é melhor pra m[F]im eu sei que [Bb]o meu [F/A]Deus [Gm]fará [Bb/F]\nM[Eb]esmo que eu não v[F]eja e nem poss[D]a sonhar. [E]\n\nEu [A]sei que o meu [E]Redentor [F#m]vive\nE por m[D]inha causa [Bm]Ele se le[E]vantará\nTambém [A]sei que o [E]Deus em que eu tenho [F#m]crido\nÉ [D]fiel e poder[A]oso para ress[C#]uscitar meus [F#m]sonhos\nE tamb[Bm]ém para os re[E]aliz[A]ar [A7/#9] [G] [D/A] [E] [A]"
  },
  {
    "id": "pib_quando_entro_em_tua_presenca",
    "title": "Quando Entro em Tua Presença",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "Bm",
    "rhythmLabel": "Cifra completa · p. 46",
    "chordsLyrics": "Quand[Bm]o entro em tua presença\nPelas [G]portas do [G]louv[A]or,\nCheg[Bm]o ao Teu santuário,\nFace a [G]face a Ti, [F#m]Senhor.\n\nCo[Em]ntemplo Teu se[A]mblante\nE vejo [G]toda [A]a Tua [D]glória.\nPosso [Em]só m[F#m]e curvar e [G]ad[A]o-rar.\n\nÉs um [D]Deus tão majestoso,\nOh, Se[Em]nhor!\nÉs um [G]Deus maravi[A]lhoso,\nABA [D]PAI [A]!\n\nTu és [D]digno [Em]de [F#m]louvor.\nMin[G]ha vida [F#m]eu te [Em]dou.\nÉs um [A]Deus tão majestoso,\nOh, Sen[D]hor[A]. [Bm]"
  },
  {
    "id": "pib_quero_subir",
    "title": "Quero Subir",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 100",
    "chordsLyrics": "Intro: [Am] [Em] [Dm] / [Em] / [F] [Em] [Dm] [G]\n\nQuero [C]subir ao monte sa[Em]nto de Sião\nE en[Am]toar um novo cântico ao [Em]meu Deus.\n[F]Mais que [G]palavras,\nMinha [Em]vida eu qu[F]ero entregar.\nPu[Am]rifica o [Em]meu c[Dm]oração para entrar\nEm Tua pr[Em]esença,\n[F]Contemplar tua [G]grandeza.\n\nTe adoro, Sen[C]hor,\nEm es[Am]pírito e em [Dm]verdade.\nMe [F]prostro aos teus [C]pés,\nNa belez[Am]a da sant[F]idade.\n\nTe dou meu lo[Dm]uvor...\nQue seja um cheiro [Em]suave\nE um [F]som agr[Em]adável [Dm]a Ti,\nPois digno [G]és. [G7]\n[C] [Am] [G] [G/A] [A]"
  },
  {
    "id": "pib_quero_te_obedecer",
    "title": "Quero Te Obedecer",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 115",
    "chordsLyrics": "Intro: [Em] [D/F#] [G] [A] [G/B] [C] [Em] [D/F#] (2x)\n\n[G]Nova [D/F#]criatura [Em]sou\nTeu sangue [C]me lavou\n[G]Tenho [D/F#]vestes de lou[Em]vor\nMinha vida [C]restaurou\n\n[Am]Me tira do vale de ossos [Em]secos\n[Am]Me leva a pastos verdej[C]antes [D]\n\nEu quero Te ob[G]ede[D/F#]cer, Te [Em]obedec[C]er\nTeus mandam[G]entos\nSão mais [D/F#]doces do que o [Em]mel [C]\nEu quero Te ob[G]ede[D/F#]cer, Te [Em]obedec[C]er\nTua Pal[G]avra me [D/F#]leva a Tua von[Em]tade [C]\n\n[Em] [D/F#] [G] [A] [G/B] [C] [Em] [D]\n\n(Repete do início)"
  },
  {
    "id": "pib_razao_de_viver",
    "title": "Razão de Viver",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 47",
    "chordsLyrics": "[G]Minha [D]razão de [Em]viver,\nMeu maior p[C]raz[Am]er é Te [D]a[C]m[D]ar.\n[G]Nada me [D]faz mais [Em]feliz,\nQue poder [C]sen[Am]tir você m[D]e tocar.\n\n[C]E o Teu E[D]spírito [Em]em mim\nSe mo[G]ver, co[Am]mover [D]a minh[Em]a emo[D]ção.\n[C]E o Teu [D]amor me [Em]invadir\nE a al[G]egria [C]flu[Am]ir em meu [D]coração.\n\n[G]Eu quero [C]mais, muito [D]mais,\nDo [C]Te[D]u a[G]mor.\nVocê é [C]tudo pra [D]mim, [C]Se[D]nhor.\n\n[G]Eu quero [C]mais, muito [D]mais,\nDo [B7]Teu [Em]poder.\nVocê é a [C]razã[D]o do meu [G]viver."
  },
  {
    "id": "pib_rei_das_nacoes",
    "title": "Rei das Nações",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 47",
    "chordsLyrics": "|: [G]Grandes são as tu[Bm]as obras,\nSen[E]hor, Todo-P[Am]odero[G]so.\n[C]Justos e verd[Bm]adeir[Am]os são\nOs Teus [D4]camin[D]hos. [D7]:|\n\nOh, [G]Rei das nações,\n[Bm]Quem não temerá?\nQuem não [E]glorificará [Am]teu nome ?\n\nOh, [C]Rei das nações,\n[Am]Quem não Te louvará ?\nPois [C]só [Bm]Teu [Am]nome é [G]Sa[D]nto !\n2ªvez C Bm Am D G\n\n|: [G]Todas as nações [Bm]virão\nE [E]adorarão diante [Am]de [G]Ti.\n[C]Pois os Teus ato[Bm]s de [Am]justiça\nSe fizeram ma[D4]nife[D]stos. [D7]:|"
  },
  {
    "id": "pib_reina_em_mim",
    "title": "Reina em Mim",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 102",
    "chordsLyrics": "[C]Sobre [G]toda [F]a terra [G]Tu és [C]o Rei\nSobre [G]as mo[F]ntanhas e [G]o pôr-[Am]do-sol\nUma [G]coisa [F]só, meu [G]des[Dm]ejo é:\nVem re[F]inar em [G]mim, [C]Senhor.\n\nRei[G]na em [F]mim com [G]o Teu [C]poder\nSobre a [G]escur[F]idão,\nSobre os [G]sonhos [Am]meus\nTu és [G]o Se[F]nhor de [G]tudo [Dm]que sou\nVem rein[F]ar em [G]mim, Senh[C]or[G]. [F] [C] [G] [F]\n\n[C]Sobre o [G]meu pe[F]nsar\nTudo [G]que eu [C]falar\nFaz-me [G]refl[F]etir a beleza [G]que há [Am]em Ti\nTu és [G]para [F]mim mais [G]que tu[Dm]do aqui\nVem re[F]inar em [G]mim, [C]Senhor.\n\n[C] [G] [F] [G] [Am] [Em] [F] [G]\n[C] [G] [F] [G] [C] [G] [F] [G]"
  },
  {
    "id": "pib_restauracao",
    "title": "Restauração",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 48",
    "chordsLyrics": "Res[G]taura, Senh[D]or, a min[Em]ha vida.\n[C]Quebra o meu cora[Am]ção e usa-[D]me.\nEnche[G]-m[D]e do Teu [Em]Espírito.\n[C]Santifica[Am]-me com mais po[D]der.\n\nE a minha [G]língua, [D]de júbilo,\nCant[Em]ará a Ti, pois os meu[C]s lábios,\nDe [Am]riso, se enche[D]rão.\nSe o Teu E[G]spírit[D]o Santo\nEnvo[Em]lver-me,\nA minha [C]vida [D]então ren[G]ova[D]rá.\n\nAle[G]lui[D]a, Te [Em]louvamos,\nMinist[C]ramos a [Am]Ti todo o lou[D]vor;\nAle[G]lui[D]a, Te [Em]exaltamos,\n[C]Declaramos que tu és [D]Senhor.\n\nFinal:\n[C]Declaramos [D]que tu és [G]Senhor."
  },
  {
    "id": "pib_rio_de_deus",
    "title": "Rio de Deus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 49",
    "chordsLyrics": "Há um [G]rio que corre [G]do trono de Deus\nA mo[G]rada do todo p[C]ode[D]roso\nHá um [G]rio que corre [G]do trono de Deus\nA mo[G]rada do todo p[C]ode[D]roso\n\nQue nos [C]gua[D]rda\nQue no[Bm]s cu [Em]- ra\nQue [Am7]alegra os [D4/7]nossos cora[G]ções\n\n[G]Sê exa[F]ltad[C]o e [D]bendito\n[G]Para [F]sempr[C]e oh, [D]Senhor"
  },
  {
    "id": "pib_rio_de_vida",
    "title": "Rio de Vida",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 101",
    "chordsLyrics": "Intro: [G] [D/F#] [C] [D]\n[G] [D/F#] [C] [F] [C/E] [G] [C] [G/B] [Am] [G]\n\n[G]Deus eu ouço a [D]Tua voz\nCham[C]ando o meu [D]nome\n[G]Para entrar em [D]comunhão\nPois [C]tenho sede e [D]fome\n\nDa Tua pre[Em]sen-[C]ça, [Am]é o que mais quero [G]ter\nA Tua pre[Em]sen-[C]ça [Am]é o meu maior praz[G]er\nTe quero, [Am]Deus, [D]Te quero, Deus\n\n[G]Eu não posso deixar de Te am[D]ar\nEu não posso deixar de ador[C]ar\nEu não posso deixar de dese[Am]jar\nTua pres[D]ença [G]\nO Pão Vivo de desce do [D]céu\nA palavra mais doce que o [C]mel\nÉ o Teu Rio de [Am]Vida, [D]que me sus[G]tenta\n\n[Em]Eu Te louva[Bm]rei\nDe [C]todo o coraç[G]ão [G] [D]\n[Em]Mais do que o ouro e a [D]prata\nA Tua pre[Am]sença me [G]basta\nA Tua pre[Am]sença me [G]basta\nA Tua pre[Am]sença me [D]basta\nTe quero, [G]Deus [F] [C/E] [G] [C] [G/B] [Am] [G]"
  },
  {
    "id": "pib_se_bem_vindo_jesus",
    "title": "Sê Bem Vindo, Jesus",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 51",
    "chordsLyrics": "[G]|: Sê bem-vindo[Bm], Jesus, ao nos[C]so [D]meio\n[G]A tua face [Bm]queremos cont[C]empl[D]ar :|\n\n[B]Tudo o qu[Em]e sou, o [Bm]que tenho\nE [Em]tudo o que desejo [Em]ser..[D].\n\n[C]Como of[D]erenda Te en[G]tregar,\nTe ent[Bm]regar.\n[C]Como of[D]erenda Te en[G]tregar."
  },
  {
    "id": "pib_se_confessarmos_1_joao_1_9",
    "title": "Se Confessarmos (1 João 1:9)",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "consagracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 51",
    "chordsLyrics": "Se confes[D]sarmos [F#m]os nossos [Bm]pecados,\n[G]Ele é [D]fiel [A]e justo, para [Am]nos perdoar\nOs p[G]ecad[Gm]os e nos [D]purifi[Bm]car\nDe [Em]tod[A]a inju[G]sti[D]ça."
  },
  {
    "id": "pib_se_nao_for_pra_te_adorar",
    "title": "Se Não For pra Te Adorar",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 103",
    "chordsLyrics": "Intro: [D] [G] [D] [G] (2X)\n\nDi[D]ante do trono, Senh[G]or,\nQuero le[Bm]var minha oferta de am[A]or.\n[Bm]Diante do trono, Se[F#m]nhor,\nQuero lev[G]ar meu sacrifício de louv[A]or.\n\n[D]As minhas mãos levant[G]ar,\nTua b[Bm]eleza então contemp[A]lar.\n[Bm]Com meus lábios decl[F#m]arar\nToda a [G]minha adoraç[A]ão.\n\nSe não for pra Te ador[D]ar\nPara que nas[G]ci\nSe não for pra Te ser[Bm]vir\nPor que estou aq[A]ui\nSim eu quero Te ador[G]ar, Te ador[A]ar...\n(Repete)\nSenhor estou aq[D]ui.\n\n(Diante do trono, Senhor...)\n\n(Canta o coro)\n\n[D]ÊÔ, ÊÔ, ÊÔÔ, [G]ÊÔ\n[Bm]ÊÔ, ÊÔ, ÊÔÔ, [A]ÊÔ [G] [A] [D]\n\n(Canta o coro)\n\n[D]ÊÔ, ÊÔ, ÊÔÔ, [G]ÊÔ\n[Bm]ÊÔ, ÊÔ, ÊÔÔ, [A]ÊÔ [G] [A] [D]"
  },
  {
    "id": "pib_seja_engrandecido",
    "title": "Seja Engrandecido",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 52",
    "chordsLyrics": "[G]Seja engrandecido\nOh, [Bm]Deus da minha vida,\nTu [C]és o Deus [Am]da minha sa[D]lvação.\n\n[G]És a minha rocha,\nA [Bm]minha segurança,\nMeus [C]lábios se[Am]mpre Te ex[D]altarão.\n\nAle[G]luia! Te [F]louvo, po[C]is sei\nQue sob[Am]re todos és [D]Senhor\nAle[G]luia! Te [F]louvo, po[C]is sei\nQue sobr[D]e todos és [G]Senhor\n\nAle[G]luia! Ale[F]luia! Al[C]eluia!\nLo[Am]uvemos ao Sen[D]hor.\n\nAle[G]luia! Ale[F]luia! Al[C]eluia!\nLou[D]vemos ao Sen[G]hor[D]."
  },
  {
    "id": "pib_senhor_em_minha_vida",
    "title": "Senhor, em minha Vida",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 52",
    "chordsLyrics": "Sen[E]hor, eu não [G#m]sou nada\nDiante do [A]Teu poder.\n[E]Nem mere[G#m]cedor\nDo Teu [A]imenso amor.\n\nAtr[C#m]avés do Teu [B]Filho,\nTenh[G#m]o livre acesso [C#m]a Ti,\nQue me [A]fez chegar aos Te[F#m]us pés,\nMe humi[B]lhar diante de Ti.\n\n[E]Deixa Teu rio [G#m]passar em minha vida,\nE cu[A]rar minhas [F#m]feridas,\nSa[B]rar as minhas dores.\n\n[E]Livra-me, Oh Deus,\nDas [G#m]cadeias que me prendem.\n[A]Toca em mi[F#m]nh’alma,\nFaz em [B]mim o Teu querer\n[C#m]\n(final) ...Senhor."
  },
  {
    "id": "pib_senhor_te_quero",
    "title": "Senhor, Te Quero",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 102",
    "chordsLyrics": "[G]Eu te busco, te procuro, [C9]Ó Deus\n[Em7]No silêncio [D]tu [C]estás\n[G]Eu te busco, toda hora\nEs[C9]pero em Ti, revela-te a mim.\n[Em7]Conhecer-te eu [D]quer[C9]o mais\n\n[G]Senhor, te [D]quero\n[Em]Quero ou[C]vir tua voz\n[G]Senhor, te [D]quero [C9]mais\n[G]Quero toc[D]ar-te\n[Em]Tua face eu [C9]quero ver\n[G]Senhor, te [D]quero [C9]mais!\n\n[G]Prosseguindo para o alvo [C]eu vou\n[Em]A coroa [D]conqu[C9]istar\n[G]Vou lutando nada pod[C9]e me impedir,\nEu vou Te seguir\n[Em]Conhecer-Te eu [D]quero [C]mais\n\nCanta Refrão\n\nSolo: [D] [C] [G] / [D] [C] [G] // [F] [C] [G] / [F] [C] [G]\n\nCanta Refrão – 2 vezes\nSolo: Final: [D] [C] [G] / [D] [C] [G]"
  },
  {
    "id": "pib_senhor_tu_es",
    "title": "Senhor, Tu És",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Em",
    "rhythmLabel": "Cifra completa · p. 21",
    "chordsLyrics": "|: Sen[Em]hor, Tu és o me[G]u Deus forte\nA [A]minha rocha e [Em]a minha luz :|\n\nPo[Em]r isso cada vez\nQue eu [G]olho para Ti,\nEu [A]sinto águas vivas\nQue co[B]rrem dentro de mim.\n\nAl[Em]eluia[D], ale[C]lu[B]ia, [Em]alelui[D]a, al[C]elu[B]ia.\n\n|: Se[Em]nhor, contigo, [G]não temerei\nTu [A]és Deus forte e [Em]contigo vencerei :|\n\nPo[Em]r isso cada vez...\n\nAl[Em]eluia[D], ale[C]lu[B]ia, [Em]alelui[D]a, al[C]elu[B]ia.\n\nVive! Ele vive! Aleluia! Cristo vive! (2x)\n\nAl[Em]eluia[D], ale[C]lu[B]ia, [Em]alelui[D]a, al[C]elu[B]ia."
  },
  {
    "id": "pib_seu_nome_e_jeova",
    "title": "Seu Nome É Jeová",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "Dm",
    "rhythmLabel": "Cifra completa · p. 53",
    "chordsLyrics": "Eu [Dm]sei que meu Redent[C]or vive,\nEu [Bb]sei que [Gm]poderoso [A]Ele é.\nEu [Dm]sei que Ele é o Senhor d[C]a guerra.\nEu [Bb]sei que [Gm]nEle eu posso c[A]onfiar.\n\nSeu nome é Jeo[Dm]vá, Jeová, Jeová.\nSeu nome é Jeo[C]vá, Jeová, Jeová.\nFez o [Bb]céu, [Gm]a terra e o [A]mar.\n\nFez o [Bb]céu, a [A]terra e [Dm]o mar[Bb]. [A]\n\nEu [Dm]sei que o Seu exército [C]é grande,\nEu [Bb]sei, todas [Gm]batalhas Ele [A]venceu.\nEu [Dm]sei que Seu amor [C]é puro.\nEu [Bb]sei que [Gm]nEle eu posso c[A]onfiar."
  },
  {
    "id": "pib_soberano",
    "title": "Soberano",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 53",
    "chordsLyrics": "Sobe[G]rano és, Senhor,\nO [Bm]grande “El Shadai”.\nEst[C]rela da m[Am]anhã, Suprem[D]o és.\n\nSanto, [G]Santo és, Oh Deus.\nGlória e [Bm]Majestade és.\nSobre os [C]céus Tu és Senhor,\nAm D (C D)\nAbsoluto em Teu poder.\n\nNós Te ad[G]oramos,\nCom a [Bm]força que há [Em]em Ti,\n[Bm]Onipotente [C]Deus.\nSomo[Am]s livres para [D]Te adorar.\n\nNós Te ex[G]altamos,\nPor[Bm]que Tu és [Em]Senhor.\nPro[Bm]strado eu que[C]ro ser\nUm [D]vaso em Teu [G]louvor. [D]"
  },
  {
    "id": "pib_sobre_as_ondas",
    "title": "Sobre as Ondas",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 54",
    "chordsLyrics": "Oh, Por[G]que duvidar,\nSobre a[C]s ondas do mar,\nQuando [G]Cristo o [Em]caminho [F] [D]abrir?\nQuando [G]forçado és,\nContra [C]as ondas lutar,\nSeu [G]amor bem te [D]quer [G]reve[C]la[G]r. [D]\n\n|: Solta o [G]cabo da nau,\nToma o [C]remo nas mãos,\nE na[G]vega co[Em]m fé em J[F]es[D]us.\nE en[G]tão tu verás, que [C]bonança se faz.\nPois com [G]Ele, [D]seguro [G]serás[C]. [G]:| [D]\n\n2. Ondas [G]vêm te assustar,\nTempes[C]tades no mar,\nDa mo[G]ntanha [Em]o Mestre [F]te [D]vê.\nE na [G]tribulação, [C]Ele vem socorrer,\nSua [G]mão bem [D]te pode [G]sus[C]te[G]r. [D]\n\n3. Quando [G]pedes mais fé,\nEle [C]ouve, Oh crê!\nMesmo [G]sendo [Em]em trib[F]ula[D]ção.\n\nQuando a [G]mão de poder,\nO te[C]u ego tirar,\nSobre a[G]s ondas [D]poderás [G]an[C]d[G]ar[D]."
  },
  {
    "id": "pib_solucao",
    "title": "Solução",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 55",
    "chordsLyrics": "Se vo[G]cê\nNão sabe se está certo [D]ou errado.\nO que fa[C]zer,\nSe a [D]vida só te deixa em [G]pecado?\nTanta ilusão, [G7]invade o teu [C]coração,\nSó tens tristeza e[G]m tu’alma.\n[D]Ainda não tens sa[G]lvaç[D]ão.\n\nPor que [G]sofrer,\nSe Cristo pode entrar em [D]tua vida ?\nE te faz [C]viver,\nSa[D]rando em você a [G]ferida.\n\nVem, por favor,\n[G7]Não desanimes [C]agora não.\n\nEu sei que parece [G]difícil,\n[D]Mas ainda tem so[G]lução.\n\nDeus me fez [D]viver.\nTo[C]mou o meu ser em [G]pecado,\nSarou as feridas [C]do meu coração,\nE [D]leve tornou-se [G]meu fardo.:|\n\nNa rude [D]cruz,\nGa[C]nhou a coroa de [G]espinhos,\nLevou sobre si, nossa[C]s dores,\nSof[D]reu tão calado e [G]sozinho.\n\nSolo: [D] [C] [G] / [G] [C] [D] [G] [D]\n\nPor que [G]sofrer ... Canta refrão"
  },
  {
    "id": "pib_somente_a_um_deus_assim",
    "title": "Somente a um Deus Assim",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 64",
    "chordsLyrics": "Intro: [G] [D] [Em] [C]\n\nEu [G]nunca louvar[D]ei\nA cria[Em]tura ou a [C]homem\nPara os [G]reinos que há aq[D]ui\n\nEu nunca\nDar[C]ei meu coração ou [D]cantarei\n\nPois a [G]minha devoç[D]ão\nMeu cora[Em]ção e minha [C]vida\nSão pra Aq[G]uele que mor[D]reu\nNaquela cr[C]uz [D]\n\n[G]|: Somente a um Deus as[D]sim\nPode[Em]ria eu louvar [C]e me dedicar\nSom[G]ente ao que é Rei dos [D]reis\nEu me [Em]ajoelharei [C]e me entregarei :|\n\nAo [Am]meu Cria[G/B]dor, meu P[C]ai Salvad[Em]or, [D]\nO [Am]meu Rede[G/B]ntor, o [C]Restaurad[Em]or [D]\n[Am]Apenas a um [G/B]Deus ass[D]im\nDarei meu louv[G]or [D] [Em] [C]"
  },
  {
    "id": "pib_tal_e_a_paz",
    "title": "Tal É a Paz",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 49",
    "chordsLyrics": "Tal é a [C]paz\nQue já me [F]invade o [C]coração.\nTal é o [F]amor\nQue só me [C]faz agra[G]decer,\nE ador[F]ar, e exal[E]tar e bend[Am]izer [F]\nAquele [C]que se entre[G]gou por [C]mim.\n[F] [Em] [Dm] [C]\n\n[F]Glória (pra sempre canto)\n[C]Glória (pra sempre, sempre)\n[F]Glória a [G]Ti, Se[C]nho[C7]r."
  },
  {
    "id": "pib_te_adorar",
    "title": "Te Adorar",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 115",
    "chordsLyrics": "Intro: [F] [C] [Dm] [Bb] 2x\n\n[F]Senhor, eu [C/E]sei que eu preciso\n[Bb]Ir em Tua casa e [C]Te adorar\n[F]Senhor, eu [C/E]sei que necessito\nBus[Bb]car Tua presença\nEu sei que [C]vou Te encontrar\n(Repete)\n\n[Dm]Alegrei-me quando dis[C]seram:\nVamos à [Bb]casa do Senhor\n[Dm]De todo coração eu me ent[C]rego\nOlhando pro [Bb]alvo (Yeah)\n\n[F]Senhor, o que eu qu[C]ero é Te exaltar\n[Dm]Senhor, o que eu q[Bb]uero é Te louvar\n[F]Senhor,\nAos Teus [C]pés eu quero me prostrar\n[Dm]E Te adora[Bb]r, Senhor.\n\n(Introdução)\n\n(Repete do início)"
  },
  {
    "id": "pib_te_adorar_e_o_meu_prazer",
    "title": "Te Adorar É o meu Prazer",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 105",
    "chordsLyrics": "Intro: [E] [B] [A] (2X)\n\nSenh[E]or, quero vi[B/D#]ver pra Teu lou[C#m]vor\nTe entre[G#m]gar tudo o que [F#m]sou\nCom meu vi[E/G#]ver Te exaltar[A]ei\nAmado R[B]ei dos reis\n\nSenh[E]or, Tua ve[B/D#]rdade vive[C#m]rei\nE em santi[G#m]dade servi[F#m]rei\nMinha her[E/G#]ança está em [D]Ti [B/D#]\n\nTe ador[A]ar, Senhor, é o meu pra[B/D#]zer\nTe entron[G#m]izar, Senhor, [G#]Te bendi[C#m]zer\nMinha pai[F#m]xão está em [E/G#]Ti\nMeu cora[A/C#]ção está em [B]Ti\n\nTe ador[A]ar, Senhor, é o meu pra[B/D#]zer\nTe entron[G#m]izar, Senhor, [G#]Te bendi[C#m]zer\nMinha pai[F#m]xão está em [E/G#]Ti\nMeu cora[A/C#]ção está em [B]Ti\nSen[C#m]hor [B] [A]"
  },
  {
    "id": "pib_te_agradeco",
    "title": "Te Agradeço",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 56",
    "chordsLyrics": "Por [D]tudo o que tens [G]feito\nPor [D]tudo o que vais fa[A]zer\nPor [D]Tuas pro[Am]messas e [G]tudo o que és\nEu [D]quero Te agrade[A]cer\nCom todo o meu [G]ser. [D]\n\nTe agrad[G]eço, meu Sen[D]hor\nTe agrad[G]eço, meu Sen[D]hor (2x)\n\nTe agrad[D]eço por me liber[Am]tar e sal[D]var\n[G]Por ter morrido [G/D]em meu lugar\nTe agrad[D]eç[G]o\nJesus, te agrad[D]eço [G]\nEu te agra[D]deç[G]o\nTe agrad[E]e – [D]ço."
  },
  {
    "id": "pib_te_amo_rei",
    "title": "Te Amo, Rei",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "abertura",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 56",
    "chordsLyrics": "Te [E]amo, Rei e le[B]vanto [C#m]a voz\nPra [A]Te [G#m]lou - [F#m]var e a [A]Ti ca[B]ntar.\nE[E]xulte, ó Rei, em [B]meu [C#m]louvor.\nDeixe ser um [A]doce [B]som\nAo Teu ou[E]vir.\n(Igual)\nTe amo, Rei e levanto as mãos\nPra Te adorar e alegrar-me em Ti.\nExulte, ó Rei, na adoração\nCom a voz e minhas mãos louvarei."
  },
  {
    "id": "pib_te_exaltamos",
    "title": "Te Exaltamos",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "B",
    "rhythmLabel": "Cifra completa · p. 105",
    "chordsLyrics": "[B]Te exalt[E]amos, Sen[C#m]hor, Todo-Pode[F#]roso\n[B]Aquele que [E]era, que [C#m]é e que há de [F#]vir\n\n[B]Só Tu és [E]digno, nosso [C#m]Deus\nCriador do Univ[F#]erso\n[B]De receb[E]er a glória e a [C#m]força\nPara todo o [F#]sempre\n\n(Repete do início)\n\n[B]Amém.[A].. A[G#m]mém..[F#]. (4 vezes)\n\nPor que todas as c[B]oisas\nTu criaste, [E]sim\nPor causa da Tua vo[C#m]ntade\nVieram a exis[F#]tir"
  },
  {
    "id": "pib_te_louvarei",
    "title": "Te Louvarei",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 57",
    "chordsLyrics": "[E]Te louv[B7]arei\nTe bend[A]irei, contin[E]uamente.\nTeu é o [B7]poder. Teu é o [A]domínio.\nTua é a [B7]glória[E].\n\nTu que m[B7]e fazes vi[A]torioso,\nMais do qu[E]e vencedor.\nTua [B7]palavra não pas[A]sará.\nGrande é o S[B7]enhor.\n\nTu que [A]vais diante [B]de mim,\nEndir[G#m]eitando caminh[E]os to[E7]rtos.\nTu que [A]quebras as portas [B]de bronze\nE desp[G#m]edaças os ferrolhos [E]de [E7]ferro.\n\nO Sen[A]hor quebra os [B]grilhões.\nO Se[G#m]nhor liberta o[E]s corações.\n\nDerra[A]mada [C#m]está\nA [A]Sua un[B]ção sob[G#m]re nós. [E7]Aleluia!\nFl[A]uindo [C#m]está\nO Es[A]pírito [B]Santo ent[E]re nós."
  },
  {
    "id": "pib_toda_sorte_de_bencaos",
    "title": "Toda Sorte de Bênçãos",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "celebracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 106",
    "chordsLyrics": "Intro: [A] [E/A] [F#m] [D] [A] [E] [D] (4X)\n\nPor onde eu [A]for a Tua [E/A]benção m[D]e seguirá [A]\nOnde eu [E/A]colocar as [D]minhas mãos\nProsperar[A]á\nA minha en[E/A]trada e a minha sa[D]ída\nBendita ser[A]á\nPois sobre [E/A]mim há uma prome[D]ssa\n[Bm]Prospera[F#m]rei , [Bm]transborda[F#m]rei\n\nOs meus cel[A]eiros farta[E/A]mente [D]se encher[A]ão\nA minha [E/A]casa terá [D]sempre Tua provis[A]ão\nOnde eu pu[E/A]ser a planta d[D]os meus pés\nPossuir[A]ei\nPois sobre [E/A]mim há uma prome[D]ssa\n[Bm]Prospera[F#m]rei , [Bm]transborda[F#m]rei\n\nPara di[A]reita[E], para es[F#m]querd[D]a\nÀ minha fr[A]ente[E], e para [D9/F#]trás\n(Repete)\n\nPor todo [A]lado [E], [F#m]sou [D]abenço[A]ad[E]o [F#m]\nEm [D]tudo que eu [A]faç[E]o [F#m]\nSou [D]abenço[A]ad[E]o [F#m] [D]\n\nToda [A]sorte [E]de [F#m]bênçãos [D]\nO Sen[A]hor prepar[E]ou para [F#m]mim\nE em [D]todas [A]as [E]coisa[F#m]s [D]\nEu sou m[A]ais do [E]que venced[D]or\n\nPor todo lado..."
  },
  {
    "id": "pib_todos_devem_conhecer",
    "title": "Todos Devem Conhecer",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 57",
    "chordsLyrics": "Todos devem conh[F]ecer\nTodos devem con[Dm]hecer\nTodos devem con[Gm]hec[C]er\nQuem é J[F]esu[Bb]s. [F](Repete)\n\n[F]Ele é o Lírio [Bb]do Vale,\n[F]A estrela da m[C]anhã.\n[F]Ele é o pão [Bb]da vida.\n[F]Todos [C]devem con[F]hec[Bb]er[F]."
  },
  {
    "id": "pib_tu_es_santo",
    "title": "Tu És Santo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 108",
    "chordsLyrics": "Tu és [D]Santo (Tu és Santo)\nPoder[G]oso (Poderoso)\nTu és [Em]Digno (Tu és Digno)\nDe adoraç[A]ão (De adoração)\nEu Te [D]sigo (Eu Te sigo)\nEu Te [G]ouço (Eu Te ouço)\nPara [Em]sempre (Para sempre)\nTe [A]amar[D]ei (Te [A]amar[D]ei)\n\nE eu [G]canto e [A]louvo\n(Ele é o meu Senhor, Ele é o Rei dos reis)\nAo [Bm]Rei que é [D]Digno\n(Ele é o Pai de amor, Poderoso Deus)\nEu o [G]amo e ad[A]oro\n(É o Emanuel, É o Grande Eu Sou)\nDiante [Bm]dEle, eu me pr[D]osto\n(Ele é o Cordeiro que me salvou)\nE eu [G]canto e [A]louvo\n(Ele vivo está, Ele ressurgiu)\nAo [Bm]Rei que é [D]Digno\n(Sempre reinará, Ele sempre existiu)\nEu o [G]amo e ad[A]oro\n(Ele é o Alfa, Ômega, Início e Fim)\n\nDiante [Bm]dEle, eu me pr[D]osto\n(Salvador e Messias, Amigo pra mim)\nPríncip[G]e da Paz\nSó por [Em]Ele eu viver[D]ei\n\n(Tu és Santo...)\n(Canta o coro)\n\nEle é o [G]meu Senhor, Ele é o [A]Rei dos reis\nEle é o [Bm]Pai de amor, Poder[D]oso Deus\nÉ o Em[G]anuel, É o Gr[A]ande Eu Sou\nEle é [Bm]o Cordeiro que [D]me salvou\nEle [G]vivo está, Ele [A]ressurgiu\nSempre [Bm]reinará, Ele [D]sempre existiu\nEle é o [G]Alfa, Ômega, In[A]ício e Fim\nSalva[Bm]dor e Messias, A[D]migo pra mim\n\nPríncip[G]e da Paz\nSó por [Em]Ele eu viver[D]ei\n(repete)\n\nUôo, uôo, ôoou!\n(4x)"
  },
  {
    "id": "pib_tua_e_senhor_a_vitoria",
    "title": "Tua É, Senhor, a Vitória",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "cantico-biblico",
    "moment": "celebracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 58",
    "chordsLyrics": "[E]Tua é, Senhor, a [B]vitória,\nA [D]honra, o poder e [A]a glória.\n\n[Am]Teu, Senhor, é o domínio\n[E]E a [G#m]majes[C#m]tade.\n[F#m]Teu, Senhor, é o reino em [B]verdade.\n\nRe[A]cebe a minha [B]adoração\nE [G#m]enche[Ab]-me com [C#m]Tua unção.\nRe[A]cebe o meu lo[E]uvor,\nRe[A]cebe a minha [B]vida, Oh, [C#m]Senhor.\nRe[A]cebe a minha [B]vida, Oh, Se[E]nhor."
  },
  {
    "id": "pib_tua_graca_me_basta",
    "title": "Tua Graça Me Basta",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 107",
    "chordsLyrics": "Intro: [C#m] [B] [A] [F#m] [C#m] [B] [A] [B]\n\n[E9]Eu não preciso ser reconhecido [A9]por ninguém\n[E9]A minha glória é fazer com que conh[A9]eçam a Ti\n[C#m]E que di[C#m]minua [B] [A9]eu, pra que Tu cr[A]esç[E/G#]as, Sen[F#m]hor, mais e ma[B]is\n\n[E9]E como os serafins que cobrem o rosto [A9]ante a Ti\n[E9]Escondo o rosto pra que vejam Tua [A9]face em mim\n[C#m]E que di[C#m]minua [B] [A9]eu, pra que Tu cr[A]esç[E/G#]as, Sen[F#m]hor, mais e ma[B]is\n\nNo Santo dos [A9]Santos, a fum[A]aça [E/G#]me es[F#m]conde\nSó Teus olhos me [C#m]vêem, de[B9]baixo [E/G#]de Tuas [A9]asas\n[A]É o [E/G#]meu [F#m]abrigo, meu lugar se[C#m]creto\nSó Tua gr[B]aça me [A9]basta e Tua pres[B]ença é o meu praz[E]er [A9]\n\n[E] [A9] [B] [E] [A9] [B]\n(Repete do início)\n\nSolo: [E] / [A] / [E] / / [F#m] / [C#m] / [B9] / [A] / [E] / / [F#m]\n\n(Canta o coro)\n\nPassagem: [A9] / [F#m] / [E] / [B] (2x)\n\nTua pres[A9]ença, Tua pre[F#m]sença é o meu prazer\nTua pres[E]ença, Tua pres[B]ença é o meu prazer\n\n(Repete o coro)"
  },
  {
    "id": "pib_um_dia_lindo",
    "title": "Um Dia Lindo",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "C",
    "rhythmLabel": "Cifra completa · p. 58",
    "chordsLyrics": "[C]Um dia lindo, alme[F]jo eu e[F]nc[F#]ont[G]rar.\n[G]A eterna glória que pr[F]om[Em]etid[Dm]a [C]está.\n[C]Gozo e alegria,\nPosso [F]então eu sen[F]tir[F#], [G]\n[G]Pois Jesus Cristo já [F]es[Em]tá [Dm]por [C]vir.\n\n[C]Jesus virá (Ele virá!)\n[Dm]Outra vez aq[F]ui, Jesus [G]virá.\nJesus virá mais outra [F]ve[Em]z [Dm]aqui[C].\nPor [C]isso todos juntos,\n[Dm]Em um só lou[F]vor,\nCantemos [G]sim, cantemos todos:\n“Ele é o [F]no[Em]sso [Dm]Sen[C]hor.” [G]\n\n[C]Ele veio ao mundo\nPara ser [F]Príncipe da [F]paz[F#]. [G]\n[G]Ele foi tentado,\nMas não p[F]ec[Em]ou [Dm]jama[C]is[C]. [G]\n[C]A sua vida foi um [F]exemplo [F] [F#]de [G]amor.\n[G]Por isso eu canto:\n“Ele é o [F]no[Em]sso [Dm]Se[C]nhor.”"
  },
  {
    "id": "pib_unica_razao",
    "title": "Única Razão",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "E",
    "rhythmLabel": "Cifra completa · p. 59",
    "chordsLyrics": "[E]És Tu ún[B]ica razão\nDa minha [C#m]adoração, oh! [A]Jesus.\n[E]És Tu ún[B]ica esperança\nQue me [C#m]alegro em ter, oh! [A]Je[G#m]sus.\n\n[F#m]Confiei em Ti, fui [B]ajudado.\n[F#m]Tua salvação tem me [B]alegrado.\n[E]Hoje, há gozo em m[B]eu coração.\nCom meu [C#m]canto Te lou[B]varei.\n\n[F#]Eu Te louv[C#]arei! [F#]Te glorific[B]are[C#]i!\n[F#]Eu Te louv[C#]arei, meu bom [B]Jesus!\n\nSolo/Baixo: [E] [A] [B] / [E] [A] [B]\n\n[E]Em todo [A]o tempo Te lo[B]uvarei!\n[E]Em todo [A]o tempo Te ad[B]or[C#]are-ei!\n\n(Repete refrão)\n\n[G]Eu Te louva[D]rei! [G]Te glorific[C]are[D]i!\n[G]Eu Te louva[D]rei, meu Bom Je[C]sus!"
  },
  {
    "id": "pib_vamos_cantar_e_viver_o_amor",
    "title": "Vamos Cantar e Viver o Amor",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "comunhao",
    "keySignature": "G",
    "rhythmLabel": "Cifra completa · p. 60",
    "chordsLyrics": "Vamos can[G]tar e viver o amor,\nEste é o mandamento do Sen[Am]hor.\nQuem não ama não conhece a D[C]eus,\nPorque D[D]eus é am[G]or.\n\n[C]Se você me ama, meu irmão,\nEs[Bm]tenda para mim a sua mão,\nEs[Am]tampe no seu rosto um sorr[D]iso,\nE [G]dê-me um abraço de perd[G7]ão.\n\nEssa aleg[G]ria não vai mais sa[C]ir,\nEssa aleg[D]ria não vai mais sa[G]ir,\nEssa aleg[G]ria não vai m[G7]ais sa[C]ir,\nDe [D]dentro do meu co[C]ra[D]çã[G]o.\n\nNão, não, [G]não! Não vai mais sa[C]ir\nNão, não, [D]não! Não vai mais sa[G]ir,\nNão, não, [G]não! Não vai ma[G7]is sa[C]ir,\nDe [D]dentro do meu coraç[G]ão.\n\nLá no monte Hore[G]be a sarça ard[D]ia\nLá no monte Horebe a sarça ard[G]ia.\n\nMois[G]és queria saber\nPorque não consum[D]ia\n\nMoisés queria saber\nPorque não consum[G]ia.\nOuvia a voz do céu que lhe diz[D]ia...\nOuvia a voz do céu que lhe diz[G]ia:\n“[C]Tira, tira, tira\nA sand[G]ália dos teus [Em]pés,\nPorq[Am]ue o lugar que pi[D]sas, [G]Santo [C]é.” [G7](BIS)\n\n[G]Dê um sor[Am]riso [D]só, sorriso ab[G]erto, [Em]só.\nSorriso [Am]certo, ch[D]eio de am[G]or. (BIS)\n\nQuem tem Jes[D]us gosta de cant[G]ar.\nVive [Em]sempre so[Am]rrindo,\nMesmo qu[D]ando não [G]dá.\nTropeça aqu[D]i, Oh! Cai acol[G]á.\n\n|: Mas dep[Em]ressa le[Am]vanta\nE com[D]eça a cant[G]ar :| 4x"
  },
  {
    "id": "pib_vejo_que_a_vitoria",
    "title": "Vejo que a Vitória",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "celebracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 59",
    "chordsLyrics": "[A]Vejo que a vitória do [C#m]Senhor\nE[F#m]stá chegando aqui neste [Bm]lug[Bm]ar[A].\nO [D]povo acreditou\nO [A]povo [G#m]profe-t[F#m]i-zou\nE a [Bm]vitória veio\nEm [E]nome do Se[A]nhor!\n\n[G]Esta casa se[D]rá chamada:\nCasa de [A]oração.\n[G]Esta casa se[D]rá chamada:\nCasa de lou[A]vor[Em]. [A]\nE [D]todo o joelho se [E]dobrará\nE [C#m]toda a língua co[F#m]nfessará\nQue Jesus [Bm]Cristo [E]é o Sen[F#]hor!\n\nVejo [A]Deus presente aqui nest[C#m]e lugar\n[F#m]Operando em nossos co[Bm]raçõ[Bm]es. [A]\nNão de[D]vemos nunca duvidar\nMas po[A]demos nEl[G#m]e desc[F#m]ansar\nPorque a [Bm]vitória é nossa\nEm [E]nome do Se[A]nhor"
  },
  {
    "id": "pib_ventos_de_avivamento",
    "title": "Ventos de Avivamento",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "A",
    "rhythmLabel": "Cifra completa · p. 61",
    "chordsLyrics": "O [A]meu coração tem [C#m]anseio\nDe ver Tu[F#m]a gló[E]ria * [D]Enchendo a terra\nComo a[A]s águas cobrem [G]o [E]mar.\n\nDe [D]ver se cumprindo [C#m]na igreja\nA promessa qu[F#m]e diz:\n“A[D]quele que crer,\nObra[Bm]s ainda maiores [E]fará[E7]”.\n\nO [A]muito que nós tem[C#m]os visto\nNão passam [F#m]de gotas,\nD[D]iante daquilo [Bm]que podes\nE queres [E]fazer.\n\nOh! Faz ch[D]ove[C#m]r, Se[F#m]nhor!\n[A]Águas que reguem [E]a terra,\nQue [C#]façam brotar as [F#m]sementes\nDos [D]frutos de um Aviv[E]amento.\nOh! Faz cho[D]ve[C#m]r, Sen[F#m]hor!\nAt[A]ende o Teu povo que [E]clama,\nQue an[C#]seia por ver o Te[F#m]u braço\nAg[D]indo com poder e [E]graça\nEm nossa na[A]ção."
  },
  {
    "id": "pib_vim_para_adorar_te",
    "title": "Vim para Adorar-Te",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "adoracao",
    "keySignature": "F",
    "rhythmLabel": "Cifra completa · p. 109",
    "chordsLyrics": "Intro: [F] [C] [Gm] [Bb9] [F] [C] [Bb9]\n\n[F]Luz das naç[C]ões, que di[Gm]ssipa as [Bb9]trevas\n[F]Abre os meus [C]olhos [Bb9]pra ver\n[F]Lindo Tu [C]és, eu só [Gm]quero ado[Bb9]rar-Te\nD[F]ar os meus [C]dias pra [Bb9]Ti\n\n[coro]\nVim para adora[F]r-Te, vim para prost[C/E]rar-me\nVim para diz[F/A]er-Te: És meu [Bb9]Deus\nTotalmente am[F]ável, totalmente [C/E]digno\nÉs maravil[F/A]hoso para [Bb9]mim\n\n[F]Rei sobre [C]todos, Tu [Gm]és Exal[Bb9]tado\n[F]Entroniz[C]ado [Bb9]nos céus\nH[F]umildem[C]ente, vi[Gm]este a [Bb9]Terra\n[F]Se entreg[C]ou por [Bb9]amor\n\n(Canta o coro)\n\nNão [C]saber[Dm]ei quan[Bb9]to custou\nVer m[C]eus pe[Dm]cados [Bb9]lá na cruz\nNão [C]saber[Dm]ei quan[Bb9]to custou\nVer m[C]eus pe[Dm]cados [Bb9]lá na cruz\n\nNão [C/E]saber[F]ei quan[Bb9]to custou\nVer [C/E]meus pec[F]ados [Bb9]lá na cruz\nNão [C/E]saber[F]ei quan[Bb9]to custou\nVer [C/E]meus pec[F]ados [Bb9]lá na cruz\n\n(Canta o coro)"
  },
  {
    "id": "pib_vou_servir_te",
    "title": "Vou Servir-Te",
    "artist": "Livro de Corinhos · PIB Cruzeiro do Sul",
    "category": "corinho-tradicional",
    "moment": "consagracao",
    "keySignature": "D",
    "rhythmLabel": "Cifra completa · p. 62",
    "chordsLyrics": "Vou se[D]rvir-[G]te, porque [D]Te [Bm]amo.\nNova [A]vida des[C#]te a [D]mim.\nNada e[D]u [G]era, mas Tu me [D]ach[Bm]aste.\nNova [A]vida deste [D]a mi[D7]m.\n\n[G]Mágoas, vid[F#m]as tris[Bm]tes.\nEis por[A]que Tu [D]foste [D7]ao Calvário.\n[G]Eras o que eu [F#m]ansiav[Bm]a.\nNova [A]vida deste [D]a mim."
  }
];
