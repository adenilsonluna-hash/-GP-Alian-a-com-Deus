import assert from 'node:assert/strict';
import test from 'node:test';
import { BIBLICAL_ERAS, READING_PLAN_365 } from '../data/readingPlan365';
import {
  buildReadingWhatsAppShare,
  computeReadingStats,
  filterReadingDays,
  getDateForReadingDay,
  setDaysCompleted,
  toggleReadingDay,
} from './readingMath';

test('365-day chronological reading plan preserves all passages from PDF sequentially', () => {
  assert.equal(READING_PLAN_365.length, 365);
  assert.equal(READING_PLAN_365[0].day, 1);
  assert.equal(READING_PLAN_365[0].passage, 'Gênesis 1,2');
  assert.equal(READING_PLAN_365[15].passage, 'Jó 1-4');
  assert.equal(READING_PLAN_365[289].day, 290);
  assert.equal(READING_PLAN_365[289].passage, 'Mateus 1-4');
  assert.equal(READING_PLAN_365[289].testament, 'NT');
  // Source PDF duplicated "Dia 343" for Filipenses and Colossenses; verified both preserved cleanly
  assert.equal(READING_PLAN_365[342].day, 343);
  assert.equal(READING_PLAN_365[342].passage, 'Filipenses 1-4');
  assert.equal(READING_PLAN_365[343].day, 344);
  assert.equal(READING_PLAN_365[343].passage, 'Colossenses 1-4');
  assert.equal(READING_PLAN_365[364].day, 365);
  assert.equal(READING_PLAN_365[364].passage, 'Apocalipse 19-22');

  // Verify 10 biblical eras cover days 1..365 with no gaps
  assert.equal(BIBLICAL_ERAS.length, 10);
  assert.equal(BIBLICAL_ERAS[0].dayStart, 1);
  assert.equal(BIBLICAL_ERAS[BIBLICAL_ERAS.length - 1].dayEnd, 365);
});

test('getDateForReadingDay maps Day 1..365 across 2027 accurately', () => {
  const d1 = getDateForReadingDay('2027-01-01', 1);
  assert.equal(d1.iso, '2027-01-01');
  assert.equal(d1.shortLabel, '01/01');

  const d32 = getDateForReadingDay('2027-01-01', 32);
  assert.equal(d32.iso, '2027-02-01');
  assert.equal(d32.month, 2);

  const d365 = getDateForReadingDay('2027-01-01', 365);
  assert.equal(d365.iso, '2027-12-31');
  assert.equal(d365.shortLabel, '31/12');
});

test('toggleReadingDay, setDaysCompleted, and computeReadingStats track streaks and era progress', () => {
  let done: number[] = [];
  done = toggleReadingDay(done, 1);
  done = toggleReadingDay(done, 2);
  done = toggleReadingDay(done, 3);
  done = toggleReadingDay(done, 10);
  done = toggleReadingDay(done, 11);

  const stats = computeReadingStats(done);
  assert.equal(stats.completedCount, 5);
  assert.equal(stats.remainingCount, 360);
  assert.equal(stats.nextUnreadDay, 4);
  assert.equal(stats.longestStreak, 3);
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.eraProgress[0].completed, 5);
  assert.equal(stats.eraProgress[0].total, 27);

  // Batch mark days 4..9 and check streak connects to 11
  done = setDaysCompleted(done, [4, 5, 6, 7, 8, 9], true);
  const stats2 = computeReadingStats(done);
  assert.equal(stats2.currentStreak, 11);
  assert.equal(stats2.nextUnreadDay, 12);
});

test('filterReadingDays filters by search, era, month, and status', () => {
  const completed = new Set([1, 2, 16]);
  const apocSearch = filterReadingDays(READING_PLAN_365, completed, {
    search: 'Apocalipse',
    status: 'all',
    eraId: 'all',
    month: 'all',
    startDateIso: '2027-01-01',
  });
  assert.equal(apocSearch.length, 7);
  assert.equal(apocSearch[0].day, 359);

  const jobSearch = filterReadingDays(READING_PLAN_365, completed, {
    search: 'Jó 1-4',
    status: 'all',
    eraId: 'all',
    month: 'all',
    startDateIso: '2027-01-01',
  });
  assert.equal(jobSearch.length, 1);
  assert.equal(jobSearch[0].day, 16);

  const completedOnly = filterReadingDays(READING_PLAN_365, completed, {
    search: '',
    status: 'completed',
    eraId: 'origens',
    month: 1,
    startDateIso: '2027-01-01',
  });
  assert.deepEqual(
    completedOnly.map((d) => d.day),
    [1, 2, 16]
  );

  const shareText = buildReadingWhatsAppShare(
    READING_PLAN_365[15],
    '16/01',
    'GP Aliança com Deus',
    'Deus é fiel mesmo nas provas.'
  );
  assert.ok(shareText.includes('Dia 16/365'));
  assert.ok(shareText.includes('Jó 1-4'));
  assert.ok(shareText.includes('Deus é fiel'));
});
