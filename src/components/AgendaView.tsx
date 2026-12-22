import { useState } from 'react';
import { Check, ChevronRight, Clock, Copy, MapPin, User } from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import {
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarCategoryConfig,
  CalendarEvent,
  MonthMeta,
} from '../types/calendar';
import { hexToRgba, resolveCategoryConfig } from '../utils/calendarCategories';
import {
  formatShortDate,
  formatWhatsAppInvite,
  getBirthdayMembersForCelebrationMonth,
  getCategoryDisplayName,
  parseIsoDate,
} from '../utils/calendarMath';
import { CategoryIcon } from './CategoryIcon';

interface AgendaViewProps {
  year: number;
  months?: MonthMeta[];
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  categories?: CalendarCategoryConfig[];
  birthdayCadence?: BirthdayCadence;
  birthdaySchedule?: BirthdayCelebrationRule[];
  onSelectEvent: (event: CalendarEvent) => void;
  onExportEventIcs?: (event: CalendarEvent) => void;
}

export function AgendaView({
  year,
  months = MONTHS_2027,
  events,
  birthdays,
  categories,
  birthdayCadence = 1,
  birthdaySchedule,
  onSelectEvent,
}: AgendaViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const groupedByMonth = months
    .map((monthMeta) => {
      const monthEvents = events.filter((evt) => {
        const parsed = parseIsoDate(evt.date);
        return parsed?.month === monthMeta.month;
      });
      return { monthMeta, events: monthEvents };
    })
    .filter((g) => g.events.length > 0);

  const handleCopyInvite = async (evt: CalendarEvent) => {
    const parsed = parseIsoDate(evt.date);
    const qMembers =
      evt.category === 'birthday' && parsed
        ? getBirthdayMembersForCelebrationMonth(
            birthdays,
            parsed.month,
            birthdayCadence,
            birthdaySchedule
          ).map((b) => b.name)
        : [];
    const text = formatWhatsAppInvite(evt, qMembers, categories);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for non-secure clipboard context
    }
    setCopiedId(evt.id);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === evt.id ? null : curr));
    }, 2200);
  };

  if (groupedByMonth.length === 0) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-14 text-center sm:px-6">
        <p className="font-serif-display text-2xl text-[#7a540e] dark:text-[#f5dc8e]">
          Nenhum encontro encontrado para esse filtro
        </p>
        <p className="mt-2 text-sm text-[#5a5143] dark:text-[#c8bfa8]">
          Ajuste a busca ou limpe os filtros acima para visualizar toda a programação de {year}.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 pb-12 sm:px-6">
      {groupedByMonth.map(({ monthMeta, events: monthEvents }) => (
        <section
          key={monthMeta.month}
          aria-labelledby={`agenda-month-${monthMeta.month}`}
          className="gp-card rounded-2xl border p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e5d9bc] pb-3 dark:border-[#261e0c]">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h2
                id={`agenda-month-${monthMeta.month}`}
                className="font-serif-display text-2xl font-bold leading-none text-[#7a540e] sm:text-3xl dark:text-[#d9b24c]"
              >
                {monthMeta.name}
              </h2>
              <p className="font-serif-display text-lg italic text-[#8c6416] dark:text-[#f5dc8e]">
                {monthMeta.theme}
              </p>
            </div>
            <span className="text-xs tabular-nums text-[#6d6250] dark:text-[#a69d88]">
              {monthMeta.quarter}º trimestre · {monthEvents.length}{' '}
              {monthEvents.length === 1 ? 'encontro' : 'encontros'}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {monthEvents.map((evt) => {
              const cat = resolveCategoryConfig(evt.category, categories);
              const isCopied = copiedId === evt.id;
              const hasLocation =
                evt.location &&
                evt.location !== 'A definir pelo grupo' &&
                !evt.location.endsWith('a combinar');
              const isCanceled = evt.status === 'cancelada';
              const isPostponed = evt.status === 'adiada';
              const isDone = evt.status === 'realizada';

              return (
                <div
                  key={evt.id}
                  style={{
                    borderColor: hexToRgba(cat.color, 0.36),
                    borderLeftColor: cat.color,
                    borderLeftWidth: '3px',
                  }}
                  className={`group flex flex-col justify-between rounded-xl border bg-[#faf6ee] p-3.5 transition-all hover:bg-white dark:bg-[#080808] dark:hover:bg-[#0e0e0e] ${
                    isCanceled ? 'opacity-65' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectEvent(evt)}
                    className="flex flex-1 flex-col text-left"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <CategoryIcon
                          icon={cat.icon}
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: cat.color }}
                        />
                        <strong
                          className={`shrink-0 font-semibold ${
                            isCanceled
                              ? 'text-red-500 line-through dark:text-red-400'
                              : 'text-[#7a540e] dark:text-[#ffc069] dark:group-hover:text-[#f5dc8e]'
                          }`}
                        >
                          {formatShortDate(evt.date)}
                        </strong>
                        <span className="truncate text-[#6d6250] dark:text-[#a69d88]">
                          · {getCategoryDisplayName(evt.category, categories)}
                          {isCanceled
                            ? ' · Cancelada'
                            : isPostponed
                              ? ' · Adiada'
                              : isDone
                                ? ' · Realizada'
                                : ''}
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#6d6250] dark:text-[#a69d88]">
                        <Clock className="h-3 w-3 text-[#8f6f22]" aria-hidden="true" />
                        <span>
                          {evt.time || '19:30'}
                          {evt.endTime ? `–${evt.endTime}` : ''}
                        </span>
                      </span>
                    </div>

                    <p
                      className={`mt-2 text-[15px] font-medium leading-snug ${
                        isCanceled
                          ? 'text-[#7a6f5d] line-through dark:text-[#a69d88]'
                          : 'text-[#1c1812] dark:text-[#f4efe3] dark:group-hover:text-white'
                      }`}
                    >
                      {evt.title}
                    </p>

                    {evt.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
                        {evt.description}
                      </p>
                    )}

                    {(hasLocation || evt.host) && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5a5143] dark:text-[#c8bfa8]">
                        {hasLocation && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 shrink-0 text-[#8f6f22]" aria-hidden="true" />
                            <span className="truncate">{evt.location}</span>
                          </span>
                        )}
                        {evt.host && (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3 w-3 shrink-0 text-[#8f6f22]" aria-hidden="true" />
                            <span className="truncate">{evt.host}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </button>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#e5d9bc] pt-2.5 dark:border-white/6">
                    <button
                      type="button"
                      onClick={() => handleCopyInvite(evt)}
                      aria-label={`Copiar convite WhatsApp de ${evt.title}`}
                      className="inline-flex min-h-[30px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium text-[#5a5143] transition-colors hover:bg-[#efe6d2] hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:bg-black/60 dark:hover:text-[#f5dc8e]"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-[#72e0a1]" aria-hidden="true" />
                          <span className="text-emerald-700 dark:text-[#72e0a1]">Convite copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copiar convite</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectEvent(evt)}
                      className="inline-flex min-h-[30px] items-center gap-1 whitespace-nowrap text-xs font-medium text-[#8a6212] transition-colors hover:text-[#7a540e] dark:text-[#d9b24c] dark:hover:text-[#f5dc8e]"
                    >
                      <span>Detalhes</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
