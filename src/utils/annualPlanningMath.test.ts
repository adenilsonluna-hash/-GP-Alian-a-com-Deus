import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ANNUAL_THEME_LIBRARY,
  DEFAULT_INSTITUTIONAL_DESCRIPTION,
} from '../data/annualThemeLibrary';
import { MONTHS_2027 } from '../data/calendar2027';
import { applySettingsToMonths } from './readingMath';
import { DEFAULT_APP_SETTINGS } from './storage';
import {
  ANNUAL_ACTIVITY_TYPE_OPTIONS,
  addAnnualMonthStudyItem,
  addAnnualTheme,
  addStudyToAnnualTheme,
  applySuggestionToMonthStudyItem,
  buildCalendarSyncFromAnnualPlan,
  buildDefaultCelebrationTitle,
  buildEmptyMonthThemesMap,
  calculateMonthlyStudyOccurrences,
  clearAnnualPlanningYear,
  countPublishedMonthThemes,
  countSavedAnnualMonths,
  createDefaultAnnualPlanningState,
  deleteAnnualTheme,
  deleteStudyFromAnnualTheme,
  distributeAnnualStudiesToCalendarDraft,
  ensureAnnualYearPlan,
  extractMonthThemesMapForYear,
  findAllYearPlanningDuplicates,
  hasAnnualPlanPendingCalendarChanges,
  findDuplicateCalendarDevotionalEvents,
  findDuplicateDevotionalUsage,
  findDuplicateMonthThemeUsage,
  getAnnualMonthStudies,
  getAvailablePlanningYears,
  getAvailableSuggestionsForStudyItem,
  getAvailableThemesForMonth,
  getBirthdayCelebrationMonthsForScope,
  isAnnualMonthSaved,
  normalizeAnnualPlanningState,
  normalizeDuplicateTextKey,
  removeAnnualMonthStudyItem,
  reorderAnnualMonthStudyItem,
  reorderAnnualThemeStudies,
  resolveAnnualMonthDisplay,
  restoreAnnualMonthAssignment,
  saveAllAnnualYearMonths,
  saveAnnualMonthAssignment,
  selectAnnualMonthStudy,
  selectAnnualMonthTheme,
  setAnnualMonthFrequency,
  setAnnualMonthStudyItemActivityType,
  unlockAnnualMonthAssignment,
  updateAnnualMonthAssignment,
  updateAnnualMonthStudyItem,
  updateAnnualThemeTitle,
  updateStudyInAnnualTheme,
} from './annualPlanningMath';
import { CalendarEvent } from '../types/calendar';

test('annual theme library has exactly 60 themes and 1,200 unique biblical study suggestions (20 per theme)', () => {
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY.length, 60);
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY[0].number, 1);
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY[0].title, 'Deus no centro do casamento.');
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY[49].number, 50);
  assert.equal(
    DEFAULT_ANNUAL_THEME_LIBRARY[49].title,
    'Deixando um legado de fé para as próximas gerações.'
  );
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY[59].number, 60);
  assert.ok(DEFAULT_ANNUAL_THEME_LIBRARY[59].title.trim().length > 5);

  // Verify Theme 1 preserves its first 3 core studies and expands to 20 total
  const expectedTheme1FirstThree = [
    'O casamento como projeto de Deus.',
    'Cristo como fundamento do lar.',
    'O amor segundo 1 Coríntios 13.',
  ];
  assert.deepEqual(
    DEFAULT_ANNUAL_THEME_LIBRARY[0].studies.slice(0, 3).map((s) => s.title),
    expectedTheme1FirstThree
  );

  const uniqueThemeTitles = new Set<string>();
  const uniqueStudyTitles = new Set<string>();
  let totalStudies = 0;

  for (let i = 0; i < DEFAULT_ANNUAL_THEME_LIBRARY.length; i += 1) {
    const theme = DEFAULT_ANNUAL_THEME_LIBRARY[i];
    assert.equal(theme.number, i + 1);
    assert.ok(theme.title.trim().length > 5);
    uniqueThemeTitles.add(theme.title.toLowerCase());
    assert.equal(theme.studies.length, 20, `Theme ${theme.number} must have 20 studies`);

    for (const study of theme.studies) {
      totalStudies += 1;
      assert.ok(study.title.trim().length > 5, `Study title missing in theme ${theme.number}`);
      assert.ok(study.bibleRef.trim().length > 3, `Bible ref missing in ${study.title}`);
      assert.ok(study.description.trim().length > 10, `Description missing in ${study.title}`);
      assert.ok(study.objective.trim().length > 10, `Objective missing in ${study.title}`);
      assert.ok(
        !uniqueStudyTitles.has(study.title.toLowerCase()),
        `Duplicate study title found: ${study.title}`
      );
      uniqueStudyTitles.add(study.title.toLowerCase());
    }
  }

  assert.equal(uniqueThemeTitles.size, 60);
  assert.equal(totalStudies, 1200);
  assert.equal(uniqueStudyTitles.size, 1200);
  assert.ok(DEFAULT_INSTITUTIONAL_DESCRIPTION.includes('Um grupo de casais unidos pelo propósito'));
});

test('editing one month or reusing the same theme across months keeps months independent', () => {
  let state = createDefaultAnnualPlanningState(2027);

  const febBefore = resolveAnnualMonthDisplay(state, 2027, 2);
  // Assign Theme 15 to January and select study #2
  const theme15 = state.themes[14];
  state = selectAnnualMonthTheme(state, 2027, 1, theme15.id);
  state = selectAnnualMonthStudy(state, 2027, 1, theme15.studies[1].id);
  state = updateAnnualMonthAssignment(state, 2027, 1, {
    objective: 'Objetivo personalizado exclusivo de Janeiro.',
  });

  // Also reuse Theme 15 in March with study #3
  state = selectAnnualMonthTheme(state, 2027, 3, theme15.id);
  state = selectAnnualMonthStudy(state, 2027, 3, theme15.studies[2].id);

  const jan = resolveAnnualMonthDisplay(state, 2027, 1);
  const febAfter = resolveAnnualMonthDisplay(state, 2027, 2);
  const mar = resolveAnnualMonthDisplay(state, 2027, 3);

  assert.equal(jan.themeId, theme15.id);
  assert.equal(jan.studyTitle, theme15.studies[1].title);
  assert.equal(jan.objective, 'Objetivo personalizado exclusivo de Janeiro.');

  // February must be completely untouched
  assert.deepEqual(febAfter, febBefore);

  // March shares Theme 15 but has its own study and objective
  assert.equal(mar.themeId, theme15.id);
  assert.equal(mar.studyTitle, theme15.studies[2].title);
  assert.notEqual(mar.objective, jan.objective);
});

test('multi-year planning creates independent years without overwriting previous years', () => {
  let state = createDefaultAnnualPlanningState(2027);
  state = selectAnnualMonthTheme(state, 2027, 1, 'theme-03');
  state = ensureAnnualYearPlan(state, 2028);
  state = selectAnnualMonthTheme(state, 2028, 1, 'theme-25');
  state = ensureAnnualYearPlan(state, 2029, 2028);
  state = selectAnnualMonthTheme(state, 2029, 1, 'theme-50');

  assert.deepEqual(getAvailablePlanningYears(state), [2027, 2028, 2029]);
  assert.equal(resolveAnnualMonthDisplay(state, 2027, 1).themeId, 'theme-03');
  assert.equal(resolveAnnualMonthDisplay(state, 2028, 1).themeId, 'theme-25');
  assert.equal(resolveAnnualMonthDisplay(state, 2029, 1).themeId, 'theme-50');

  const themes2027 = extractMonthThemesMapForYear(state, 2027);
  assert.equal(themes2027[1], 'Perdão e restauração no casamento.');
  assert.equal(Object.keys(themes2027).length, 12);
});

test('theme and study library CRUD and reordering allow editing, adding, and deleting any theme or subtheme', () => {
  let state = createDefaultAnnualPlanningState(2027);

  // Add custom theme 61
  const addedThemeRes = addAnnualTheme(state, 'Propósito missionário da família.');
  assert.ok(addedThemeRes.createdTheme);
  assert.equal(addedThemeRes.createdTheme.number, 61);
  state = addedThemeRes.state;

  // Rename custom theme
  state = updateAnnualThemeTitle(
    state,
    addedThemeRes.createdTheme.id,
    'Propósito missionário do lar cristão.'
  );
  assert.equal(
    state.themes.find((t) => t.id === addedThemeRes.createdTheme!.id)?.title,
    'Propósito missionário do lar cristão.'
  );

  // Add a study to Theme 1 and reorder it
  const addedStudyRes = addStudyToAnnualTheme(state, 'theme-01', {
    title: 'Altar familiar semanal.',
    bibleRef: 'Salmos 128:1-6',
    description: 'Prática de culto doméstico com o casal e filhos.',
    objective: 'Estabelecer comunhão semanal na Palavra.',
  });
  assert.ok(addedStudyRes.createdStudy);
  state = addedStudyRes.state;

  const studyId = addedStudyRes.createdStudy.id;
  state = updateStudyInAnnualTheme(state, 'theme-01', studyId, {
    title: 'Altar familiar semanal restaurado.',
  });
  state = reorderAnnualThemeStudies(state, 'theme-01', studyId, 'up');

  const theme1 = state.themes.find((t) => t.id === 'theme-01')!;
  assert.equal(theme1.studies.length, 21);
  assert.equal(theme1.studies[19].id, studyId);
  assert.equal(theme1.studies[19].title, 'Altar familiar semanal restaurado.');

  // Default guarded delete blocks in-use study unless allowDeleteInUse is passed
  const blockedStudyDel = deleteStudyFromAnnualTheme(state, 'theme-01', theme1.studies[0].id);
  assert.equal(blockedStudyDel.deleted, false);

  // With allowDeleteInUse: true, ANY study (even default & in-use) can be deleted safely
  const forcedStudyDel = deleteStudyFromAnnualTheme(state, 'theme-01', theme1.studies[0].id, {
    allowDeleteInUse: true,
  });
  assert.equal(forcedStudyDel.deleted, true);
  state = forcedStudyDel.state;
  assert.equal(state.themes.find((t) => t.id === 'theme-01')!.studies.length, 20);

  // Can delete unused custom study
  const okStudyDel = deleteStudyFromAnnualTheme(state, 'theme-01', studyId);
  assert.equal(okStudyDel.deleted, true);
  state = okStudyDel.state;
  assert.equal(state.themes.find((t) => t.id === 'theme-01')!.studies.length, 19);

  // Can delete unused custom theme AND default themes (with safe reassignment when in use)
  const okCustomThemeDel = deleteAnnualTheme(state, addedThemeRes.createdTheme.id);
  assert.equal(okCustomThemeDel.deleted, true);
  state = okCustomThemeDel.state;

  const okUnusedDefaultDel = deleteAnnualTheme(state, 'theme-60');
  assert.equal(okUnusedDefaultDel.deleted, true);
  state = okUnusedDefaultDel.state;
  assert.equal(state.themes.some((t) => t.id === 'theme-60'), false);

  const okInUseDefaultDel = deleteAnnualTheme(state, 'theme-01', { allowDeleteInUse: true });
  assert.equal(okInUseDefaultDel.deleted, true);
  state = okInUseDefaultDel.state;
  assert.equal(state.themes.some((t) => t.id === 'theme-01'), false);
  // January was safely reassigned to an unused remaining theme
  assert.notEqual(resolveAnnualMonthDisplay(state, 2027, 1).themeId, 'theme-01');
});

test('calculateMonthlyStudyOccurrences respects real calendar days and weekdays for all 5 frequencies', () => {
  // Diário: Jan 2027 = 31 days, Feb 2027 = 28 days, Feb 2028 (leap) = 29 days
  const janDaily = calculateMonthlyStudyOccurrences(2027, 1, 'diario', 5);
  assert.equal(janDaily.length, 31);
  assert.equal(janDaily[0], '2027-01-01');
  assert.equal(janDaily[30], '2027-01-31');

  const feb2027Daily = calculateMonthlyStudyOccurrences(2027, 2, 'diario', 5);
  assert.equal(feb2027Daily.length, 28);
  const feb2028Daily = calculateMonthlyStudyOccurrences(2028, 2, 'diario', 5);
  assert.equal(feb2028Daily.length, 29);

  // Semanal (Fridays = 5): Jan 2027 has 5 Fridays, Feb 2027 has 4 Fridays
  const janWeekly = calculateMonthlyStudyOccurrences(2027, 1, 'semanal', 5);
  assert.deepEqual(janWeekly, [
    '2027-01-01',
    '2027-01-08',
    '2027-01-15',
    '2027-01-22',
    '2027-01-29',
  ]);
  const febWeekly = calculateMonthlyStudyOccurrences(2027, 2, 'semanal', 5);
  assert.deepEqual(febWeekly, [
    '2027-02-05',
    '2027-02-12',
    '2027-02-19',
    '2027-02-26',
  ]);

  // Quinzenal (Fridays = 5): Jan 2027 = 3 quinzenas (1, 15, 29), Feb 2027 = 2 quinzenas (5, 19)
  const janBiweekly = calculateMonthlyStudyOccurrences(2027, 1, 'quinzenal', 5);
  assert.deepEqual(janBiweekly, ['2027-01-01', '2027-01-15', '2027-01-29']);
  const febBiweekly = calculateMonthlyStudyOccurrences(2027, 2, 'quinzenal', 5);
  assert.deepEqual(febBiweekly, ['2027-02-05', '2027-02-19']);

  // Trimestral: 1 reference study on first meeting weekday
  const marQuarterly = calculateMonthlyStudyOccurrences(2027, 3, 'trimestral', 5);
  assert.deepEqual(marQuarterly, ['2027-03-05']);

  // Personalizado: exact manual count clamped to real month days
  const custom6 = calculateMonthlyStudyOccurrences(2027, 2, 'personalizado', 5, 6);
  assert.equal(custom6.length, 6);
  assert.equal(new Set(custom6).size, 6);
});

test('multiple studies per month remain independent across months and preserve filled titles on frequency switches', () => {
  let state = createDefaultAnnualPlanningState(2027);

  // Janeiro = Semanal (5 Fridays in Jan 2027)
  state = setAnnualMonthFrequency(state, 2027, 1, 'semanal', 5);
  let janStudies = getAnnualMonthStudies(state, 2027, 1);
  assert.equal(janStudies.length, 5);

  // Fill studies 1, 2, and 4 (leaving 3 and 5 blank -> partial filling allowed!)
  state = updateAnnualMonthStudyItem(state, 2027, 1, janStudies[0].id, {
    title: 'Aliança no altar do lar',
    bibleRef: 'Josué 24:15',
  });
  state = updateAnnualMonthStudyItem(state, 2027, 1, janStudies[1].id, {
    title: 'Diálogo com graça e verdade',
  });
  state = updateAnnualMonthStudyItem(state, 2027, 1, janStudies[3].id, {
    title: 'Finanças segundo a Bíblia',
  });

  // Fevereiro = Quinzenal (2 Fridays in Feb 2027)
  state = setAnnualMonthFrequency(state, 2027, 2, 'quinzenal', 5);
  const febStudies = getAnnualMonthStudies(state, 2027, 2);
  assert.equal(febStudies.length, 2);

  // Janeiro must still have 5 studies with 3 filled
  const janResolved = resolveAnnualMonthDisplay(state, 2027, 1);
  assert.equal(janResolved.studies.length, 5);
  assert.equal(janResolved.filledStudiesCount, 3);
  assert.equal(janResolved.studyTitle, 'Aliança no altar do lar');

  // Switch Janeiro temporarily to Trimestral (1 study) and back to Semanal (5 studies)
  state = setAnnualMonthFrequency(state, 2027, 1, 'trimestral', 5);
  assert.equal(getAnnualMonthStudies(state, 2027, 1).length, 1);
  assert.equal(getAnnualMonthStudies(state, 2027, 1)[0].title, 'Aliança no altar do lar');

  state = setAnnualMonthFrequency(state, 2027, 1, 'semanal', 5);
  janStudies = getAnnualMonthStudies(state, 2027, 1);
  assert.equal(janStudies.length, 5);
  assert.equal(janStudies[0].title, 'Aliança no altar do lar');
  assert.equal(janStudies[1].title, 'Diálogo com graça e verdade');
  // Overflow filled item #4 was preserved without data loss
  assert.ok(janStudies.some((s) => s.title === 'Finanças segundo a Bíblia'));
});

test('custom mode supports adding, reordering, picking suggestions, removing, and legacy migration', () => {
  let state = createDefaultAnnualPlanningState(2027);
  state = setAnnualMonthFrequency(state, 2027, 3, 'personalizado', 5, 2);
  let marStudies = getAnnualMonthStudies(state, 2027, 3);
  assert.equal(marStudies.length, 2);

  // Add a 3rd study
  const added = addAnnualMonthStudyItem(state, 2027, 3, 5);
  assert.ok(added.createdItem);
  state = added.state;
  marStudies = getAnnualMonthStudies(state, 2027, 3);
  assert.equal(marStudies.length, 3);

  // Pick a library suggestion for Study 2
  const marTheme = state.themes.find(
    (t) => t.id === resolveAnnualMonthDisplay(state, 2027, 3).themeId
  )!;
  state = applySuggestionToMonthStudyItem(
    state,
    2027,
    3,
    marStudies[1].id,
    marTheme.studies[2].id
  );
  marStudies = getAnnualMonthStudies(state, 2027, 3);
  assert.equal(marStudies[1].title, marTheme.studies[2].title);

  // Reorder Study 2 up to position 1
  const movedId = marStudies[1].id;
  state = reorderAnnualMonthStudyItem(state, 2027, 3, movedId, 'up');
  marStudies = getAnnualMonthStudies(state, 2027, 3);
  assert.equal(marStudies[0].id, movedId);
  assert.equal(marStudies[0].order, 1);
  assert.equal(marStudies[1].order, 2);

  // Remove Study 3
  state = removeAnnualMonthStudyItem(state, 2027, 3, marStudies[2].id);
  marStudies = getAnnualMonthStudies(state, 2027, 3);
  assert.equal(marStudies.length, 2);

  // Legacy data migration (assignment without studies[] array)
  const legacyRaw = {
    version: 1,
    themes: state.themes,
    years: {
      '2027': {
        year: 2027,
        createdAt: '2027-01-01T00:00:00.000Z',
        updatedAt: '2027-01-01T00:00:00.000Z',
        months: {
          1: {
            month: 1,
            themeId: 'theme-01',
            studyId: 'theme-01-study-01',
            studyTitle: 'Estudo legado preservado',
            bibleRef: 'Efésios 5:25',
            description: 'Descrição legada',
            objective: 'Objetivo legado',
          },
        },
      },
    },
  };
  const migrated = normalizeAnnualPlanningState(legacyRaw, 2027);
  const migratedJan = resolveAnnualMonthDisplay(migrated, 2027, 1);
  assert.equal(migratedJan.studies.length, 1);
  assert.equal(migratedJan.studyTitle, 'Estudo legado preservado');
  assert.equal(migratedJan.bibleRef, 'Efésios 5:25');
});

test('distributeAnnualStudiesToCalendarDraft is idempotent, updates changed dates, and never overwrites manual events', () => {
  let state = createDefaultAnnualPlanningState(2027);
  state = setAnnualMonthFrequency(state, 2027, 1, 'semanal', 5);
  const janStudies = getAnnualMonthStudies(state, 2027, 1);

  state = updateAnnualMonthStudyItem(state, 2027, 1, janStudies[0].id, {
    title: 'Estudo 01 - Fundamento do Lar',
    bibleRef: 'Mateus 7:24',
    scheduledDate: '2027-01-08',
  });
  state = updateAnnualMonthStudyItem(state, 2027, 1, janStudies[1].id, {
    title: 'Estudo 02 - Oração em Família',
    bibleRef: 'Filipenses 4:6',
    scheduledDate: '2027-01-15',
  });
  // Leave studies 3, 4, 5 empty -> should be skipped gracefully

  const manualEvent: CalendarEvent = {
    id: 'manual-fellowship-1',
    date: '2027-01-23',
    category: 'fellowship',
    label: 'Confraternização',
    title: 'Jantar Especial dos Casais',
    description: 'Evento manual',
    time: '20:00',
    location: 'Salão Social',
    host: 'Casal Anfitrião',
    notes: '',
    checklist: [],
    isCustom: true,
  };

  // First distribution
  const run1 = distributeAnnualStudiesToCalendarDraft({
    annualPlanning: state,
    year: 2027,
    month: 1,
    draftEvents: [manualEvent],
    defaultStudyTime: '19:30',
    defaultLocation: 'Casa do Grupo',
    studyWeekday: 5,
  });

  assert.equal(run1.addedCount, 2);
  assert.equal(run1.updatedCount, 0);
  assert.equal(run1.skippedEmptyCount, 3);
  assert.equal(run1.nextDraftEvents.length, 3);
  assert.ok(run1.nextDraftEvents.some((e) => e.id === 'manual-fellowship-1'));

  // Second distribution (idempotent: zero duplicates!)
  const run2 = distributeAnnualStudiesToCalendarDraft({
    annualPlanning: state,
    year: 2027,
    month: 1,
    draftEvents: run1.nextDraftEvents,
    defaultStudyTime: '19:30',
    defaultLocation: 'Casa do Grupo',
    studyWeekday: 5,
  });

  assert.equal(run2.addedCount, 0);
  assert.equal(run2.updatedCount, 0);
  assert.equal(run2.nextDraftEvents.length, 3);

  // Adjust Study 2's date and title -> re-distribute updates ONLY that linked event
  state = updateAnnualMonthStudyItem(state, 2027, 1, janStudies[1].id, {
    title: 'Estudo 02 - Oração e Unidade',
    scheduledDate: '2027-01-22',
  });
  const run3 = distributeAnnualStudiesToCalendarDraft({
    annualPlanning: state,
    year: 2027,
    month: 1,
    draftEvents: run2.nextDraftEvents,
    defaultStudyTime: '19:30',
    defaultLocation: 'Casa do Grupo',
    studyWeekday: 5,
  });

  assert.equal(run3.addedCount, 0);
  assert.equal(run3.updatedCount, 1);
  assert.equal(run3.nextDraftEvents.length, 3);
  const updatedStudy = run3.nextDraftEvents.find(
    (e) => e.annualPlanStudyId === janStudies[1].id
  );
  assert.equal(updatedStudy?.date, '2027-01-22');
  assert.equal(updatedStudy?.title, 'Estudo 02 - Oração e Unidade');
  // Manual event untouched
  assert.equal(
    run3.nextDraftEvents.find((e) => e.id === 'manual-fellowship-1')?.title,
    'Jantar Especial dos Casais'
  );
});

test('supports birthday celebrations (mês/bimestre/trimestre/personalizado), fellowship, and custom activities on scheduled days', () => {
  assert.deepEqual(getBirthdayCelebrationMonthsForScope(3, 'mensal'), [3]);
  assert.deepEqual(getBirthdayCelebrationMonthsForScope(2, 'bimestral'), [1, 2]);
  assert.deepEqual(getBirthdayCelebrationMonthsForScope(4, 'trimestral'), [4, 5, 6]);
  assert.deepEqual(getBirthdayCelebrationMonthsForScope(5, 'personalizado', [5, 1, 5, 12]), [
    1, 5, 12,
  ]);
  assert.equal(
    buildDefaultCelebrationTitle(3, 'birthday', 'trimestral'),
    'Comemoração dos Aniversariantes do 1º Trimestre (Jan–Mar)'
  );

  let state = createDefaultAnnualPlanningState(2027);
  state = setAnnualMonthFrequency(state, 2027, 3, 'semanal', 5);
  const marItems = getAnnualMonthStudies(state, 2027, 3);

  // Item 2 -> Aniversariantes do trimestre
  state = setAnnualMonthStudyItemActivityType(state, 2027, 3, marItems[1].id, 'birthday', {
    birthdayScope: 'trimestral',
  });
  // Item 3 -> Comemoração / Confraternização
  state = setAnnualMonthStudyItemActivityType(state, 2027, 3, marItems[2].id, 'fellowship');
  // Item 4 -> Outra Atividade (Vigília de Oração)
  state = setAnnualMonthStudyItemActivityType(state, 2027, 3, marItems[3].id, 'other', {
    customCategoryId: 'prayer-vigil',
    customActivityLabel: 'Vigília',
  });
  state = updateAnnualMonthStudyItem(state, 2027, 3, marItems[3].id, {
    title: 'Vigília de Oração das Famílias',
  });

  // Verify persistence across normalization
  const normalized = normalizeAnnualPlanningState(JSON.parse(JSON.stringify(state)), 2027);
  const reloadedMar = getAnnualMonthStudies(normalized, 2027, 3);
  assert.equal(reloadedMar[1].activityType, 'birthday');
  assert.equal(reloadedMar[1].birthdayScope, 'trimestral');
  assert.equal(
    reloadedMar[1].title,
    'Comemoração dos Aniversariantes do 1º Trimestre (Jan–Mar)'
  );
  assert.equal(reloadedMar[2].activityType, 'fellowship');
  assert.equal(reloadedMar[3].activityType, 'other');
  assert.equal(reloadedMar[3].customCategoryId, 'prayer-vigil');

  // Verify distribution maps each activity type to its proper calendar category
  const distributed = distributeAnnualStudiesToCalendarDraft({
    annualPlanning: normalized,
    year: 2027,
    month: 3,
    draftEvents: [],
    studyWeekday: 5,
  });

  assert.equal(distributed.addedCount, 4);
  const birthdayEvt = distributed.nextDraftEvents.find(
    (e) => e.annualPlanStudyId === reloadedMar[1].id
  );
  const fellowshipEvt = distributed.nextDraftEvents.find(
    (e) => e.annualPlanStudyId === reloadedMar[2].id
  );
  const otherEvt = distributed.nextDraftEvents.find(
    (e) => e.annualPlanStudyId === reloadedMar[3].id
  );
  assert.equal(birthdayEvt?.category, 'birthday');
  assert.equal(birthdayEvt?.label, 'Aniversariantes');
  assert.equal(fellowshipEvt?.category, 'fellowship');
  assert.equal(otherEvt?.category, 'prayer-vigil');
  assert.equal(otherEvt?.label, 'Vigília');
});

test('buildCalendarSyncFromAnnualPlan populates only planned items after clearing calendar, prunes removed items, and protects completed meetings', () => {
  let state = createDefaultAnnualPlanningState(2027);
  // Configure Jan with 2 items, leave default 1 item in other months
  state = setAnnualMonthFrequency(state, 2027, 1, 'quinzenal', 5);
  const janItems = getAnnualMonthStudies(state, 2027, 1);
  state = updateAnnualMonthStudyItem(state, 2027, 1, janItems[0].id, {
    title: 'Estudo Janeiro 1',
    scheduledDate: '2027-01-08',
  });
  state = setAnnualMonthStudyItemActivityType(state, 2027, 1, janItems[1].id, 'birthday', {
    birthdayScope: 'mensal',
  });

  // 1. After clearing all calendar events (currentEvents = []), syncing populates ONLY planned items
  const syncAfterClear = buildCalendarSyncFromAnnualPlan({
    annualPlanning: state,
    year: 2027,
    currentEvents: [],
    studyWeekday: 5,
  });
  // 2 items in Jan + 1 default filled study in Feb..Dec (11) = 13 events total, zero old seed events
  assert.equal(syncAfterClear.nextEvents.length, 13);
  assert.equal(syncAfterClear.addedCount, 13);
  assert.equal(syncAfterClear.removedCount, 0);
  assert.ok(syncAfterClear.nextEvents.every((e) => Boolean(e.annualPlanStudyId)));

  // 2. Remove item 2 from Jan and mark item 1 as completed in attendance
  const completedId = syncAfterClear.nextEvents.find(
    (e) => e.annualPlanStudyId === janItems[0].id
  )!.id;
  state = removeAnnualMonthStudyItem(state, 2027, 1, janItems[1].id);
  state = updateAnnualMonthStudyItem(state, 2027, 1, janItems[0].id, {
    title: 'Tentativa de alteração em reunião concluída',
  });

  const syncAfterEdit = buildCalendarSyncFromAnnualPlan({
    annualPlanning: state,
    year: 2027,
    currentEvents: syncAfterClear.nextEvents,
    studyWeekday: 5,
    attendance: {
      [completedId]: { completed: true, presentCoupleIds: ['c1'] },
    },
  });

  // Removed uncompleted item 2 should be pruned (13 -> 12), while completed item 1 stays untouched
  assert.equal(syncAfterEdit.removedCount, 1);
  assert.equal(syncAfterEdit.nextEvents.length, 12);
  const protectedEvt = syncAfterEdit.nextEvents.find((e) => e.id === completedId);
  assert.equal(protectedEvt?.title, 'Estudo Janeiro 1');
});

test('per-month save/edit locks persist across normalization, restore cleanly on cancel, and reset on new year planning', () => {
  let state = createDefaultAnnualPlanningState(2027);
  assert.equal(countSavedAnnualMonths(state, 2027), 0);
  assert.equal(resolveAnnualMonthDisplay(state, 2027, 1).isSaved, false);

  // Edit January and save it
  const janItems = getAnnualMonthStudies(state, 2027, 1);
  state = updateAnnualMonthStudyItem(state, 2027, 1, janItems[0].id, {
    title: 'Aliança Firme em Janeiro',
    bibleRef: 'Josué 24:15',
  });
  state = saveAnnualMonthAssignment(state, 2027, 1);

  assert.equal(countSavedAnnualMonths(state, 2027), 1);
  assert.equal(isAnnualMonthSaved(state.years['2027'].months[1]), true);
  assert.equal(isAnnualMonthSaved(state.years['2027'].months[2]), false);
  assert.ok(resolveAnnualMonthDisplay(state, 2027, 1).savedAt);

  // Saved lock & timestamp persist across JSON round-trip normalization
  const reloaded = normalizeAnnualPlanningState(JSON.parse(JSON.stringify(state)), 2027);
  assert.equal(countSavedAnnualMonths(reloaded, 2027), 1);
  assert.equal(resolveAnnualMonthDisplay(reloaded, 2027, 1).isSaved, true);
  assert.equal(resolveAnnualMonthDisplay(reloaded, 2027, 1).studyTitle, 'Aliança Firme em Janeiro');

  // Snapshot before clicking "Editar mês", unlock, modify, then cancel/restore
  const savedSnapshot = JSON.parse(JSON.stringify(reloaded.years['2027'].months[1]));
  let editing = unlockAnnualMonthAssignment(reloaded, 2027, 1);
  assert.equal(resolveAnnualMonthDisplay(editing, 2027, 1).isSaved, false);
  editing = updateAnnualMonthStudyItem(editing, 2027, 1, janItems[0].id, {
    title: 'Rascunho descartado',
  });
  assert.equal(resolveAnnualMonthDisplay(editing, 2027, 1).studyTitle, 'Rascunho descartado');

  const restored = restoreAnnualMonthAssignment(editing, 2027, 1, savedSnapshot);
  assert.equal(resolveAnnualMonthDisplay(restored, 2027, 1).isSaved, true);
  assert.equal(resolveAnnualMonthDisplay(restored, 2027, 1).studyTitle, 'Aliança Firme em Janeiro');

  // Saving the full year marks all 12 months as saved
  const allSaved = saveAllAnnualYearMonths(restored, 2027);
  assert.equal(countSavedAnnualMonths(allSaved, 2027), 12);

  // Cloning to a new year (2028) resets per-month saved locks for the new planning cycle
  const with2028 = ensureAnnualYearPlan(allSaved, 2028, 2027);
  assert.equal(countSavedAnnualMonths(with2028, 2027), 12);
  assert.equal(countSavedAnnualMonths(with2028, 2028), 0);
  assert.equal(resolveAnnualMonthDisplay(with2028, 2028, 1).studyTitle, 'Aliança Firme em Janeiro');
});

test('calendar planning uses Encontro prefix and Devocional label for study items', () => {
  const studyOption = ANNUAL_ACTIVITY_TYPE_OPTIONS.find((opt) => opt.id === 'study');
  assert.ok(studyOption);
  assert.equal(studyOption.itemPrefix, 'Encontro');
  assert.equal(studyOption.label, 'Devocional');
  assert.equal(studyOption.shortLabel, 'Devocional');

  let state = createDefaultAnnualPlanningState(2027);
  const janItems = getAnnualMonthStudies(state, 2027, 1);
  state = updateAnnualMonthStudyItem(state, 2027, 1, janItems[0].id, {
    title: 'Propósito da Aliança',
    description: '',
  });
  const distributed = distributeAnnualStudiesToCalendarDraft({
    annualPlanning: state,
    year: 2027,
    month: 1,
    draftEvents: [],
    studyWeekday: 5,
  });
  const evt = distributed.nextDraftEvents[0];
  assert.equal(evt.label, 'Devocional');
  assert.ok(evt.description?.startsWith('Encontro 01'));
});

test('duplicate detection catches repeated month themes, devotionals, and calendar events cleanly', () => {
  assert.equal(
    normalizeDuplicateTextKey('  Deus no centro do casamento. '),
    normalizeDuplicateTextKey('deus no centro do casamento')
  );

  let state = createDefaultAnnualPlanningState(2027);
  // By default all 12 months have distinct themes and devotionals
  const initialReport = findAllYearPlanningDuplicates(state, 2027);
  assert.equal(initialReport.totalConflicts, 0);
  assert.equal(initialReport.firstConflictMonth, null);

  // Check theme duplicate when candidate matches January's theme for February
  const janResolved = resolveAnnualMonthDisplay(state, 2027, 1);
  const themeMatches = findDuplicateMonthThemeUsage(state, 2027, 2, {
    themeId: janResolved.themeId,
    themeTitle: janResolved.themeTitle,
  });
  assert.equal(themeMatches.length, 1);
  assert.equal(themeMatches[0].month, 1);
  assert.equal(themeMatches[0].monthName, 'Janeiro');

  // Assigning same theme to February is caught by full-year audit
  state = selectAnnualMonthTheme(state, 2027, 2, janResolved.themeId);
  // Also add a second Encontro in January and duplicate Encontro 01's devotional title (different case/accents)
  const added = addAnnualMonthStudyItem(state, 2027, 1, 5);
  state = added.state;
  const janItems = getAnnualMonthStudies(state, 2027, 1);
  const firstDevTitle = janItems[0].title;
  const secondItem = janItems[1];
  const devDupes = findDuplicateDevotionalUsage(state, 2027, 1, secondItem.id, {
    title: firstDevTitle.toUpperCase().replace('.', ''),
  });
  assert.equal(devDupes.length, 2);
  assert.equal(devDupes[0].month, 1);
  assert.equal(devDupes[0].order, 1);
  assert.equal(devDupes[1].month, 2);

  state = updateAnnualMonthStudyItem(state, 2027, 1, secondItem.id, {
    title: firstDevTitle,
  });

  const fullReport = findAllYearPlanningDuplicates(state, 2027);
  assert.equal(fullReport.duplicateThemes.length, 1);
  assert.deepEqual(
    fullReport.duplicateThemes[0].months.map((m) => m.month),
    [1, 2]
  );
  assert.ok(fullReport.duplicateDevotionals.length >= 1);
  assert.equal(fullReport.firstConflictMonth, 1);

  // Calendar event duplicate check ignores cancelled events and catches active study duplicates
  const calEvents: CalendarEvent[] = [
    {
      id: 'e1',
      date: '2027-01-08',
      category: 'study',
      label: 'Devocional',
      title: 'O casamento como projeto de Deus.',
      time: '19:30',
      location: 'Casa do Guia',
      host: '',
      notes: '',
      checklist: [],
    },
    {
      id: 'e2',
      date: '2027-02-12',
      category: 'study',
      label: 'Devocional',
      title: 'O casamento como projeto de Deus',
      time: '19:30',
      location: 'Casa do Guia',
      host: '',
      notes: '',
      status: 'cancelada',
      checklist: [],
    },
  ];
  const calDupes = findDuplicateCalendarDevotionalEvents(
    calEvents,
    2027,
    'o casamento como projeto de deus'
  );
  assert.equal(calDupes.length, 1);
  assert.equal(calDupes[0].id, 'e1');
  assert.equal(
    findDuplicateCalendarDevotionalEvents(calEvents, 2027, 'o casamento como projeto de deus', 'e1')
      .length,
    0
  );
});

test('exclusive dropdown filters hide themes and devotionals already chosen in other months or encontros', () => {
  let state = createDefaultAnnualPlanningState(2027);

  // By default months 1..12 use theme-01..theme-12.
  // January should see its own theme-01 + theme-13..theme-60 (49 total), NOT theme-02..theme-12.
  const janAvailableThemes = getAvailableThemesForMonth(state, 2027, 1);
  assert.equal(janAvailableThemes.length, 49);
  assert.ok(janAvailableThemes.some((t) => t.id === 'theme-01'));
  assert.equal(janAvailableThemes.some((t) => t.id === 'theme-02'), false);
  assert.equal(janAvailableThemes.some((t) => t.id === 'theme-12'), false);
  assert.ok(janAvailableThemes.some((t) => t.id === 'theme-13'));
  assert.ok(janAvailableThemes.some((t) => t.id === 'theme-60'));

  // Before expanding January, its single encontro dropdown shows all 20 linked subthemes of theme-01
  const janSingleStudies = getAnnualMonthStudies(state, 2027, 1);
  assert.equal(
    getAvailableSuggestionsForStudyItem(state, 2027, 1, janSingleStudies[0].id).length,
    20
  );

  // Switch January to Semanal with autoFillFromTheme: true -> fills all 5 weekly encontros with 5 distinct subthemes
  state = setAnnualMonthFrequency(state, 2027, 1, 'semanal', 5, undefined, {
    autoFillFromTheme: true,
  });
  const janStudies = getAnnualMonthStudies(state, 2027, 1);
  assert.equal(janStudies.length, 5);
  assert.equal(janStudies[0].suggestionId, 'theme-01-study-01');
  assert.equal(janStudies[1].suggestionId, 'theme-01-study-02');
  assert.equal(janStudies[2].suggestionId, 'theme-01-study-03');
  assert.equal(janStudies[3].suggestionId, 'theme-01-study-04');
  assert.equal(janStudies[4].suggestionId, 'theme-01-study-05');

  // For Encontro 1 in January, its own suggestion (study-01) + remaining 15 unused (study-06..20) = 16 available,
  // while study-02..study-05 used in Encontros 2..5 are hidden
  const availForSlot1 = getAvailableSuggestionsForStudyItem(state, 2027, 1, janStudies[0].id);
  assert.equal(availForSlot1.length, 16);
  assert.ok(availForSlot1.some((s) => s.id === 'theme-01-study-01'));
  assert.equal(availForSlot1.some((s) => s.id === 'theme-01-study-02'), false);
  assert.equal(availForSlot1.some((s) => s.id === 'theme-01-study-05'), false);
  assert.ok(availForSlot1.some((s) => s.id === 'theme-01-study-06'));
  assert.ok(availForSlot1.some((s) => s.id === 'theme-01-study-20'));

  // If a devotional title matching theme-02-study-02 is typed in January slot 4, it must disappear from February's dropdown (leaving 19)
  const theme2Study2 = state.themes.find((t) => t.id === 'theme-02')!.studies[1];
  state = updateAnnualMonthStudyItem(state, 2027, 1, janStudies[3].id, {
    suggestionId: undefined,
    title: theme2Study2.title,
  });
  const febStudies = getAnnualMonthStudies(state, 2027, 2);
  const febAvail = getAvailableSuggestionsForStudyItem(state, 2027, 2, febStudies[0].id);
  assert.equal(febAvail.length, 19);
  assert.equal(febAvail.some((s) => s.id === theme2Study2.id), false);
  assert.ok(febAvail.some((s) => s.id === 'theme-02-study-01'));
  assert.ok(febAvail.some((s) => s.id === 'theme-02-study-20'));

  // Shrinking Janeiro to Trimestral, switching to theme-15, and expanding back to Semanal
  // must clear stale preserved theme-01 studies and auto-fill 5 distinct subthemes from theme-15
  state = setAnnualMonthFrequency(state, 2027, 1, 'trimestral', 5, undefined, {
    autoFillFromTheme: true,
  });
  state = selectAnnualMonthTheme(state, 2027, 1, 'theme-15', { avoidUsedSuggestions: true });
  state = setAnnualMonthFrequency(state, 2027, 1, 'semanal', 5, undefined, {
    autoFillFromTheme: true,
  });
  const janTheme15Studies = getAnnualMonthStudies(state, 2027, 1);
  assert.equal(janTheme15Studies.length, 5);
  assert.deepEqual(
    janTheme15Studies.map((s) => s.suggestionId),
    [
      'theme-15-study-01',
      'theme-15-study-02',
      'theme-15-study-03',
      'theme-15-study-04',
      'theme-15-study-05',
    ]
  );
  assert.equal(
    getAvailableSuggestionsForStudyItem(state, 2027, 1, janTheme15Studies[0].id).length,
    16
  );
});

test('v2 to v3 normalization upgrades catalog to 60x20 while preserving custom entries and v3 respects deleted themes', () => {
  const v2Raw = {
    version: 2,
    themes: [
      {
        id: 'theme-01',
        number: 1,
        title: 'Deus no centro do casamento editado.',
        isCustom: false,
        studies: [
          {
            id: 'theme-01-study-01',
            title: 'O casamento como projeto de Deus editado.',
            bibleRef: 'Gênesis 2:18-24',
            description: 'Descrição ajustada pelo líder.',
            objective: 'Objetivo ajustado pelo líder.',
          },
          {
            id: 'theme-01-study-custom-99',
            title: 'Meu estudo customizado preservado.',
            bibleRef: 'Salmos 127:1',
            description: 'Desc custom',
            objective: 'Obj custom',
            isCustom: true,
          },
        ],
      },
      {
        id: 'theme-custom-77',
        number: 61,
        title: 'Tema extra do líder.',
        isCustom: true,
        studies: [
          {
            id: 'theme-custom-77-study-01',
            title: 'Devocional extra.',
            bibleRef: 'Salmos 1:1',
            description: 'Desc',
            objective: 'Obj',
            isCustom: true,
          },
        ],
      },
    ],
    years: {},
  };

  const migrated = normalizeAnnualPlanningState(v2Raw, 2027);
  assert.equal(migrated.version, 3);
  assert.equal(migrated.themes.length, 61);
  const t1 = migrated.themes.find((t) => t.id === 'theme-01')!;
  assert.equal(t1.title, 'Deus no centro do casamento editado.');
  assert.equal(t1.studies.length, 21); // 20 v3 defaults + 1 preserved custom study
  assert.equal(t1.studies[0].title, 'O casamento como projeto de Deus editado.');
  assert.ok(t1.studies.some((s) => s.id === 'theme-01-study-20'));
  assert.ok(t1.studies.some((s) => s.id === 'theme-01-study-custom-99'));
  assert.equal(migrated.themes.find((t) => t.id === 'theme-60')!.studies.length, 20);
  assert.ok(migrated.themes.some((t) => t.id === 'theme-custom-77'));

  // Now delete theme-59 in v3 and reload -> must stay deleted (not resurrected)
  const delRes = deleteAnnualTheme(migrated, 'theme-59');
  assert.equal(delRes.deleted, true);
  const reloadedV3 = normalizeAnnualPlanningState(JSON.parse(JSON.stringify(delRes.state)), 2027);
  assert.equal(reloadedV3.version, 3);
  assert.equal(reloadedV3.themes.length, 60);
  assert.equal(reloadedV3.themes.some((t) => t.id === 'theme-59'), false);
});

test('buildCalendarSyncFromAnnualPlan reconciles legacy unlinked events with zero duplication, preserves other years, and is strictly idempotent', () => {
  let state = createDefaultAnnualPlanningState(2027);
  state = setAnnualMonthFrequency(state, 2027, 1, 'quinzenal', 5);
  const janItems = getAnnualMonthStudies(state, 2027, 1);
  state = updateAnnualMonthStudyItem(state, 2027, 1, janItems[0].id, {
    title: 'Aliança no Altar',
    scheduledDate: '2027-01-08',
    bibleRef: 'Josué 24:15',
  });
  state = updateAnnualMonthStudyItem(state, 2027, 1, janItems[1].id, {
    title: 'Família em Oração',
    scheduledDate: '2027-01-22',
    bibleRef: 'Filipenses 4:6',
  });

  const legacyEvents: CalendarEvent[] = [
    {
      id: 'seed-jan-1',
      date: '2027-01-08',
      category: 'study',
      label: 'Estudo',
      title: 'Título antigo do seed',
      time: '20:00',
      location: 'Casa dos Anfitriões',
      host: 'Casal João e Maria',
      notes: 'Levar Bíblia',
      checklist: [],
    },
    {
      id: 'seed-jan-extra-stale',
      date: '2027-01-15',
      category: 'study',
      label: 'Estudo',
      title: 'Encontro órfão fora do planejamento',
      time: '19:30',
      location: 'A definir',
      host: '',
      notes: '',
      checklist: [],
    },
    {
      id: 'completed-2027-legacy',
      date: '2027-01-29',
      category: 'fellowship',
      label: 'Confraternização',
      title: 'Encontro já realizado com chamada',
      time: '19:30',
      location: 'Salão',
      host: '',
      notes: '',
      checklist: [],
      status: 'realizada',
    },
    {
      id: 'evt-other-year-2028',
      date: '2028-01-07',
      category: 'study',
      label: 'Devocional',
      title: 'Evento de 2028 preservado',
      time: '19:30',
      location: 'Casa do Grupo',
      host: '',
      notes: '',
      checklist: [],
    },
  ];

  const sync1 = buildCalendarSyncFromAnnualPlan({
    annualPlanning: state,
    year: 2027,
    currentEvents: legacyEvents,
    studyWeekday: 5,
  });

  assert.equal(sync1.totalInYear, 14);
  assert.equal(sync1.nextEvents.length, 15);
  assert.equal(sync1.removedCount, 1);

  const janEvents = sync1.nextEvents.filter((e) => e.date.startsWith('2027-01-'));
  assert.equal(janEvents.length, 3);
  const adopted = janEvents.find((e) => e.date === '2027-01-08');
  assert.ok(adopted);
  assert.equal(adopted.title, 'Aliança no Altar');
  assert.equal(adopted.host, 'Casal João e Maria');
  assert.equal(adopted.location, 'Casa dos Anfitriões');
  assert.equal(adopted.annualPlanStudyId, janItems[0].id);
  assert.ok(sync1.nextEvents.some((e) => e.id === 'evt-other-year-2028'));
  assert.ok(sync1.nextEvents.some((e) => e.id === 'completed-2027-legacy'));
  assert.equal(
    sync1.nextEvents.some((e) => e.id === 'seed-jan-extra-stale'),
    false
  );

  const sync2 = buildCalendarSyncFromAnnualPlan({
    annualPlanning: state,
    year: 2027,
    currentEvents: sync1.nextEvents,
    studyWeekday: 5,
  });
  assert.equal(sync2.addedCount, 0);
  assert.equal(sync2.updatedCount, 0);
  assert.equal(sync2.removedCount, 0);
  assert.equal(sync2.nextEvents.length, sync1.nextEvents.length);

  const publishedThemes = extractMonthThemesMapForYear(state, 2027);
  const diffSynced = hasAnnualPlanPendingCalendarChanges({
    annualPlanning: state,
    year: 2027,
    publishedEvents: sync1.nextEvents,
    publishedMonthThemes: publishedThemes,
    studyWeekday: 5,
  });
  assert.equal(diffSynced.hasChanges, false);
  assert.equal(diffSynced.themesChangedCount, 0);

  state = updateAnnualMonthStudyItem(state, 2027, 1, janItems[1].id, {
    title: 'Família em Oração Constante',
    scheduledDate: '2027-01-23',
  });
  const diffAfterEdit = hasAnnualPlanPendingCalendarChanges({
    annualPlanning: state,
    year: 2027,
    publishedEvents: sync1.nextEvents,
    publishedMonthThemes: publishedThemes,
    studyWeekday: 5,
  });
  assert.equal(diffAfterEdit.hasChanges, true);
  assert.equal(diffAfterEdit.eventsToUpdate, 1);

  const sync3 = buildCalendarSyncFromAnnualPlan({
    annualPlanning: state,
    year: 2027,
    currentEvents: sync1.nextEvents,
    studyWeekday: 5,
  });
  assert.equal(sync3.addedCount, 0);
  assert.equal(sync3.updatedCount, 1);
  assert.equal(sync3.removedCount, 0);
  assert.equal(sync3.nextEvents.length, sync1.nextEvents.length);
  const updatedSecond = sync3.nextEvents.find((e) => e.annualPlanStudyId === janItems[1].id);
  assert.equal(updatedSecond?.date, '2027-01-23');
  assert.equal(updatedSecond?.title, 'Família em Oração Constante');
});

test('cleared month themes stay empty in applySettingsToMonths and clearAnnualPlanningYear resets all 12 months cleanly', () => {
  const emptyThemes = buildEmptyMonthThemesMap();
  assert.equal(countPublishedMonthThemes(emptyThemes), 0);

  const applied = applySettingsToMonths(MONTHS_2027, {
    ...DEFAULT_APP_SETTINGS,
    monthThemes: emptyThemes,
  });
  assert.equal(applied.length, 12);
  assert.ok(applied.every((m) => m.theme === ''));

  const state = createDefaultAnnualPlanningState(2027);
  const clearedPlan = clearAnnualPlanningYear(state, 2027);
  for (let m = 1; m <= 12; m += 1) {
    assert.equal(clearedPlan.years['2027'].months[m].customThemeTitle, '');
    assert.equal(clearedPlan.years['2027'].months[m].studies?.[0]?.title, '');
  }
});





