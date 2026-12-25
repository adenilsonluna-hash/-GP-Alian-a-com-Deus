import type { GroupCouple } from '../types/calendar.ts';
import type {
  MenVsWomenMember,
  MenVsWomenState,
  MenVsWomenTeamId,
  RoletaQuestion,
  RoundSpecialResourceState,
  SpecialResourceId,
  SpecialResourceSpec,
} from '../types/roleta.ts';

export function normalizeAlternativeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ShuffledAlternativesResult {
  shuffledAlternatives: string[];
  correctIndex: number;
  correctLetter: string;
  nextRecentPositions: number[];
}

/**
 * Deduplicates and shuffles multiple-choice alternatives using Fisher-Yates combined
 * with anti-streak slot balancing so the correct answer is evenly distributed across
 * A / B / C / D (or V / F) and NEVER concentrated in Alternative 01.
 *
 * Guarantees:
 * - Exact preservation of question <-> correct answer mapping.
 * - No duplicate or blank alternatives.
 * - Never more than 2 consecutive identical correct positions when >= 3 options exist.
 */
export function prepareShuffledAlternatives(
  question: Pick<RoletaQuestion, 'answer' | 'alternatives'>,
  recentCorrectPositions: number[] = [],
  rng: () => number = Math.random
): ShuffledAlternativesResult {
  const cleanAnswer = String(question.answer || '').trim();
  const rawAlternatives = Array.isArray(question.alternatives) ? question.alternatives : [];

  const deduped: string[] = [];
  const seenKeys = new Set<string>();
  let matchedCorrectText: string | null = null;
  const answerKey = normalizeAlternativeKey(cleanAnswer);

  for (const raw of rawAlternatives) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) continue;
    const key = normalizeAlternativeKey(trimmed);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(trimmed);

    if (
      matchedCorrectText === null &&
      answerKey.length > 0 &&
      (key === answerKey || key.includes(answerKey) || answerKey.includes(key))
    ) {
      matchedCorrectText = trimmed;
    }
  }

  // If the question has no alternatives at all, return empty (open-ended question)
  if (deduped.length === 0) {
    return {
      shuffledAlternatives: [],
      correctIndex: -1,
      correctLetter: '',
      nextRecentPositions: recentCorrectPositions.slice(-16),
    };
  }

  // Ensure the correct answer is always present exactly once
  if (matchedCorrectText === null && cleanAnswer) {
    matchedCorrectText = cleanAnswer;
    deduped.push(cleanAnswer);
  }

  const distractors = deduped.filter((item) => item !== matchedCorrectText);

  // Fisher-Yates shuffle distractors
  for (let i = distractors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
  }

  const slotCount = distractors.length + (matchedCorrectText !== null ? 1 : 0);
  if (matchedCorrectText === null || slotCount <= 1) {
    return {
      shuffledAlternatives: deduped,
      correctIndex: matchedCorrectText !== null ? 0 : -1,
      correctLetter: matchedCorrectText !== null ? 'A' : '',
      nextRecentPositions: recentCorrectPositions.slice(-16),
    };
  }

  // Balanced slot selection across [0..slotCount - 1]
  // 1. Exclude any slot that already occurred twice in a row (hard anti-streak cap <= 2)
  const validHistory = recentCorrectPositions.filter((p) => Number.isInteger(p) && p >= 0 && p < slotCount);
  const last1 = validHistory.length >= 1 ? validHistory[validHistory.length - 1] : -1;
  const last2 = validHistory.length >= 2 ? validHistory[validHistory.length - 2] : -1;
  const forbiddenSlot = slotCount >= 3 && last1 === last2 && last1 >= 0 ? last1 : -1;

  // 2. Weight slots inversely to their recent frequency over the last 12 turns
  const windowHistory = validHistory.slice(-12);
  const freq = new Array<number>(slotCount).fill(0);
  for (const pos of windowHistory) {
    freq[pos] += 1;
  }
  const minFreq = Math.min(...freq);

  const weights: number[] = [];
  for (let s = 0; s < slotCount; s++) {
    if (s === forbiddenSlot) {
      weights.push(0);
      continue;
    }
    const excess = freq[s] - minFreq;
    // Strongly favor under-represented slots while keeping genuine randomness
    let w = excess === 0 ? 4 : excess === 1 ? 1.5 : 0.35;
    // Mild penalty for immediate repeat so consecutive turns feel varied
    if (s === last1 && slotCount >= 3) {
      w *= 0.45;
    }
    weights.push(w);
  }

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let chosenSlot = 0;
  if (totalWeight <= 0) {
    chosenSlot = Math.floor(rng() * slotCount) % slotCount;
  } else {
    let roll = rng() * totalWeight;
    chosenSlot = slotCount - 1;
    for (let s = 0; s < slotCount; s++) {
      roll -= weights[s];
      if (roll <= 0) {
        chosenSlot = s;
        break;
      }
    }
  }

  // Place matchedCorrectText at chosenSlot and fill remaining slots with shuffled distractors
  const shuffledAlternatives: string[] = [];
  let dIdx = 0;
  for (let s = 0; s < slotCount; s++) {
    if (s === chosenSlot) {
      shuffledAlternatives.push(matchedCorrectText);
    } else {
      shuffledAlternatives.push(distractors[dIdx++]);
    }
  }

  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const nextRecentPositions = [...validHistory.slice(-15), chosenSlot];

  return {
    shuffledAlternatives,
    correctIndex: chosenSlot,
    correctLetter: letters[chosenSlot] ?? String(chosenSlot + 1),
    nextRecentPositions,
  };
}

/**
 * All 8 Christian-themed Special Resources for live group dynamics.
 */
export const ROLETA_SPECIAL_RESOURCES: SpecialResourceSpec[] = [
  {
    id: 'dobro_pontos',
    title: 'Dobro de Pontos',
    shortLabel: '2x Pontos',
    description: 'Se a resposta estiver correta nesta rodada, a pontuação conquistada é dobrada.',
    accentColor: '#d97706',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
  {
    id: 'passa_ou_repassa',
    title: 'Passa ou Repassa',
    shortLabel: 'Passa/Repassa',
    description: 'Se a equipe da vez errar ou optar por passar, a equipe adversária ganha a chance de responder e pontuar.',
    accentColor: '#0284c7',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  },
  {
    id: 'segunda_chance',
    title: 'Segunda Chance',
    shortLabel: '2ª Chance',
    description: 'Na primeira tentativa incorreta, a alternativa escolhida é descartada sem revelar a resposta, liberando nova tentativa.',
    accentColor: '#10b981',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  },
  {
    id: 'desafio_surpresa',
    title: 'Desafio Surpresa',
    shortLabel: 'Surpresa +2',
    description: 'Pergunta especial de edificação com +2 pontos de bônus garantido ao acertar.',
    accentColor: '#8b5cf6',
    badgeClass: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
  },
  {
    id: 'oportunidade_resposta',
    title: 'Oportunidade de Resposta',
    shortLabel: 'Direito Resp.',
    description: 'Caso haja erro da equipe da vez, abre-se imediatamente o Direito de Resposta para o outro lado pontuar.',
    accentColor: '#ec4899',
    badgeClass: 'bg-pink-500/20 text-pink-200 border-pink-400/40',
  },
  {
    id: 'pergunta_relampago',
    title: 'Pergunta Relâmpago',
    shortLabel: 'Relâmpago',
    description: 'Cronômetro acelerado (metade do tempo, mín. 15s) com +1 ponto extra por agilidade ao acertar.',
    accentColor: '#f59e0b',
    badgeClass: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/40',
  },
  {
    id: 'todos_participam',
    title: 'Todos Participam',
    shortLabel: 'Todos Juntos',
    description: 'A equipe inteira ou o casal pode dialogar em unidade antes de confirmar a resposta final.',
    accentColor: '#14b8a6',
    badgeClass: 'bg-teal-500/20 text-teal-200 border-teal-400/40',
  },
  {
    id: 'recurso_coringa',
    title: 'Recurso Coringa',
    shortLabel: 'Coringa',
    description: 'A equipe ou o apresentador escolhe livremente qual recurso especial aplicar nesta rodada.',
    accentColor: '#eab308',
    badgeClass: 'bg-gold-500/25 text-gold-200 border-gold-400/50',
  },
];

export const SPECIAL_RESOURCE_BY_ID: Record<SpecialResourceId, SpecialResourceSpec> =
  ROLETA_SPECIAL_RESOURCES.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<SpecialResourceId, SpecialResourceSpec>);

export function createInitialSpecialResourceState(
  enabled: boolean,
  mode: 'aleatorio' | 'manual' = 'aleatorio'
): RoundSpecialResourceState {
  return {
    enabled,
    mode,
    activeResourceId: null,
    resolvedCoringaResourceId: null,
    usageCountByOwner: {},
    history: [],
  };
}

/**
 * Draws a special resource fairly across teams/participants so neither side gets runaway advantage.
 * Avoids repeating the most recently used resource and limits a single owner from pulling ahead by > 1 resource.
 */
export function drawFairSpecialResource(
  state: RoundSpecialResourceState,
  ownerId: string,
  allOwnerIds: string[],
  rng: () => number = Math.random
): { resourceId: SpecialResourceId | null; blockedByFairness: boolean } {
  if (!state.enabled) return { resourceId: null, blockedByFairness: false };

  // Fairness cap: if other owners exist and this owner already has >= 2 more resources than the minimum owner, pause draw
  if (allOwnerIds.length >= 2) {
    const counts = allOwnerIds.map((id) => state.usageCountByOwner[id] ?? 0);
    const minCount = Math.min(...counts);
    const ownerCount = state.usageCountByOwner[ownerId] ?? 0;
    if (ownerCount - minCount >= 2) {
      return { resourceId: null, blockedByFairness: true };
    }
  }

  const lastResourceId = state.history.length > 0 ? state.history[state.history.length - 1].resourceId : null;
  const pool = ROLETA_SPECIAL_RESOURCES.filter((r) => r.id !== lastResourceId);
  const candidates = pool.length > 0 ? pool : ROLETA_SPECIAL_RESOURCES;
  const picked = candidates[Math.floor(rng() * candidates.length) % candidates.length];
  return { resourceId: picked.id, blockedByFairness: false };
}

export function getEffectiveSpecialResourceId(
  state?: RoundSpecialResourceState | null
): SpecialResourceId | null {
  if (!state?.enabled || !state.activeResourceId) return null;
  if (state.activeResourceId === 'recurso_coringa') {
    return state.resolvedCoringaResourceId ?? 'recurso_coringa';
  }
  return state.activeResourceId;
}

export function computeSpecialResourceTimer(
  baseTimerSec: number,
  activeResourceId: SpecialResourceId | null
): number {
  const safeBase = Math.max(10, baseTimerSec || 30);
  if (activeResourceId === 'pergunta_relampago') {
    return Math.max(15, Math.round(safeBase * 0.5));
  }
  return safeBase;
}

export function computeSpecialResourcePoints(
  basePoints: number,
  activeResourceId: SpecialResourceId | null
): { finalPoints: number; resourceNote?: string } {
  if (basePoints <= 0 || !activeResourceId) {
    return { finalPoints: basePoints };
  }
  if (activeResourceId === 'dobro_pontos') {
    return { finalPoints: basePoints * 2, resourceNote: 'Dobro de Pontos (2x)' };
  }
  if (activeResourceId === 'desafio_surpresa') {
    return { finalPoints: basePoints + 2, resourceNote: 'Desafio Surpresa (+2 pts)' };
  }
  if (activeResourceId === 'pergunta_relampago') {
    return { finalPoints: basePoints + 1, resourceNote: 'Pergunta Relâmpago (+1 pt)' };
  }
  return { finalPoints: basePoints };
}

/**
 * Portuguese first-name gender classifier for splitting GroupCouple spouses into Homens vs. Mulheres.
 * Always supports manual 1-click move/swap in the UI for complete accuracy.
 */
const KNOWN_FEMALE_FIRST_NAMES = new Set([
  'ana', 'maria', 'beatriz', 'carla', 'claudia', 'cristina', 'daniela', 'debora', 'elaine', 'eliana',
  'elisangela', 'ester', 'fabiana', 'fernanda', 'flavia', 'gabriela', 'gisele', 'helena', 'isabel',
  'isabela', 'janaina', 'jaqueline', 'jessica', 'joana', 'juliana', 'karen', 'karina', 'kelly',
  'larissa', 'laura', 'leticia', 'lidia', 'liliane', 'luana', 'lucia', 'luciana', 'luiza', 'marcela',
  'marcia', 'mariana', 'marta', 'michele', 'michelle', 'miriam', 'monica', 'nadia', 'natalia',
  'noemi', 'patricia', 'paula', 'priscila', 'raquel', 'rebeca', 'regina', 'renata', 'rita', 'roberta',
  'rosa', 'rosana', 'rosangela', 'rose', 'rute', 'sabrina', 'sandra', 'sara', 'sarah', 'silvana',
  'silvia', 'simone', 'solange', 'sonia', 'sueli', 'suzana', 'tatiana', 'tatiane', 'teresa', 'thais',
  'valeria', 'vanessa', 'vera', 'veronica', 'viviane', 'alessandra', 'aline', 'amanda', 'andrea',
  'andreia', 'angela', 'angelica', 'aparecida', 'barbara', 'bianca', 'bruna', 'camila', 'caroline',
  'carolina', 'cecilia', 'celia', 'cintia', 'clarice', 'dayane', 'denise', 'diana', 'edna', 'eliza',
  'elizabeth', 'erica', 'eunice', 'eva', 'fatima', 'franciele', 'francisca', 'gloria', 'graca',
  'heloisa', 'ines', 'ingrid', 'irene', 'iris', 'ivone', 'jacqueline', 'jenifer', 'joyce', 'julia',
  'keila', 'lilian', 'lorena', 'lourdes', 'luma', 'madalena', 'magali', 'mara', 'margarida', 'marlene',
  'mayara', 'melissa', 'milena', 'naomi', 'nilda', 'olivia', 'paloma', 'poliana', 'rafaela', 'rayane',
  'rosemary', 'sheila', 'shirley', 'stefany', 'talita', 'tamires', 'telma', 'vitoria', 'yasmin', 'zilda',
]);

const KNOWN_MALE_FIRST_NAMES = new Set([
  'abraao', 'adalberto', 'ademir', 'adriano', 'alan', 'alberto', 'alessandro', 'alex', 'alexandre',
  'alfredo', 'alisson', 'allan', 'alvaro', 'anderson', 'andre', 'antonio', 'arthur', 'artur', 'augusto',
  'benjamim', 'bernardo', 'bruno', 'caio', 'calebe', 'carlos', 'celso', 'cesar', 'claudio', 'clayton',
  'cleber', 'cleiton', 'cristiano', 'daniel', 'danilo', 'davi', 'david', 'diego', 'diogo', 'douglas',
  'edgar', 'edson', 'eduardo', 'elias', 'eliseu', 'eloi', 'emerson', 'enrique', 'enzo', 'eric', 'erick',
  'ernesto', 'estevao', 'evandro', 'everton', 'fabiano', 'fabio', 'fabricio', 'felipe', 'fernando',
  'flavio', 'francisco', 'frederico', 'gabriel', 'geraldo', 'gilberto', 'gilmar', 'gilson', 'giovani',
  'guilherme', 'gustavo', 'heitor', 'helio', 'henrique', 'hugo', 'igor', 'isaac', 'isaque', 'ismael',
  'israel', 'italo', 'ivan', 'jair', 'jairo', 'james', 'jean', 'jeferson', 'jefferson', 'jeremias',
  'joao', 'joaquim', 'joel', 'jonas', 'jonatas', 'jonathan', 'jorge', 'jose', 'josias', 'josue',
  'juliano', 'julio', 'junior', 'kleber', 'leandro', 'leonardo', 'levi', 'luan', 'lucas', 'luciano',
  'lucio', 'luis', 'luiz', 'manoel', 'manuel', 'marcelo', 'marcio', 'marco', 'marcos', 'mario',
  'mateus', 'matheus', 'mauricio', 'mauro', 'miguel', 'moises', 'murilo', 'natan', 'nathan', 'nelson',
  'nilson', 'nilton', 'noel', 'orlando', 'oscar', 'osvaldo', 'otavio', 'paulo', 'pedro', 'rafael',
  'raimundo', 'reginaldo', 'renan', 'renato', 'ricardo', 'roberto', 'robson', 'rodolfo', 'rodrigo',
  'rogerio', 'ronaldo', 'rubens', 'samuel', 'sandro', 'saulo', 'sebastiao', 'sergio', 'sidnei',
  'silas', 'silvio', 'simao', 'thiago', 'tiago', 'tomas', 'valdemir', 'valdir', 'valter', 'vanderlei',
  'vicente', 'vinicius', 'vitor', 'wagner', 'wallace', 'walter', 'wanderley', 'washington', 'wellington',
  'wendel', 'wesley', 'william', 'wilson', 'yuri', 'zacarias',
]);

export function classifySpouseTeam(fullName: string): MenVsWomenTeamId | null {
  const firstToken = normalizeAlternativeKey(fullName).split(' ')[0] || '';
  if (!firstToken) return null;
  if (KNOWN_MALE_FIRST_NAMES.has(firstToken)) return 'homens';
  if (KNOWN_FEMALE_FIRST_NAMES.has(firstToken)) return 'mulheres';
  // Portuguese morphological fallback
  if (/(a|eia|ina|ana|ene|ete|ice|ilde|iane|iene|elly|illy|yane|ara|ura|isa|osa)$/.test(firstToken)) {
    return 'mulheres';
  }
  if (/(o|os|el|eu|ao|er|or|son|ton|van|mar|mir|dir|valdo|naldo|berto|andro|ardo|inho)$/.test(firstToken)) {
    return 'homens';
  }
  return null;
}

/**
 * Splits active GroupCouple records into Homens and Mulheres rosters.
 * Within a couple, if one spouse is clearly classified and the other is ambiguous,
 * places the second spouse on the opposite team automatically.
 */
export function buildMenVsWomenTeams(couples: GroupCouple[]): {
  homens: MenVsWomenMember[];
  mulheres: MenVsWomenMember[];
} {
  const homens: MenVsWomenMember[] = [];
  const mulheres: MenVsWomenMember[] = [];

  for (const couple of couples) {
    if (!couple.active) continue;
    let s1 = (couple.spouse1?.name || '').trim();
    let s2 = (couple.spouse2?.name || '').trim();
    if ((!s1 || !s2) && couple.names) {
      const parts = couple.names
        .split(/\s+(?:&|e|\/)\s+/i)
        .map((p) => p.trim())
        .filter(Boolean);
      if (!s1 && parts[0]) s1 = parts[0];
      if (!s2 && parts[1]) s2 = parts[1];
    }
    const coupleName = couple.names || [s1, s2].filter(Boolean).join(' & ');

    const g1 = s1 ? classifySpouseTeam(s1) : null;
    const g2 = s2 ? classifySpouseTeam(s2) : null;

    let team1: MenVsWomenTeamId = g1 ?? 'homens';
    let team2: MenVsWomenTeamId = g2 ?? 'mulheres';

    if (g1 && !g2) {
      team2 = g1 === 'homens' ? 'mulheres' : 'homens';
    } else if (!g1 && g2) {
      team1 = g2 === 'homens' ? 'mulheres' : 'homens';
    } else if (!g1 && !g2) {
      team1 = 'homens';
      team2 = 'mulheres';
    }

    if (s1) {
      const m1: MenVsWomenMember = {
        id: `mvw-${couple.id}-1`,
        name: s1,
        coupleId: couple.id,
        coupleName,
        team: team1,
      };
      if (team1 === 'homens') homens.push(m1);
      else mulheres.push(m1);
    }

    if (s2) {
      const m2: MenVsWomenMember = {
        id: `mvw-${couple.id}-2`,
        name: s2,
        coupleId: couple.id,
        coupleName,
        team: team2,
      };
      if (team2 === 'homens') homens.push(m2);
      else mulheres.push(m2);
    }
  }

  return { homens, mulheres };
}

export function createMenVsWomenState(params: {
  homens: MenVsWomenMember[];
  mulheres: MenVsWomenMember[];
  representativeMode?: 'auto' | 'manual';
  alternateTeamsPerRound?: boolean;
  allowOpponentRebound?: boolean;
}): MenVsWomenState {
  return {
    enabled: true,
    homens: params.homens.map((m) => ({ ...m, team: 'homens' })),
    mulheres: params.mulheres.map((m) => ({ ...m, team: 'mulheres' })),
    startingTeam: null,
    activeTeam: null,
    activeRepresentativeId: undefined,
    activeRepresentativeName: undefined,
    representativeMode: params.representativeMode ?? 'auto',
    alternateTeamsPerRound: params.alternateTeamsPerRound ?? true,
    allowOpponentRebound: params.allowOpponentRebound ?? true,
    teamStats: {
      homens: { points: 0, answered: 0, correct: 0, wrong: 0, reboundsWon: 0 },
      mulheres: { points: 0, answered: 0, correct: 0, wrong: 0, reboundsWon: 0 },
    },
    reboundPendingForTeam: null,
    tiebreakerActive: false,
    tiebreakerWinner: null,
    usedRepresentativeIds: {
      homens: [],
      mulheres: [],
    },
  };
}

export function moveMemberBetweenTeams(
  rosters: { homens: MenVsWomenMember[]; mulheres: MenVsWomenMember[] },
  memberId: string
): { homens: MenVsWomenMember[]; mulheres: MenVsWomenMember[] } {
  const inHomens = rosters.homens.find((m) => m.id === memberId);
  if (inHomens) {
    return {
      homens: rosters.homens.filter((m) => m.id !== memberId),
      mulheres: [...rosters.mulheres, { ...inHomens, team: 'mulheres' }],
    };
  }
  const inMulheres = rosters.mulheres.find((m) => m.id === memberId);
  if (inMulheres) {
    return {
      homens: [...rosters.homens, { ...inMulheres, team: 'homens' }],
      mulheres: rosters.mulheres.filter((m) => m.id !== memberId),
    };
  }
  return rosters;
}

/**
 * Picks the next representative for a team while rotating fairly so everyone participates before repeating.
 */
export function pickNextTeamRepresentative(
  state: MenVsWomenState,
  team: MenVsWomenTeamId,
  rng: () => number = Math.random
): { member: MenVsWomenMember | null; nextUsedIds: string[] } {
  const roster = team === 'homens' ? state.homens : state.mulheres;
  if (roster.length === 0) {
    return { member: null, nextUsedIds: [] };
  }
  const used = new Set(state.usedRepresentativeIds[team] ?? []);
  let remaining = roster.filter((m) => !used.has(m.id));
  let resetUsed = false;
  if (remaining.length === 0) {
    remaining = roster;
    resetUsed = true;
  }
  const picked = remaining[Math.floor(rng() * remaining.length) % remaining.length];
  const nextUsedIds = resetUsed ? [picked.id] : [...(state.usedRepresentativeIds[team] ?? []), picked.id];
  return { member: picked, nextUsedIds };
}

/**
 * Derives a warm, practical Christian application for marriage & family when a question does not yet have one saved.
 */
export function derivePracticalApplication(question: Pick<RoletaQuestion, 'practicalApplication' | 'categoryId' | 'bibleRef'>): string {
  if (question.practicalApplication && question.practicalApplication.trim().length > 0) {
    return question.practicalApplication.trim();
  }
  const ref = question.bibleRef?.label || 'as Escrituras';
  switch (question.categoryId) {
    case 'casamento':
    case 'marido_esposa':
    case 'relacionamento':
      return `Apliquem ${ref} no diálogo desta semana: reservem um momento de escuta, carinho e oração a dois, fortalecendo a aliança diante de Deus.`;
    case 'familia':
    case 'filhos':
    case 'educacao_crista':
      return `Compartilhem o ensinamento de ${ref} em família, cultivando um lar firmado na Palavra, no respeito mútuo e no exemplo diário.`;
    case 'oracao_adoracao':
    case 'fe_confianca':
    case 'vida_crista':
      return `Transformem ${ref} em oração prática hoje, entregando decisões e desafios do lar sob a direção fiel do Senhor.`;
    case 'perdao_reconciliacao':
    case 'frutos_espirito':
    case 'principios_valores':
      return `Pratiquem ${ref} nas pequenas atitudes do dia a dia, escolhendo mansidão, graça e reconciliação no lar e na igreja.`;
    default:
      return `Meditem juntos em ${ref} durante a semana, buscando transformar o conhecimento bíblico em obediência, comunhão e amor cristão.`;
  }
}

export function getEncouragingTurnMessage(
  isCorrect: boolean,
  isRebound: boolean,
  actorName: string
): string {
  if (isCorrect && isRebound) {
    return `Excelente aproveitamento no Direito de Resposta, ${actorName}! A Palavra traz luz e edificação a todos.`;
  }
  if (isCorrect) {
    return `Muito bem, ${actorName}! Que a Palavra de Deus continue sendo lâmpada para o caminho do seu lar.`;
  }
  return `Ótima oportunidade de aprendizado, ${actorName}! Cada pergunta fortalece nosso conhecimento das Escrituras em comunhão.`;
}
