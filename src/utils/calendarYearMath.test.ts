import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultEventsForYear,
  buildDefaultFooterNoticeForYear,
  computeEasterSunday,
  getGoodFriday,
  getSpecialDatesForYear,
  getYearOverviewInfo,
  isLeapYear,
  remapEventsToYear,
  updateSettingsForYear,
  updateTextYearMentions,
} from './calendarYearMath';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { DEFAULT_APP_SETTINGS } from './storage';

describe('calendarYearMath — Easter, Good Friday & Leap Years', () => {
  it('computes exact Easter Sunday across multiple past and future years', () => {
    assert.deepEqual(computeEasterSunday(2024), { year: 2024, month: 3, day: 31 });
    assert.deepEqual(computeEasterSunday(2025), { year: 2025, month: 4, day: 20 });
    assert.deepEqual(computeEasterSunday(2026), { year: 2026, month: 4, day: 5 });
    assert.deepEqual(computeEasterSunday(2027), { year: 2027, month: 3, day: 28 });
    assert.deepEqual(computeEasterSunday(2028), { year: 2028, month: 4, day: 16 });
    assert.deepEqual(computeEasterSunday(2029), { year: 2029, month: 4, day: 1 });
    assert.deepEqual(computeEasterSunday(2030), { year: 2030, month: 4, day: 21 });
  });

  it('computes Good Friday 2 days before Easter Sunday', () => {
    assert.deepEqual(getGoodFriday(2026), { year: 2026, month: 4, day: 3 });
    assert.deepEqual(getGoodFriday(2027), { year: 2027, month: 3, day: 26 });
    assert.deepEqual(getGoodFriday(2028), { year: 2028, month: 4, day: 14 });
    // March 30 when Easter is April 1 (2029)
    assert.deepEqual(getGoodFriday(2029), { year: 2029, month: 3, day: 30 });
  });

  it('detects leap years and computes special dates & church service totals accurately', () => {
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2026), false);
    assert.equal(isLeapYear(2027), false);
    assert.equal(isLeapYear(2028), true);

    const special2028 = getSpecialDatesForYear(2028);
    assert.equal(special2028[0].date, '2028-04-14');
    assert.equal(special2028[1].date, '2028-04-16');
    assert.equal(special2028[2].date, '2028-12-24');

    const overview2028 = getYearOverviewInfo(2028);
    assert.equal(overview2028.isLeap, true);
    assert.equal(overview2028.easterFormatted, '16/04');
    assert.equal(overview2028.goodFridayFormatted, '14/04');
    assert.equal(
      overview2028.totalChurchServices,
      overview2028.totalWednesdays + overview2028.totalSundays
    );
    assert.ok(overview2028.totalChurchServices >= 104 && overview2028.totalChurchServices <= 106);
  });
});

describe('calendarYearMath — Event Generation & Remapping', () => {
  it('preserves exact 2027 canonical dates when building defaults for 2027', () => {
    const events2027 = buildDefaultEventsForYear(2027, 3);
    assert.equal(events2027.length, DEFAULT_EVENTS_2027.length);
    for (let i = 0; i < events2027.length; i++) {
      assert.equal(events2027[i].id, DEFAULT_EVENTS_2027[i].id);
      assert.equal(events2027[i].date, DEFAULT_EVENTS_2027[i].date);
    }
  });

  it('generates valid Fridays (never Good Friday or Dec 24/25) and Saturdays for 2026 and 2028', () => {
    for (const targetYear of [2025, 2026, 2028, 2029, 2030]) {
      const events = buildDefaultEventsForYear(targetYear, 3);
      assert.equal(events.length, 36);

      const gf = getGoodFriday(targetYear);
      const gfIso = `${gf.year}-${String(gf.month).padStart(2, '0')}-${String(gf.day).padStart(2, '0')}`;

      for (const evt of events) {
        assert.ok(evt.date.startsWith(`${targetYear}-`), `Expected ${evt.date} in ${targetYear}`);
        const [y, m, d] = evt.date.split('-').map(Number);
        const dow = new Date(y, m - 1, d).getDay();
        if (evt.category === 'study') {
          assert.equal(dow, 5, `Study ${evt.id} on ${evt.date} must be Friday`);
          assert.notEqual(evt.date, gfIso, `Study must not fall on Good Friday ${gfIso}`);
          assert.notEqual(evt.date, `${targetYear}-12-24`, 'Study must not fall on Dec 24');
          assert.notEqual(evt.date, `${targetYear}-12-25`, 'Study must not fall on Dec 25');
        } else {
          assert.equal(dow, 6, `Fellowship/Birthday ${evt.id} on ${evt.date} must be Saturday`);
        }
      }
    }
  });

  it('remaps custom events while preserving IDs, hosts, locations, notes, and updating year mentions', () => {
    const decStudy2Orig = DEFAULT_EVENTS_2027.find((e) => e.date === '2027-12-10')!;
    const marBdayOrig = DEFAULT_EVENTS_2027.find((e) => e.date === '2027-03-20')!;
    const customEvents = DEFAULT_EVENTS_2027.map((e) =>
      e.id === decStudy2Orig.id
        ? { ...e, host: 'Marcos e Ana', location: 'Casa do Marcos', notes: 'Plano especial 2027' }
        : { ...e }
    );

    const remapped = remapEventsToYear(customEvents, 2027, 2028);
    const decStudy2 = remapped.find((e) => e.id === decStudy2Orig.id);
    assert.ok(decStudy2);
    assert.ok(decStudy2.date.startsWith('2028-12-'));
    assert.equal(decStudy2.host, 'Marcos e Ana');
    assert.equal(decStudy2.location, 'Casa do Marcos');
    assert.equal(decStudy2.title, 'Cristo no centro do lar e planos para 2029');
    assert.equal(decStudy2.notes, 'Plano especial 2028');

    // Check Easter mention updated in March birthday event
    const marBday = remapped.find((e) => e.id === marBdayOrig.id);
    assert.ok(marBday);
    assert.ok(marBday.title.includes('Páscoa em 16/04'), `Got: ${marBday.title}`);
  });

  it('updates year mentions without double-replacing consecutive years', () => {
    assert.equal(
      updateTextYearMentions('Balanço de 2027 e planos para 2028.', 2027, 2028),
      'Balanço de 2028 e planos para 2029.'
    );
    assert.equal(
      updateTextYearMentions('Balanço de 2027 e planos para 2028.', 2027, 2026),
      'Balanço de 2026 e planos para 2027.'
    );
  });

  it('synchronizes AppSettings (calendarYear, calendarTitle, readingStartDate, footerNotice)', () => {
    const next2028 = updateSettingsForYear({ ...DEFAULT_APP_SETTINGS, calendarYear: 2027 }, 2028);
    assert.equal(next2028.calendarYear, 2028);
    assert.equal(next2028.calendarTitle, 'Calendário 2028');
    assert.equal(next2028.readingStartDate, '2028-01-01');
    assert.ok(next2028.footerNotice.includes('14/04'));

    const prev2026 = updateSettingsForYear(next2028, 2026);
    assert.equal(prev2026.calendarYear, 2026);
    assert.equal(prev2026.calendarTitle, 'Calendário 2026');
    assert.equal(prev2026.readingStartDate, '2026-01-01');
    assert.ok(prev2026.footerNotice.includes('03/04'));

    const notice2027 = buildDefaultFooterNoticeForYear(2027);
    assert.ok(notice2027.includes('26/03'));
    assert.ok(notice2027.includes('24/12'));
  });
});
