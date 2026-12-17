import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { WEEKLY_STUDY_SUPPLEMENTS } from '../data/weeklyStudyCurriculum';
import { CalendarEvent } from '../types/calendar';
import {
  buildDynamicCalendarDescription,
  countAnnualStudiesForSchedule,
  getRecessSummaryForSchedule,
  getStudyCadenceShortLabel,
  getStudyLegendLabel,
  isStandardCalendarDescription,
  pickStudyDatesForMonth,
  syncEventsWithStudySchedule,
} from './studyScheduleMath';

describe('weeklyStudyCurriculum', () => {
  it('provides 3 unique supplemental studies for each of the 12 months', () => {
    const allTitles = new Set<string>();
    for (let m = 1; m <= 12; m++) {
      const list = WEEKLY_STUDY_SUPPLEMENTS[m];
      assert.ok(Array.isArray(list), `month ${m} missing supplements`);
      assert.equal(list.length, 3, `month ${m} should have 3 weekly supplements`);
      for (const item of list) {
        assert.ok(item.title.trim().length > 5);
        assert.ok(item.description.trim().length > 10);
        assert.ok(item.verseRef.trim().length > 3);
        assert.ok(item.verseText.trim().length > 10);
        assert.ok(!allTitles.has(item.title), `duplicate supplement title: ${item.title}`);
        allTitles.add(item.title);
      }
    }
    assert.equal(allTitles.size, 36);
  });
});

describe('pickStudyDatesForMonth & countAnnualStudiesForSchedule', () => {
  it('returns 24 studies in biweekly mode and 49 studies in weekly Friday mode for 2027', () => {
    assert.equal(countAnnualStudiesForSchedule(2027, 'biweekly', 5), 24);
    assert.equal(countAnnualStudiesForSchedule(2027, 'weekly', 5), 49);
  });

  it('automatically skips Good Friday, Jan 1, Dec 24, Dec 25, and Dec 31 in weekly mode', () => {
    // 2027: Jan 1 = Fri, Mar 26 = Good Friday, Dec 24 = Fri, Dec 31 = Fri
    const jan = pickStudyDatesForMonth(2027, 1, '2027-03-26', 'weekly', 5);
    assert.ok(!jan.includes('2027-01-01'));
    assert.deepEqual(jan, ['2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29']);

    const mar = pickStudyDatesForMonth(2027, 3, '2027-03-26', 'weekly', 5);
    assert.ok(!mar.includes('2027-03-26'));
    assert.deepEqual(mar, ['2027-03-05', '2027-03-12', '2027-03-19']);

    const dec = pickStudyDatesForMonth(2027, 12, '2027-03-26', 'weekly', 5);
    assert.ok(!dec.includes('2027-12-24'));
    assert.ok(!dec.includes('2027-12-31'));
    assert.deepEqual(dec, ['2027-12-03', '2027-12-10', '2027-12-17']);
  });

  it('supports all 7 weekdays in weekly and biweekly modes across leap and normal years', () => {
    for (const year of [2026, 2027, 2028]) {
      for (let weekday = 0; weekday <= 6; weekday++) {
        const biweeklyTotal = countAnnualStudiesForSchedule(year, 'biweekly', weekday);
        const weeklyTotal = countAnnualStudiesForSchedule(year, 'weekly', weekday);
        assert.equal(biweeklyTotal, 24, `biweekly total for ${year} weekday ${weekday}`);
        assert.ok(
          weeklyTotal >= 48 && weeklyTotal <= 53,
          `weekly total ${weeklyTotal} out of range for ${year} weekday ${weekday}`
        );
      }
    }
  });
});

describe('syncEventsWithStudySchedule', () => {
  it('expands biweekly 2027 schedule to 49 weekly studies while preserving all 12 fellowships/birthdays and core IDs', () => {
    const weekly = syncEventsWithStudySchedule(DEFAULT_EVENTS_2027, {
      year: 2027,
      studyCadence: 'weekly',
      studyWeekday: 5,
      defaultStudyTime: '20:00',
    });

    const studies = weekly.filter((e) => e.category === 'study');
    const socials = weekly.filter((e) => e.category !== 'study');

    assert.equal(studies.length, 49);
    assert.equal(socials.length, 12);

    // Every original study ID is still present
    for (const orig of DEFAULT_EVENTS_2027.filter((e) => e.category === 'study')) {
      assert.ok(
        weekly.some((e) => e.id === orig.id),
        `missing preserved core study ID ${orig.id}`
      );
    }

    // All study titles in weekly mode are unique
    const titles = new Set(studies.map((s) => s.title));
    assert.equal(titles.size, studies.length);
  });

  it('toggles biweekly -> weekly -> biweekly idempotently while preserving custom and modified events', () => {
    const customStudy: CalendarEvent = {
      id: 'evt-custom-retiro',
      date: '2027-07-15',
      category: 'study',
      label: 'Estudo',
      title: 'Estudo Especial de Férias',
      time: '20:00',
      location: 'Chácara',
      host: 'Casal A',
      notes: '',
      checklist: [],
      isCustom: true,
    };

    const withCustom = [...DEFAULT_EVENTS_2027, customStudy];
    const weekly = syncEventsWithStudySchedule(withCustom, {
      year: 2027,
      studyCadence: 'weekly',
      studyWeekday: 4, // Quinta-feira
      defaultStudyTime: '19:30',
    });

    // Verify all auto-generated weekly studies fall on Thursday (4)
    const autoStudies = weekly.filter((e) => e.category === 'study' && !e.isCustom);
    for (const st of autoStudies) {
      const [y, m, d] = st.date.split('-').map(Number);
      assert.equal(new Date(y, m - 1, d).getDay(), 4, `expected Thursday for ${st.id} (${st.date})`);
    }

    // Custom study is untouched
    assert.ok(weekly.some((e) => e.id === 'evt-custom-retiro' && e.date === '2027-07-15'));

    // Toggle back to biweekly Friday
    const backToBiweekly = syncEventsWithStudySchedule(weekly, {
      year: 2027,
      studyCadence: 'biweekly',
      studyWeekday: 5,
    });

    const biweeklyAutoStudies = backToBiweekly.filter((e) => e.category === 'study' && !e.isCustom);
    assert.equal(biweeklyAutoStudies.length, 24);
    assert.ok(backToBiweekly.some((e) => e.id === 'evt-custom-retiro'));

    // Core dates match canonical DEFAULT_EVENTS_2027 again
    const origJan1 = DEFAULT_EVENTS_2027.find((e) => e.id === 'evt-01-study-1')!;
    const roundtripJan1 = backToBiweekly.find((e) => e.id === 'evt-01-study-1')!;
    assert.equal(roundtripJan1.date, origJan1.date);
  });
});

describe('dynamic copy helpers', () => {
  it('generates grammatically accurate labels and descriptions', () => {
    assert.equal(getStudyCadenceShortLabel('weekly', 5), 'Sextas semanais');
    assert.equal(getStudyCadenceShortLabel('biweekly', 4), 'Quintas quinzenais');
    assert.equal(getStudyLegendLabel('weekly', 4), 'Estudo semanal (quinta)');

    const descWeeklySun = buildDynamicCalendarDescription('weekly', 0, 1);
    assert.ok(descWeeklySun.includes('todos os domingos'));
    assert.ok(descWeeklySun.includes('celebração mensal'));
    assert.equal(isStandardCalendarDescription(descWeeklySun), true);

    const recess2027Fri = getRecessSummaryForSchedule(2027, 5);
    assert.equal(recess2027Fri.length, 4);
  });
});
