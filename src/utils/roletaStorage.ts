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

const STORAGE_KEYS = {
  questions: 'gp_alianca_roleta_questions_v1',
  categories: 'gp_alianca_roleta_categories_v1',
  templates: 'gp_alianca_roleta_templates_v1',
  settings: 'gp_alianca_roleta_settings_v1',
  history: 'gp_alianca_roleta_history_v1',
  activeRound: 'gp_alianca_roleta_active_round_v1',
  auditLog: 'gp_alianca_roleta_audit_log_v1',
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode failures cleanly
  }
}

export function loadRoletaQuestions(): RoletaQuestion[] {
  const saved = safeReadJson<RoletaQuestion[] | null>(STORAGE_KEYS.questions, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    return SEED_ROLETA_QUESTIONS.map((q) => ({ ...q }));
  }
  return saved;
}

export function saveRoletaQuestions(questions: RoletaQuestion[]): void {
  safeWriteJson(STORAGE_KEYS.questions, questions);
}

export function loadRoletaCategories(): RoletaCategory[] {
  const saved = safeReadJson<RoletaCategory[] | null>(STORAGE_KEYS.categories, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_ROLETA_CATEGORIES.map((c) => ({ ...c }));
  }
  return saved;
}

export function saveRoletaCategories(categories: RoletaCategory[]): void {
  safeWriteJson(STORAGE_KEYS.categories, categories);
}

export function loadRoletaTemplates(): RoletaTemplate[] {
  const saved = safeReadJson<RoletaTemplate[] | null>(STORAGE_KEYS.templates, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_ROLETA_TEMPLATES.map((t) => ({ ...t }));
  }
  return saved;
}

export function saveRoletaTemplates(templates: RoletaTemplate[]): void {
  safeWriteJson(STORAGE_KEYS.templates, templates);
}

export function loadRoletaSettings(): RoletaSettings {
  const saved = safeReadJson<Partial<RoletaSettings> | null>(STORAGE_KEYS.settings, null);
  if (!saved || typeof saved !== 'object') {
    return {
      ...DEFAULT_ROLETA_SETTINGS,
      scoring: { ...DEFAULT_ROLETA_SETTINGS.scoring },
    };
  }
  return {
    ...DEFAULT_ROLETA_SETTINGS,
    ...saved,
    scoring: {
      ...DEFAULT_ROLETA_SETTINGS.scoring,
      ...(saved.scoring ?? {}),
    },
  };
}

export function saveRoletaSettings(settings: RoletaSettings): void {
  safeWriteJson(STORAGE_KEYS.settings, settings);
}

export function loadRoletaHistory(): RoletaActiveRound[] {
  const saved = safeReadJson<RoletaActiveRound[] | null>(STORAGE_KEYS.history, null);
  return Array.isArray(saved) ? saved : [];
}

export function saveRoletaHistory(history: RoletaActiveRound[]): void {
  safeWriteJson(STORAGE_KEYS.history, history);
}

export function loadRoletaActiveRound(): RoletaActiveRound | null {
  const saved = safeReadJson<RoletaActiveRound | null>(STORAGE_KEYS.activeRound, null);
  if (!saved || typeof saved !== 'object' || !saved.id) return null;
  if (saved.status === 'finished') return null;
  return saved;
}

export function saveRoletaActiveRound(round: RoletaActiveRound | null): void {
  if (!round || round.status === 'finished') {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEYS.activeRound);
      }
    } catch {
      // ignore
    }
    return;
  }
  safeWriteJson(STORAGE_KEYS.activeRound, round);
}

export function loadRoletaAuditLog(): RoletaScoreAuditEntry[] {
  const saved = safeReadJson<RoletaScoreAuditEntry[] | null>(STORAGE_KEYS.auditLog, null);
  return Array.isArray(saved) ? saved : [];
}

export function saveRoletaAuditLog(entries: RoletaScoreAuditEntry[]): void {
  safeWriteJson(STORAGE_KEYS.auditLog, entries);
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
