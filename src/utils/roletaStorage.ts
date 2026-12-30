import {
  DEFAULT_ROLETA_CATEGORIES,
  DEFAULT_ROLETA_SETTINGS,
  DEFAULT_ROLETA_TEMPLATES,
  SEED_ROLETA_QUESTIONS,
} from '../data/roletaSeed';
import {
  RoletaActiveRound,
  RoletaCategory,
  RoletaPersistedState,
  RoletaQuestion,
  RoletaScoreAuditEntry,
  RoletaSettings,
  RoletaTemplate,
} from '../types/roleta';

import {
  CloudDocKey,
  deleteCloudValue,
  readCloudValue,
  subscribeCloudChanges,
  writeCloudValue,
} from './cloudStore';

const ROLETA_CLOUD_KEYS: Record<string, CloudDocKey> = {
  questions: 'roleta_questions',
  categories: 'roleta_categories',
  templates: 'roleta_templates',
  settings: 'roleta_settings',
  history: 'roleta_history',
  activeRound: 'roleta_active_round',
  auditLog: 'roleta_audit_log',
  annualObservations: 'roleta_annual_observations',
};

const ROLETA_CLOUD_KEY_SET = new Set<CloudDocKey>(Object.values(ROLETA_CLOUD_KEYS));

export const ROLETA_UPDATED_EVENT = 'gp-roleta-updated';

function emitRoletaUpdated(): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ROLETA_UPDATED_EVENT));
    }
  } catch {
    // ignore
  }
}

subscribeCloudChanges((changedKeys) => {
  if (changedKeys.some((k) => ROLETA_CLOUD_KEY_SET.has(k))) {
    emitRoletaUpdated();
  }
});

function safeReadJson<T>(key: CloudDocKey, fallback: T): T {
  try {
    const val = readCloudValue<T>(key);
    return val === null || val === undefined ? fallback : val;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: CloudDocKey, value: unknown): void {
  try {
    writeCloudValue(key, value);
    emitRoletaUpdated();
  } catch {
    // Ignore serialization failures cleanly
  }
}

export function loadRoletaQuestions(): RoletaQuestion[] {
  const saved = safeReadJson<RoletaQuestion[] | null>(ROLETA_CLOUD_KEYS.questions, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    return SEED_ROLETA_QUESTIONS.map((q) => ({ ...q }));
  }
  // Auto-merge newly added default seed questions (e.g., livros_biblia, vida_cotidiana) without overwriting user edits
  const existingIds = new Set(saved.map((q) => q.id));
  const missingSeeds = SEED_ROLETA_QUESTIONS.filter((q) => !existingIds.has(q.id)).map((q) => ({ ...q }));
  return missingSeeds.length > 0 ? [...saved, ...missingSeeds] : saved;
}

export function saveRoletaQuestions(questions: RoletaQuestion[]): void {
  safeWriteJson(ROLETA_CLOUD_KEYS.questions, questions);
}

export function loadRoletaCategories(): RoletaCategory[] {
  const saved = safeReadJson<RoletaCategory[] | null>(ROLETA_CLOUD_KEYS.categories, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_ROLETA_CATEGORIES.map((c) => ({ ...c }));
  }
  const existingIds = new Set(saved.map((c) => c.id));
  const missingDefaults = DEFAULT_ROLETA_CATEGORIES.filter((c) => !existingIds.has(c.id)).map((c) => ({ ...c }));
  return missingDefaults.length > 0 ? [...saved, ...missingDefaults] : saved;
}

export function saveRoletaCategories(categories: RoletaCategory[]): void {
  safeWriteJson(ROLETA_CLOUD_KEYS.categories, categories);
}

export function loadRoletaTemplates(): RoletaTemplate[] {
  const saved = safeReadJson<RoletaTemplate[] | null>(ROLETA_CLOUD_KEYS.templates, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_ROLETA_TEMPLATES.map((t) => ({ ...t }));
  }
  const migrated = saved.map((t) => {
    if (!t.isDefault) return t;
    if (t.id === 'tpl-batalha-casais' && t.name === 'Batalha dos Casais') {
      return { ...t, name: 'Desafio entre Equipes' };
    }
    if (t.id === 'tpl-grande-final' && t.name === 'Grande Final') {
      return { ...t, name: 'Desafio de Encerramento' };
    }
    return t;
  });
  const existingIds = new Set(migrated.map((t) => t.id));
  const missingDefaults = DEFAULT_ROLETA_TEMPLATES.filter((t) => !existingIds.has(t.id)).map((t) => ({ ...t }));
  return missingDefaults.length > 0 ? [...migrated, ...missingDefaults] : migrated;
}

export function saveRoletaTemplates(templates: RoletaTemplate[]): void {
  safeWriteJson(ROLETA_CLOUD_KEYS.templates, templates);
}

export function loadRoletaSettings(): RoletaSettings {
  const saved = safeReadJson<Partial<RoletaSettings> | null>(ROLETA_CLOUD_KEYS.settings, null);
  if (!saved || typeof saved !== 'object') {
    return {
      ...DEFAULT_ROLETA_SETTINGS,
      savedParticipantIds: [...DEFAULT_ROLETA_SETTINGS.savedParticipantIds],
      savedCategoryIds: [...DEFAULT_ROLETA_SETTINGS.savedCategoryIds],
      scoring: { ...DEFAULT_ROLETA_SETTINGS.scoring },
    };
  }
  const rawVolume = typeof saved.soundVolume === 'number' && Number.isFinite(saved.soundVolume)
    ? saved.soundVolume
    : DEFAULT_ROLETA_SETTINGS.soundVolume ?? 1;
  const clampedVolume = Math.min(1, Math.max(0.2, rawVolume));

  return {
    ...DEFAULT_ROLETA_SETTINGS,
    ...saved,
    soundProfileId: saved.soundProfileId ?? DEFAULT_ROLETA_SETTINGS.soundProfileId ?? 'auditorio_classico',
    soundVolume: clampedVolume,
    specialResourcesEnabled: saved.specialResourcesEnabled ?? DEFAULT_ROLETA_SETTINGS.specialResourcesEnabled ?? true,
    specialResourcesMode: saved.specialResourcesMode ?? DEFAULT_ROLETA_SETTINGS.specialResourcesMode ?? 'aleatorio',
    savedParticipantIds: Array.isArray(saved.savedParticipantIds)
      ? saved.savedParticipantIds
      : [...DEFAULT_ROLETA_SETTINGS.savedParticipantIds],
    savedCategoryIds: Array.isArray(saved.savedCategoryIds) && saved.savedCategoryIds.length > 0
      ? saved.savedCategoryIds
      : [...DEFAULT_ROLETA_SETTINGS.savedCategoryIds],
    scoring: {
      ...DEFAULT_ROLETA_SETTINGS.scoring,
      ...(saved.scoring ?? {}),
    },
  };
}

export function saveRoletaSettings(settings: RoletaSettings): void {
  safeWriteJson(ROLETA_CLOUD_KEYS.settings, settings);
}

function normalizeLegacyRoundBrandTitle(round: RoletaActiveRound): RoletaActiveRound {
  if (!round || typeof round.title !== 'string') return round;
  const nextTitle = round.title
    .replace(/ROLETA DA VERDADE/g, 'RODA DA VERDADE')
    .replace(/Roleta da Verdade/g, 'Roda da Verdade')
    .replace(/roleta da verdade/g, 'roda da verdade');
  return nextTitle === round.title ? round : { ...round, title: nextTitle };
}

export function loadRoletaHistory(): RoletaActiveRound[] {
  const saved = safeReadJson<RoletaActiveRound[] | null>(ROLETA_CLOUD_KEYS.history, null);
  return Array.isArray(saved) ? saved.map(normalizeLegacyRoundBrandTitle) : [];
}

export function saveRoletaHistory(history: RoletaActiveRound[]): void {
  safeWriteJson(ROLETA_CLOUD_KEYS.history, history);
}

export function loadRoletaActiveRound(): RoletaActiveRound | null {
  const saved = safeReadJson<RoletaActiveRound | null>(ROLETA_CLOUD_KEYS.activeRound, null);
  if (!saved || typeof saved !== 'object' || !saved.id) return null;
  if (saved.status === 'finished' || saved.status === 'annulled') return null;
  return normalizeLegacyRoundBrandTitle(saved);
}

export function saveRoletaActiveRound(round: RoletaActiveRound | null): void {
  if (!round || round.status === 'finished' || round.status === 'annulled') {
    deleteCloudValue(ROLETA_CLOUD_KEYS.activeRound);
    emitRoletaUpdated();
    return;
  }
  safeWriteJson(ROLETA_CLOUD_KEYS.activeRound, round);
}

export function loadRoletaAuditLog(): RoletaScoreAuditEntry[] {
  const saved = safeReadJson<RoletaScoreAuditEntry[] | null>(ROLETA_CLOUD_KEYS.auditLog, null);
  return Array.isArray(saved) ? saved : [];
}

export function saveRoletaAuditLog(entries: RoletaScoreAuditEntry[]): void {
  safeWriteJson(ROLETA_CLOUD_KEYS.auditLog, entries);
}

export function loadAnnualObservations(): Record<number, string> {
  const saved = safeReadJson<Record<number, string> | null>(ROLETA_CLOUD_KEYS.annualObservations, null);
  return saved && typeof saved === 'object' ? saved : {};
}

export function saveAnnualObservation(year: number, text: string): Record<number, string> {
  const current = loadAnnualObservations();
  const next = { ...current, [year]: text };
  safeWriteJson(ROLETA_CLOUD_KEYS.annualObservations, next);
  return next;
}

export function loadAllRoletaState(): RoletaPersistedState {
  return {
    questions: loadRoletaQuestions(),
    categories: loadRoletaCategories(),
    templates: loadRoletaTemplates(),
    settings: loadRoletaSettings(),
    history: loadRoletaHistory(),
    activeRound: loadRoletaActiveRound(),
    auditLog: loadRoletaAuditLog(),
  };
}

/**
 * Permanently clears all Roda da Verdade execution histories (rounds history,
 * audit log, active round, and annual observations) while keeping the Question Bank,
 * Categories, Templates, and Settings intact.
 */
export function clearAllRoletaHistoriesStorage(): void {
  writeCloudValue(ROLETA_CLOUD_KEYS.history, []);
  writeCloudValue(ROLETA_CLOUD_KEYS.auditLog, []);
  deleteCloudValue(ROLETA_CLOUD_KEYS.activeRound);
  writeCloudValue(ROLETA_CLOUD_KEYS.annualObservations, {});
  emitRoletaUpdated();
}

/** Strips roletaLedger entries from an attendance map without touching roll-call presence or guests. */
export function stripRoletaLedgersFromAttendance<
  T extends Record<string, { roletaLedger?: unknown }>,
>(attendance: T): T {
  const next: Record<string, { roletaLedger?: unknown }> = {};
  for (const [eventId, rec] of Object.entries(attendance)) {
    if (!rec) continue;
    if ('roletaLedger' in rec && rec.roletaLedger !== undefined) {
      const clone = { ...rec };
      delete clone.roletaLedger;
      next[eventId] = clone;
    } else {
      next[eventId] = rec;
    }
  }
  return next as T;
}

export function exportQuestionBankJson(questions: RoletaQuestion[]): string {
  return JSON.stringify(
    {
      format: 'gp-alianca-roleta-bank-v1',
      exportedAt: new Date().toISOString(),
      count: questions.length,
      questions,
    },
    null,
    2
  );
}

export function parseImportedQuestionBankJson(rawText: string): {
  ok: true;
  questions: RoletaQuestion[];
} | {
  ok: false;
  error: string;
} {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { questions?: unknown }).questions)
        ? (parsed as { questions: unknown[] }).questions
        : null;
    if (!list || list.length === 0) {
      return { ok: false, error: 'Nenhuma pergunta válida encontrada no arquivo JSON.' };
    }
    const sanitized: RoletaQuestion[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<RoletaQuestion>;
      if (!obj.prompt || !obj.answer || !obj.bibleRef?.bookId || !obj.bibleRef?.chapter) continue;
      sanitized.push({
        id: obj.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt: String(obj.prompt).trim(),
        answer: String(obj.answer).trim(),
        alternatives: Array.isArray(obj.alternatives)
          ? obj.alternatives.map((a) => String(a).trim()).filter(Boolean)
          : undefined,
        hints: Array.isArray(obj.hints)
          ? obj.hints.map((h) => String(h).trim()).filter(Boolean).slice(0, 3)
          : undefined,
        bibleRef: {
          bookId: String(obj.bibleRef.bookId).trim(),
          bookName: String(obj.bibleRef.bookName || obj.bibleRef.bookId).trim(),
          chapter: Number(obj.bibleRef.chapter),
          verseStart: obj.bibleRef.verseStart ? Number(obj.bibleRef.verseStart) : undefined,
          verseEnd: obj.bibleRef.verseEnd ? Number(obj.bibleRef.verseEnd) : undefined,
          label: String(obj.bibleRef.label || `${obj.bibleRef.bookName || obj.bibleRef.bookId} ${obj.bibleRef.chapter}`).trim(),
        },
        explanation: String(obj.explanation || '').trim(),
        categoryId: String(obj.categoryId || 'conhecimento_biblico'),
        modalityId: obj.modalityId || 'roleta_tradicional',
        difficulty: obj.difficulty === 'facil' || obj.difficulty === 'dificil' ? obj.difficulty : 'intermediaria',
        bibleVersion: obj.bibleVersion || 'ARA',
        origin: obj.origin || 'manual',
        readingPlanDays: Array.isArray(obj.readingPlanDays) ? obj.readingPlanDays.map(Number).filter(Boolean) : undefined,
        approvalStatus: obj.approvalStatus || 'pending_review',
        archived: Boolean(obj.archived),
        createdAt: obj.createdAt || new Date().toISOString(),
        createdBy: obj.createdBy || 'Importação JSON',
      });
    }
    if (sanitized.length === 0) {
      return { ok: false, error: 'As perguntas importadas não contêm campos mínimos válidos (pergunta, resposta e referência).' };
    }
    return { ok: true, questions: sanitized };
  } catch {
    return { ok: false, error: 'Arquivo JSON inválido. Verifique a formatação e tente novamente.' };
  }
}
