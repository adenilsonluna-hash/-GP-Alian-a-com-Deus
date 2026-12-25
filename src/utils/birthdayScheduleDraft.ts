import { BirthdayCelebrationRule } from '../types/calendar';
import {
  getLockedBirthdayMonthsMap,
  getUnassignedBirthdayMonths,
  lockCelebrationRule,
  unlockCelebrationRule,
} from './calendarMath';

export interface BirthdayDraftState {
  workingRules: BirthdayCelebrationRule[];
  draftMonths: number[];
  draftCelebrationMonth: number | null;
  draftCelMonthCustom: boolean;
  lastLockedRuleId: string | null;
}

export function sanitizeBirthdayRules(
  rules: BirthdayCelebrationRule[]
): BirthdayCelebrationRule[] {
  const usedMonths = new Set<number>();
  const cleaned: BirthdayCelebrationRule[] = [];

  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    if (!rule || !Array.isArray(rule.months)) continue;
    const months = Array.from(
      new Set(
        rule.months.filter(
          (m) =>
            Number.isInteger(m) && m >= 1 && m <= 12 && !usedMonths.has(m)
        )
      )
    ).sort((a, b) => a - b);

    if (months.length === 0) continue;
    for (const m of months) usedMonths.add(m);

    const celebrationMonth =
      Number.isInteger(rule.celebrationMonth) &&
      rule.celebrationMonth >= 1 &&
      rule.celebrationMonth <= 12
        ? rule.celebrationMonth
        : months[months.length - 1];

    cleaned.push({
      id: rule.id?.trim() ? rule.id.trim() : `cel-lock-${i + 1}`,
      celebrationMonth,
      months,
    });
  }

  return cleaned.sort((a, b) => {
    const aKey = a.months[0] ?? a.celebrationMonth;
    const bKey = b.months[0] ?? b.celebrationMonth;
    return aKey - bKey || a.celebrationMonth - b.celebrationMonth;
  });
}

export function areBirthdaySchedulesEqual(
  a: BirthdayCelebrationRule[],
  b: BirthdayCelebrationRule[]
): boolean {
  const cleanA = sanitizeBirthdayRules(a);
  const cleanB = sanitizeBirthdayRules(b);
  if (cleanA.length !== cleanB.length) return false;
  return cleanA.every((ruleA, idx) => {
    const ruleB = cleanB[idx];
    return (
      ruleA.celebrationMonth === ruleB.celebrationMonth &&
      ruleA.months.length === ruleB.months.length &&
      ruleA.months.every((m, mIdx) => m === ruleB.months[mIdx])
    );
  });
}

export function createBirthdayDraftState(
  savedRules: BirthdayCelebrationRule[]
): BirthdayDraftState {
  return {
    workingRules: sanitizeBirthdayRules(savedRules),
    draftMonths: [],
    draftCelebrationMonth: null,
    draftCelMonthCustom: false,
    lastLockedRuleId: null,
  };
}

export function getDraftOpenMonths(state: BirthdayDraftState): number[] {
  return getUnassignedBirthdayMonths(state.workingRules);
}

export function getValidDraftMonths(state: BirthdayDraftState): number[] {
  const lockedMap = getLockedBirthdayMonthsMap(state.workingRules);
  return Array.from(
    new Set(
      state.draftMonths.filter(
        (m) => Number.isInteger(m) && m >= 1 && m <= 12 && !lockedMap.has(m)
      )
    )
  ).sort((a, b) => a - b);
}

export function getEffectiveDraftCelebrationMonth(
  state: BirthdayDraftState
): number | null {
  const validMonths = getValidDraftMonths(state);
  if (validMonths.length === 0) return null;
  if (
    state.draftCelMonthCustom &&
    state.draftCelebrationMonth !== null &&
    Number.isInteger(state.draftCelebrationMonth) &&
    state.draftCelebrationMonth >= 1 &&
    state.draftCelebrationMonth <= 12
  ) {
    return state.draftCelebrationMonth;
  }
  return validMonths[validMonths.length - 1];
}

export function toggleDraftMonthSelection(
  state: BirthdayDraftState,
  month: number
): BirthdayDraftState {
  if (!Number.isInteger(month) || month < 1 || month > 12) return state;
  const lockedMap = getLockedBirthdayMonthsMap(state.workingRules);
  if (lockedMap.has(month)) return state;

  const cleanPrev = getValidDraftMonths(state);
  const exists = cleanPrev.includes(month);
  const nextDraftMonths = exists
    ? cleanPrev.filter((m) => m !== month)
    : [...cleanPrev, month].sort((a, b) => a - b);

  if (nextDraftMonths.length === 0) {
    return {
      ...state,
      draftMonths: [],
      draftCelebrationMonth: null,
      draftCelMonthCustom: false,
    };
  }

  return {
    ...state,
    draftMonths: nextDraftMonths,
    draftCelebrationMonth: state.draftCelMonthCustom
      ? state.draftCelebrationMonth
      : nextDraftMonths[nextDraftMonths.length - 1],
  };
}

export function selectAllOpenDraftMonths(
  state: BirthdayDraftState
): BirthdayDraftState {
  const openMonths = getDraftOpenMonths(state);
  if (openMonths.length === 0) return state;
  return {
    ...state,
    draftMonths: [...openMonths],
    draftCelebrationMonth: state.draftCelMonthCustom
      ? state.draftCelebrationMonth
      : openMonths[openMonths.length - 1],
  };
}

export function clearDraftMonthSelection(
  state: BirthdayDraftState
): BirthdayDraftState {
  return {
    ...state,
    draftMonths: [],
    draftCelebrationMonth: null,
    draftCelMonthCustom: false,
  };
}

export function setCustomDraftCelebrationMonth(
  state: BirthdayDraftState,
  month: number
): BirthdayDraftState {
  if (!Number.isInteger(month) || month < 1 || month > 12) return state;
  return {
    ...state,
    draftCelebrationMonth: month,
    draftCelMonthCustom: true,
  };
}

/**
 * Locks currently checked open months into `workingRules` without persisting yet.
 * Clears the draft checkboxes cleanly so remaining open months can be marked next
 * or saved immediately via "Salvar".
 */
export function lockDraftIntoWorkingRules(
  state: BirthdayDraftState
): BirthdayDraftState {
  const validMonths = getValidDraftMonths(state);
  if (validMonths.length === 0) return state;

  const celMonth =
    getEffectiveDraftCelebrationMonth(state) ??
    validMonths[validMonths.length - 1];

  const nextRules = sanitizeBirthdayRules(
    lockCelebrationRule(state.workingRules, validMonths, celMonth)
  );
  const newlyLocked = nextRules.find(
    (r) =>
      r.celebrationMonth === celMonth &&
      r.months.length === validMonths.length &&
      r.months.every((m, idx) => m === validMonths[idx])
  );

  return {
    workingRules: nextRules,
    draftMonths: [],
    draftCelebrationMonth: null,
    draftCelMonthCustom: false,
    lastLockedRuleId: newlyLocked?.id ?? null,
  };
}

/**
 * Unlocks a single rule, returning its months to the open pool without hijacking
 * or pre-selecting `draftMonths`, so the user can either click "Salvar" immediately
 * or freely mark new options without selection errors.
 */
export function unlockSingleWorkingRule(
  state: BirthdayDraftState,
  ruleId: string
): BirthdayDraftState {
  const { nextRules, releasedMonths } = unlockCelebrationRule(
    state.workingRules,
    ruleId
  );
  if (releasedMonths.length === 0) return state;

  const cleanNext = sanitizeBirthdayRules(nextRules);
  const nextLockedMap = getLockedBirthdayMonthsMap(cleanNext);
  const preservedDraft = state.draftMonths
    .filter((m) => !nextLockedMap.has(m))
    .sort((a, b) => a - b);

  return {
    workingRules: cleanNext,
    draftMonths: preservedDraft,
    draftCelebrationMonth:
      preservedDraft.length === 0
        ? null
        : state.draftCelMonthCustom
          ? state.draftCelebrationMonth
          : preservedDraft[preservedDraft.length - 1],
    draftCelMonthCustom:
      preservedDraft.length === 0 ? false : state.draftCelMonthCustom,
    lastLockedRuleId:
      state.lastLockedRuleId === ruleId ? null : state.lastLockedRuleId,
  };
}

/**
 * Unlocks every rule at once, clearing all draft checkboxes so the user can
 * either save the fully unlocked state immediately or mark new groups cleanly.
 */
export function unlockAllWorkingRules(): BirthdayDraftState {
  return {
    workingRules: [],
    draftMonths: [],
    draftCelebrationMonth: null,
    draftCelMonthCustom: false,
    lastLockedRuleId: null,
  };
}

export function prepareRulesForSave(
  state: BirthdayDraftState
): BirthdayCelebrationRule[] {
  return sanitizeBirthdayRules(state.workingRules);
}
