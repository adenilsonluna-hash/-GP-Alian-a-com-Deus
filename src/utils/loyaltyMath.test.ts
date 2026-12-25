import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { AttendanceMap, GroupCouple } from '../types/calendar';
import { computeCoupleFrequencyRanking } from './analyticsMath';
import {
  DEFAULT_LOYALTY_CONFIG,
  PUNCTUALITY_BONUS_ID,
  addLoyaltyBonusRule,
  addMeetingGuest,
  buildCoupleDisplayName,
  computeLoyaltyLeaderboard,
  computeMeetingPointsForCouple,
  detectBirthDateMode,
  ensurePunctualityBonusItem,
  extractBirthdaysFromCouple,
  extractFirstName,
  formatBirthDateBr,
  formatBirthDateByMode,
  formatBirthdayMemberShort,
  formatBirthdayNoteShort,
  formatCoupleBirthdaysShort,
  formatDayMonthInput,
  formatFirstNamesDisplay,
  formatFullBirthDateBr,
  formatFullDateInput,
  getCoupleFirstNames,
  getPunctualityRule,
  mergeCoupleBirthdays,
  parseFlexibleBirthDate,
  parseFullBirthDate,
  removeMeetingGuest,
  setCouplePresenceStatus,
  toggleCoupleBonusItem,
  toggleMeetingGuestAttended,
  updatePunctualityRule,
} from './loyaltyMath';

describe('loyaltyMath', () => {
  it('keeps full name and full DD/MM/AAAA for individual cadastro while exposing first name + DD/MM for reports', () => {
    const coupleName = buildCoupleDisplayName(
      'Adenilson de Lima Luna',
      'Nauara Sousa de Lima'
    );
    assert.equal(coupleName, 'Adenilson de Lima Luna e Nauara Sousa de Lima');

    // First-name-only helpers for reports and public views
    assert.equal(extractFirstName('Adenilson de Lima Luna'), 'Adenilson');
    assert.equal(formatFirstNamesDisplay(coupleName), 'Adenilson e Nauara');
    assert.equal(
      getCoupleFirstNames({
        names: coupleName,
        spouse1: { name: 'Adenilson de Lima Luna', birthDate: '14/05/1988' },
        spouse2: { name: 'Nauara Sousa de Lima', birthDate: '22/09/1990' },
      }),
      'Adenilson e Nauara'
    );
    assert.equal(
      formatCoupleBirthdaysShort({
        spouse1: { name: 'Adenilson de Lima Luna', birthDate: '14/05/1988' },
        spouse2: { name: 'Nauara Sousa de Lima', birthDate: '22/09/1990' },
      }),
      'Adenilson 14/05 · Nauara 22/09'
    );

    // Individual cadastro full date parsing & formatting (DD/MM/AAAA)
    assert.deepEqual(parseFullBirthDate('14/05/1988'), { day: 14, month: 5, year: 1988 });
    assert.deepEqual(parseFullBirthDate('1990-09-22'), { day: 22, month: 9, year: 1990 });
    assert.equal(parseFullBirthDate('14/05'), null);
    assert.equal(parseFullBirthDate('31/02/1990'), null);
    assert.equal(formatFullBirthDateBr('1988-05-14'), '14/05/1988');
    assert.equal(formatFullBirthDateBr('22/09/1990'), '22/09/1990');
    assert.equal(formatFullBirthDateBr('14/05'), '14/05');
    assert.equal(formatFullDateInput('14051988'), '14/05/1988');

    // Extracted birthdays for reports carry first names only + DD/MM
    const extracted = extractBirthdaysFromCouple({
      names: coupleName,
      spouse1: { name: 'Adenilson de Lima Luna', birthDate: '1988-05-14' },
      spouse2: { name: 'Nauara Sousa de Lima', birthDate: '22/09/1990' },
      weddingDate: '15/11/2015',
    });

    assert.equal(extracted.length, 3);
    assert.equal(extracted[0].name, 'Adenilson');
    assert.equal(extracted[0].day, 14);
    assert.equal(extracted[0].month, 5);
    assert.equal(extracted[0].note, 'Casal: Adenilson e Nauara');
    assert.equal(extracted[1].name, 'Nauara');
    assert.equal(extracted[1].day, 22);
    assert.equal(extracted[1].month, 9);
    assert.equal(extracted[2].kind, 'anniversary');
    assert.equal(extracted[2].name, 'Adenilson e Nauara');
    assert.equal(extracted[2].day, 15);
    assert.equal(extracted[2].month, 11);

    assert.equal(
      formatBirthdayMemberShort({ name: 'Adenilson de Lima Luna', day: 14, month: 5 }),
      'Adenilson (14/05)'
    );
    assert.equal(
      formatBirthdayMemberShort({ name: 'Vangela', day: 3, month: 1 }),
      'Vangela (03/01)'
    );
    assert.equal(
      formatBirthdayMemberShort({ name: 'Vangela (03/01)', day: 3, month: 1 }),
      'Vangela (03/01)'
    );
    assert.equal(
      formatBirthdayMemberShort({ name: 'Vangela (03)', day: 3, month: 1 }),
      'Vangela (03/01)'
    );
    assert.equal(
      formatBirthdayNoteShort('Casal: Adenilson de Lima Luna e Nauara Sousa de Lima'),
      'Casal: Adenilson e Nauara'
    );

    const mergedOnce = mergeCoupleBirthdays([], {
      names: coupleName,
      spouse1: { name: 'Adenilson de Lima Luna', birthDate: '1988-05-14' },
    });
    assert.equal(mergedOnce.length, 1);
    assert.equal(mergedOnce[0].name, 'Adenilson');

    // Updating same spouse updates in place rather than duplicating
    const mergedTwice = mergeCoupleBirthdays(mergedOnce, {
      names: coupleName,
      spouse1: { name: 'Adenilson de Lima Luna', birthDate: '1988-05-18' },
    });
    assert.equal(mergedTwice.length, 1);
    assert.equal(mergedTwice[0].day, 18);

    // Birthday report formatting always shows day and month only (DD/MM)
    assert.equal(formatBirthDateBr('1988-05-14'), '14/05');
    assert.equal(formatBirthDateBr('22/09/1990'), '22/09');
    assert.equal(formatBirthDateBr('5/9'), '05/09');
    assert.equal(formatDayMonthInput('1405'), '14/05');
    assert.equal(formatDayMonthInput('05/09/1992'), '05/09');
  });

  it('accepts both DD/MM and DD/MM/AAAA in individual cadastro while rejecting invalid dates', () => {
    assert.deepEqual(parseFlexibleBirthDate('14/05'), {
      day: 14,
      month: 5,
      mode: 'day-month',
    });
    assert.deepEqual(parseFlexibleBirthDate('29/02'), {
      day: 29,
      month: 2,
      mode: 'day-month',
    });
    assert.deepEqual(parseFlexibleBirthDate('14/05/1988'), {
      day: 14,
      month: 5,
      year: 1988,
      mode: 'full',
    });
    assert.deepEqual(parseFlexibleBirthDate('1990-09-22'), {
      day: 22,
      month: 9,
      year: 1990,
      mode: 'full',
    });

    // Reject impossible or incomplete dates
    assert.equal(parseFlexibleBirthDate('31/02'), null);
    assert.equal(parseFlexibleBirthDate('31/04'), null);
    assert.equal(parseFlexibleBirthDate('29/02/1991'), null);
    assert.equal(parseFlexibleBirthDate('14/05/19'), null);
    assert.equal(parseFlexibleBirthDate('99/12'), null);

    // Detect mode automatically when editing an existing member
    assert.equal(detectBirthDateMode('14/05'), 'day-month');
    assert.equal(detectBirthDateMode('14/05/1988'), 'full');
    assert.equal(detectBirthDateMode(undefined), 'full');

    // Mode-based input formatting
    assert.equal(formatBirthDateByMode('14051988', 'day-month'), '14/05');
    assert.equal(formatBirthDateByMode('14051988', 'full'), '14/05/1988');
    assert.equal(formatFullBirthDateBr('5/9'), '05/09');
    assert.equal(formatFullBirthDateBr('5/9/1992'), '05/09/1992');

    // Both DD/MM and DD/MM/AAAA extract cleanly to Aniversariantes
    const extractedMixed = extractBirthdaysFromCouple({
      names: 'Lucas Ferreira e Beatriz Lima',
      spouse1: { name: 'Lucas Ferreira', birthDate: '14/05' },
      spouse2: { name: 'Beatriz Lima', birthDate: '22/09/1990' },
      weddingDate: '15/11',
    });
    assert.equal(extractedMixed.length, 3);
    assert.deepEqual(
      extractedMixed.map((m) => ({ name: m.name, day: m.day, month: m.month, kind: m.kind })),
      [
        { name: 'Lucas', day: 14, month: 5, kind: 'birthday' },
        { name: 'Beatriz', day: 22, month: 9, kind: 'birthday' },
        { name: 'Lucas e Beatriz', day: 15, month: 11, kind: 'anniversary' },
      ]
    );
  });

  it('awards 1 pt for full presence, 1 pt for partial/justified presence, 1 pt per guest, and custom bonus items', () => {
    const coupleA: GroupCouple = {
      id: 'cpl-a',
      names: 'Adenilson de Lima Luna e Nauara Sousa de Lima',
      spouse1: { name: 'Adenilson de Lima Luna', birthDate: '14/05/1988' },
      spouse2: { name: 'Nauara Sousa de Lima', birthDate: '22/09/1990' },
      active: true,
    };
    const coupleB: GroupCouple = {
      id: 'cpl-b',
      names: 'Carlos Eduardo Silva e Ana Paula Costa',
      active: true,
    };

    const eventId = DEFAULT_EVENTS_2027[0].id;
    let map: AttendanceMap = {};

    // Couple A full presence (+1)
    map = setCouplePresenceStatus(map, eventId, coupleA.id, 'present');
    // Couple B partial / justified presence (+1)
    map = setCouplePresenceStatus(
      map,
      eventId,
      coupleB.id,
      'partial',
      'Somente Carlos pôde comparecer'
    );

    // Couple A brings 2 guests (+2 when confirmed), one external guest with no couple
    map = addMeetingGuest(map, eventId, {
      name: 'Pedro e Júlia',
      broughtByCoupleId: coupleA.id,
      broughtByGroup: 'GP Aliança com Deus',
    });
    map = addMeetingGuest(map, eventId, {
      name: 'Mateus Silva',
      broughtByCoupleId: coupleA.id,
      broughtByGroup: 'GP Vida Nova',
    });
    map = addMeetingGuest(map, eventId, {
      name: 'Visitante da Igreja',
      broughtByGroup: 'Igreja Central',
    });

    // Newly registered guests are NOT counted until confirmed as attended
    assert.equal(map[eventId].guests?.length, 3);
    assert.equal(map[eventId].visitorsCount, 0);
    assert.equal(
      computeMeetingPointsForCouple(map[eventId], coupleA.id, DEFAULT_LOYALTY_CONFIG).guestPts,
      0
    );

    // Confirm attendance for all 3 guests
    for (const g of map[eventId].guests!) {
      map = toggleMeetingGuestAttended(map, eventId, g.id, true);
    }
    assert.equal(map[eventId].visitorsCount, 3);

    // Add custom scoring rule (+3 pts) and award to Couple B
    const customConfig = addLoyaltyBonusRule(DEFAULT_LOYALTY_CONFIG, {
      label: 'Ministrou o estudo',
      points: 3,
    });
    const customRuleId = customConfig.bonusItems[customConfig.bonusItems.length - 1].id;
    map = toggleCoupleBonusItem(map, eventId, coupleB.id, customRuleId);

    const ptsA = computeMeetingPointsForCouple(map[eventId], coupleA.id, customConfig);
    assert.equal(ptsA.presencePts, 1);
    assert.equal(ptsA.guestPts, 2);
    assert.equal(ptsA.bonusPts, 0);
    assert.equal(ptsA.totalPts, 3);

    const ptsB = computeMeetingPointsForCouple(map[eventId], coupleB.id, customConfig);
    assert.equal(ptsB.presencePts, 1);
    assert.equal(ptsB.guestPts, 0);
    assert.equal(ptsB.bonusPts, 3);
    assert.equal(ptsB.totalPts, 4);

    // Leaderboard orders Couple B (4 pts) above Couple A (3 pts) and exposes ONLY first names + DD/MM
    const leaderboard = computeLoyaltyLeaderboard(
      [coupleA, coupleB],
      DEFAULT_EVENTS_2027,
      map,
      customConfig,
      1
    );
    assert.equal(leaderboard[0].coupleId, coupleB.id);
    assert.equal(leaderboard[0].names, 'Carlos e Ana');
    assert.equal(leaderboard[0].totalPoints, 4);
    assert.equal(leaderboard[0].partialCount, 1);
    assert.equal(leaderboard[1].coupleId, coupleA.id);
    assert.equal(leaderboard[1].names, 'Adenilson e Nauara');
    assert.equal(leaderboard[1].birthdaysShort, 'Adenilson 14/05 · Nauara 22/09');
    assert.equal(leaderboard[1].guestsBroughtCount, 2);
    assert.equal(leaderboard[1].totalPoints, 3);

    // Analytics couple frequency ranking also exposes ONLY first names + DD/MM
    const freqRanking = computeCoupleFrequencyRanking(
      [coupleA, coupleB],
      DEFAULT_EVENTS_2027,
      map,
      1
    );
    const freqA = freqRanking.find((item) => item.id === coupleA.id);
    assert.equal(freqA?.names, 'Adenilson e Nauara');
    assert.equal(freqA?.shortName, 'Adenilson e Nauara');
    assert.equal(freqA?.birthdaysShort, 'Adenilson 14/05 · Nauara 22/09');

    // Removing a guest decrements guest points and visitorsCount cleanly
    const guestToRemove = map[eventId].guests![0].id;
    map = removeMeetingGuest(map, eventId, guestToRemove);
    assert.equal(map[eventId].guests?.length, 2);
    const ptsAAfter = computeMeetingPointsForCouple(map[eventId], coupleA.id, customConfig);
    assert.equal(ptsAAfter.guestPts, 1);

    // Toggling off presence/partial/guests excludes those categories from total points
    const guestsDisabled = { ...customConfig, countGuests: false };
    assert.equal(computeMeetingPointsForCouple(map[eventId], coupleA.id, guestsDisabled).guestPts, 0);
    assert.equal(computeMeetingPointsForCouple(map[eventId], coupleA.id, guestsDisabled).totalPts, 1);

    const presenceDisabled = { ...customConfig, countPresence: false, countPartial: false };
    assert.equal(computeMeetingPointsForCouple(map[eventId], coupleA.id, presenceDisabled).presencePts, 0);
    assert.equal(computeMeetingPointsForCouple(map[eventId], coupleB.id, presenceDisabled).presencePts, 0);
    assert.equal(computeMeetingPointsForCouple(map[eventId], coupleB.id, presenceDisabled).totalPts, 3);
  });

  it('supports customizable Pontualidade weight and seamlessly migrates legacy configs without it', () => {
    const legacyConfig = {
      ...DEFAULT_LOYALTY_CONFIG,
      bonusItems: DEFAULT_LOYALTY_CONFIG.bonusItems.filter((b) => b.id !== PUNCTUALITY_BONUS_ID),
    };
    const migrated = ensurePunctualityBonusItem(legacyConfig);
    assert.equal(getPunctualityRule(migrated).label, 'Pontualidade');
    assert.equal(getPunctualityRule(migrated).points, 1);

    const updated = updatePunctualityRule(migrated, { points: 3, active: true });
    assert.equal(getPunctualityRule(updated).points, 3);

    const eventId = DEFAULT_EVENTS_2027[0].id;
    let map: AttendanceMap = {};
    map = setCouplePresenceStatus(map, eventId, 'cpl-1', 'present');
    map = toggleCoupleBonusItem(map, eventId, 'cpl-1', PUNCTUALITY_BONUS_ID);

    const pts = computeMeetingPointsForCouple(map[eventId], 'cpl-1', updated);
    assert.equal(pts.presencePts, 1);
    assert.equal(pts.bonusPts, 3);
    assert.equal(pts.totalPts, 4);

    const disabledPunctuality = updatePunctualityRule(updated, { active: false });
    assert.equal(computeMeetingPointsForCouple(map[eventId], 'cpl-1', disabledPunctuality).bonusPts, 0);
  });

  it('automatically recalculates couple guest points using configured weight only for confirmed guests', () => {
    const couple: GroupCouple = {
      id: 'cpl-guest-test',
      names: 'Rafael Souza e Camila Lima',
      active: true,
    };
    const eventId = DEFAULT_EVENTS_2027[0].id;
    let map: AttendanceMap = {};

    // Register 2 guests — neither confirmed yet
    map = addMeetingGuest(map, eventId, {
      name: 'Convidado 1',
      broughtByCoupleId: couple.id,
      broughtByGroup: 'GP Aliança com Deus',
    });
    map = addMeetingGuest(map, eventId, {
      name: 'Convidado 2',
      broughtByCoupleId: couple.id,
      broughtByGroup: 'GP Aliança com Deus',
    });

    const weightedConfig = { ...DEFAULT_LOYALTY_CONFIG, guestPoints: 3 };
    let board = computeLoyaltyLeaderboard([couple], DEFAULT_EVENTS_2027, map, weightedConfig, 'all');
    assert.equal(board[0].guestsBroughtCount, 0);
    assert.equal(board[0].guestPoints, 0);
    assert.equal(board[0].totalPoints, 0);

    // Confirm only the first guest -> awards 1 * 3 = 3 pts automatically
    const firstGuestId = map[eventId].guests![0].id;
    map = toggleMeetingGuestAttended(map, eventId, firstGuestId);
    assert.equal(map[eventId].visitorsCount, 1);

    board = computeLoyaltyLeaderboard([couple], DEFAULT_EVENTS_2027, map, weightedConfig, 'all');
    assert.equal(board[0].guestsBroughtCount, 1);
    assert.equal(board[0].guestPoints, 3);
    assert.equal(board[0].totalPoints, 3);

    // Unconfirming returns points and count to 0
    map = toggleMeetingGuestAttended(map, eventId, firstGuestId);
    assert.equal(map[eventId].visitorsCount, 0);
    board = computeLoyaltyLeaderboard([couple], DEFAULT_EVENTS_2027, map, weightedConfig, 'all');
    assert.equal(board[0].guestPoints, 0);
    assert.equal(board[0].totalPoints, 0);
  });
});
