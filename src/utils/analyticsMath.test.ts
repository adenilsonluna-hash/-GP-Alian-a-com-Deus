import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { buildDefaultAttendance2027, DEFAULT_COUPLES_2027 } from '../data/analyticsSeed2027';
import {
  computeBiweeklyStudySeries,
  computeCoupleFrequencyRanking,
  computeOverviewKpis,
  computeQuarterlyProgressSeries,
  getNextEventByCategories,
  toggleCoupleAttendance,
  updateEventAttendanceMeta,
} from './analyticsMath';

test('computeOverviewKpis computes realistic positive rates across 2027 seed', () => {
  const attendance = buildDefaultAttendance2027();
  const kpis = computeOverviewKpis(
    DEFAULT_COUPLES_2027,
    DEFAULT_EVENTS_2027,
    attendance,
    { completedDays: Array.from({ length: 120 }, (_, i) => i + 1), notes: {} },
    'all'
  );

  assert.equal(kpis.activeCouplesCount, 8);
  assert.equal(kpis.totalStudiesCount, 24);
  assert.equal(kpis.studiesCompletedCount, 24);
  assert.ok(kpis.averageFrequencyPct >= 75 && kpis.averageFrequencyPct <= 95);
  assert.ok(kpis.studyParticipationPct >= 75 && kpis.studyParticipationPct <= 95);
  assert.ok(kpis.totalVisitorsCount > 20);
});

test('computeQuarterlyProgressSeries returns 4 quarters with progressive growth', () => {
  const attendance = buildDefaultAttendance2027();
  const series = computeQuarterlyProgressSeries(
    DEFAULT_COUPLES_2027,
    DEFAULT_EVENTS_2027,
    attendance,
    { completedDays: [1, 2, 3, 95, 96, 190, 280], notes: {} }
  );

  assert.equal(series.length, 4);
  assert.equal(series[0].shortLabel, '1º Trim');
  assert.equal(series[3].shortLabel, '4º Trim');
  assert.ok(series[3].frequenciaCasais >= series[0].frequenciaCasais);
  assert.equal(series.reduce((sum, item) => sum + item.totalEncontros, 0), 36);
});

test('computeBiweeklyStudySeries filters correctly by quarter', () => {
  const attendance = buildDefaultAttendance2027();
  const allStudies = computeBiweeklyStudySeries(
    DEFAULT_COUPLES_2027,
    DEFAULT_EVENTS_2027,
    attendance,
    'all'
  );
  const q1Studies = computeBiweeklyStudySeries(
    DEFAULT_COUPLES_2027,
    DEFAULT_EVENTS_2027,
    attendance,
    1
  );

  assert.equal(allStudies.length, 24);
  assert.equal(q1Studies.length, 6);
  assert.equal(q1Studies[0].dateLabel, '08/01');
});

test('computeCoupleFrequencyRanking sorts descending and updates when attendance toggles', () => {
  const attendance = buildDefaultAttendance2027();
  const rankingBefore = computeCoupleFrequencyRanking(
    DEFAULT_COUPLES_2027,
    DEFAULT_EVENTS_2027,
    attendance,
    1
  );

  assert.equal(rankingBefore.length, 8);
  assert.ok(rankingBefore[0].taxaGeral >= rankingBefore[rankingBefore.length - 1].taxaGeral);

  const toggled = toggleCoupleAttendance(attendance, 'evt-01-study-1', 'cpl-1');
  const presentAfter = toggled['evt-01-study-1'].presentCoupleIds.includes('cpl-1');
  assert.equal(
    presentAfter,
    !attendance['evt-01-study-1'].presentCoupleIds.includes('cpl-1')
  );

  const updatedMeta = updateEventAttendanceMeta(toggled, 'evt-01-study-1', {
    visitorsCount: 4,
  });
  assert.equal(updatedMeta['evt-01-study-1'].visitorsCount, 4);
});

test('getNextEventByCategories picks next upcoming study or fellowship accurately', () => {
  const nextStudy = getNextEventByCategories(DEFAULT_EVENTS_2027, ['study'], '2027-03-01');
  assert.equal(nextStudy?.id, 'evt-03-study-1');

  const nextSocial = getNextEventByCategories(
    DEFAULT_EVENTS_2027,
    ['fellowship', 'birthday'],
    '2027-03-01'
  );
  assert.equal(nextSocial?.id, 'evt-03-birthday');
});
