import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ANNUAL_THEME_LIBRARY,
  DEFAULT_INSTITUTIONAL_DESCRIPTION,
} from '../data/annualThemeLibrary';
import {
  ANNUAL_ACTIVITY_TYPE_OPTIONS,
  addAnnualMonthStudyItem,
  addAnnualTheme,
  addStudyToAnnualTheme,
  applySuggestionToMonthStudyItem,
  buildCalendarSyncFromAnnualPlan,
  buildDefaultCelebrationTitle,
  calculateMonthlyStudyOccurrences,
  countSavedAnnualMonths,
  createDefaultAnnualPlanningState,
  deleteAnnualTheme,
  deleteStudyFromAnnualTheme,
  distributeAnnualStudiesToCalendarDraft,
  ensureAnnualYearPlan,
  extractMonthThemesMapForYear,
  findAllYearPlanningDuplicates,
  findDuplicateCalendarDevotionalEvents,
  findDuplicateDevotionalUsage,
  findDuplicateMonthThemeUsage,
  getAnnualMonthStudies,
  getAvailablePlanningYears,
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

test('annual theme library has exactly 50 themes and 500 unique biblical study suggestions', () => {
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY.length, 50);
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY[0].number, 1);
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY[0].title, 'Deus no centro do casamento.');
  assert.equal(DEFAULT_ANNUAL_THEME_LIBRARY[49].number, 50);
  assert.equal(
    DEFAULT_ANNUAL_THEME_LIBRARY[49].title,
    'Deixando um legado de fé para as próximas gerações.'
  );

  // Verify Theme 1 exact 10 studies requested
  const expectedTheme1Studies = [
    'O casamento como projeto de Deus.',
    'Cristo como fundamento do lar.',
    'O amor segundo 1 Coríntios 13.',
    'A importância da oração entre o casal.',
    'Unidade espiritual entre marido e esposa.',
    'Construindo uma família segundo a Palavra.',
    'O compromisso da aliança matrimonial.',
    'Como colocar Deus nas decisões familiares.',
    'Superando desafios com fé e união.',
    'O casal como instrumento de Deus na família.',
  ];
  assert.deepEqual(
    DEFAULT_ANNUAL_THEME_LIBRARY[0].studies.map((s) => s.title),
    expectedTheme1Studies
  );

  const uniqueThemeTitles = new Set<string>();
  const uniqueStudyTitles = new Set<string>();
  let totalStudies = 0;

  for (let i = 0; i < DEFAULT_ANNUAL_THEME_LIBRARY.length; i += 1) {
    const theme = DEFAULT_ANNUAL_THEME_LIBRARY[i];
    assert.equal(theme.number, i + 1);
    assert.ok(theme.title.trim().length > 5);
    uniqueThemeTitles.add(theme.title.toLowerCase());
    assert.equal(theme.studies.length, 10, `Theme ${theme.number} must have 10 studies`);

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

  assert.equal(uniqueThemeTitles.size, 50);
  assert.equal(totalStudies, 500);
  assert.equal(uniqueStudyTitles.size, 500);
  assert.ok(DEFAULT_INSTITUTIONAL_DESCRIPTION.includes('Um grupo de casais unidos pelo propósito'));
});

test('editing one month or reusing the same theme across months keeps months independent', () => {
  let state = createDefaultAnnualPlanningState(2027);

  const febBefore = resolveAnnualMonthDisplay(state, 2027, 2);
  // Assign Theme 15 to January and select study #4
  const theme15 = state.themes[14];
  state = selectAnnualMonthTheme(state, 2027, 1, theme15.id);
  state = selectAnnualMonthStudy(state, 2027, 1, theme15.studies[3].id);
  state = updateAnnualMonthAssignment(state, 2027, 1, {
    objective: 'Objetivo personalizado exclusivo de Janeiro.',
  });

  // Also reuse Theme 15 in March with study #7
  state = selectAnnualMonthTheme(state, 2027, 3, theme15.id);
  state = selectAnnualMonthStudy(state, 2027, 3, theme15.studies[6].id);

  const jan = resolveAnnualMonthDisplay(state, 2027, 1);
  const febAfter = resolveAnnualMonthDisplay(state, 2027, 2);
  const mar = resolveAnnualMonthDisplay(state, 2027, 3);

  assert.equal(jan.themeId, theme15.id);
  assert.equal(jan.studyTitle, theme15.studies[3].title);
  assert.equal(jan.objective, 'Objetivo personalizado exclusivo de Janeiro.');

  // February must be completely untouched
  assert.deepEqual(febAfter, febBefore);

  // March shares Theme 15 but has its own study and objective
  assert.equal(mar.themeId, theme15.id);
  assert.equal(mar.studyTitle, theme15.studies[6].title);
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

test('theme and study library CRUD and reordering protect used entries and work cleanly', () => {
  let state = createDefaultAnnualPlanningState(2027);

  // Add custom theme 51
  const addedThemeRes = addAnnualTheme(state, 'Propósito missionário da família.');
  assert.ok(addedThemeRes.createdTheme);
  assert.equal(addedThemeRes.createdTheme.number, 51);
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
  assert.equal(theme1.studies.length, 11);
  assert.equal(theme1.studies[9].id, studyId);
  assert.equal(theme1.studies[9].title, 'Altar familiar semanal restaurado.');

  // Cannot delete a study currently used in January 2027
  const blockedStudyDel = deleteStudyFromAnnualTheme(state, 'theme-01', theme1.studies[0].id);
  assert.equal(blockedStudyDel.deleted, false);

  // Can delete unused custom study
  const okStudyDel = deleteStudyFromAnnualTheme(state, 'theme-01', studyId);
  assert.equal(okStudyDel.deleted, true);
  state = okStudyDel.state;
  assert.equal(state.themes.find((t) => t.id === 'theme-01')!.studies.length, 10);

  // Can delete unused custom theme, cannot delete default theme
  const blockedThemeDel = deleteAnnualTheme(state, 'theme-01');
  assert.equal(blockedThemeDel.deleted, false);
  const okThemeDel = deleteAnnualTheme(state, addedThemeRes.createdTheme.id);
  assert.equal(okThemeDel.deleted, true);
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




