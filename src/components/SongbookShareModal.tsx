import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import { buildWhatsAppShareUrl } from '../utils/songbookMath';

interface SongbookShareModalProps {
  isOpen: boolean;
  heading: string;
  eyebrow: string;
  formattedText: string;
  /** Optional chord-over-lyric formatted text when sharing a chorded song */
  chordedText?: string;
  defaultIncludeChords?: boolean;
  onClose: () => void;
}

export function SongbookShareModal({
  isOpen,
  heading,
  eyebrow,
  formattedText,
  chordedText,
  defaultIncludeChords = false,
  onClose,
}: SongbookShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [includeChords, setIncludeChords] = useState(defaultIncludeChords);

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    setIncludeChords(Boolean(chordedText && defaultIncludeChords));
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, chordedText, defaultIncludeChords]);

  if (!isOpen) return null;

  const activeText = includeChords && chordedText ? chordedText : formattedText;
  const whatsappUrl = buildWhatsAppShareUrl(activeText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = activeText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label={`Compartilhar ${heading}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#080808]">
        <div className="flex items-center justify-between border-b border-[#e5dac2] px-5 py-4 dark:border-[#2a210d]">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
              {eyebrow}
            </p>
            <h3 className="font-serif-display truncate text-xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
              {heading}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de compartilhamento"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {chordedText && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                Formato de envio:
              </span>
              <div
                role="group"
                aria-label="Escolher envio com cifras ou só letra"
                className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] p-0.5 dark:border-[#3a2d10] dark:bg-black"
              >
                <button
                  type="button"
                  data-testid="songbook-share-mode-chords"
                  aria-pressed={includeChords}
                  onClick={() => {
                    setIncludeChords(true);
                    setCopied(false);
                  }}
                  className={`min-h-[32px] whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    includeChords
                      ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                  }`}
                >
                  Com Cifras
                </button>
                <button
                  type="button"
                  data-testid="songbook-share-mode-lyrics"
                  aria-pressed={!includeChords}
                  onClick={() => {
                    setIncludeChords(false);
                    setCopied(false);
                  }}
                  className={`min-h-[32px] whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    !includeChords
                      ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                  }`}
                >
                  Só Letra
                </button>
              </div>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto rounded-xl border border-[#e5dac2] bg-[#faf7f0] p-4 dark:border-[#2a210d] dark:bg-black">
            <pre
              data-testid="songbook-share-preview"
              className={`whitespace-pre-wrap leading-relaxed text-[#2c251b] dark:text-[#ece5d2] ${
                includeChords && chordedText ? 'font-mono text-xs sm:text-[13px]' : 'font-sans text-sm'
              }`}
            >
              {activeText}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              data-testid="songbook-share-copy-btn"
              onClick={handleCopy}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-white px-4 py-2 text-sm font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#166534] dark:text-[#72e0a1]" aria-hidden="true" />
                  <span>Texto copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Copiar texto</span>
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="songbook-share-whatsapp-link"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#166534] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#14532d] dark:bg-[#22c55e] dark:text-black dark:hover:bg-[#4ade80]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Enviar no WhatsApp</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
