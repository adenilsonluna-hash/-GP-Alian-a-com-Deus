import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPresetBirthdaySchedule,
  resolveEffectiveBirthdaySchedule,
} from './calendarMath';
import {
  areBirthdaySchedulesEqual,
  createBirthdayDraftState,
  getDraftOpenMonths,
  getEffectiveDraftCelebrationMonth,
  getValidDraftMonths,
  lockDraftIntoWorkingRules,
  prepareRulesForSave,
  setCustomDraftCelebrationMonth,
  toggleDraftMonthSelection,
  unlockAllWorkingRules,
  unlockSingleWorkingRule,
} from './birthdayScheduleDraft';

test('mark months -> Travar -> Salvar flow keeps changes pending until explicitly saved', () => {
  const savedInitial = buildPresetBirthdaySchedule('quarterly');
  let draft = createBirthdayDraftState(savedInitial);

  assert.equal(areBirthdaySchedulesEqual(draft.workingRules, savedInitial), true);
  assert.deepEqual(getDraftOpenMonths(draft), []);

  // Unlock all -> changes are pending, all 12 months open and unchecked
  draft = unlockAllWorkingRules();
  assert.equal(areBirthdaySchedulesEqual(draft.workingRules, savedInitial), false);
  assert.equal(draft.workingRules.length, 0);
  assert.deepEqual(draft.draftMonths, []);
  assert.deepEqual(getDraftOpenMonths(draft), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

  // Save unlocked state -> persisted schedule is [] and stays [] after resolveEffectiveBirthdaySchedule
  const savedEmpty = prepareRulesForSave(draft);
  assert.deepEqual(savedEmpty, []);
  assert.deepEqual(resolveEffectiveBirthdaySchedule(3, savedEmpty), []);

  // Re-hydrate from saved empty schedule -> user can mark Jan, Fev cleanly without errors
  draft = createBirthdayDraftState(savedEmpty);
  assert.equal(areBirthdaySchedulesEqual(draft.workingRules, savedEmpty), true);

  draft = toggleDraftMonthSelection(draft, 1);
  draft = toggleDraftMonthSelection(draft, 2);
  assert.deepEqual(getValidDraftMonths(draft), [1, 2]);
  assert.equal(getEffectiveDraftCelebrationMonth(draft), 2);

  // Lock Jan + Fev with custom celebration month Mar -> pending save
  draft = setCustomDraftCelebrationMonth(draft, 3);
  draft = lockDraftIntoWorkingRules(draft);

  assert.equal(draft.workingRules.length, 1);
  assert.deepEqual(draft.workingRules[0].months, [1, 2]);
  assert.equal(draft.workingRules[0].celebrationMonth, 3);
  assert.deepEqual(draft.draftMonths, []);
  assert.equal(areBirthdaySchedulesEqual(draft.workingRules, savedEmpty), false);

  // Clicking locked month 1 is safely ignored
  const afterLockedClick = toggleDraftMonthSelection(draft, 1);
  assert.deepEqual(afterLockedClick.draftMonths, []);

  // Save locked rule -> persisted cleanly
  const savedWithOne = prepareRulesForSave(draft);
  assert.equal(savedWithOne.length, 1);
  assert.deepEqual(savedWithOne[0].months, [1, 2]);
  assert.equal(savedWithOne[0].celebrationMonth, 3);
  assert.equal(areBirthdaySchedulesEqual(draft.workingRules, savedWithOne), true);
});

test('Destravar single rule -> Salvar -> re-mark months cleanly without stale selections', () => {
  const initial = buildPresetBirthdaySchedule('quarterly'); // 4 rules: [1,2,3], [4,5,6], [7,8,9], [10,11,12]
  let draft = createBirthdayDraftState(initial);

  // Unlock first rule [1,2,3]
  const firstId = draft.workingRules[0].id;
  draft = unlockSingleWorkingRule(draft, firstId);

  // Released months must be open and NOT auto-checked into draftMonths
  assert.equal(draft.workingRules.length, 3);
  assert.deepEqual(draft.draftMonths, []);
  assert.deepEqual(getDraftOpenMonths(draft), [1, 2, 3]);
  assert.equal(areBirthdaySchedulesEqual(draft.workingRules, initial), false);

  // Save after unlocking -> persists 3 rules with Jan/Fev/Mar open
  const savedAfterUnlock = prepareRulesForSave(draft);
  assert.equal(savedAfterUnlock.length, 3);
  assert.deepEqual(
    resolveEffectiveBirthdaySchedule(3, savedAfterUnlock).map((r) => r.months),
    [
      [4, 5, 6],
      [7, 8, 9],
      [10, 11, 12],
    ]
  );

  // Re-open from saved state and mark Jan + Fev, then Mar separately
  draft = createBirthdayDraftState(savedAfterUnlock);
  draft = toggleDraftMonthSelection(draft, 1);
  draft = toggleDraftMonthSelection(draft, 2);
  draft = lockDraftIntoWorkingRules(draft);

  draft = toggleDraftMonthSelection(draft, 3);
  draft = lockDraftIntoWorkingRules(draft);

  const savedFinal = prepareRulesForSave(draft);
  assert.equal(savedFinal.length, 5);
  assert.deepEqual(savedFinal[0].months, [1, 2]);
  assert.deepEqual(savedFinal[1].months, [3]);
  assert.deepEqual(getDraftOpenMonths(draft), []);
});
