import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  MessageCircle,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  BirthdayMember,
  CalendarEvent,
  MonthMeta,
} from '../types/calendar';
import {
  RenderedImageDimensions,
  canvasToPngBlob,
  renderCalendarBlocksToCanvas,
} from '../utils/calendarImageCanvas';
import {
  CalendarImageLayoutMode,
  CalendarImageTheme,
  MonthShareEntry,
  buildShareImageFilename,
  formatMonthsShareCaption,
  getSelectedPeriodTitle,
  normalizeSelectedMonths,
  toggleMonthSelection,
} from '../utils/calendarImageMath';
import { getBirthdayMembersForCelebrationMonth } from '../utils/calendarMath';

interface ShareCalendarImageModalProps {
  isOpen: boolean;
  initialSelectedMonths: number[];
  filteredMonthsPreset: number[];
  initialIncludeChurchServices: boolean;
  settings: AppSettings;
  months: MonthMeta[];
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  onClose: () => void;
  onFeedback: (message: string) => void;
}

const QUARTER_PRESETS: { label: string; months: number[] }[] = [
  { label: '1º trim', months: [1, 2, 3] },
  { label: '2º trim', months: [4, 5, 6] },
  { label: '3º trim', months: [7, 8, 9] },
  { label: '4º trim', months: [10, 11, 12] },
  { label: 'Todos', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
];

export function ShareCalendarImageModal({
  isOpen,
  initialSelectedMonths,
  filteredMonthsPreset,
  initialIncludeChurchServices,
  settings,
  months,
  events,
  birthdays,
  onClose,
  onFeedback,
}: ShareCalendarImageModalProps) {
  const [selectedMonths, setSelectedMonths] = useState<number[]>(() =>
    normalizeSelectedMonths(initialSelectedMonths)
  );
  const [theme, setTheme] = useState<CalendarImageTheme>('dark');
  const [layoutMode, setLayoutMode] = useState<CalendarImageLayoutMode>('auto');
  const [includeChurchServices, setIncludeChurchServices] = useState<boolean>(
    initialIncludeChurchServices
  );
  const [dimensions, setDimensions] = useState<RenderedImageDimensions | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [actionHint, setActionHint] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedMonths(normalizeSelectedMonths(initialSelectedMonths));
    setIncludeChurchServices(initialIncludeChurchServices);
    setActionHint(null);
    setCopiedImage(false);
    setCopiedCaption(false);
  }, [isOpen, initialSelectedMonths, initialIncludeChurchServices]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeYear = settings.calendarYear ?? 2027;

  const entries = useMemo<MonthShareEntry[]>(() => {
    const selectedSet = new Set(selectedMonths);
    return months
      .filter((m) => selectedSet.has(m.month))
      .map((month) => {
        const monthPrefix = `${activeYear}-${String(month.month).padStart(2, '0')}`;
        const monthEvents = events
          .filter((e) => e.date.startsWith(monthPrefix))
          .sort((a, b) => a.date.localeCompare(b.date));
        const hasBirthdayEvent = monthEvents.some((e) => e.category === 'birthday');
        const birthdayMembers = hasBirthdayEvent
          ? getBirthdayMembersForCelebrationMonth(
              birthdays,
              month.month,
              settings.birthdayCadence,
              settings.birthdaySchedule
            )
          : [];
        return {
          month,
          events: monthEvents,
          birthdayMembers,
        };
      });
  }, [
    months,
    events,
    birthdays,
    selectedMonths,
    settings.birthdayCadence,
    settings.birthdaySchedule,
    activeYear,
  ]);

  const periodTitle = useMemo(
    () => getSelectedPeriodTitle(selectedMonths, activeYear),
    [selectedMonths, activeYear]
  );
  const filename = useMemo(
    () => buildShareImageFilename(selectedMonths, activeYear),
    [selectedMonths, activeYear]
  );

  const whatsappCaption = useMemo(
    () =>
      formatMonthsShareCaption({
        groupName: settings.groupName,
        calendarTitle: settings.calendarTitle,
        calendarYear: activeYear,
        entries,
        includeChurchServices,
        churchNotice: settings.churchNotice,
      }),
    [
      settings.groupName,
      settings.calendarTitle,
      settings.churchNotice,
      activeYear,
      entries,
      includeChurchServices,
    ]
  );

  useEffect(() => {
    if (!isOpen || !canvasRef.current || entries.length === 0) return;

    let cancelled = false;
    setIsRendering(true);

    renderCalendarBlocksToCanvas(
      canvasRef.current,
      {
        groupName: settings.groupName,
        calendarTitle: settings.calendarTitle,
        calendarYear: activeYear,
        logoUrl: settings.logoUrl,
        churchNotice: settings.churchNotice,
        footerNotice: settings.footerNotice,
        entries,
        categories: settings.calendarCategories,
        theme,
        layoutMode,
        includeChurchServices,
      },
      () => cancelled
    )
      .then((dims) => {
        if (!cancelled && dims) {
          setDimensions(dims);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRendering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    entries,
    settings.groupName,
    settings.calendarTitle,
    settings.logoUrl,
    settings.churchNotice,
    settings.footerNotice,
    settings.calendarCategories,
    theme,
    layoutMode,
    includeChurchServices,
  ]);

  if (!isOpen) return null;

  const downloadBlob = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const tryCopyImageBlob = async (blob: Blob): Promise<boolean> => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.write !== 'function' ||
      typeof ClipboardItem === 'undefined'
    ) {
      return false;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return true;
    } catch {
      return false;
    }
  };

  const handleShareWhatsApp = async () => {
    if (!canvasRef.current || isExporting) return;
    setIsExporting(true);
    setActionHint(null);

    try {
      const blob = await canvasToPngBlob(canvasRef.current);
      if (!blob) {
        onFeedback('Não foi possível gerar a imagem PNG.');
        return;
      }

      const file = new File([blob], filename, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };

      // 1. Native Share Sheet with image file (Mobile WhatsApp / supported desktop)
      if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({
            files: [file],
            title: `${settings.groupName} · ${periodTitle}`,
            text: whatsappCaption,
          });
          onFeedback('Imagem pronta para envio no grupo do WhatsApp.');
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
        }
      }

      // 2. Desktop WhatsApp Web fallback: copy PNG to clipboard for instant Ctrl+V
      const copied = await tryCopyImageBlob(blob);
      if (copied) {
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 2600);
        const msg =
          'Imagem copiada! Abra o grupo no WhatsApp Web e pressione Ctrl+V para enviar.';
        setActionHint(msg);
        onFeedback('Imagem copiada para colar no grupo do WhatsApp.');
        return;
      }

      // 3. Universal fallback: download PNG directly
      downloadBlob(blob);
      const msg = `Imagem ${filename} baixada! Anexe o arquivo no grupo do WhatsApp.`;
      setActionHint(msg);
      onFeedback(`Imagem baixada: ${filename}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!canvasRef.current || isExporting) return;
    setIsExporting(true);
    setActionHint(null);
    try {
      const blob = await canvasToPngBlob(canvasRef.current);
      if (!blob) return;

      const copied = await tryCopyImageBlob(blob);
      if (copied) {
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 2400);
        setActionHint('Imagem copiada! Cole (Ctrl+V) direto na conversa do grupo no WhatsApp.');
        onFeedback('Imagem copiada para a área de transferência.');
      } else {
        downloadBlob(blob);
        setActionHint(
          'Seu navegador restringe cópia direta de imagens. O PNG foi baixado para você anexar no WhatsApp.'
        );
        onFeedback(`Imagem baixada: ${filename}`);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!canvasRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const blob = await canvasToPngBlob(canvasRef.current);
      if (!blob) return;
      downloadBlob(blob);
      setActionHint(`Arquivo ${filename} salvo. Agora é só anexar no grupo do WhatsApp.`);
      onFeedback(`Imagem baixada: ${filename}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(whatsappCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2200);
      onFeedback('Legenda formatada copiada para o WhatsApp.');
    } catch {
      onFeedback('Não foi possível copiar a legenda automaticamente.');
    }
  };

  const showFilteredPreset =
    filteredMonthsPreset.length > 0 && filteredMonthsPreset.length < 12;

  const isSameSelection = (target: number[]) =>
    target.length === selectedMonths.length &&
    target.every((m, idx) => m === selectedMonths[idx]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-calendar-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-[1100px] flex-col overflow-hidden rounded-[16px] border border-[#8f6f22] bg-black shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <header className="flex items-start justify-between gap-4 border-b border-[#4a3a14] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#d9b24c]">
              Compartilhar no WhatsApp
            </p>
            <h2
              id="share-calendar-modal-title"
              className="font-serif-display mt-0.5 text-2xl font-bold text-[#f5dc8e] sm:text-[28px]"
            >
              Imagem do Calendário · {periodTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de compartilhamento"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Modal Content */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[360px_1fr] lg:overflow-hidden">
          {/* Left Panel: Selection & Customization */}
          <aside className="flex flex-col gap-5 border-b border-[#4a3a14] bg-black p-5 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            {/* Month Selection */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-medium text-[#f5dc8e]">
                  Meses na imagem
                </h3>
                <span className="text-xs text-[#c8bfa8] tabular-nums">
                  {selectedMonths.length}{' '}
                  {selectedMonths.length === 1 ? 'mês selecionado' : 'meses selecionados'}
                </span>
              </div>

              {/* Quick Period Presets */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {showFilteredPreset && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedMonths(normalizeSelectedMonths(filteredMonthsPreset))
                    }
                    aria-pressed={isSameSelection(normalizeSelectedMonths(filteredMonthsPreset))}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      isSameSelection(normalizeSelectedMonths(filteredMonthsPreset))
                        ? 'border-[#d9b24c] bg-[#111111] text-[#f5dc8e]'
                        : 'border-[#4a3a14] text-[#c8bfa8] hover:border-[#8f6f22] hover:text-[#f5efe0]'
                    }`}
                  >
                    Filtrados ({filteredMonthsPreset.length})
                  </button>
                )}

                {QUARTER_PRESETS.map((preset) => {
                  const active = isSameSelection(preset.months);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedMonths(preset.months)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'border-[#d9b24c] bg-[#111111] text-[#f5dc8e]'
                          : 'border-[#4a3a14] text-[#c8bfa8] hover:border-[#8f6f22] hover:text-[#f5efe0]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Individual 12-Month Toggles */}
              <div
                role="group"
                aria-label="Selecionar meses para incluir na imagem"
                className="mt-3 grid grid-cols-4 gap-1.5"
              >
                {months.map((m) => {
                  const active = selectedMonths.includes(m.month);
                  return (
                    <button
                      key={m.month}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setSelectedMonths((prev) => toggleMonthSelection(prev, m.month))
                      }
                      className={`min-h-[36px] rounded-md border text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#d9b24c] bg-[#d9b24c] text-black font-semibold'
                          : 'border-[#4a3a14]/80 bg-black text-[#c8bfa8] hover:border-[#8f6f22] hover:text-[#f5dc8e]'
                      }`}
                    >
                      {m.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Style & Layout */}
            <div className="space-y-3 border-t border-[#4a3a14]/70 pt-4">
              <div>
                <p className="mb-2 text-xs font-medium text-[#c8bfa8]">Estilo da imagem</p>
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#4a3a14] bg-black p-1">
                  <button
                    type="button"
                    aria-pressed={theme === 'dark'}
                    onClick={() => setTheme('dark')}
                    className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                      theme === 'dark'
                        ? 'bg-[#d9b24c] text-black'
                        : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                    }`}
                  >
                    Escuro Dourado
                  </button>
                  <button
                    type="button"
                    aria-pressed={theme === 'light'}
                    onClick={() => setTheme('light')}
                    className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                      theme === 'light'
                        ? 'bg-[#d9b24c] text-black'
                        : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                    }`}
                  >
                    Claro Editorial
                  </button>
                </div>
              </div>

              {selectedMonths.length > 1 && (
                <div>
                  <p className="mb-2 text-xs font-medium text-[#c8bfa8]">Disposição dos blocos</p>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#4a3a14] bg-black p-1">
                    <button
                      type="button"
                      aria-pressed={layoutMode === 'auto'}
                      onClick={() => setLayoutMode('auto')}
                      className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                        layoutMode === 'auto'
                          ? 'bg-[#111111] text-[#f5dc8e]'
                          : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                      }`}
                    >
                      Grade compacta
                    </button>
                    <button
                      type="button"
                      aria-pressed={layoutMode === 'vertical'}
                      onClick={() => setLayoutMode('vertical')}
                      className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                        layoutMode === 'vertical'
                          ? 'bg-[#111111] text-[#f5dc8e]'
                          : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                      }`}
                    >
                      Vertical (celular)
                    </button>
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-[#f5efe0]">
                <input
                  type="checkbox"
                  checked={includeChurchServices}
                  onChange={(e) => setIncludeChurchServices(e.target.checked)}
                  className="h-4 w-4 rounded border-[#8f6f22] bg-black accent-[#d9b24c]"
                />
                <span>Incluir cultos na igreja (quartas e domingos)</span>
              </label>
            </div>

            {/* WhatsApp Caption Helper */}
            <div className="flex flex-col gap-2 border-t border-[#4a3a14]/70 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#f5dc8e]">
                  Legenda para o grupo
                </span>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#d9b24c] transition-colors hover:text-[#f5dc8e]"
                >
                  {copiedCaption ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiada</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiar legenda</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-[140px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#4a3a14]/80 bg-black p-3 font-sans text-[11.5px] leading-relaxed text-[#cfc6b0]">
                {whatsappCaption}
              </pre>
            </div>
          </aside>

          {/* Right Panel: High-Res Canvas Preview & Share Actions */}
          <section className="flex min-h-0 flex-col bg-black">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#4a3a14]/60 px-5 py-2.5 text-xs text-[#c8bfa8]">
              <span className="inline-flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                <span>Prévia em alta resolução (PNG)</span>
              </span>
              <span className="tabular-nums">
                {isRendering
                  ? 'Renderizando...'
                  : dimensions
                    ? `${dimensions.width} × ${dimensions.height} px`
                    : ''}
              </span>
            </div>

            {/* Canvas Stage */}
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-4 sm:p-5">
              <div className="flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-xl border border-[#4a3a14]/80 bg-black shadow-[0_14px_44px_rgba(0,0,0,0.75)]">
                <canvas
                  ref={canvasRef}
                  data-testid="share-calendar-canvas"
                  aria-label={`Prévia da imagem do calendário para ${periodTitle}`}
                  className="block max-h-[58vh] w-auto max-w-full"
                />
              </div>
            </div>

            {/* Inline Status Hint */}
            {actionHint && (
              <div className="mx-5 mb-3 rounded-lg border border-[#8f6f22]/80 bg-black px-3.5 py-2.5 text-xs text-[#f5dc8e]">
                {actionHint}
              </div>
            )}

            {/* Primary WhatsApp Share Footer */}
            <footer className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#4a3a14] bg-black px-5 py-4">
              <button
                type="button"
                disabled={isExporting || isRendering}
                onClick={handleShareWhatsApp}
                className="inline-flex min-h-[42px] flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#d9b24c] px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#e5c264] disabled:opacity-60 sm:flex-initial"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Compartilhar no WhatsApp</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isExporting || isRendering}
                  onClick={handleCopyImage}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#8f6f22] bg-black px-3.5 py-2 text-xs font-medium text-[#f5dc8e] transition-colors hover:bg-[#0d0d0d] disabled:opacity-60"
                >
                  {copiedImage ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Imagem copiada</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiar imagem</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isExporting || isRendering}
                  onClick={handleDownloadPng}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#8f6f22] hover:text-[#f5dc8e] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Baixar PNG</span>
                </button>
              </div>
            </footer>
          </section>
        </div>
      </div>
    </div>
  );
}
