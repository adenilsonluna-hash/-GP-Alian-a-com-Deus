import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  AppSettings,
  BirthdayMember,
  CalendarEvent,
  GeneratedWhatsAppPack,
  MonthMeta,
  WhatsAppCardAspect,
  WhatsAppCardTheme,
  WhatsAppTone,
} from '../types/calendar';
import { getAdminAuthHeaders } from '../utils/adminAuth';
import { getUserAuthHeaders } from '../utils/userAccessClient';
import { getNextEventByCategories } from '../utils/analyticsMath';
import {
  formatFullDate,
  formatShortDate,
  getBirthdayMembersForCelebrationMonth,
  getCategoryDisplayName,
  parseIsoDate,
} from '../utils/calendarMath';
import { formatBirthdayMemberShort } from '../utils/nameFormat';
import { renderWhatsAppCardToCanvas } from '../utils/whatsappCardCanvas';
import { TabDashboardSummary } from './TabDashboardSummary';

interface WhatsAppStudioViewProps {
  settings: AppSettings;
  events: CalendarEvent[];
  months: MonthMeta[];
  birthdays: BirthdayMember[];
  initialEventId: string | null;
  todayIso: string;
  onCopySuccess: (message: string) => void;
}

const TONE_OPTIONS: { value: WhatsAppTone; label: string }[] = [
  { value: 'acolhedor', label: 'Acolhedor' },
  { value: 'inspirador', label: 'Inspirador' },
  { value: 'descontraido', label: 'Descontraído' },
  { value: 'objetivo', label: 'Objetivo' },
];

const THEME_OPTIONS: { value: WhatsAppCardTheme; label: string }[] = [
  { value: 'obsidian-gold', label: 'Aliança Dourada' },
  { value: 'ivory-editorial', label: 'Pergaminho Claro' },
  { value: 'emerald-night', label: 'Noite Esmeralda' },
];

const ASPECT_OPTIONS: { value: WhatsAppCardAspect; label: string }[] = [
  { value: 'square', label: 'Quadrado 1:1' },
  { value: 'story', label: 'Status 9:16' },
];

export function WhatsAppStudioView({
  settings,
  events,
  months,
  birthdays,
  initialEventId,
  todayIso,
  onCopySuccess,
}: WhatsAppStudioViewProps) {
  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  const eventsByMonth = useMemo(() => {
    const map = new Map<number, CalendarEvent[]>();
    for (const evt of sortedEvents) {
      const m = parseIsoDate(evt.date)?.month ?? 1;
      const list = map.get(m) ?? [];
      list.push(evt);
      map.set(m, list);
    }
    return months
      .map((meta) => ({ meta, items: map.get(meta.month) ?? [] }))
      .filter((group) => group.items.length > 0);
  }, [sortedEvents, months]);

  const nextStudy = useMemo(
    () => getNextEventByCategories(sortedEvents, ['study'], todayIso),
    [sortedEvents, todayIso]
  );

  const nextSocial = useMemo(
    () => getNextEventByCategories(sortedEvents, ['fellowship', 'birthday'], todayIso),
    [sortedEvents, todayIso]
  );

  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => initialEventId ?? nextStudy?.id ?? sortedEvents[0]?.id ?? ''
  );

  useEffect(() => {
    if (initialEventId && sortedEvents.some((e) => e.id === initialEventId)) {
      setSelectedEventId(initialEventId);
    }
  }, [initialEventId, sortedEvents]);

  const selectedEvent = useMemo(
    () =>
      sortedEvents.find((e) => e.id === selectedEventId) ?? nextStudy ?? sortedEvents[0] ?? null,
    [sortedEvents, selectedEventId, nextStudy]
  );

  const selectedMonthMeta = useMemo(() => {
    if (!selectedEvent) return undefined;
    const parsed = parseIsoDate(selectedEvent.date);
    if (!parsed) return undefined;
    return months.find((m) => m.month === parsed.month);
  }, [selectedEvent, months]);

  const birthdayNamesForEvent = useMemo(() => {
    if (!selectedEvent || selectedEvent.category !== 'birthday') return [];
    const parsed = parseIsoDate(selectedEvent.date);
    if (!parsed) return [];
    return getBirthdayMembersForCelebrationMonth(
      birthdays,
      parsed.month,
      settings.birthdayCadence,
      settings.birthdaySchedule
    ).map((m) => formatBirthdayMemberShort(m));
  }, [selectedEvent, birthdays, settings.birthdayCadence, settings.birthdaySchedule]);

  const [tone, setTone] = useState<WhatsAppTone>('acolhedor');
  const [extraInstruction, setExtraInstruction] = useState('');
  const [cardTheme, setCardTheme] = useState<WhatsAppCardTheme>('obsidian-gold');
  const [cardAspect, setCardAspect] = useState<WhatsAppCardAspect>('square');

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [generatedPack, setGeneratedPack] = useState<GeneratedWhatsAppPack | null>(null);
  const [generatedForEventId, setGeneratedForEventId] = useState<string | null>(null);

  // Editable text fields synced from Gemini result (or factual event defaults before generating)
  const [cardKicker, setCardKicker] = useState('');
  const [cardHeadline, setCardHeadline] = useState('');
  const [cardSubtitle, setCardSubtitle] = useState('');
  const [cardVerseRef, setCardVerseRef] = useState('');
  const [cardVerseText, setCardVerseText] = useState('');
  const [whatsappMessage, setWhatsappMessage] = useState('');
  const [reminderShort, setReminderShort] = useState('');
  const [discussionQuestion, setDiscussionQuestion] = useState('');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Sync preview fields whenever selected event changes
  useEffect(() => {
    if (!selectedEvent) return;
    if (generatedForEventId === selectedEvent.id && generatedPack) return;

    setErrorMessage(null);
    setCardKicker(
      `${getCategoryDisplayName(selectedEvent.category)}${
        selectedMonthMeta ? ` · ${selectedMonthMeta.name}` : ''
      }`
    );
    setCardHeadline(selectedEvent.title);
    setCardSubtitle(
      selectedEvent.description ??
        (selectedMonthMeta ? `Tema do mês: ${selectedMonthMeta.theme}` : '')
    );
    setCardVerseRef(selectedEvent.verseRef ?? '');
    setCardVerseText(selectedEvent.verseText ?? '');
    setWhatsappMessage('');
    setReminderShort('');
    setDiscussionQuestion('');
    setGeneratedPack(null);
    setGeneratedForEventId(null);
  }, [selectedEvent, selectedMonthMeta, generatedForEventId, generatedPack]);

  // Re-render high-DPI card canvas whenever visual content, theme, or aspect changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedEvent) return;

    let cancelled = false;
    const render = async () => {
      if (document.fonts && document.fonts.ready) {
        try {
          await document.fonts.ready;
        } catch {
          // Proceed with system fallback if font loading fails
        }
      }
      if (cancelled) return;
      const evtYear = parseIsoDate(selectedEvent.date)?.year ?? settings.calendarYear ?? 2027;
      await renderWhatsAppCardToCanvas(
        canvas,
        {
          groupName: settings.groupName,
          logoUrl: settings.logoUrl,
          kicker: cardKicker || getCategoryDisplayName(selectedEvent.category),
          headline: cardHeadline || selectedEvent.title,
          subtitle: cardSubtitle,
          dateText: `${formatShortDate(selectedEvent.date)}/${evtYear}`,
          timeText: selectedEvent.time || settings.defaultStudyTime || '19:30',
          locationText: selectedEvent.location || settings.defaultLocation || 'A confirmar no grupo',
          hostText: selectedEvent.host,
          verseRef: cardVerseRef,
          verseText: cardVerseText,
          theme: cardTheme,
          aspect: cardAspect,
        },
        () => cancelled
      );
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [
    selectedEvent,
    settings.calendarYear,
    settings.groupName,
    settings.logoUrl,
    settings.defaultStudyTime,
    settings.defaultLocation,
    cardKicker,
    cardHeadline,
    cardSubtitle,
    cardVerseRef,
    cardVerseText,
    cardTheme,
    cardAspect,
  ]);

  const handleGenerateWithGemini = async () => {
    if (!selectedEvent) return;
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/whatsapp/generate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GP-Alianca-Client',
          ...getUserAuthHeaders(),
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({
          groupName: settings.groupName,
          eventTitle: selectedEvent.title,
          eventLabel: selectedEvent.label,
          eventCategory: selectedEvent.category,
          eventDateFormatted: formatFullDate(selectedEvent.date),
          eventTime: selectedEvent.time || settings.defaultStudyTime || '19:30',
          location: selectedEvent.location || settings.defaultLocation || '',
          host: selectedEvent.host || '',
          monthTheme: selectedMonthMeta?.theme ?? '',
          description: selectedEvent.description ?? '',
          verseRef: selectedEvent.verseRef ?? '',
          verseText: selectedEvent.verseText ?? '',
          birthdayNames: birthdayNamesForEvent,
          tone,
          extraInstruction,
        }),
      });

      const data = (await response.json()) as Partial<GeneratedWhatsAppPack> & { error?: string };

      if (!response.ok) {
        setErrorMessage(
          data.error ?? 'Não foi possível gerar o convite com o Gemini. Tente novamente.'
        );
        return;
      }

      const pack: GeneratedWhatsAppPack = {
        cardKicker: data.cardKicker ?? cardKicker,
        cardHeadline: data.cardHeadline ?? selectedEvent.title,
        cardSubtitle: data.cardSubtitle ?? '',
        cardVerseRef: data.cardVerseRef ?? selectedEvent.verseRef ?? '',
        cardVerseText: data.cardVerseText ?? selectedEvent.verseText ?? '',
        whatsappMessage: data.whatsappMessage ?? '',
        reminderShort: data.reminderShort ?? '',
        discussionQuestion: data.discussionQuestion ?? '',
        model: data.model,
      };

      setGeneratedPack(pack);
      setGeneratedForEventId(selectedEvent.id);
      setCardKicker(pack.cardKicker);
      setCardHeadline(pack.cardHeadline);
      setCardSubtitle(pack.cardSubtitle);
      setCardVerseRef(pack.cardVerseRef);
      setCardVerseText(pack.cardVerseText);
      setWhatsappMessage(pack.whatsappMessage);
      setReminderShort(pack.reminderShort);
      setDiscussionQuestion(pack.discussionQuestion);
    } catch {
      setErrorMessage(
        'Falha de comunicação com o servidor ao chamar o Gemini. Verifique sua conexão e tente novamente.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyText = async (key: string, text: string, label: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ignore clipboard fallback
    }
    setCopiedKey(key);
    onCopySuccess(`${label} copiado para o WhatsApp.`);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 2200);
  };

  const handleDownloadCard = () => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedEvent) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `card-whatsapp-${selectedEvent.date}-${cardAspect}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onCopySuccess(`Card baixado: card-whatsapp-${selectedEvent.date}-${cardAspect}.png`);
  };

  if (!selectedEvent) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 text-center sm:px-6">
        <p className="font-serif-display text-2xl text-[#f5dc8e]">Nenhum encontro disponível</p>
        <p className="mt-2 text-sm text-[#c8bfa8]">
          Cadastre um estudo ou confraternização no calendário para gerar convites.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 pb-14 pt-2 sm:px-6">
      {/* Top Dashboard Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo do estúdio de convites"
        testId="whatsapp-dashboard-summary"
        items={[
          {
            id: 'wa-events',
            label: 'Encontros disponíveis',
            value: sortedEvents.length,
            subtext: 'Calendário do grupo',
            tone: 'gold',
          },
          {
            id: 'wa-next-study',
            label: 'Próximo estudo',
            value: nextStudy ? formatShortDate(nextStudy.date) : '—',
            subtext: nextStudy?.title ?? 'Sem estudo pendente',
            tone: 'amber',
          },
          {
            id: 'wa-next-social',
            label: 'Próxima confraternização',
            value: nextSocial ? formatShortDate(nextSocial.date) : '—',
            subtext: nextSocial?.title ?? 'Sem confraternização pendente',
            tone: 'emerald',
          },
          {
            id: 'wa-status',
            label: 'Convite atual',
            value: generatedPack ? 'Gerado' : 'Pronto',
            subtext: `${cardAspect === 'square' ? 'Card 1:1' : 'Status 9:16'} · ${
              THEME_OPTIONS.find((t) => t.value === cardTheme)?.label ?? ''
            }`,
            tone: 'neutral',
          },
        ]}
      />

      {/* 1. Event Selection & Gemini Prompt Configuration */}
      <section
        aria-label="Configuração do gerador de convites WhatsApp com Gemini"
        className="rounded-[14px] border border-[#8f6f22]/70 bg-black p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl">
            <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
              Estúdio de mensagens e cards com Gemini
            </h2>
            <p className="mt-1 text-xs text-[#c8bfa8] sm:text-sm">
              Escolha o próximo estudo ou confraternização e gere automaticamente o convite completo
              para WhatsApp, lembrete do dia, pergunta quebra-gelo e card visual em alta definição.
            </p>
          </div>

          <div
            role="group"
            aria-label="Atalhos de próximo encontro"
            className="flex shrink-0 flex-wrap items-center gap-1.5 rounded-lg border border-[#4a3a14] bg-black p-1 sm:flex-nowrap"
          >
            {nextStudy && (
              <button
                type="button"
                aria-pressed={selectedEvent.id === nextStudy.id}
                onClick={() => setSelectedEventId(nextStudy.id)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedEvent.id === nextStudy.id
                    ? 'bg-[#d9b24c] text-black'
                    : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                }`}
              >
                Próximo estudo ({formatShortDate(nextStudy.date)})
              </button>
            )}
            {nextSocial && (
              <button
                type="button"
                aria-pressed={selectedEvent.id === nextSocial.id}
                onClick={() => setSelectedEventId(nextSocial.id)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedEvent.id === nextSocial.id
                    ? 'bg-[#d9b24c] text-black'
                    : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                }`}
              >
                Próxima confraternização ({formatShortDate(nextSocial.date)})
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label
              htmlFor="whatsapp-event-select"
              className="mb-1.5 block text-xs font-medium text-[#f5efe0]"
            >
              Encontro de referência ({settings.calendarYear ?? 2027})
            </label>
            <select
              id="whatsapp-event-select"
              value={selectedEvent.id}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
            >
              {eventsByMonth.map(({ meta, items }) => (
                <optgroup key={meta.month} label={`${meta.name} (${items.length})`}>
                  {items.map((evt) => (
                    <option key={evt.id} value={evt.id}>
                      {formatShortDate(evt.date)} · {getCategoryDisplayName(evt.category)} —{' '}
                      {evt.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <span className="mb-1.5 block text-xs font-medium text-[#f5efe0]">
              Tom da mensagem
            </span>
            <div
              role="group"
              aria-label="Tom da mensagem"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[#4a3a14] bg-black p-1 sm:flex-nowrap"
            >
              {TONE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={tone === opt.value}
                  onClick={() => setTone(opt.value)}
                  className={`min-h-[34px] flex-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                    tone === opt.value
                      ? 'bg-[#111111] text-[#f5dc8e]'
                      : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end lg:col-span-3">
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerateWithGemini}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#d9b24c] px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#f2d98c] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Gerando com Gemini...</span>
                </>
              ) : generatedPack ? (
                <>
                  <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Gerar nova versão</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Gerar com Gemini</span>
                </>
              )}
            </button>
          </div>

          <div className="lg:col-span-12">
            <label
              htmlFor="whatsapp-extra-note"
              className="mb-1.5 block text-xs font-medium text-[#c8bfa8]"
            >
              Orientação extra opcional para o Gemini (ex: pedir para cada casal levar um prato,
              confirmar até quinta-feira, lembrar das crianças)
            </label>
            <input
              id="whatsapp-extra-note"
              type="text"
              value={extraInstruction}
              onChange={(e) => setExtraInstruction(e.target.value)}
              placeholder="Opcional — deixe em branco para usar apenas os dados do calendário"
              className="min-h-[40px] w-full rounded-lg border border-[#4a3a14]/80 bg-black px-3.5 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
            />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#ff9a1f]/70 bg-black px-4 py-3 text-xs text-[#ffc069] sm:text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ffc069]" aria-hidden="true" />
            <p>{errorMessage}</p>
          </div>
        )}
      </section>

      {/* 2. Studio Split: Visual Card Canvas (Left) & WhatsApp Messages Pack (Right) */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left: Live High-DPI Card Preview & Customization */}
        <section
          aria-labelledby="card-preview-heading"
          className="flex flex-col rounded-[14px] border border-[#4a3a14] bg-black p-5 sm:p-6 lg:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4a3a14] pb-3.5">
            <div>
              <h2
                id="card-preview-heading"
                className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
              >
                Card visual para WhatsApp
              </h2>
              <p className="mt-0.5 text-xs text-[#c8bfa8]">
                {cardAspect === 'square' ? '1080 × 1080 px (Grupo / Feed)' : '1080 × 1920 px (Status / Stories)'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadCard}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d9b24c] bg-black px-3.5 py-1.5 text-xs font-medium text-[#f5dc8e] transition-colors hover:bg-[#d9b24c] hover:text-black"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Baixar Card (.png)</span>
            </button>
          </div>

          {/* Card Theme & Aspect Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Estilo visual do card"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[#4a3a14] bg-black p-1"
            >
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={cardTheme === opt.value}
                  onClick={() => setCardTheme(opt.value)}
                  className={`min-h-[30px] shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    cardTheme === opt.value
                      ? 'bg-[#111111] text-[#f5dc8e]'
                      : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Formato do card"
              className="flex items-center gap-1 rounded-lg border border-[#4a3a14] bg-black p-1"
            >
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={cardAspect === opt.value}
                  onClick={() => setCardAspect(opt.value)}
                  className={`min-h-[30px] shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    cardAspect === opt.value
                      ? 'bg-[#111111] text-[#f5dc8e]'
                      : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Canvas Frame */}
          <div className="mt-4 flex flex-1 items-center justify-center rounded-xl border border-[#4a3a14]/70 bg-black/70 p-4">
            <canvas
              ref={canvasRef}
              data-testid="whatsapp-card-canvas"
              aria-label={`Prévia do card visual para ${selectedEvent.title}`}
              className={
                cardAspect === 'story'
                  ? 'max-h-[490px] w-auto rounded-lg shadow-2xl'
                  : 'aspect-square w-full max-w-[440px] rounded-lg shadow-2xl'
              }
            />
          </div>

          {/* Quick Inline Card Text Fine-Tuning */}
          <div className="mt-4 grid gap-3 border-t border-[#4a3a14]/70 pt-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="card-headline-edit"
                className="mb-1 block text-xs text-[#c8bfa8]"
              >
                Título no card
              </label>
              <input
                id="card-headline-edit"
                type="text"
                value={cardHeadline}
                onChange={(e) => setCardHeadline(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="card-subtitle-edit"
                className="mb-1 block text-xs text-[#c8bfa8]"
              >
                Subtítulo no card
              </label>
              <input
                id="card-subtitle-edit"
                type="text"
                value={cardSubtitle}
                onChange={(e) => setCardSubtitle(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Right: Generated WhatsApp Copy Pack */}
        <section
          aria-labelledby="whatsapp-copy-heading"
          className="flex flex-col rounded-[14px] border border-[#4a3a14] bg-black p-5 sm:p-6 lg:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4a3a14] pb-3.5">
            <div>
              <h2
                id="whatsapp-copy-heading"
                className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
              >
                Mensagens prontas para WhatsApp
              </h2>
              <p className="mt-0.5 text-xs text-[#c8bfa8]">
                {generatedPack
                  ? 'Textos criados pelo Gemini · você pode editar antes de copiar'
                  : 'Clique em “Gerar com Gemini” acima para criar o kit completo do encontro'}
              </p>
            </div>
          </div>

          {isGenerating ? (
            <div className="mt-5 flex flex-1 flex-col justify-center space-y-4">
              <div className="h-44 animate-pulse rounded-lg border border-[#4a3a14]/60 bg-black/60" />
              <div className="h-24 animate-pulse rounded-lg border border-[#4a3a14]/60 bg-black/60" />
              <div className="h-20 animate-pulse rounded-lg border border-[#4a3a14]/60 bg-black/60" />
            </div>
          ) : !whatsappMessage ? (
            <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
              <MessageSquare className="mb-3 h-7 w-7 text-[#8f6f22]" aria-hidden="true" />
              <p className="font-serif-display text-2xl text-[#f5dc8e]">
                Pronto para criar o convite deste encontro
              </p>
              <p className="mt-2 max-w-md text-sm text-[#c8bfa8]">
                O Gemini vai redigir o convite formatado para WhatsApp, o lembrete curto do dia, uma
                pergunta quebra-gelo para os casais e atualizar o texto editorial do card ao lado.
              </p>
              <button
                type="button"
                onClick={handleGenerateWithGemini}
                className="mt-5 inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#f2d98c]"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Gerar mensagem e card com Gemini</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-1 flex-col space-y-5">
              {/* Primary Invite */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="generated-whatsapp-main"
                    className="text-xs font-medium text-[#f5dc8e]"
                  >
                    Convite principal do grupo
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCopyText('main', whatsappMessage, 'Convite principal')}
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#d9b24c] px-3 py-1 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
                  >
                    {copiedKey === 'main' ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copiar convite</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="generated-whatsapp-main"
                  data-testid="generated-whatsapp-message"
                  rows={10}
                  value={whatsappMessage}
                  onChange={(e) => setWhatsappMessage(e.target.value)}
                  className="w-full rounded-lg border border-[#4a3a14] bg-black p-3.5 text-sm leading-relaxed text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              {/* Short Day-Of Reminder */}
              <div className="border-t border-[#4a3a14]/70 pt-4">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="generated-whatsapp-reminder"
                    className="text-xs font-medium text-[#f5efe0]"
                  >
                    Lembrete curto para o dia do encontro
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCopyText('reminder', reminderShort, 'Lembrete curto')}
                    className="inline-flex min-h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#4a3a14] px-2.5 py-1 text-xs font-medium text-[#f5efe0] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                  >
                    {copiedKey === 'reminder' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                        <span className="text-[#72e0a1]">Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#c8bfa8]" aria-hidden="true" />
                        <span>Copiar lembrete</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="generated-whatsapp-reminder"
                  rows={3}
                  value={reminderShort}
                  onChange={(e) => setReminderShort(e.target.value)}
                  className="w-full rounded-lg border border-[#4a3a14] bg-black p-3 text-xs leading-relaxed text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              {/* Discussion Question / Icebreaker */}
              <div className="border-t border-[#4a3a14]/70 pt-4">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="generated-whatsapp-question"
                    className="text-xs font-medium text-[#f5efe0]"
                  >
                    Pergunta quebra-gelo para aquecer o grupo
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCopyText('question', discussionQuestion, 'Pergunta')}
                    className="inline-flex min-h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#4a3a14] px-2.5 py-1 text-xs font-medium text-[#f5efe0] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                  >
                    {copiedKey === 'question' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                        <span className="text-[#72e0a1]">Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#c8bfa8]" aria-hidden="true" />
                        <span>Copiar pergunta</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="generated-whatsapp-question"
                  rows={2}
                  value={discussionQuestion}
                  onChange={(e) => setDiscussionQuestion(e.target.value)}
                  className="w-full rounded-lg border border-[#4a3a14] bg-black p-3 text-xs leading-relaxed text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
