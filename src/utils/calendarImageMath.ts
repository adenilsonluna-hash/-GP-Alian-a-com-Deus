import { MONTHS_2027 } from '../data/calendar2027';
import { BirthdayMember, CalendarEvent, MonthMeta } from '../types/calendar';
import { formatShortDate, getChurchServicesForMonth } from './calendarMath';
import { formatBirthdayMemberShort } from './nameFormat';

export type CalendarImageTheme = 'dark' | 'light';

export type CalendarImageLayoutMode = 'auto' | 'vertical';

export interface CalendarImageLayoutSpec {
  columns: 1 | 2 | 3;
  canvasWidth: number;
  outerPadding: number;
  columnGap: number;
  rowGap: number;
  cardWidth: number;
}

export interface MonthShareEntry {
  month: MonthMeta;
  events: CalendarEvent[];
  birthdayMembers: BirthdayMember[];
}

export interface FormatMonthsCaptionInput {
  groupName: string;
  calendarTitle: string;
  calendarYear?: number;
  entries: MonthShareEntry[];
  includeChurchServices: boolean;
  churchNotice?: string;
}

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeSelectedMonths(monthNumbers: number[]): number[] {
  const unique = Array.from(
    new Set(
      monthNumbers
        .map((m) => Math.trunc(m))
        .filter((m) => Number.isFinite(m) && m >= 1 && m <= 12)
    )
  ).sort((a, b) => a - b);

  return unique.length > 0 ? unique : [1];
}

export function toggleMonthSelection(current: number[], monthNumber: number): number[] {
  const normalized = normalizeSelectedMonths(current);
  if (normalized.includes(monthNumber)) {
    if (normalized.length === 1) {
      return normalized;
    }
    return normalized.filter((m) => m !== monthNumber);
  }
  return normalizeSelectedMonths([...normalized, monthNumber]);
}

export function computeCalendarImageLayout(
  monthCount: number,
  mode: CalendarImageLayoutMode = 'auto'
): CalendarImageLayoutSpec {
  const safeCount = Math.max(1, Math.min(12, Math.trunc(monthCount)));

  let columns: 1 | 2 | 3;
  if (mode === 'vertical' || safeCount === 1) {
    columns = 1;
  } else if (safeCount === 2 || safeCount === 4) {
    columns = 2;
  } else {
    columns = 3;
  }

  const canvasWidth = columns === 1 ? 1080 : columns === 2 ? 1520 : 2040;
  const outerPadding = columns === 1 ? 64 : 60;
  const columnGap = columns === 1 ? 0 : 32;
  const rowGap = 32;
  const innerWidth = canvasWidth - outerPadding * 2;
  const cardWidth = Math.floor((innerWidth - columnGap * (columns - 1)) / columns);

  return {
    columns,
    canvasWidth,
    outerPadding,
    columnGap,
    rowGap,
    cardWidth,
  };
}

function detectQuarter(months: number[]): 1 | 2 | 3 | 4 | null {
  if (months.length !== 3) return null;
  const [a, b, c] = months;
  if (a === 1 && b === 2 && c === 3) return 1;
  if (a === 4 && b === 5 && c === 6) return 2;
  if (a === 7 && b === 8 && c === 9) return 3;
  if (a === 10 && b === 11 && c === 12) return 4;
  return null;
}

export function getSelectedPeriodTitle(monthNumbers: number[], year = 2027): string {
  const months = normalizeSelectedMonths(monthNumbers);
  const byNumber = new Map(MONTHS_2027.map((m) => [m.month, m]));

  if (months.length === 12) {
    return `Programação Anual · ${year}`;
  }

  if (months.length === 1) {
    const meta = byNumber.get(months[0]);
    return meta ? `${meta.name} de ${year}` : `Mês selecionado · ${year}`;
  }

  const quarter = detectQuarter(months);
  if (quarter) {
    const shorts = months.map((m) => byNumber.get(m)?.shortName ?? '').filter(Boolean);
    return `${quarter}º Trimestre · ${shorts[0]}, ${shorts[1]} e ${shorts[2]} ${year}`;
  }

  if (months.length === 2) {
    const first = byNumber.get(months[0])?.name ?? '';
    const second = byNumber.get(months[1])?.name ?? '';
    return `${first} e ${second} de ${year}`;
  }

  if (months.length <= 4) {
    const shorts = months.map((m) => byNumber.get(m)?.shortName ?? '').filter(Boolean);
    const last = shorts.pop();
    return `${shorts.join(', ')} e ${last} · ${year}`;
  }

  return `${months.length} meses selecionados · ${year}`;
}

export function buildShareImageFilename(monthNumbers: number[], year = 2027): string {
  const months = normalizeSelectedMonths(monthNumbers);
  const byNumber = new Map(MONTHS_2027.map((m) => [m.month, m]));

  if (months.length === 12) {
    return `gp-alianca-${year}-anual.png`;
  }

  if (months.length === 1) {
    const name = byNumber.get(months[0])?.name ?? `mes-${months[0]}`;
    return `gp-alianca-${year}-${stripDiacritics(name)}.png`;
  }

  const quarter = detectQuarter(months);
  if (quarter) {
    return `gp-alianca-${year}-${quarter}-trimestre.png`;
  }

  if (months.length <= 4) {
    const slug = months
      .map((m) => stripDiacritics(byNumber.get(m)?.shortName ?? `m${m}`))
      .join('-');
    return `gp-alianca-${year}-${slug}.png`;
  }

  return `gp-alianca-${year}-${months.length}-meses.png`;
}

function getCategoryEmoji(category: CalendarEvent['category']): string {
  switch (category) {
    case 'study':
      return '📖';
    case 'fellowship':
      return '🤝';
    case 'birthday':
      return '🎂';
    default:
      return '📌';
  }
}

export function formatMonthsShareCaption(input: FormatMonthsCaptionInput): string {
  const year = input.calendarYear ?? 2027;
  const monthNums = input.entries.map((e) => e.month.month);
  const periodTitle = getSelectedPeriodTitle(monthNums, year);

  const lines: string[] = [
    `*${input.groupName} · ${input.calendarTitle}*`,
    `📅 *${periodTitle}*`,
    '',
  ];

  for (const entry of input.entries) {
    lines.push(`*${entry.month.name.toUpperCase()}* — _${entry.month.theme}_`);

    if (entry.events.length === 0) {
      lines.push('• Sem encontros agendados para este filtro.');
    } else {
      for (const evt of entry.events) {
        const emoji = getCategoryEmoji(evt.category);
        const timePart = evt.time ? ` às ${evt.time}` : '';
        const hasSpecificLocation =
          evt.location &&
          evt.location !== 'A definir pelo grupo' &&
          !evt.location.endsWith('a combinar');
        const locPart = hasSpecificLocation ? ` · ${evt.location}` : '';

        lines.push(
          `${emoji} *${formatShortDate(evt.date)}*${timePart} · ${evt.label} — ${evt.title}${locPart}`
        );

        if (evt.category === 'birthday' && entry.birthdayMembers.length > 0) {
          lines.push(
            `   🎉 Aniversariantes: ${entry.birthdayMembers.map((m) => formatBirthdayMemberShort(m)).join(', ')}`
          );
        }
      }
    }

    if (input.includeChurchServices) {
      const services = getChurchServicesForMonth(entry.month.month, year);
      lines.push(
        `⛪ Cultos: Quartas (${services.wednesdays.join(', ')}) · Domingos (${services.sundays.join(', ')})`
      );
    }

    lines.push('');
  }

  if (input.includeChurchServices && input.churchNotice) {
    lines.push(`⛪ _Cultos na igreja: ${input.churchNotice}_`);
  }
  lines.push('Esperamos todos os casais! 💛');

  return lines.join('\n').trim();
}
