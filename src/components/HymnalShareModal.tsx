import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import { ParsedHymn } from '../types/hymnal';
import { buildHymnWhatsAppUrl, formatHymnForSharing } from '../utils/hymnalMath';

interface HymnalShareModalProps {
  hymn: ParsedHymn | null;
  onClose: () => void;
}

export function HymnalShareModal({ hymn, onClose }: HymnalShareModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!hymn) return;
    setCopied(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hymn, onClose]);

  if (!hymn) return null;

  const formattedText = formatHymnForSharing(hymn);
  const whatsappUrl = buildHymnWhatsAppUrl(formattedText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = formattedText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label={`Compartilhar Hino ${hymn.id} — ${hymn.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#080808]">
        <div className="flex items-center justify-between border-b border-[#e5dac2] px-5 py-4 dark:border-[#2a210d]">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
              Compartilhar Hino · Cantor Cristão
            </p>
            <h3 className="font-serif-display truncate text-xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
              Hino {hymn.id} — {hymn.title}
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
          <div className="max-h-72 overflow-y-auto rounded-xl border border-[#e5dac2] bg-[#faf7f0] p-4 dark:border-[#2a210d] dark:bg-black">
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#2c251b] dark:text-[#ece5d2]">
              {formattedText}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              data-testid="hymnal-share-copy-btn"
              onClick={handleCopy}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-white px-4 py-2 text-sm font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#166534] dark:text-[#72e0a1]" aria-hidden="true" />
                  <span>Letra copiada</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Copiar letra</span>
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="hymnal-share-whatsapp-link"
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
