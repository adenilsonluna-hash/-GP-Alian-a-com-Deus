import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EVENTS_2027, MONTHS_2027 } from '../data/calendar2027';
import {
  buildShareImageFilename,
  computeCalendarImageLayout,
  formatMonthsShareCaption,
  getSelectedPeriodTitle,
  normalizeSelectedMonths,
  toggleMonthSelection,
} from './calendarImageMath';

describe('calendarImageMath', () => {
  it('normalizes, deduplicates, sorts, and guards empty month selections', () => {
    assert.deepEqual(normalizeSelectedMonths([3, 1, 3, 15, 0, 2]), [1, 2, 3]);
    assert.deepEqual(normalizeSelectedMonths([]), [1]);
  });

  it('toggles month selection while always keeping at least one month selected', () => {
    assert.deepEqual(toggleMonthSelection([1], 2), [1, 2]);
    assert.deepEqual(toggleMonthSelection([1, 2], 1), [2]);
    assert.deepEqual(toggleMonthSelection([2], 2), [2]);
  });

  it('computes optimal column layout for auto and vertical modes', () => {
    const single = computeCalendarImageLayout(1, 'auto');
    assert.equal(single.columns, 1);
    assert.equal(single.canvasWidth, 1080);

    const two = computeCalendarImageLayout(2, 'auto');
    assert.equal(two.columns, 2);
    assert.equal(two.canvasWidth, 1520);

    const quarter = computeCalendarImageLayout(3, 'auto');
    assert.equal(quarter.columns, 3);
    assert.equal(quarter.canvasWidth, 2040);

    const four = computeCalendarImageLayout(4, 'auto');
    assert.equal(four.columns, 2);

    const verticalQuarter = computeCalendarImageLayout(3, 'vertical');
    assert.equal(verticalQuarter.columns, 1);
    assert.equal(verticalQuarter.canvasWidth, 1080);
  });

  it('formats editorial period titles and clean ASCII filenames', () => {
    assert.equal(getSelectedPeriodTitle([1]), 'Janeiro de 2027');
    assert.equal(getSelectedPeriodTitle([1, 2, 3]), '1º Trimestre · Jan, Fev e Mar 2027');
    assert.equal(getSelectedPeriodTitle([1, 2]), 'Janeiro e Fevereiro de 2027');
    assert.equal(getSelectedPeriodTitle([1, 3, 5]), 'Jan, Mar e Mai · 2027');
    assert.equal(
      getSelectedPeriodTitle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
      'Programação Anual · 2027'
    );

    assert.equal(buildShareImageFilename([3]), 'gp-alianca-2027-marco.png');
    assert.equal(buildShareImageFilename([4, 5, 6]), 'gp-alianca-2027-2-trimestre.png');
    assert.equal(buildShareImageFilename([1, 4]), 'gp-alianca-2027-jan-abr.png');
    assert.equal(
      buildShareImageFilename([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
      'gp-alianca-2027-anual.png'
    );
  });

  it('formats WhatsApp share caption with month themes, events, birthdays, and optional church services', () => {
    const marchMeta = MONTHS_2027[2];
    const marchEvents = DEFAULT_EVENTS_2027.filter((e) => e.date.startsWith('2027-03'));

    const caption = formatMonthsShareCaption({
      groupName: 'GP Aliança com Deus',
      calendarTitle: 'Calendário 2027',
      entries: [
        {
          month: marchMeta,
          events: marchEvents,
          birthdayMembers: [
            { id: 'b1', name: 'Carlos Eduardo Silva & Ana Paula Costa', day: 12, month: 3 },
          ],
        },
      ],
      includeChurchServices: true,
      churchNotice: 'todas as quartas e domingos',
    });

    assert.match(caption, /\*GP Aliança com Deus · Calendário 2027\*/);
    assert.match(caption, /Março de 2027/);
    assert.match(caption, new RegExp(`\\*MARÇO\\* — _${marchMeta.theme}_`));
    assert.match(caption, /Aniversariantes: Carlos e Ana \(12\/03\)/);
    assert.doesNotMatch(caption, /Eduardo|Silva|Paula|Costa/);
    assert.match(caption, /Cultos: Quartas/);
    assert.match(caption, /Esperamos todos os casais!/);
  });
});
