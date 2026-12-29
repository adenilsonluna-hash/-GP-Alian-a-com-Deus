import { AnnualStudySuggestion, AnnualThemeLibraryItem } from '../types/calendar';
import { ANNUAL_SUBTHEMES_PART_1, RawStudySeed } from './annualThemeSubthemes/part1';
import { ANNUAL_SUBTHEMES_PART_2 } from './annualThemeSubthemes/part2';
import { ANNUAL_SUBTHEMES_PART_3 } from './annualThemeSubthemes/part3';
import { ANNUAL_SUBTHEMES_PART_4 } from './annualThemeSubthemes/part4';

export const DEFAULT_INSTITUTIONAL_DESCRIPTION =
  "Um grupo de casais unidos pelo propósito de buscar a Deus, fortalecer os relacionamentos, edificar as famílias e crescer juntos na fé, por meio da Palavra, da oração e da comunhão cristã.";

const EXTRA_ANNUAL_SUBTHEMES: Record<number, RawStudySeed[]> = {
  ...ANNUAL_SUBTHEMES_PART_1,
  ...ANNUAL_SUBTHEMES_PART_2,
  ...ANNUAL_SUBTHEMES_PART_3,
  ...ANNUAL_SUBTHEMES_PART_4,
};

interface RawThemeSeed {
  number: number;
  title: string;
  studies: RawStudySeed[];
}

const RAW_ANNUAL_THEMES: RawThemeSeed[] = [
  {
    number: 1,
    title: "Deus no centro do casamento.",
    studies: [
      [
        "O casamento como projeto de Deus.",
        "Gênesis 2:18-24",
        "Compreender a origem divina do matrimônio e o propósito do Senhor ao unir homem e mulher em uma só carne.",
        "Firmar o coração do casal na verdade bíblica de que o casamento pertence a Deus.",
      ],
      [
        "Cristo como fundamento do lar.",
        "Mateus 7:24-27; Salmos 127:1",
        "Edificar a casa sobre a Rocha inabalável da Palavra de Cristo para resistir às tempestades da vida.",
        "Alinhar os valores, hábitos e prioridades do lar aos ensinamentos de Jesus.",
      ],
      [
        "O amor segundo 1 Coríntios 13.",
        "1 Coríntios 13:4-8",
        "Estudar as características práticas do amor paciente, bondoso e perseverante no convívio conjugal.",
        "Praticar atitudes diárias de amor abnegado no relacionamento entre marido e esposa.",
      ],
    ],
  },
  {
    number: 2,
    title: "Comunicação que edifica o lar.",
    studies: [
      [
        "O poder das palavras na edificação conjugal.",
        "Provérbios 18:21; Efésios 4:29",
        "Examinar como a fala construtiva fortalece o cônjuge enquanto palavras ásperas ferem a alma.",
        "Escolher expressões que transmitam graça, incentivo e segurança no lar.",
      ],
      [
        "Prontos para ouvir e tardios para falar.",
        "Tiago 1:19-20",
        "Aprender a prática bíblica da escuta atenta, sem interrupções precipitadas ou reações impulsivas.",
        "Cultivar empatia e atenção genuína durante as conversas do casal.",
      ],
      [
        "A resposta branda que desvia o furor.",
        "Provérbios 15:1-4",
        "Entender como o tom de voz manso acalma tensões e abre caminho para o entendimento.",
        "Treinar respostas equilibradas e respeitosas mesmo em momentos de desacordo.",
      ],
    ],
  },
  {
    number: 3,
    title: "Perdão e restauração no casamento.",
    studies: [
      [
        "Perdoar assim como Cristo nos perdoou.",
        "Efésios 4:31-32; Colossenses 3:13",
        "Compreender que o perdão no lar nasce da consciência da graça abundante que recebemos de Jesus.",
        "Liberar perdão verdadeiro sem exigir perfeição do cônjuge.",
      ],
      [
        "A raiz de amargura e seus perigos no lar.",
        "Hebreus 12:14-15",
        "Reconhecer como ressentimentos guardados envenenam a paz doméstica e contaminam toda a família.",
        "Arrancar mágoas antigas através da confissão, oração e renúncia ao rancor.",
      ],
      [
        "Arrependimento sincero e mudança de atitude.",
        "Provérbios 28:13; 2 Coríntios 7:10",
        "Diferenciar o pedido de desculpas superficial do arrependimento genuíno que gera frutos.",
        "Assumir responsabilidades pessoais com humildade e disposição para mudar.",
      ],
    ],
  },
  {
    number: 4,
    title: "Fidelidade e aliança diante de Deus.",
    studies: [
      [
        "A santidade do leito matrimonial.",
        "Hebreus 13:4; 1 Tessalonicenses 4:3-5",
        "Estudar o valor que Deus atribui à pureza, à honra e à exclusividade no casamento.",
        "Guardar o relacionamento conjugal em integridade e temor ao Senhor.",
      ],
      [
        "Alegra-te com o cônjuge da tua mocidade.",
        "Provérbios 5:15-19; Eclesiastes 9:9",
        "Cultivar encantamento, zelo e satisfação no próprio casamento como proteção contra tentações.",
        "Investir continuamente no afeto e na exclusividade do vínculo conjugal.",
      ],
      [
        "Fidelidade nos pensamentos e nos olhos.",
        "Jó 31:1; Mateus 5:27-28",
        "Compreender que a lealdade começa na mente, no coração e na disciplina do olhar.",
        "Estabelecer barreiras saudáveis para preservar a pureza interior.",
      ],
    ],
  },
  {
    number: 5,
    title: "Amor prático no cotidiano do casal.",
    studies: [
      [
        "Amar não só de palavras, mas de fato e em verdade.",
        "1 João 3:18",
        "Traduzir o amor cristão em gestos concretos de cuidado, atenção e disponibilidade diária.",
        "Praticar ações semanais intencionais que expressem amor visível ao cônjuge.",
      ],
      [
        "Pequenos gestos que mantêm a chama acesa.",
        "Cantares 8:6-7; Provérbios 15:30",
        "Descobrir como gentileza, carinho e atenção aos detalhes renovam o prazer da convivência.",
        "Resgatar a cortesia e a ternura na rotina do lar.",
      ],
      [
        "Carregando os fardos um do outro.",
        "Gálatas 6:2; Romanos 15:1-2",
        "Apoiar o cônjuge em dias de cansaço físico, pressão profissional ou fragilidade emocional.",
        "Tornar o casamento um porto seguro de alívio e encorajamento.",
      ],
    ],
  },
  {
    number: 6,
    title: "Oração como sustento da família.",
    studies: [
      [
        "O altar de oração dentro de casa.",
        "Gênesis 12:7-8; 1 Timóteo 2:8",
        "Aprender com Abraão a levantar um altar onde quer que a família arme a sua tenda.",
        "Consagrar o lar diariamente pela oração fervorosa do casal.",
      ],
      [
        "Orando um pelo outro com constância.",
        "Tiago 5:16; Efésios 6:18",
        "Interceder especificamente pelas lutas, decisões, saúde e vida espiritual do cônjuge.",
        "Substituir reclamações por intercessão perseverante pelo cônjuge.",
      ],
      [
        "A oração dos pais pelos filhos.",
        "Jó 1:5; 1 Crônicas 29:19",
        "Cobrir o futuro, a mente, as amizades e o chamado espiritual dos filhos em oração.",
        "Criar um caderno ou rotina semanal de intercessão pelos filhos e gerações.",
      ],
    ],
  },
  {
    number: 7,
    title: "Finanças familiares à luz da Bíblia.",
    studies: [
      [
        "Deus como dono e nós como mordomos fiéis.",
        "Salmos 24:1; 1 Crônicas 29:11-14",
        "Reconhecer que todos os recursos vêm do Senhor e devem ser administrados com responsabilidade.",
        "Alinhar a visão financeira do casal ao princípio bíblico da mordomia.",
      ],
      [
        "Transparência financeira e unidade no orçamento.",
        "Amós 3:3; Provérbios 27:23-24",
        "Construir um planejamento financeiro conjunto, sem segredos, acusações ou gastos ocultos.",
        "Realizar reuniões mensais de orçamento em clima de paz e cooperação.",
      ],
      [
        "Honrando ao Senhor com as primícias e a generosidade.",
        "Provérbios 3:9-10; 2 Coríntios 9:6-8",
        "Praticar a fidelidade nos dízimos e ofertas com coração alegre, livre da avareza.",
        "Colocar o Reino de Deus em primeiro lugar na administração dos bens.",
      ],
    ],
  },
  {
    number: 8,
    title: "Criando filhos no caminho do Senhor.",
    studies: [
      [
        "Filhos como herança e presente do Senhor.",
        "Salmos 127:3-5",
        "Enxergar a maternidade e a paternidade como missão sagrada confiada por Deus.",
        "Acolher e amar cada filho celebrando sua identidade única em Cristo.",
      ],
      [
        "Ensinando a Palavra no cotidiano do lar.",
        "Deuteronômio 6:6-9; 2 Timóteo 3:14-15",
        "Aproveitar conversas, passeios e rotinas para semear verdades bíblicas no coração infantil.",
        "Tornar o aprendizado das Escrituras natural, alegre e constante em casa.",
      ],
      [
        "Disciplina com amor, firmeza e equilíbrio.",
        "Provérbios 29:17; Efésios 6:4",
        "Corrigir com constância e mansidão, evitando tanto a permissividade quanto a ira que fere.",
        "Alinhar pai e mãe nos limites e critérios educativos da casa.",
      ],
    ],
  },
  {
    number: 9,
    title: "Respeito mútuo e honra no lar.",
    studies: [
      [
        "Honrando uns aos outros em preferência e amor.",
        "Romanos 12:10; Efésios 5:21",
        "Praticar a submissão mútua no temor de Cristo como fundamento da harmonia conjugal.",
        "Tratar o cônjuge com dignidade, estima e consideração constante.",
      ],
      [
        "A honra devida à esposa como coerdeira da graça.",
        "1 Pedro 3:7",
        "Compreender a ordem bíblica de viver com discernimento e honra para que as orações não sejam impedidas.",
        "Valorizar, proteger e ouvir a esposa com ternura e respeito.",
      ],
      [
        "O respeito que fortalece a liderança do marido.",
        "Efésios 5:33; Provérbios 31:11-12",
        "Descobrir como palavras de confiança e respeito encorajam o marido a crescer em Cristo.",
        "Evitar desqualificações em público ou diante dos filhos.",
      ],
    ],
  },
  {
    number: 10,
    title: "Superando crises com sabedoria bíblica.",
    studies: [
      [
        "Quando a tempestade chega à casa do casal.",
        "Marcos 4:35-41",
        "Lembrar que Jesus está no barco e tem autoridade para acalmar ventos e mares contrários.",
        "Trocar o pânico pela confiança ativa na presença de Cristo durante crises.",
      ],
      [
        "Unidos contra o problema, nunca um contra o outro.",
        "Eclesiastes 4:9-10; Mateus 12:25",
        "Identificar a armadilha de culpar o cônjuge em vez de enfrentar juntos a adversidade.",
        "Adotar postura de aliança e cooperação diante de qualquer dificuldade.",
      ],
      [
        "Buscando conselho sábio e pastoral no tempo certo.",
        "Provérbios 11:14; 15:22",
        "Vencer a vergonha de pedir ajuda antes que pequenos desgastes se transformem em rupturas.",
        "Valorizar a mentoria de casais maduros e a orientação da igreja.",
      ],
    ],
  },
  {
    number: 11,
    title: "A Palavra de Deus como bússola da casa.",
    studies: [
      [
        "Lâmpada para os pés e luz para o caminho da família.",
        "Salmos 119:105",
        "Descobrir como as Escrituras iluminam tanto as decisões de hoje quanto a direção do futuro.",
        "Consultar a Palavra regularmente como guia prático da família.",
      ],
      [
        "Como criar o hábito da leitura bíblica em casal.",
        "Josué 1:8; Salmos 1:1-3",
        "Organizar um plano simples e realista para ler e meditar na Bíblia juntos durante a semana.",
        "Iniciar uma rotina semanal de leitura compartilhada entre marido e esposa.",
      ],
      [
        "Praticantes da Palavra e não apenas ouvintes.",
        "Tiago 1:22-25",
        "Sair do conhecimento teórico para a obediência visível nas atitudes dentro de casa.",
        "Escolher uma aplicação prática após cada estudo bíblico do grupo.",
      ],
    ],
  },
  {
    number: 12,
    title: "Culto doméstico e adoração em família.",
    studies: [
      [
        "O que é o culto doméstico e por que ele transforma o lar.",
        "Deuteronômio 11:18-21; Salmos 78:4-7",
        "Compreender o valor bíblico de reunir a família para ler a Palavra, louvar e orar juntos.",
        "Estabelecer um dia e horário fixos para o culto doméstico semanal.",
      ],
      [
        "Como conduzir um culto doméstico simples e envolvente.",
        "Colossenses 3:16; 1 Coríntios 14:26",
        "Estruturar encontros breves com louvor, leitura bíblica, partilha e oração acessíveis a todas as idades.",
        "Superar a ideia de que o culto em casa precisa ser complexo ou demorado.",
      ],
      [
        "O louvor que muda a atmosfera espiritual da casa.",
        "Salmos 22:3; Atos 16:25-26",
        "Descobrir como cânticos e hinos cristãos renovam a paz, a alegria e a fé no ambiente doméstico.",
        "Encher a casa com músicas que glorificam a Deus e edificam a mente.",
      ],
    ],
  },
  {
    number: 13,
    title: "Paciência e mansidão nos relacionamentos.",
    studies: [
      [
        "Longanimidade: o fruto do Espírito no convívio diário.",
        "Gálatas 5:22-23; Efésios 4:2",
        "Compreender a paciência bíblica como força espiritual para suportar falhas com amor.",
        "Pedir ao Espírito Santo domínio e serenidade nas tensões cotidianas.",
      ],
      [
        "Mansidão não é fraqueza, é força sob controle.",
        "Mateus 5:5; 11:29",
        "Aprender com Jesus que a mansidão desarma conflitos e preserva relacionamentos preciosos.",
        "Trocar reações explosivas por firmeza serena e respeitosa.",
      ],
      [
        "Lidar com a pressa e a irritação no fim do dia.",
        "Provérbios 14:29; 16:32",
        "Reconhecer os gatilhos do cansaço que geram impaciência com quem mais amamos.",
        "Criar pausas de oração e respiração antes de responder em momentos de estresse.",
      ],
    ],
  },
  {
    number: 14,
    title: "Unidade de propósito entre marido e esposa.",
    studies: [
      [
        "Uma só carne, um só coração e uma só direção.",
        "Gênesis 2:24; Mateus 19:5-6",
        "Compreender a profundidade da unidade física, emocional e espiritual planejada por Deus.",
        "Alinhar metas pessoais ao propósito comum do casamento.",
      ],
      [
        "O poder da concordância diante do Senhor.",
        "Mateus 18:19; Filipenses 2:2",
        "Descobrir como a harmonia entre o casal fortalece a vida espiritual e as decisões do lar.",
        "Buscar consenso em oração antes de assumir compromissos relevantes.",
      ],
      [
        "Áquila e Priscila: um casal unido na missão.",
        "Atos 18:24-26; Romanos 16:3-4",
        "Estudar o exemplo bíblico de um casal que trabalhou, serviu e discipulou juntos.",
        "Identificar formas práticas de o casal servir em parceria na igreja e na comunidade.",
      ],
    ],
  },
  {
    number: 15,
    title: "Hospitalidade cristã e lar acolhedor.",
    studies: [
      [
        "A hospitalidade como mandamento e alegria cristã.",
        "Romanos 12:13; 1 Pedro 4:9",
        "Entender que abrir a casa sem murmuração é uma expressão concreta do amor de Cristo.",
        "Cultivar um coração pronto para acolher irmãos e visitantes com simplicidade.",
      ],
      [
        "A casa de Betânia: um lugar onde Jesus descansava.",
        "Lucas 10:38-42; João 12:1-3",
        "Aprender com Marta, Maria e Lázaro a equilibrar serviço acolhedor e comunhão genuína.",
        "Priorizar pessoas e a presença de Deus acima da perfeição estética da casa.",
      ],
      [
        "Recebendo irmãos com simplicidade e sem comparações.",
        "Atos 2:46-47; Provérbios 15:17",
        "Vencer a ansiedade por perfeição material ao hospedar, lembrando que o amor é o melhor banquete.",
        "Praticar encontros simples, afetuosos e edificantes no lar.",
      ],
    ],
  },
  {
    number: 16,
    title: "Proteção espiritual e vigilância no lar.",
    studies: [
      [
        "A armadura de Deus vestida pela família.",
        "Efésios 6:10-18",
        "Conhecer cada peça da armadura espiritual e como aplicá-la na defesa do casamento e dos filhos.",
        "Orar revestindo a família da verdade, justiça, fé e Palavra de Deus.",
      ],
      [
        "Vigiai e orai: discernindo as brechas espirituais.",
        "1 Pedro 5:8-9; Mateus 26:41",
        "Identificar hábitos, mágoas ou influências que enfraquecem a vigilância da casa.",
        "Fechar brechas emocionais e espirituais através de arrependimento e obediência.",
      ],
      [
        "O Salmo 91 como declaração de confiança no lar.",
        "Salmos 91:1-16",
        "Meditar na promessa de abrigo para quem habita no esconderijo do Altíssimo.",
        "Cultivar comunhão constante com Deus como verdadeira proteção da casa.",
      ],
    ],
  },
  {
    number: 17,
    title: "Humildade e serviço mútuo no casamento.",
    studies: [
      [
        "A mente de Cristo aplicada ao relacionamento conjugal.",
        "Filipenses 2:3-8",
        "Contemplar a humildade de Jesus como antídoto para o orgulho e a disputa de poder no lar.",
        "Considerar o cônjuge superior a si mesmo em honra e cuidado.",
      ],
      [
        "Quando abrir mão fortalece o casamento.",
        "1 Coríntios 13:5; Romanos 15:1-3",
        "Aprender que o amor verdadeiro não busca apenas os próprios interesses.",
        "Ceder com alegria em preferências pessoais para promover harmonia.",
      ],
      [
        "Reconhecendo erros sem justificativas defensivas.",
        "Provérbios 15:31-33; Tiago 5:16",
        "Desenvolver maturidade para ouvir correções do cônjuge sem contra-atacar.",
        "Praticar confissão sincera e disposição contínua para aprender.",
      ],
    ],
  },
  {
    number: 18,
    title: "Gratidão e contentamento na vida familiar.",
    studies: [
      [
        "Em tudo dai graças: um estilo de vida no lar.",
        "1 Tessalonicenses 5:18; Efésios 5:20",
        "Diferenciar dar graças em meio às circunstâncias de negar as dores, confiando na bondade de Deus.",
        "Substituir a murmuração doméstica por expressões diárias de gratidão.",
      ],
      [
        "O segredo do contentamento em toda situação.",
        "Filipenses 4:11-13; 1 Timóteo 6:6",
        "Aprender com Paulo a viver satisfeito em Cristo tanto na abundância quanto na simplicidade.",
        "Libertar o coração da insatisfação crônica e da comparação com outras famílias.",
      ],
      [
        "Agradecendo pela vida e pelas virtudes do cônjuge.",
        "Filipenses 1:3; 1 Coríntios 1:4",
        "Treinar o olhar para enxergar as qualidades que Deus colocou no cônjuge em vez de focar apenas falhas.",
        "Falar semanalmente ao cônjuge motivos específicos de gratidão por sua vida.",
      ],
    ],
  },
  {
    number: 19,
    title: "Administrando o tempo e as prioridades do casal.",
    studies: [
      [
        "Remindo o tempo com sabedoria cristã.",
        "Efésios 5:15-17; Salmos 90:12",
        "Aprender a contar os dias e investir energia no que realmente tem valor eterno.",
        "Revisar a rotina semanal eliminando excessos que roubam a vida familiar.",
      ],
      [
        "A ordem bíblica das prioridades: Deus, cônjuge, filhos e missão.",
        "Mateus 6:33; 1 Timóteo 3:4-5",
        "Compreender como o equilíbrio correto das prioridades protege o lar e o ministério.",
        "Realinhar a agenda do casal quando o urgente estiver sufocando o importante.",
      ],
      [
        "Tempo de qualidade exclusivo para o casal.",
        "Cantares 2:10-14; Eclesiastes 9:9",
        "Proteger momentos semanais a dois para conversar, orar e cultivar amizade conjugal.",
        "Agendar encontros do casal com o mesmo compromisso de reuniões importantes.",
      ],
    ],
  },
  {
    number: 20,
    title: "Sabedoria ao lidar com conflitos e diferenças.",
    studies: [
      [
        "Conflito não é fim do amor, é oportunidade de maturidade.",
        "Provérbios 27:17; Efésios 4:2-3",
        "Entender que divergências são naturais entre duas pessoas diferentes e podem gerar crescimento.",
        "Encarar desacordos com serenidade, respeito e foco na reconciliação.",
      ],
      [
        "A sabedoria que vem do alto nas discussões.",
        "Tiago 3:13-18",
        "Aplicar as marcas da sabedoria celestial: pura, pacífica, tratável e cheia de misericórdia.",
        "Abandonar a teimosia e buscar soluções que abençoem ambos os cônjuges.",
      ],
      [
        "Identificando a raiz real dos desentendimentos.",
        "Tiago 4:1-3; Provérbios 20:5",
        "Olhar além dos sintomas superficiais para compreender medos, cansaço e expectativas não ditas.",
        "Conversar sobre necessidades profundas com clareza e mansidão.",
      ],
    ],
  },
  {
    number: 21,
    title: "Renovando o primeiro amor no matrimônio.",
    studies: [
      [
        "Lembrar, arrepender-se e voltar às primeiras práticas.",
        "Apocalipse 2:4-5",
        "Aplicar o conselho de Cristo à igreja de Éfeso para reacender o carinho e o zelo conjugal.",
        "Resgatar atitudes afetuosas que marcaram o início da história do casal.",
      ],
      [
        "Cantares de Salomão: o encanto segundo Deus.",
        "Cantares 2:15-16; 4:9-10",
        "Celebrar a beleza do amor conjugal abençoado pelo Criador em todas as idades.",
        "Expressar admiração e ternura ao cônjuge sem timidez.",
      ],
      [
        "Combatendo a rotina que adormece o afeto.",
        "Provérbios 5:18-19; Eclesiastes 9:9",
        "Identificar como o piloto automático das obrigações pode apagar o encantamento do lar.",
        "Criar pequenos hábitos novos que tragam frescor e alegria ao convívio.",
      ],
    ],
  },
  {
    number: 22,
    title: "O papel espiritual do marido segundo as Escrituras.",
    studies: [
      [
        "Amar a esposa como Cristo amou a igreja.",
        "Efésios 5:25-29",
        "Compreender que a liderança bíblica do marido é sacrificial, protetora e cheia de cuidado.",
        "Assumir a iniciativa de amar, nutrir e zelar pelo bem-estar da esposa.",
      ],
      [
        "O marido como sacerdote intercessor do lar.",
        "Jó 1:5; 1 Timóteo 2:8",
        "Exercer o papel espiritual de levantar mãos santas e clamar continuamente pela família.",
        "Conduzir momentos de oração e leitura bíblica dentro de casa.",
      ],
      [
        "Liderança servidora: firmeza sem aspereza.",
        "Colossenses 3:19; Mateus 20:26-28",
        "Aprender a liderar pelo exemplo e pelo serviço, jamais pela grosseria ou imposição.",
        "Tratar a esposa e os filhos com mansidão, coragem e constância.",
      ],
    ],
  },
  {
    number: 23,
    title: "A mulher sábia que edifica a sua casa.",
    studies: [
      [
        "A sabedoria que edifica versus a insensatez que derruba.",
        "Provérbios 14:1",
        "Refletir sobre a influência espiritual e emocional decisiva da esposa na atmosfera do lar.",
        "Escolher atitudes diárias de sabedoria que constroem paz e estabilidade.",
      ],
      [
        "A mulher que teme ao Senhor será louvada.",
        "Provérbios 31:30",
        "Fundamentar o valor feminino não em padrões passageiros, mas no temor e intimidade com Deus.",
        "Cultivar a vida devocional pessoal como fonte de força e serenidade.",
      ],
      [
        "A beleza incorruptível de um espírito manso e tranquilo.",
        "1 Pedro 3:3-4",
        "Descobrir a beleza interior preciosa aos olhos de Deus que transforma o ambiente familiar.",
        "Buscar em Cristo a calma do coração diante das pressões cotidianas.",
      ],
    ],
  },
  {
    number: 24,
    title: "Confiança, transparência e verdade no lar.",
    studies: [
      [
        "A verdade que liberta e sustenta o casamento.",
        "João 8:32; Efésios 4:25",
        "Entender que a intimidade real só floresce onde não existem meias-verdades nem máscaras.",
        "Comprometer-se com a sinceridade amorosa em todas as áreas do casamento.",
      ],
      [
        "O coração do cônjuge confia plenamente.",
        "Provérbios 31:11; 12:22",
        "Construir segurança mútua por meio de coerência, previsibilidade e lealdade diária.",
        "Eliminar atitudes que geram suspeita ou insegurança no relacionamento.",
      ],
      [
        "Transparência no uso do celular, senhas e agendas.",
        "Lucas 8:17; 1 João 1:7",
        "Andar na luz também na vida digital, protegendo o casal contra segredos desnecessários.",
        "Praticar abertura total como expressão natural de aliança e paz.",
      ],
    ],
  },
  {
    number: 25,
    title: "Vencendo a ansiedade e o estresse em família.",
    studies: [
      [
        "Não andeis ansiosos: a lição de Jesus no Sermão do Monte.",
        "Mateus 6:25-34",
        "Confrontar preocupações excessivas com a certeza de que o Pai celestial conhece cada necessidade.",
        "Praticar a entrega diária das preocupações da casa nas mãos de Deus.",
      ],
      [
        "Lançando sobre Ele toda a vossa ansiedade.",
        "1 Pedro 5:7; Salmos 55:22",
        "Aprender a transferir o peso das pressões para o Senhor em vez de descontá-lo na família.",
        "Criar o hábito de orar juntos ao chegar em casa após dias tensos.",
      ],
      [
        "A paz que excede todo entendimento guardando o lar.",
        "Filipenses 4:6-9",
        "Combinar oração, gratidão e pensamentos saudáveis para renovar a mente cansada.",
        "Substituir cenários catastróficos pela meditação nas promessas bíblicas.",
      ],
    ],
  },
  {
    number: 26,
    title: "Saúde emocional e cuidado mútuo à luz da fé.",
    studies: [
      [
        "Cuidando do coração: dele procedem as fontes da vida.",
        "Provérbios 4:23",
        "Reconhecer a importância de zelar pela saúde interior, pelos afetos e pelos pensamentos.",
        "Aprender a identificar emoções e levá-las com sinceridade à presença de Deus.",
      ],
      [
        "A empatia de Jesus: chorando com os que choram.",
        "João 11:33-35; Romanos 12:15",
        "Acolher a tristeza ou o cansaço do cônjuge sem minimizar sua dor nem apressar soluções.",
        "Praticar escuta acolhedora e presença compassiva no casamento.",
      ],
      [
        "Curando a alma abatida com a Palavra e a comunhão.",
        "Salmos 42:11; 34:18",
        "Entender que Deus está perto dos quebrantados de coração e usa a igreja para nos sustentar.",
        "Vencer o isolamento emocional compartilhando lutas com o cônjuge e líderes.",
      ],
    ],
  },
  {
    number: 27,
    title: "Amizades saudáveis e comunhão na igreja.",
    studies: [
      [
        "Como ferro afia ferro: o valor das amizades cristãs.",
        "Provérbios 27:17; 13:20",
        "Reconhecer como companhias sábias e tementes a Deus fortalecem a caminhada do casal.",
        "Investir em amizades que aproximem a família de Cristo e dos valores bíblicos.",
      ],
      [
        "A beleza da comunhão entre casais no Corpo de Cristo.",
        "Salmos 133:1-3; Atos 2:42",
        "Valorizar o GP Aliança com Deus como espaço de aprendizado, apoio mútuo e oração.",
        "Participar com constância e coração aberto das reuniões do grupo.",
      ],
      [
        "Discernindo influências que edificam ou desgastam o lar.",
        "1 Coríntios 15:33; Salmos 1:1",
        "Avaliar com sabedoria ambientes e conversas que minam o respeito conjugal ou a fé.",
        "Escolher relacionamentos externos que honrem o casamento.",
      ],
    ],
  },
  {
    number: 28,
    title: "Servindo juntos no Reino de Deus.",
    studies: [
      [
        "Eu e a minha casa serviremos ao Senhor.",
        "Josué 24:15",
        "Assumir o serviço cristão não apenas como tarefa individual, mas como vocação da família.",
        "Discernir como Deus deseja usar o casal na igreja local neste ano.",
      ],
      [
        "Descobrindo os dons espirituais do casal.",
        "1 Pedro 4:10-11; Romanos 12:4-8",
        "Identificar talentos complementares de marido e esposa para edificação do Corpo de Cristo.",
        "Colocar os dons do casal à disposição com alegria e humildade.",
      ],
      [
        "Servir sem descuidar do próprio lar.",
        "1 Timóteo 3:4-5; Cantares 1:6",
        "Aprender a equilibrar dedicação ministerial com o cuidado amoroso do cônjuge e dos filhos.",
        "Manter o lar saudável como primeira vitrine do ministério cristão.",
      ],
    ],
  },
  {
    number: 29,
    title: "Generosidade e mordomia cristã no lar.",
    studies: [
      [
        "Mais bem-aventurado é dar do que receber.",
        "Atos 20:35; Provérbios 11:24-25",
        "Descobrir a alegria espiritual que acompanha uma família generosa e livre do apego excessivo.",
        "Praticar atos concretos de generosidade em comum acordo do casal.",
      ],
      [
        "A viúva pobre e o valor do coração na oferta.",
        "Marcos 12:41-44; 2 Coríntios 8:1-5",
        "Compreender que Deus avalia a disposição, a fé e a entrega do coração, não apenas quantias.",
        "Ofertar ao Senhor e ao próximo com alegria e espontaneidade.",
      ],
      [
        "Mordomia do corpo: cuidando do templo do Espírito.",
        "1 Coríntios 6:19-20",
        "Zelar pela saúde física, alimentação, descanso e hábitos do casal como gratidão a Deus.",
        "Apoiar um ao outro em escolhas saudáveis que prolonguem o vigor da família.",
      ],
    ],
  },
  {
    number: 30,
    title: "Protegendo o casamento das influências do mundo.",
    studies: [
      [
        "Não vos conformeis com este século.",
        "Romanos 12:1-2",
        "Discernir mensagens culturais contrárias à Palavra sobre casamento, fidelidade e família.",
        "Renovar a mente do casal diariamente pelos princípios das Escrituras.",
      ],
      [
        "O casamento cristão na contramão do descartável.",
        "Mateus 19:4-6; Hebreus 13:4",
        "Firmar convicções bíblicas sólidas em uma sociedade que normaliza a desistência fácil.",
        "Reafirmar o compromisso perpétuo e cuidadoso da aliança conjugal.",
      ],
      [
        "Discernimento diante do entretenimento e das mídias.",
        "Salmos 101:3; Filipenses 4:8",
        "Avaliar filmes, séries, músicas e redes sociais que moldam silenciosamente valores dentro de casa.",
        "Escolher conteúdos que preservem a pureza e fortaleçam a fé da família.",
      ],
    ],
  },
  {
    number: 31,
    title: "Honrando pais, sogros e a família estendida.",
    studies: [
      [
        "Deixar pai e mãe sem deixar de honrá-los.",
        "Gênesis 2:24; Êxodo 20:12",
        "Equilibrar a independência saudável do novo lar com o respeito amoroso aos pais e sogros.",
        "Praticar limites claros acompanhados de honra e gratidão.",
      ],
      [
        "O mandamento com promessa para todas as idades.",
        "Efésios 6:1-3; Provérbios 23:22",
        "Entender como honrar os pais na vida adulta envolve cuidado, paciência e consideração.",
        "Demonstrar afeto prático pelos pais e sogros no cotidiano.",
      ],
      [
        "Construindo um bom relacionamento com sogros e cunhados.",
        "Rute 1:16-17; Romanos 12:18",
        "Superar preconceitos e tensões comuns com mansidão, respeito e boa vontade.",
        "Falar sempre com respeito sobre a família de origem do cônjuge.",
      ],
    ],
  },
  {
    number: 32,
    title: "Diálogo com adolescentes e jovens cristãos.",
    studies: [
      [
        "Ouvindo o coração da nova geração sem julgamentos precipitados.",
        "Tiago 1:19; Provérbios 20:5",
        "Criar pontes de confiança para que adolescentes e jovens sintam liberdade de conversar em casa.",
        "Dedicar tempo regular de conversa leve e respeitosa com os filhos.",
      ],
      [
        "Identidade em Cristo frente à pressão dos grupos.",
        "1 Pedro 2:9; Romanos 12:2",
        "Ajudar jovens a encontrarem seu valor em Deus e não na aprovação passageira de colegas.",
        "Afirmar constantemente o amor incondicional dos pais e do Pai celestial.",
      ],
      [
        "Conversando sobre namoro, pureza e propósito com sabedoria.",
        "1 Timóteo 4:12; 2 Timóteo 2:22",
        "Tratar afetividade e sexualidade com naturalidade bíblica, sem tabus nem permissividade.",
        "Orientar os filhos a honrarem a Deus em seus relacionamentos futuros.",
      ],
    ],
  },
  {
    number: 33,
    title: "Discipulado dentro da própria casa.",
    studies: [
      [
        "A família como primeira escola de discípulos de Jesus.",
        "Mateus 28:19-20; Deuteronômio 6:6-7",
        "Entender que o grande comissionamento começa no convívio diário dentro do próprio lar.",
        "Assumir o papel intencional de formar discípulos em casa.",
      ],
      [
        "Marido e esposa discipulando um ao outro em amor.",
        "Hebreus 3:13; Efésios 5:26",
        "Encorajar diariamente a leitura bíblica, a santidade e a fidelidade do cônjuge.",
        "Compartilhar o que Deus tem falado nas devocionais individuais.",
      ],
      [
        "Contando as histórias da Bíblia com vida e significado.",
        "Salmos 78:2-7",
        "Transmitir os grandes feitos de Deus no Antigo e Novo Testamento de forma memorável.",
        "Conectar narrativas bíblicas às situações concretas enfrentadas pela família.",
      ],
    ],
  },
  {
    number: 34,
    title: "Fé inabalável em tempos de provação.",
    studies: [
      [
        "O que é a fé que agrada a Deus.",
        "Hebreus 11:1; 11:6",
        "Compreender a fé bíblica como confiança ativa no caráter e nas promessas do Senhor.",
        "Fortalecer a convicção do casal mesmo quando o caminho ainda não é visível.",
      ],
      [
        "Quando a fé é provada como o ouro no fogo.",
        "1 Pedro 1:6-7; Tiago 1:2-4",
        "Enxergar as provações não como abandono de Deus, mas como processo de refinamento espiritual.",
        "Responder às dificuldades com perseverança e louvor.",
      ],
      [
        "Abraão e Sara: crendo contra a esperança.",
        "Romanos 4:18-21; Hebreus 11:11",
        "Aprender com a caminhada de fé de um casal que experimentou o cumprimento das promessas divinas.",
        "Confiar que Deus é fiel para cumprir tudo o que prometeu à família.",
      ],
    ],
  },
  {
    number: 35,
    title: "Perseverança e esperança nas promessas de Deus.",
    studies: [
      [
        "A esperança cristã como âncora segura da alma.",
        "Hebreus 6:19; Romanos 15:13",
        "Compreender que nossa esperança não é otimismo vago, mas certeza firmada em Cristo.",
        "Ancorar o coração da família nas promessas imutáveis do Senhor.",
      ],
      [
        "Não nos cansemos de fazer o bem no lar.",
        "Gálatas 6:9; 2 Tessalonicenses 3:13",
        "Perseverar no cuidado, na oração e no amor mesmo quando os frutos levam tempo para aparecer.",
        "Manter constância nas boas sementes plantadas na família.",
      ],
      [
        "A beleza da constância nas pequenas fidelidades.",
        "Lucas 16:10; 1 Coríntios 15:58",
        "Reconhecer que grandes casamentos são construídos pela fidelidade silenciosa de todos os dias.",
        "Valorizar cada passo firme dado em obediência ao Senhor.",
      ],
    ],
  },
  {
    number: 36,
    title: "Domínio próprio e palavras que curam.",
    studies: [
      [
        "Domínio próprio: uma cidade bem guardada.",
        "Provérbios 25:28; 2 Timóteo 1:7",
        "Entender que o autocontrole produzido pelo Espírito protege o lar contra impulsos destrutivos.",
        "Buscar temperança em emoções, palavras, hábitos e decisões.",
      ],
      [
        "A língua como leme que dirige o rumo do lar.",
        "Tiago 3:2-10",
        "Refletir sobre o poder desproporcional das palavras para abençoar ou incendiar relacionamentos.",
        "Consagrar a fala para que da mesma fonte só brote bênção.",
      ],
      [
        "Palavras como favo de mel: doçura para a alma.",
        "Provérbios 16:24; 12:18",
        "Usar a linguagem como instrumento de cura emocional, consolo e encorajamento diário.",
        "Praticar palavras gentis especialmente nos dias de cansaço do cônjuge.",
      ],
    ],
  },
  {
    number: 37,
    title: "Intimidade, carinho e cuidado no casamento.",
    studies: [
      [
        "A intimidade conjugal como dádiva boa de Deus.",
        "Gênesis 2:24-25; Hebreus 13:4",
        "Celebrar a intimidade física e afetiva dentro do matrimônio com pureza, honra e gratidão.",
        "Libertar o casal de culpas indevidas ou frieza, honrando o projeto do Criador.",
      ],
      [
        "A reciprocidade e o cuidado segundo 1 Coríntios 7.",
        "1 Coríntios 7:3-5",
        "Entender a intimidade como entrega mútua generosa, pautada por respeito e acordo.",
        "Cultivar atenção às necessidades afetivas e físicas do cônjuge.",
      ],
      [
        "A intimidade emocional que prepara o coração.",
        "Cantares 2:4; 1 Pedro 3:7",
        "Reconhecer que ternura, diálogo, respeito e perdão ao longo do dia nutrem a proximidade.",
        "Investir em gestos de carinho e cuidado fora do quarto também.",
      ],
    ],
  },
  {
    number: 38,
    title: "Planejamento familiar com direção do Espírito Santo.",
    studies: [
      [
        "Entrega o teu caminho ao Senhor e confia nEle.",
        "Salmos 37:5; Provérbios 16:3",
        "Aprender a unir planejamento responsável com total submissão à vontade de Deus.",
        "Consagrar os projetos da família ao Senhor antes de traçar metas.",
      ],
      [
        "Ouvindo a direção do Espírito nas encruzilhadas da vida.",
        "Atos 16:6-10; Romanos 8:14",
        "Discernir portas abertas e fechadas com oração, Palavra e paz interior.",
        "Esperar confirmação sábia em vez de agir por ansiedade ou impulso.",
      ],
      [
        "Calculando os custos com prudência bíblica.",
        "Lucas 14:28-30; Provérbios 21:5",
        "Aplicar a orientação de Jesus sobre planejar antes de construir, evitando precipitações.",
        "Avaliar projetos familiares com realismo financeiro, emocional e espiritual.",
      ],
    ],
  },
  {
    number: 39,
    title: "Trabalho, descanso e equilíbrio no lar cristão.",
    studies: [
      [
        "O trabalho como vocação e serviço para o Senhor.",
        "Gênesis 2:15; Colossenses 3:23-24",
        "Redescobrir a dignidade bíblica do trabalho realizado com honestidade e excelência.",
        "Glorificar a Deus na profissão sem transformá-la em ídolo.",
      ],
      [
        "Vencendo o excesso de trabalho que rouba a família.",
        "Salmos 127:2; Provérbios 23:4",
        "Reconhecer que de nada adianta levantar cedo e deitar tarde se a paz da casa se perde.",
        "Estabelecer limites saudáveis entre expediente e tempo familiar.",
      ],
      [
        "O descanso como ato de fé na soberania de Deus.",
        "Êxodo 20:8-11; Salmos 4:8",
        "Entender que descansar declara que o mundo e o sustento pertencem ao Senhor, não só ao nosso esforço.",
        "Preservar um ritmo semanal de descanso e restauração física e espiritual.",
      ],
    ],
  },
  {
    number: 40,
    title: "Vencendo o egoísmo com o exemplo de Cristo.",
    studies: [
      [
        "O egoísmo como raiz silenciosa das brigas no lar.",
        "Tiago 4:1-2; 2 Timóteo 3:2",
        "Enxergar com sinceridade como o desejo de impor a própria vontade gera conflitos conjugais.",
        "Pedir a Deus um coração sensível às necessidades do outro.",
      ],
      [
        "Cristo não agradou a Si mesmo: o padrão do amor.",
        "Romanos 15:1-3; Filipenses 2:4-5",
        "Olhar para a entrega voluntária de Jesus como medida para nossas escolhas diárias.",
        "Praticar pequenos atos de renúncia em favor da felicidade do cônjuge.",
      ],
      [
        "Do “eu mereço” para o “como posso abençoar”.",
        "Atos 20:35; 1 Coríntios 13:5",
        "Transformar a postura de exigência constante em atitude generosa de cuidado.",
        "Perguntar diariamente como tornar o dia do cônjuge mais leve.",
      ],
    ],
  },
  {
    number: 41,
    title: "Compaixão e misericórdia no convívio diário.",
    studies: [
      [
        "Sede misericordiosos como vosso Pai é misericordioso.",
        "Lucas 6:36; Salmos 103:8-14",
        "Lembrar que Deus conhece nossa estrutura e nos trata com ternura, convidando-nos a agir igual.",
        "Substituir rigor excessivo por misericórdia no convívio familiar.",
      ],
      [
        "Revestindo-se de ternos afetos de misericórdia.",
        "Colossenses 3:12-13",
        "Escolher cada manhã vestir compaixão, bondade, humildade e mansidão em casa.",
        "Responder às falhas humanas do cônjuge com graça em vez de dureza.",
      ],
      [
        "A compaixão de Jesus pelos cansados e sobrecarregados.",
        "Mateus 9:36; 14:14",
        "Aprender a olhar para nossa família com os olhos compassivos do Salvador.",
        "Oferecer alívio, carinho e oração nos dias mais pesados do lar.",
      ],
    ],
  },
  {
    number: 42,
    title: "Testemunho do casal cristão na sociedade.",
    studies: [
      [
        "Vós sois a luz do mundo: o lar visível sobre o monte.",
        "Mateus 5:14-16",
        "Compreender como a maneira que um casal se trata anuncia o Evangelho sem precisar de muitas palavras.",
        "Viver o casamento de modo que outros glorifiquem ao Pai celestial.",
      ],
      [
        "Cartas vivas de Cristo lidas por vizinhos e colegas.",
        "2 Coríntios 3:2-3",
        "Refletir sobre a mensagem que nossa conduta diária transmite no condomínio, trabalho e escola.",
        "Alinhar comportamento público e fé professada com coerência.",
      ],
      [
        "Honestidade e justiça nos negócios e compromissos civis.",
        "Romanos 12:17; Provérbios 22:1",
        "Honrar contratos, prazos, vizinhança e deveres cidadãos como expressão do caráter cristão.",
        "Manter bom testemunho em todas as relações comerciais e sociais.",
      ],
    ],
  },
  {
    number: 43,
    title: "Renúncia, entrega e maturidade espiritual.",
    studies: [
      [
        "Deixando as coisas de menino para crescer em Cristo.",
        "1 Coríntios 13:11; Efésios 4:13-15",
        "Reconhecer atitudes imaturas que precisam ser superadas para o amadurecimento do casamento.",
        "Assumir postura adulta, responsável e estável diante dos desafios do lar.",
      ],
      [
        "A cruz diária: renúncia que produz vida abundante.",
        "Lucas 9:23-24; João 12:24",
        "Entender que renunciar ao orgulho e ao pecado gera frutos duradouros de paz na família.",
        "Escolher a obediência a Cristo acima da conveniência imediata.",
      ],
      [
        "Despojando-se do velho homem e revestindo-se do novo.",
        "Efésios 4:22-24; Colossenses 3:9-10",
        "Abandonar velhos padrões de fala, mágoa ou reação aprendidos antes de Cristo.",
        "Permitir que o Espírito renove continuamente o caráter do casal.",
      ],
    ],
  },
  {
    number: 44,
    title: "Celebrando as vitórias e memórias da família.",
    studies: [
      [
        "Ebenézer: até aqui nos ajudou o Senhor.",
        "1 Samuel 7:12",
        "Reconhecer os marcos de fidelidade divina na história do casamento e da família.",
        "Criar o hábito de lembrar e celebrar cada livramento concedido por Deus.",
      ],
      [
        "As pedras de memorial: contando milagres aos filhos.",
        "Josué 4:4-7",
        "Construir memórias espirituais que respondam aos filhos quem Deus é em nossa casa.",
        "Registrar testemunhos e respostas de oração em um diário da família.",
      ],
      [
        "A alegria bíblica das celebrações em família.",
        "Deuteronômio 12:7; Neemias 8:10",
        "Entender que Deus aprecia momentos de comunhão, mesa farta e alegria santa em Sua presença.",
        "Valorizar datas marcantes do casal e dos filhos com gratidão.",
      ],
    ],
  },
  {
    number: 45,
    title: "Curando feridas do passado pelo poder da cruz.",
    studies: [
      [
        "Pelas Suas pisaduras fomos sarados.",
        "Isaías 53:4-5; Salmos 147:3",
        "Compreender que a obra da cruz alcança não apenas a culpa do pecado, mas também as dores da alma.",
        "Apresentar ao Senhor feridas antigas que ainda influenciam o casamento.",
      ],
      [
        "Nova criatura em Cristo: o passado não define o futuro.",
        "2 Coríntios 5:17",
        "Descansar na identidade redimida em Jesus, deixando para trás rótulos e vergonhas antigas.",
        "Viver o presente do lar à luz da graça transformadora de Deus.",
      ],
      [
        "Identificando bagagens emocionais trazidas para o casamento.",
        "Hebreus 12:1; Efésios 4:22-24",
        "Reconhecer padrões de medo, rejeição ou defesa herdados da infância ou relacionamentos anteriores.",
        "Conversar com o cônjuge com empatia para promover cura e compreensão.",
      ],
    ],
  },
  {
    number: 46,
    title: "Dependência diária do Espírito Santo no lar.",
    studies: [
      [
        "O Consolador que habita em nós e guia nossa casa.",
        "João 14:16-17; 16:13",
        "Conhecer a pessoa do Espírito Santo como amigo, mestre e condutor diário da família.",
        "Convidar o Espírito Santo para governar cada manhã do lar.",
      ],
      [
        "Enchei-vos do Espírito: o segredo de Efésios 5.",
        "Efésios 5:18-21",
        "Perceber que as orientações bíblicas para o casamento vêm logo após o chamado à plenitude do Espírito.",
        "Buscar diariamente o enchimento do Espírito como força para amar bem.",
      ],
      [
        "Andando no Espírito para vencer as obras da carne.",
        "Gálatas 5:16-25",
        "Substituir ciúmes, iras e contendas pelo fruto visível do Espírito no convívio doméstico.",
        "Avaliar atitudes cotidianas à luz dos nove aspectos do fruto do Espírito.",
      ],
    ],
  },
  {
    number: 47,
    title: "Evangelismo e missão começando em casa.",
    studies: [
      [
        "O primeiro campo missionário: a nossa própria casa.",
        "Marcos 5:19; Atos 1:8",
        "Atender ao envio de Jesus para anunciar primeiro aos da nossa casa o quanto o Senhor fez por nós.",
        "Cuidar com amor e intenção da fé de todos os que vivem sob nosso teto.",
      ],
      [
        "Crê no Senhor Jesus e serás salvo, tu e a tua casa.",
        "Atos 16:31-34",
        "Meditar no exemplo do carcereiro de Filipos e na promessa de alcance familiar pelo Evangelho.",
        "Orar com fé pela conversão de cada parente ainda afastado de Cristo.",
      ],
      [
        "Evangelizando familiares com graça, paciência e sem pressão.",
        "1 Pedro 3:1-2; Colossenses 4:5-6",
        "Aprender a compartilhar Jesus de maneira acolhedora, respeitosa e respaldada pelo exemplo.",
        "Evitar discussões ásperas e semear a Palavra com amor genuíno.",
      ],
    ],
  },
  {
    number: 48,
    title: "Preparando o lar para todas as estações da vida.",
    studies: [
      [
        "Há tempo determinado para todo propósito debaixo do céu.",
        "Eclesiastes 3:1-8",
        "Reconhecer que o casamento atravessa estações diferentes — cada uma com belezas e desafios próprios.",
        "Acolher a estação atual da família com gratidão e sabedoria.",
      ],
      [
        "Os primeiros anos de casamento: lançando bons alicerces.",
        "Deuteronômio 24:5; Provérbios 24:3-4",
        "Entender a importância de construir hábitos saudáveis de diálogo, fé e parceria desde o início.",
        "Reforçar alicerces essenciais independentemente do tempo de casados.",
      ],
      [
        "A estação da casa cheia: cuidando do casal em meio às tarefas.",
        "Salmos 127:3-5; Cantares 2:15",
        "Equilibrar a intensidade de criar filhos pequenos com o cuidado contínuo pelo casamento.",
        "Manter vivo o romance e a comunhão conjugal mesmo em rotinas cheias.",
      ],
    ],
  },
  {
    number: 49,
    title: "Fidelidade a Deus até a velhice no casamento.",
    studies: [
      [
        "Até a vossa velhice Eu serei o mesmo e vos carregarei.",
        "Isaías 46:4",
        "Meditar na promessa consoladora de que Deus sustenta o casal do começo ao fim da caminhada.",
        "Descansar no cuidado perpétuo do Senhor sobre o casamento.",
      ],
      [
        "Zacarias e Isabel: uma vida inteira de justiça e fé.",
        "Lucas 1:5-7; 1:13",
        "Contemplar o exemplo de um casal idoso que permaneceu irrepreensível e fiel diante de Deus.",
        "Cultivar fidelidade constante que honre ao Senhor por décadas.",
      ],
      [
        "A coroa de honra dos cabelos brancos no caminho da justiça.",
        "Provérbios 16:31; 20:29",
        "Valorizar o amadurecimento e a beleza da história construída em obediência à Palavra.",
        "Honrar e aprender com os casais mais experientes da igreja.",
      ],
    ],
  },
  {
    number: 50,
    title: "Deixando um legado de fé para as próximas gerações.",
    studies: [
      [
        "O que é um legado cristão que atravessa gerações.",
        "Salmos 78:4-7; Provérbios 13:22",
        "Compreender que o maior patrimônio que um casal deixa não é material, mas espiritual e moral.",
        "Definir os valores eternos que desejamos gravar na história da nossa família.",
      ],
      [
        "A herança da integridade: bem-aventurados os filhos do justo.",
        "Provérbios 20:7; Salmos 112:1-2",
        "Ver como a retidão diária dos pais cria cobertura e inspiração para a descendência.",
        "Escolher hoje atitudes íntegras pensando nos filhos e netos.",
      ],
      [
        "Transmitindo a fé de geração em geração sem perder o fogo.",
        "Deuteronômio 4:9; Salmos 145:4",
        "Passar adiante não apenas tradições externas, mas uma experiência viva com Jesus Cristo.",
        "Compartilhar com a família a beleza real de caminhar com Deus.",
      ],
    ],
  },
  {
    number: 51,
    title: "Aliança inquebrável: fortalecendo os votos do casamento.",
    studies: [
      [
        "Renovando diante de Deus os votos feitos no altar.",
        "Eclesiastes 5:4-5; Malaquias 2:14-15",
        "Relembrar o valor sagrado da promessa conjugal e renovar o compromisso de fidelidade diante do Senhor.",
        "Fortalecer a decisão diária de permanecer fiel na alegria e na dificuldade.",
      ],
      [
        "O amor que escolhe permanecer quando surgem tempestades.",
        "Cantares 8:6-7; 1 Coríntios 13:7",
        "Compreender que o amor cristão não depende de circunstâncias passageiras, mas de aliança firme.",
        "Desenvolver resiliência espiritual e emocional para proteger a união do casal.",
      ],
      [
        "Blindando a aliança conjugal com oração e vigilância.",
        "Marcos 10:9; Efésios 6:18",
        "Identificar ameaças sutis à unidade do lar e fortalecer as defesas espirituais da família.",
        "Estabelecer práticas semanais de cuidado mútuo e intercessão pelo casamento.",
      ],
    ],
  },
  {
    number: 52,
    title: "Sabedoria no uso da tecnologia e redes sociais no lar.",
    studies: [
      [
        "Presença real: vencendo as distrações das telas em família.",
        "Efésios 5:15-17; Salmos 90:12",
        "Avaliar quanto tempo as telas roubam da convivência do casal e resgatar momentos de atenção plena.",
        "Combinar horários livres de celular para conversas, refeições e devocionais em família.",
      ],
      [
        "Guardando os olhos e o coração no ambiente digital.",
        "Salmos 101:2-3; Mateus 6:22-23",
        "Aplicar princípios de pureza, transparência e prestação de contas no uso da internet e redes sociais.",
        "Cultivar integridade digital e confiança mútua entre marido e esposa.",
      ],
      [
        "Usando a tecnologia para edificar a fé e servir ao próximo.",
        "Colossenses 3:17; Filipenses 4:8",
        "Transformar os meios digitais em ferramentas de encorajamento, estudo bíblico e testemunho cristão.",
        "Estabelecer filtros saudáveis e hábitos construtivos para toda a casa.",
      ],
    ],
  },
  {
    number: 53,
    title: "O poder do jejum e da consagração em família.",
    studies: [
      [
        "O propósito bíblico do jejum na vida do casal.",
        "Mateus 6:16-18; Joel 2:12-13",
        "Aprender o verdadeiro sentido espiritual do jejum como busca humilde pela face de Deus.",
        "Praticar períodos intencionais de consagração em favor do lar e dos projetos da família.",
      ],
      [
        "Consagrando a casa, os planos e os filhos ao Senhor.",
        "Josué 3:5; Romanos 12:1-2",
        "Entregar cada área da rotina familiar sob o senhorio de Cristo com coração rendido.",
        "Promover um ambiente doméstico separado para a presença e direção de Deus.",
      ],
      [
        "Buscando respostas e livramentos por meio da oração e do jejum.",
        "Esdras 8:21-23; 2 Crônicas 20:3-4",
        "Ver nas Escrituras como famílias e servos de Deus venceram batalhas espirituais em humilhação e fé.",
        "Responder às crises familiares primeiro no altar de oração e consagração.",
      ],
    ],
  },
  {
    number: 54,
    title: "Cultivando a alegria do Senhor dentro de casa.",
    studies: [
      [
        "A alegria do Senhor como força diária da família.",
        "Neemias 8:10; Filipenses 4:4",
        "Diferenciar a alegria passageira das circunstâncias da alegria profunda que nasce em Cristo.",
        "Trazer leveza, louvor e gratidão para a rotina do lar mesmo em dias desafiadores.",
      ],
      [
        "Celebrando as pequenas bênçãos e vitórias do cotidiano.",
        "Salmos 126:3; Provérbios 17:22",
        "Aprender a reconhecer e comemorar os cuidados diários de Deus na vida do casal e dos filhos.",
        "Criar tradições simples de celebração e bom humor saudável dentro de casa.",
      ],
      [
        "Vencendo a murmuração com um coração grato e alegre.",
        "Filipenses 2:14-15; 1 Tessalonicenses 5:16-18",
        "Substituir o hábito da reclamação por palavras de fé, louvor e reconhecimento da bondade divina.",
        "Transformar o clima emocional do lar por meio da gratidão constante.",
      ],
    ],
  },
  {
    number: 55,
    title: "Mentoria e cuidado com novos casais na igreja.",
    studies: [
      [
        "O chamado bíblico de casais maduros para inspirar os mais jovens.",
        "Tito 2:3-8; 2 Timóteo 2:2",
        "Entender a responsabilidade amorosa de compartilhar aprendizados e apoiar casais recém-casados.",
        "Disponibilizar o lar e o tempo para caminhar ao lado de outras famílias da igreja.",
      ],
      [
        "Acolhimento, escuta e aconselhamento com graça e verdade.",
        "Gálatas 6:1-2; Romanos 15:1-2",
        "Aprender a ouvir sem julgamento e oferecer direção bíblica com humildade e confidencialidade.",
        "Fortalecer a cultura de cuidado mútuo e discipulado dentro do GP Aliança com Deus.",
      ],
      [
        "Compartilhando testemunhos reais de superação para edificar outros lares.",
        "2 Coríntios 1:3-4; Salmos 71:18",
        "Descobrir como o consolo que recebemos de Deus em nossas lutas se torna bênção para outros casais.",
        "Testemunhar com transparência a fidelidade de Deus para encorajar novas famílias.",
      ],
    ],
  },
  {
    number: 56,
    title: "Santidade, pureza e fidelidade dos olhos e do coração.",
    studies: [
      [
        "Honrando o leito conjugal com pureza e respeito.",
        "Hebreus 13:4; 1 Tessalonicenses 4:3-5",
        "Compreender o valor da santidade no casamento como expressão de amor a Deus e ao cônjuge.",
        "Proteger a intimidade e a exclusividade do matrimônio em pensamentos e atitudes.",
      ],
      [
        "Estabelecendo limites saudáveis nas amizades e no trabalho.",
        "Provérbios 4:23; Jó 31:1",
        "Adotar fronteiras sábias e transparentes que preservem o coração contra tentações emocionais.",
        "Manter diálogo aberto e proteção mútua em todas as esferas de convivência.",
      ],
      [
        "Renovando a mente pela Palavra para viver em integridade.",
        "Salmos 119:9-11; Efésios 4:22-24",
        "Encher o coração com as Escrituras para vencer tentações e cultivar afetos puros no lar.",
        "Praticar a confissão sincera e a busca diária pela santificação em casal.",
      ],
    ],
  },
  {
    number: 57,
    title: "Superando o cansaço emocional e renovando as forças em Deus.",
    studies: [
      [
        "Descansando em Cristo nos dias de sobrecarga e esgotamento.",
        "Mateus 11:28-30; Isaías 40:29-31",
        "Reconhecer os limites humanos e aprender a entregar o peso das cobranças nas mãos de Jesus.",
        "Criar pausas restauradoras de oração, silêncio e cuidado mútuo na semana.",
      ],
      [
        "Cuidando um do outro quando o ânimo diminui.",
        "Eclesiastes 4:9-10; 1 Tessalonicenses 5:14",
        "Perceber os sinais de desgaste no cônjuge e oferecer apoio prático, carinho e encorajamento.",
        "Dividir responsabilidades com empatia para aliviar cargas emocionais no lar.",
      ],
      [
        "Renovando a esperança na fidelidade diária das misericórdias de Deus.",
        "Lamentações 3:21-24; Salmos 23:1-3",
        "Trazer à memória aquilo que gera esperança e confiar que o Bom Pastor refrigera a alma.",
        "Retomar a rotina com paz interior, ritmo saudável e confiança renovada.",
      ],
    ],
  },
  {
    number: 58,
    title: "Decisões sábias: ouvindo a voz de Deus juntos.",
    studies: [
      [
        "Buscando conselho do Senhor antes dos grandes passos da família.",
        "Provérbios 15:22; Tiago 1:5-6",
        "Aprender a alinhar expectativas, ouvir conselhos piedosos e orar antes de decidir em casal.",
        "Adotar o hábito de decidir juntos em paz e concordância diante de Deus.",
      ],
      [
        "Discernindo o tempo de Deus nas portas que se abrem e se fecham.",
        "Atos 16:6-10; Provérbios 16:9",
        "Confiar na soberania divina tanto nos avanços quanto nos redirecionamentos da vida familiar.",
        "Evitar escolhas precipitadas guiadas por medo, pressa ou comparação.",
      ],
      [
        "A paz de Cristo como árbitro nas escolhas do casamento.",
        "Colossenses 3:15; Isaías 30:21",
        "Reconhecer como a paz do Espírito Santo confirma decisões alinhadas com as Escrituras.",
        "Submeter projetos profissionais, financeiros e ministeriais à vontade do Senhor.",
      ],
    ],
  },
  {
    number: 59,
    title: "A beleza do perdão diário e da reconciliação rápida.",
    studies: [
      [
        "Não deixando o sol se pôr sobre a ira no lar.",
        "Efésios 4:26-27; 4:31-32",
        "Entender por que ressentimentos acumulados abrem brechas e como resolver conflitos no mesmo dia.",
        "Praticar pedidos sinceros de perdão antes de encerrar o dia em casal.",
      ],
      [
        "Perdoando como Cristo nos perdoou sem guardar rancor.",
        "Colossenses 3:13; Mateus 18:21-22",
        "Aprender a liberar perdão verdadeiro, renunciando à cobrança constante de erros passados.",
        "Viver a leveza da reconciliação que restaura a ternura e a confiança no casamento.",
      ],
      [
        "Reconstruindo pontes de afeto após momentos de atrito.",
        "Romanos 12:18; 1 Pedro 4:8",
        "Desenvolver gestos concretos de reconciliação, escuta humilde e recomeço amoroso.",
        "Fortalecer a maturidade emocional do casal para sair mais unido de cada ajuste.",
      ],
    ],
  },
  {
    number: 60,
    title: "Firmados na esperança da volta de Cristo como família.",
    studies: [
      [
        "Vivendo com o coração na eternidade sem descuidar do presente.",
        "Colossenses 3:1-4; Tito 2:11-13",
        "Alinhar as prioridades do lar à perspectiva eterna do Reino de Deus e à volta de Jesus.",
        "Investir tempo e energia naquilo que permanece para a eternidade.",
      ],
      [
        "Preparando a casa em vigilância, fidelidade e serviço alegre.",
        "Mateus 24:45-46; 1 Coríntios 15:58",
        "Perseverar firmes e constantes na obra do Senhor sabendo que nenhum esforço em Cristo é vão.",
        "Manter o lar espiritualmente desperto, dedicado à Palavra e à comunhão da igreja.",
      ],
      [
        "A esperança que consola e fortalece a família em todas as estações.",
        "1 Tessalonicenses 4:16-18; Apocalipse 21:3-5",
        "Encher o coração da família com a promessa de que Deus enxugará toda lágrima e fará novas todas as coisas.",
        "Encorajar uns aos outros com a certeza viva da presença eterna do Senhor.",
      ],
    ],
  },
];

export const DEFAULT_ANNUAL_THEME_LIBRARY: AnnualThemeLibraryItem[] = RAW_ANNUAL_THEMES.map(
  (theme) => {
    const combinedStudies: RawStudySeed[] = [
      ...theme.studies,
      ...(EXTRA_ANNUAL_SUBTHEMES[theme.number] ?? []),
    ];
    return {
      id: `theme-${String(theme.number).padStart(2, "0")}`,
      number: theme.number,
      title: theme.title,
      isCustom: false,
      studies: combinedStudies.map<AnnualStudySuggestion>(
        ([title, bibleRef, description, objective], idx) => ({
          id: `theme-${String(theme.number).padStart(2, "0")}-study-${String(idx + 1).padStart(2, "0")}`,
          title,
          bibleRef,
          description,
          objective,
        })
      ),
    };
  }
);
