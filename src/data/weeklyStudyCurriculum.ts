export interface WeeklyStudyTemplate {
  title: string;
  description: string;
  verseRef: string;
  verseText: string;
  checklist: string[];
}

/**
 * Curated supplemental biblical studies for couples (weeks 3, 4, and 5 of each month)
 * aligned with the 12 monthly themes of GP Aliança com Deus.
 * Combined with the 2 core studies per month (24), this yields up to 60 unique studies/year
 * so every single week in "Estudo Semanal" mode has its own original theme, description, and verse.
 */
export const WEEKLY_STUDY_SUPPLEMENTS: Record<number, WeeklyStudyTemplate[]> = {
  // 1 — JANEIRO: União e Aliança
  1: [
    {
      title: 'Cordão de três dobras: Cristo no meio de nós',
      description: 'Fortalecendo a unidade espiritual do casal diante dos desafios e escolhas do novo ano.',
      verseRef: 'Eclesiastes 4:12',
      verseText: 'O cordão de três dobras não se rompe com facilidade.',
      checklist: ['Confirmar casa anfitriã', 'Enviar lembrete ao grupo no dia anterior'],
    },
    {
      title: 'Prioridades do lar: tempo de qualidade a dois',
      description: 'Protegendo a agenda do casamento para que a rotina não esfrie a comunhão do casal.',
      verseRef: 'Efésios 5:15-16',
      verseText: 'Tenham cuidado com a maneira como vocês vivem; que não seja como insensatos, mas como sábios, aproveitando ao máximo cada oportunidade.',
      checklist: ['Confirmar casa anfitriã', 'Compartilhar pergunta prática para conversa do casal'],
    },
    {
      title: 'Renovando votos e compromissos diários',
      description: 'Pequenas atitudes de fidelidade, cuidado e honra que sustentam a aliança todos os dias.',
      verseRef: 'Rute 1:16',
      verseText: 'Aonde fores irei, onde ficares ficarei! O teu povo será o meu povo e o teu Deus será o meu Deus!',
      checklist: ['Confirmar casa anfitriã', 'Momento de oração de mãos dadas entre os casais'],
    },
  ],

  // 2 — FEVEREIRO: Finanças do Lar
  2: [
    {
      title: 'Contentamento e gratidão contra o consumismo',
      description: 'Encontrando paz no que Deus já proveu e alinhando o estilo de vida do lar com sabedoria.',
      verseRef: '1 Timóteo 6:6',
      verseText: 'De fato, a piedade com contentamento é grande fonte de lucro.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Decisões financeiras em unidade e transparência',
      description: 'Como conversar sobre dinheiro sem brigas, construindo confiança mútua e objetivos claros.',
      verseRef: 'Amós 3:3',
      verseText: 'Duas pessoas andarão juntas se não estiverem de acordo?',
      checklist: ['Confirmar casa anfitriã', 'Separar 10 minutos para troca de boas práticas'],
    },
    {
      title: 'Generosidade que abençoa e multiplica',
      description: 'Praticando a fidelidade nos dízimos, ofertas e no socorro a quem precisa com alegria.',
      verseRef: '2 Coríntios 9:7',
      verseText: 'Cada um dê conforme determinou em seu coração, não com pesar ou por obrigação, pois Deus ama quem dá com alegria.',
      checklist: ['Confirmar casa anfitriã'],
    },
  ],

  // 3 — MARÇO: Perdão e Restauração
  3: [
    {
      title: 'Quebrando o orgulho: o poder de pedir perdão',
      description: 'Cultivando humildade no casamento para reconhecer falhas depressa e proteger a paz.',
      verseRef: 'Tiago 5:16',
      verseText: 'Portanto, confessem os seus pecados uns aos outros e orem uns pelos outros para serem curados.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Graça diária nas pequenas imperfeições',
      description: 'Aprendendo a cobrir falhas cotidianas com paciência, mansidão e amor constante.',
      verseRef: '1 Pedro 4:8',
      verseText: 'Sobretudo, amem-se sinceramente uns aos outros, porque o amor perdoa muitíssimos pecados.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Restauração da esperança à luz da cruz',
      description: 'Celebrando o amor sacrificial de Cristo que cura feridas profundas e faz tudo novo.',
      verseRef: '2 Coríntios 5:17',
      verseText: 'Portanto, se alguém está em Cristo, é nova criação. As coisas antigas já passaram; eis que surgiram coisas novas!',
      checklist: ['Confirmar casa anfitriã', 'Momento especial de oração pelos casais'],
    },
  ],

  // 4 — ABRIL: Comunicação no Casamento
  4: [
    {
      title: 'Palavras que curam e edificam o cônjuge',
      description: 'Substituindo críticas e ironias por elogios sinceros, encorajamento e doçura no lar.',
      verseRef: 'Efésios 4:29',
      verseText: 'Nenhuma palavra torpe saia da boca de vocês, mas apenas a que for útil para edificar os outros, conforme a necessidade.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'O silêncio sábio e o tempo certo de conversar',
      description: 'Reconhecendo o momento adequado para tratar assuntos difíceis sem deixar o sol se pôr sobre a ira.',
      verseRef: 'Provérbios 15:1',
      verseText: 'A resposta calma desvia a fúria, mas a palavra ríspida desperta a ira.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Desconectando telas para reconectar corações',
      description: 'Criando momentos sem distrações digitais para conversar de verdade e olhar nos olhos.',
      verseRef: 'Provérbios 18:13',
      verseText: 'Responder antes de ouvir é estultícia e vergonha.',
      checklist: ['Confirmar casa anfitriã', 'Propor desafio semanal de conversa sem celular'],
    },
  ],

  // 5 — MAIO: Filhos e Legado
  5: [
    {
      title: 'O casamento forte como o maior presente aos filhos',
      description: 'Como o amor visível entre pai e mãe gera segurança emocional e espiritual na casa.',
      verseRef: 'Salmos 127:1',
      verseText: 'Se não for o Senhor o construtor da casa, será inútil trabalhar na construção.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Disciplina com amor, firmeza e graça',
      description: 'Equilibrando limites saudáveis e acolhimento sem provocar ira no coração dos filhos.',
      verseRef: 'Efésios 6:4',
      verseText: 'Pais, não irritem seus filhos; antes criem-nos segundo a instrução e o conselho do Senhor.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Abençoando a próxima geração em oração',
      description: 'Declarando promessas bíblicas e intercedendo pelo futuro dos filhos e das famílias do GP.',
      verseRef: 'Salmos 128:3-4',
      verseText: 'Assim será abençoado o homem que teme ao Senhor!',
      checklist: ['Confirmar casa anfitriã', 'Intercessão especial pelos filhos do grupo'],
    },
  ],

  // 6 — JUNHO: Romance e Intimidade
  6: [
    {
      title: 'Namoro eterno: cultivando a admiração mútua',
      description: 'Mantendo viva a leveza, o bom humor e o encanto de quem escolhe amar todos os dias.',
      verseRef: 'Provérbios 5:18',
      verseText: 'Seja bendita a sua fonte! Alegre-se com a esposa da sua juventude.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Protegendo o casamento das pequenas raposas',
      description: 'Identificando hábitos, descuidos e distrações sutis que roubam o carinho e a proximidade.',
      verseRef: 'Cânticos 2:15',
      verseText: 'Apanhem para nós as raposas, as raposinhas que estragam as vinhas, pois as nossas vinhas estão em flor.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Servir um ao outro com ternura e honra',
      description: 'O amor prático que coloca as necessidades do cônjuge em primeiro lugar com alegria.',
      verseRef: '1 Coríntios 13:4-7',
      verseText: 'O amor é paciente, o amor é bondoso. Tudo sofre, tudo crê, tudo espera, tudo suporta.',
      checklist: ['Confirmar casa anfitriã'],
    },
  ],

  // 7 — JULHO: Propósito e Chamado
  7: [
    {
      title: 'A casa como lugar de acolhimento e missão',
      description: 'Transformando o lar em um ambiente de paz, hospitalidade e testemunho para vizinhos e amigos.',
      verseRef: 'Atos 16:31',
      verseText: 'Creia no Senhor Jesus, e serão salvos, você e os de sua casa.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Unidade nos sonhos: caminhando na mesma direção',
      description: 'Alinhando trabalho, ministério e projetos familiares para glorificar a Deus juntos.',
      verseRef: 'Colossenses 3:23',
      verseText: 'Tudo o que fizerem, façam de todo o coração, como para o Senhor, e não para os homens.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Vencendo o desânimo na caminhada cristã',
      description: 'Encorajando um ao outro a permanecer firme na fé e no serviço ao Reino.',
      verseRef: 'Gálatas 6:9',
      verseText: 'E não nos cansemos de fazer o bem, pois no tempo próprio colheremos, se não desanimarmos.',
      checklist: ['Confirmar casa anfitriã'],
    },
  ],

  // 8 — AGOSTO: Honrar a Família
  8: [
    {
      title: 'Construindo memórias afetivas à mesa',
      description: 'Resgatando o valor das refeições em família, das conversas simples e da presença real.',
      verseRef: 'Salmos 128:2',
      verseText: 'Você comerá do fruto do seu trabalho e será feliz e próspero.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Paz e reconciliação entre parentes',
      description: 'Sendo pacificadores na família estendida com sabedoria, amor e dependência de Deus.',
      verseRef: 'Romanos 12:18',
      verseText: 'Façam todo o possível para viver em paz com todos.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Gratidão pelas raízes e bênçãos sobre o lar',
      description: 'Honrando a história dos pais e cultivando um novo ciclo de fé e respeito no casamento.',
      verseRef: 'Provérbios 23:22',
      verseText: 'Ouça o seu pai, que o gerou; não despreze sua mãe quando ela envelhecer.',
      checklist: ['Confirmar casa anfitriã'],
    },
  ],

  // 9 — SETEMBRO: Saúde Emocional
  9: [
    {
      title: 'Descanso em Deus no meio da rotina corrida',
      description: 'Aprendendo a desacelerar, respeitar limites e renovar as forças na presença de Jesus.',
      verseRef: 'Mateus 11:28',
      verseText: 'Venham a mim, todos os que estão cansados e sobrecarregados, e eu darei descanso a vocês.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Lidando com medos e inseguranças a dois',
      description: 'Criando um ambiente seguro onde marido e mulher podem abrir o coração sem julgamento.',
      verseRef: 'Isaías 41:10',
      verseText: 'Por isso não tema, pois estou com você; não tenha medo, pois sou o seu Deus.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Alegria do Senhor como força do lar',
      description: 'Cultivando esperança, apoio mútuo e um coração protegido contra o esgotamento emocional.',
      verseRef: 'Neemias 8:10',
      verseText: 'Não se entristeçam, porque a alegria do Senhor os fortalecerá.',
      checklist: ['Confirmar casa anfitriã', 'Setembro Amarelo: oração de cuidado emocional'],
    },
  ],

  // 10 — OUTUBRO: Vida de Oração
  10: [
    {
      title: 'Intercedendo pelo cônjuge todos os dias',
      description: 'Como a oração diária transforma o olhar sobre o outro e protege o casamento.',
      verseRef: '1 Tessalonicenses 5:17',
      verseText: 'Orem continuamente.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Jejum, consagração e decisões guiadas por Deus',
      description: 'Buscando a direção do Senhor antes dos grandes passos da família.',
      verseRef: 'Provérbios 3:5-6',
      verseText: 'Confie no Senhor de todo o seu coração e não se apoie em seu próprio entendimento.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Ouvindo a voz de Deus na Palavra em família',
      description: 'Passos simples para meditar na Bíblia juntos e aplicar as Escrituras no dia a dia.',
      verseRef: 'Salmos 119:105',
      verseText: 'A tua palavra é lâmpada que ilumina os meus passos e luz que clareia o meu caminho.',
      checklist: ['Confirmar casa anfitriã'],
    },
  ],

  // 11 — NOVEMBRO: Gratidão e Generosidade
  11: [
    {
      title: 'Reconhecendo as bênçãos escondidas no cotidiano',
      description: 'Trocando a reclamação por um olhar agradecido pelas pequenas fidelidades de Deus.',
      verseRef: 'Salmos 103:2',
      verseText: 'Bendiga o Senhor a minha alma! Não esqueça nenhuma de suas bênçãos!',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Agradecendo pelo cônjuge e pela nossa igreja',
      description: 'Expressando reconhecimento a quem caminha conosco na fé e na vida diária.',
      verseRef: 'Filipenses 1:3',
      verseText: 'Agradeço a meu Deus toda vez que me lembro de vocês.',
      checklist: ['Confirmar casa anfitriã', 'Dinâmica de gratidão entre os casais'],
    },
    {
      title: 'Mãos abertas: abençoando famílias neste fim de ano',
      description: 'Vivendo a generosidade prática como resposta ao amor abundante que recebemos de Cristo.',
      verseRef: 'Provérbios 11:25',
      verseText: 'O generoso prosperará; quem dá alívio aos outros, alívio receberá.',
      checklist: ['Confirmar casa anfitriã', 'Confirmar ação solidária do grupo'],
    },
  ],

  // 12 — DEZEMBRO: Esperança e Natal
  12: [
    {
      title: 'O verdadeiro sentido do Natal em família',
      description: 'Mantendo Jesus no centro das celebrações, presentes e reuniões de fim de ano.',
      verseRef: 'Lucas 2:10-11',
      verseText: 'Trago-lhes boas-novas de grande alegria: hoje lhes nasceu o Salvador, que é Cristo, o Senhor.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Renovando a esperança para a nova estação',
      description: 'Entregando os aprendizados do ano e recebendo novas forças para o ciclo que vem.',
      verseRef: 'Jeremias 29:11',
      verseText: 'Porque sou eu que conheço os planos que tenho para vocês, planos de fazê-los prosperar e de dar-lhes esperança e um futuro.',
      checklist: ['Confirmar casa anfitriã'],
    },
    {
      title: 'Fidelidade que permanece de geração em geração',
      description: 'Celebrando a bondade imutável do Senhor sobre cada casal e família do GP Aliança.',
      verseRef: 'Lamentações 3:22-23',
      verseText: 'Graças ao grande amor do Senhor é que não somos consumidos; renovam-se cada manhã; grande é a tua fidelidade!',
      checklist: ['Confirmar casa anfitriã'],
    },
  ],
};
