import { useState } from 'react';
import { Check, ChevronRight, Clock, Copy, MapPin, User } from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import {
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarEvent,
  MonthMeta,
} from '../types/calendar';
import {
  formatShortDate,
  formatWhatsAppInvite,
  getBirthdayMembersForCelebrationMonth,
  getCategoryDisplayName,
  parseIsoDate,
} from '../utils/calendarMath';

interface AgendaViewProps {
  year: number;
  months?: MonthMeta[];
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  birthdayCadence?: BirthdayCadence;
  birthdaySchedule?: BirthdayCelebrationRule[];
  onSelectEvent: (event: CalendarEvent) => void;
  onExportEventIcs?: (event: CalendarEvent) => void;
}

function getDotClass(category: CalendarEvent['category']): string {
  switch (category) {
    case 'study':
      return 'bg-[#ff9a1f]';
    case 'fellowship':
      return 'border-2 border-[#ff9a1f]';
    case 'birthday':
      return 'bg-white shadow-[0_0_0_2px_#ff9a1f]';
  }
}

function getEventCardClass(category: CalendarEvent['category']): string {
  switch (category) {
    case 'study':
      return 'event-card-study';
    case 'fellowship':
      return 'event-card-fellowship';
    case 'birthday':
      return 'event-card-birthday';
  }
}

export function AgendaView({
  year,
  months = MONTHS_2027,
  events,
  birthdays,
  birthdayCadence = 1,
  birthdaySchedule,
  onSelectEvent,
}: AgendaViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const groupedByMonth = months.map((monthMeta) => {
    const monthEvents = events.filter((evt) => {
      const parsed = parseIsoDate(evt.date);
      return parsed?.month === monthMeta.month;
    });
    return { monthMeta, events: monthEvents };
  }).filter((g) => g.events.length > 0);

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
    const text = formatWhatsAppInvite(evt, qMembers);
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
        <p className="font-serif-display text-2xl text-[#f5dc8e]">
          Nenhum encontro encontrado para esse filtro
        </p>
        <p className="mt-2 text-sm text-[#c8bfa8]">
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
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#261e0c] pb-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h2
                id={`agenda-month-${monthMeta.month}`}
                className="font-serif-display text-2xl font-bold leading-none text-[#d9b24c] sm:text-3xl"
              >
                {monthMeta.name}
              </h2>
              <p className="font-serif-display text-lg italic text-[#f5dc8e]">
                {monthMeta.theme}
              </p>
            </div>
            <span className="text-xs text-[#a69d88] tabular-nums">
              {monthMeta.quarter}º trimestre · {monthEvents.length}{' '}
              {monthEvents.length === 1 ? 'encontro' : 'encontros'}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {monthEvents.map((evt) => {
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
                  className={`group flex flex-col justify-between rounded-xl p-3.5 transition-all ${getEventCardClass(
                    evt.category
                  )} ${isCanceled ? 'opacity-65' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectEvent(evt)}
                    className="flex flex-1 flex-col text-left"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="inline-flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${getDotClass(
                            evt.category
                          )}`}
                        />
                        <strong
                          className={`font-semibold ${
                            isCanceled
                              ? 'text-red-400 line-through'
                              : 'text-[#ffc069] group-hover:text-[#f5dc8e]'
                          }`}
                        >
                          {formatShortDate(evt.date)}
                        </strong>
                        <span className="text-[#a69d88]">
                          · {getCategoryDisplayName(evt.category)}
                          {isCanceled ? ' · Cancelada' : isPostponed ? ' · Adiada' : isDone ? ' · Realizada' : ''}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#a69d88]">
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
                          ? 'text-[#a69d88] line-through'
                          : 'text-[#f4efe3] group-hover:text-white'
                      }`}
                    >
                      {evt.title}
                    </p>

                    {evt.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#c8bfa8]">
                        {evt.description}
                      </p>
                    )}

                    {(hasLocation || evt.host) && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#c8bfa8]">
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

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/6 pt-2.5">
                    <button
                      type="button"
                      onClick={() => handleCopyInvite(evt)}
                      aria-label={`Copiar convite WhatsApp de ${evt.title}`}
                      className="inline-flex min-h-[30px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium text-[#c8bfa8] transition-colors hover:bg-black/60 hover:text-[#f5dc8e]"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                          <span className="text-[#72e0a1]">Convite copiado</span>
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
                      className="inline-flex min-h-[30px] items-center gap-1 whitespace-nowrap text-xs font-medium text-[#d9b24c] transition-colors hover:text-[#f5dc8e]"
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
