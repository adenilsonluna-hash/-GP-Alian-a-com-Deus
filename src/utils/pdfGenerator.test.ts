import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import {
  buildAgendaPdfDocument,
  buildCalendarPdfDocument,
  buildReadingPlanPdfDocument,
  getPeriodLabel,
  getReadingDaysForPeriod,
  getReadingPlanPageSlices,
  sanitizePdfText,
} from './pdfGenerator';
import { DEFAULT_APP_SETTINGS } from './storage';
import { syncEventsWithStudySchedule } from './studyScheduleMath';

test('buildCalendarPdfDocument generates a valid 2-page PDF in dark theme with custom settings', () => {
  const doc = buildCalendarPdfDocument({
    theme: 'dark',
    events: DEFAULT_EVENTS_2027,
    birthdays: [{ id: 'b1', name: 'Carlos e Ana', day: 12, month: 2 }],
    logoDataUrl: null,
    settings: {
      ...DEFAULT_APP_SETTINGS,
      groupName: 'GP Aliança Renovada',
    },
  });

  assert.equal(doc.getNumberOfPages(), 2);
  const output = doc.output('arraybuffer');
  assert.ok(output.byteLength > 2000, 'PDF buffer should contain full calendar content');
  const header = new TextDecoder('latin1').decode(new Uint8Array(output).slice(0, 7));
  assert.equal(header, '%PDF-1.');
});

test('buildCalendarPdfDocument handles dense weekly schedule (49 studies) cleanly in 2 A4 pages', () => {
  const weeklyEvents = syncEventsWithStudySchedule(DEFAULT_EVENTS_2027, {
    year: 2027,
    studyCadence: 'weekly',
    studyWeekday: 5,
  });
  const doc = buildCalendarPdfDocument({
    theme: 'light',
    events: weeklyEvents,
    birthdays: [{ id: 'b1', name: 'Carlos e Ana', day: 12, month: 2 }],
    logoDataUrl: null,
    settings: {
      ...DEFAULT_APP_SETTINGS,
      studyCadence: 'weekly',
      studyWeekday: 5,
    },
  });

  assert.equal(doc.getNumberOfPages(), 2);
  const output = doc.output('arraybuffer');
  assert.ok(output.byteLength > 2500, 'Weekly PDF buffer should contain all weekly events');
});

test('buildCalendarPdfDocument generates 1-page PDFs for monthly and quarterly periods', () => {
  const monthlyDoc = buildCalendarPdfDocument({
    theme: 'light',
    events: DEFAULT_EVENTS_2027,
    birthdays: [],
    logoDataUrl: null,
    period: 'monthly',
    month: 3,
  });
  assert.equal(monthlyDoc.getNumberOfPages(), 1);
  assert.ok(monthlyDoc.output('arraybuffer').byteLength > 1200);

  const q1Doc = buildCalendarPdfDocument({
    theme: 'dark',
    events: DEFAULT_EVENTS_2027,
    birthdays: [],
    logoDataUrl: null,
    period: 1,
  });
  assert.equal(q1Doc.getNumberOfPages(), 1);
  assert.ok(q1Doc.output('arraybuffer').byteLength > 1500);
});

test('buildReadingPlanPdfDocument generates 3-page annual and 1-page monthly/quarterly PDFs', () => {
  const blankDoc = buildReadingPlanPdfDocument({
    theme: 'light',
    completedDays: [1, 2, 3],
    includeProgress: false,
    showDates: true,
    logoDataUrl: null,
  });
  assert.equal(blankDoc.getNumberOfPages(), 3);
  const blankBuf = blankDoc.output('arraybuffer');
  assert.ok(blankBuf.byteLength > 4000, '365-day PDF should contain all 3 pages of passages');

  const q1Doc = buildReadingPlanPdfDocument({
    theme: 'light',
    completedDays: [1, 2, 3],
    includeProgress: true,
    showDates: true,
    logoDataUrl: null,
    period: 1,
  });
  assert.equal(q1Doc.getNumberOfPages(), 1);

  const febDoc = buildReadingPlanPdfDocument({
    theme: 'dark',
    completedDays: [],
    includeProgress: false,
    showDates: true,
    logoDataUrl: null,
    period: 'monthly',
    month: 2,
  });
  assert.equal(febDoc.getNumberOfPages(), 1);
  const febDays = getReadingDaysForPeriod('monthly', 2, '2027-01-01');
  assert.equal(febDays.length, 28);
  assert.equal(getPeriodLabel('monthly', 2), 'Fevereiro');
  assert.equal(getPeriodLabel(3), '3º Trimestre');
});

test('buildAgendaPdfDocument generates valid annual and scoped quarterly/monthly PDFs', () => {
  const doc = buildAgendaPdfDocument({
    theme: 'light',
    events: DEFAULT_EVENTS_2027,
    birthdays: [
      { id: 'b1', name: 'Carlos e Ana', day: 12, month: 2, note: 'Casal anfitrião' },
      { id: 'b2', name: 'Marcos e Júlia', day: 8, month: 9 },
    ],
    logoDataUrl: null,
  });

  assert.ok(doc.getNumberOfPages() >= 1);
  const buf = doc.output('arraybuffer');
  assert.ok(buf.byteLength > 2000);

  const monthlyAgenda = buildAgendaPdfDocument({
    theme: 'light',
    events: DEFAULT_EVENTS_2027,
    birthdays: [{ id: 'b1', name: 'Carlos e Ana', day: 12, month: 2 }],
    logoDataUrl: null,
    period: 'monthly',
    month: 2,
  });
  assert.equal(monthlyAgenda.getNumberOfPages(), 1);
});

test('sanitizePdfText preserves Portuguese accents while stripping unsupported symbols', () => {
  const cleaned = sanitizePdfText('Aliança: “Comunicação & Perdão” — 1º Trimestre ✨');
  assert.equal(cleaned, 'Aliança: "Comunicação & Perdão" - 1º Trimestre');
});

test('getReadingPlanPageSlices covers all 365 days contiguously across 3 balanced A4 sheets', () => {
  const slices = getReadingPlanPageSlices('annual', 365);
  assert.equal(slices.length, 3);
  assert.equal(slices[0].startIdx, 0);
  assert.equal(slices[0].endIdx, slices[1].startIdx);
  assert.equal(slices[1].endIdx, slices[2].startIdx);
  assert.equal(slices[2].endIdx, 365);

  const monthlySlices = getReadingPlanPageSlices('monthly', 31);
  assert.equal(monthlySlices.length, 1);
  assert.equal(monthlySlices[0].endIdx, 31);
});
