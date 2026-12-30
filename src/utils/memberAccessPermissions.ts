import type {
  AccessTabKey,
  DefaultMemberAccessMode,
  GroupCouple,
  MemberAccessConfig,
  MemberAccessMode,
  MemberAccessRule,
  ViewMode,
} from '../types/calendar';
import { normalizeBrazilianPhoneDigits } from './memberPhoneLogin.ts';

export type AccessTabGroup = 'principal' | 'gestao' | 'ferramentas';

export interface SystemAccessTabDefinition {
  key: AccessTabKey;
  label: string;
  shortLabel: string;
  description: string;
  group: AccessTabGroup;
  isManagement?: boolean;
}

export const SYSTEM_ACCESS_TABS: readonly SystemAccessTabDefinition[] = [
  {
    key: 'grid',
    label: 'Calendário',
    shortLabel: 'Calendário',
    description: 'Visualização anual, mensal, agenda cronológica e escala de cultos',
    group: 'principal',
  },
  {
    key: 'bible',
    label: 'Bíblia Sagrada (Versão ARA)',
    shortLabel: 'Bíblia ARA',
    description: 'Leitura e busca de capítulos e versículos na versão ARA',
    group: 'principal',
  },
  {
    key: 'reading',
    label: 'Leitura 365 dias',
    shortLabel: 'Leitura 365',
    description: 'Plano cronológico diário com progresso e anotações',
    group: 'principal',
  },
  {
    key: 'hymnal',
    label: 'Cantor Cristão',
    shortLabel: 'Cantor Cristão',
    description: 'Hinário tradicional completo com busca por número e letra',
    group: 'principal',
  },
  {
    key: 'songbook',
    label: 'Caderno de Corinhos',
    shortLabel: 'Corinhos',
    description: 'Corinhos cifrados com transposição de tom',
    group: 'principal',
  },
  {
    key: 'bible-qa',
    label: '1001 Perguntas e Respostas da Bíblia',
    shortLabel: '1001 Perguntas',
    description: 'Biblioteca de perguntas e respostas bíblicas com referência',
    group: 'principal',
  },
  {
    key: 'roleta',
    label: 'Roda da Verdade',
    shortLabel: 'Roda da Verdade',
    description: 'Dinâmica bíblica interativa, equipes e desafios',
    group: 'principal',
  },
  {
    key: 'guide',
    label: 'Painel do Guia',
    shortLabel: 'Painel do Guia',
    description: 'Planejamento anual, temas, estudos, visão geral e gestão completa do grupo',
    group: 'gestao',
    isManagement: true,
  },
  {
    key: 'members',
    label: 'Membros',
    shortLabel: 'Membros',
    description: 'Cadastro de casais, integrantes, telefones e situação no grupo',
    group: 'gestao',
    isManagement: true,
  },
  {
    key: 'analytics',
    label: 'Frequência e Álbum',
    shortLabel: 'Frequência',
    description: 'Chamada de presença, histórico de assiduidade, fidelidade e álbum',
    group: 'gestao',
    isManagement: true,
  },
  {
    key: 'birthdays',
    label: 'Aniversariantes',
    shortLabel: 'Aniversariantes',
    description: 'Calendário de aniversários de membros, casamentos e comemorações',
    group: 'gestao',
    isManagement: true,
  },
  {
    key: 'whatsapp',
    label: 'Convites IA',
    shortLabel: 'Convites IA',
    description: 'Criação de mensagens e cards visuais de convite para WhatsApp',
    group: 'ferramentas',
    isManagement: true,
  },
  {
    key: 'print',
    label: 'Impressão',
    shortLabel: 'Impressão',
    description: 'Central de impressão e exportação em PDF e calendário (.ics)',
    group: 'ferramentas',
  },
  {
    key: 'settings',
    label: 'Configurações',
    shortLabel: 'Configurações',
    description: 'Logo, identidade do grupo, link público e cópia de segurança (backup)',
    group: 'ferramentas',
    isManagement: true,
  },
] as const;

export const ALL_ACCESS_TAB_KEYS: readonly AccessTabKey[] = SYSTEM_ACCESS_TABS.map((t) => t.key);

export const DEFAULT_MEMBER_ACCESS_TABS: readonly AccessTabKey[] = [
  'grid',
  'bible',
  'reading',
  'hymnal',
  'songbook',
  'bible-qa',
  'roleta',
  'print',
];

const VALID_TAB_KEY_SET = new Set<string>(ALL_ACCESS_TAB_KEYS);

const FALLBACK_VIEW_ORDER: readonly AccessTabKey[] = [
  'grid',
  'guide',
  'bible',
  'reading',
  'hymnal',
  'songbook',
  'bible-qa',
  'roleta',
  'members',
  'analytics',
  'birthdays',
  'whatsapp',
  'print',
  'settings',
];

export function isValidAccessTabKey(value: unknown): value is AccessTabKey {
  return typeof value === 'string' && VALID_TAB_KEY_SET.has(value);
}

export function sanitizeAccessTabList(raw: unknown): AccessTabKey[] {
  if (!Array.isArray(raw)) return [];
  const chosen = new Set<AccessTabKey>();
  for (const item of raw) {
    if (isValidAccessTabKey(item)) {
      chosen.add(item);
    }
  }
  return ALL_ACCESS_TAB_KEYS.filter((key) => chosen.has(key));
}

export function createDefaultMemberAccessConfig(): MemberAccessConfig {
  return {
    defaultMode: 'standard',
    defaultTabs: [...DEFAULT_MEMBER_ACCESS_TABS],
    rulesByMemberKey: {},
  };
}

function isValidDefaultMode(value: unknown): value is DefaultMemberAccessMode {
  return value === 'standard' || value === 'full' || value === 'custom';
}

function isValidMemberMode(value: unknown): value is MemberAccessMode {
  return value === 'default' || value === 'full' || value === 'custom';
}

export function normalizeMemberAccessConfig(raw: unknown): MemberAccessConfig {
  const fallback = createDefaultMemberAccessConfig();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Partial<MemberAccessConfig>;
  const defaultMode: DefaultMemberAccessMode = isValidDefaultMode(obj.defaultMode)
    ? obj.defaultMode
    : 'standard';
  const defaultTabs = Array.isArray(obj.defaultTabs)
    ? sanitizeAccessTabList(obj.defaultTabs)
    : [...DEFAULT_MEMBER_ACCESS_TABS];

  const rulesByMemberKey: Record<string, MemberAccessRule> = {};
  if (obj.rulesByMemberKey && typeof obj.rulesByMemberKey === 'object') {
    for (const [key, rawRule] of Object.entries(obj.rulesByMemberKey)) {
      const cleanKey = key.trim().slice(0, 100);
      if (!cleanKey || !rawRule || typeof rawRule !== 'object') continue;
      const ruleObj = rawRule as Partial<MemberAccessRule>;
      if (!isValidMemberMode(ruleObj.mode)) continue;
      if (ruleObj.mode === 'default') continue; // 'default' means inherit global policy
      rulesByMemberKey[cleanKey] = {
        mode: ruleObj.mode,
        tabs:
          ruleObj.mode === 'full'
            ? [...ALL_ACCESS_TAB_KEYS]
            : sanitizeAccessTabList(ruleObj.tabs),
        updatedAt: typeof ruleObj.updatedAt === 'string' ? ruleObj.updatedAt : undefined,
      };
    }
  }

  return {
    defaultMode,
    defaultTabs,
    rulesByMemberKey,
  };
}

export function makeMemberAccessKey(
  matchedField: 'spouse1' | 'spouse2' | 'couple',
  coupleId: string
): string {
  return `${matchedField}:${coupleId.trim()}`;
}

export interface MemberAccessDirectoryItem {
  memberKey: string;
  coupleId: string;
  matchedField: 'spouse1' | 'spouse2' | 'couple';
  displayName: string;
  coupleNames: string;
  registrationCode?: string;
  phoneMasked: string | null;
  hasPhone: boolean;
  isActive: boolean;
}

function maskLocalPhoneDigits(digits: string): string | null {
  if (!digits) return null;
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return digits;
}

/**
 * Builds the list of configurable member identities directly from Cadastro de Membros (couples),
 * matching the exact keys produced during phone login ('spouse1:<id>', 'spouse2:<id>', 'couple:<id>').
 */
export function buildMemberAccessDirectory(couples: GroupCouple[]): MemberAccessDirectoryItem[] {
  const items: MemberAccessDirectoryItem[] = [];
  if (!Array.isArray(couples)) return items;

  for (const couple of couples) {
    if (!couple || typeof couple !== 'object' || !couple.id) continue;
    const isActive = couple.active !== false && couple.groupStatus !== 'afastado';
    const coupleNames = couple.names?.trim() || 'Membro sem nome';

    const s1Name = couple.spouse1?.name?.trim() || '';
    const s2Name = couple.spouse2?.name?.trim() || '';
    const s1Digits = normalizeBrazilianPhoneDigits(couple.spouse1?.phone);
    const s2Digits = normalizeBrazilianPhoneDigits(couple.spouse2?.phone);
    const coupleDigits = normalizeBrazilianPhoneDigits(couple.phone);

    const hasIndividualPhones = Boolean(s1Digits || s2Digits);

    if (hasIndividualPhones) {
      if (s1Name || s1Digits) {
        items.push({
          memberKey: makeMemberAccessKey('spouse1', couple.id),
          coupleId: couple.id,
          matchedField: 'spouse1',
          displayName: s1Name || coupleNames,
          coupleNames,
          registrationCode: couple.spouse1?.registrationCode || couple.registrationCode,
          phoneMasked: maskLocalPhoneDigits(s1Digits),
          hasPhone: Boolean(s1Digits),
          isActive,
        });
      }
      if (s2Name || s2Digits) {
        items.push({
          memberKey: makeMemberAccessKey('spouse2', couple.id),
          coupleId: couple.id,
          matchedField: 'spouse2',
          displayName: s2Name || coupleNames,
          coupleNames,
          registrationCode: couple.spouse2?.registrationCode || couple.registrationCode,
          phoneMasked: maskLocalPhoneDigits(s2Digits),
          hasPhone: Boolean(s2Digits),
          isActive,
        });
      }
      if (coupleDigits && coupleDigits !== s1Digits && coupleDigits !== s2Digits) {
        items.push({
          memberKey: makeMemberAccessKey('couple', couple.id),
          coupleId: couple.id,
          matchedField: 'couple',
          displayName: coupleNames,
          coupleNames,
          registrationCode: couple.registrationCode,
          phoneMasked: maskLocalPhoneDigits(coupleDigits),
          hasPhone: true,
          isActive,
        });
      }
    } else {
      items.push({
        memberKey: makeMemberAccessKey('couple', couple.id),
        coupleId: couple.id,
        matchedField: 'couple',
        displayName: coupleNames,
        coupleNames,
        registrationCode: couple.registrationCode,
        phoneMasked: maskLocalPhoneDigits(coupleDigits),
        hasPhone: Boolean(coupleDigits),
        isActive,
      });
    }
  }

  return items;
}

/**
 * Returns the configurable member access identities (spouse1, spouse2, or couple)
 * for a single GroupCouple record so the Admin can immediately set tab permissions
 * right inside Cadastro de Membros after creating or editing a member.
 */
export function getCoupleAccessIdentities(couple: GroupCouple): MemberAccessDirectoryItem[] {
  return buildMemberAccessDirectory([couple]);
}

export interface ResolvedMemberAccess {
  /** Effective access level for this user */
  mode: DefaultMemberAccessMode;
  /** True when the user has an individual override configured by the admin */
  isCustomOverride: boolean;
  /** Canonical ordered list of tabs this user is allowed to open */
  allowedTabs: AccessTabKey[];
}

export function resolveGlobalDefaultTabs(config: MemberAccessConfig): {
  mode: DefaultMemberAccessMode;
  allowedTabs: AccessTabKey[];
} {
  if (config.defaultMode === 'full') {
    return { mode: 'full', allowedTabs: [...ALL_ACCESS_TAB_KEYS] };
  }
  if (config.defaultMode === 'custom') {
    return { mode: 'custom', allowedTabs: sanitizeAccessTabList(config.defaultTabs) };
  }
  return { mode: 'standard', allowedTabs: [...DEFAULT_MEMBER_ACCESS_TABS] };
}

/**
 * Resolves the authoritative set of tabs a logged-in member may access.
 * Priority:
 *  1) Exact memberKey override (e.g. 'spouse1:<coupleId>' or 'spouse2:<coupleId>')
 *  2) Couple-level override ('couple:<coupleId>') fallback
 *  3) Global default policy (standard / full / custom)
 */
export function resolveMemberAllowedTabs(params: {
  config: MemberAccessConfig;
  memberKey?: string | null;
  coupleId?: string | null;
}): ResolvedMemberAccess {
  const normalized = normalizeMemberAccessConfig(params.config);
  const directKey = params.memberKey?.trim() || '';
  const coupleKey = params.coupleId?.trim() ? makeMemberAccessKey('couple', params.coupleId) : '';

  const rule: MemberAccessRule | undefined =
    (directKey ? normalized.rulesByMemberKey[directKey] : undefined) ??
    (coupleKey && coupleKey !== directKey ? normalized.rulesByMemberKey[coupleKey] : undefined);

  if (rule && rule.mode === 'full') {
    return {
      mode: 'full',
      isCustomOverride: true,
      allowedTabs: [...ALL_ACCESS_TAB_KEYS],
    };
  }

  if (rule && rule.mode === 'custom') {
    return {
      mode: 'custom',
      isCustomOverride: true,
      allowedTabs: sanitizeAccessTabList(rule.tabs),
    };
  }

  const globalDefault = resolveGlobalDefaultTabs(normalized);
  return {
    mode: globalDefault.mode,
    isCustomOverride: false,
    allowedTabs: globalDefault.allowedTabs,
  };
}

/**
 * Checks whether a specific App ViewMode is permitted by an allowedTabs set.
 * - 'agenda' and 'church' are secondary views of 'grid' (Calendário).
 * - 'members', 'analytics', and 'birthdays' are accessible either when granted individually
 *   OR when the user has autonomy on 'guide' (Painel do Guia), which hosts them.
 */
export function isViewAllowedByTabs(
  view: ViewMode,
  allowedTabs: ReadonlySet<AccessTabKey>
): boolean {
  if (view === 'grid' || view === 'agenda' || view === 'church') {
    return allowedTabs.has('grid');
  }
  if (view === 'members') {
    return allowedTabs.has('members') || allowedTabs.has('guide');
  }
  if (view === 'analytics') {
    return allowedTabs.has('analytics') || allowedTabs.has('guide');
  }
  if (view === 'birthdays') {
    return allowedTabs.has('birthdays') || allowedTabs.has('guide');
  }
  return allowedTabs.has(view);
}

export function getFallbackAllowedView(allowedTabs: ReadonlySet<AccessTabKey>): ViewMode | null {
  for (const key of FALLBACK_VIEW_ORDER) {
    if (allowedTabs.has(key)) {
      return key;
    }
  }
  return null;
}

export function updateMemberAccessRule(
  config: MemberAccessConfig,
  memberKey: string,
  nextRule: MemberAccessRule | null
): MemberAccessConfig {
  const normalized = normalizeMemberAccessConfig(config);
  const nextRules = { ...normalized.rulesByMemberKey };
  const cleanKey = memberKey.trim();
  if (!cleanKey) return normalized;

  if (!nextRule || nextRule.mode === 'default') {
    delete nextRules[cleanKey];
  } else {
    nextRules[cleanKey] = {
      mode: nextRule.mode,
      tabs:
        nextRule.mode === 'full'
          ? [...ALL_ACCESS_TAB_KEYS]
          : sanitizeAccessTabList(nextRule.tabs),
      updatedAt: nextRule.updatedAt ?? new Date().toISOString(),
    };
  }

  return {
    ...normalized,
    rulesByMemberKey: nextRules,
  };
}
