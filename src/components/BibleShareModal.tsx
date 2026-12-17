import { useState } from 'react';
import { Check, Copy, MessageCircle, Share2, X } from 'lucide-react';
import { BibleVerse } from '../types/bible';
import { buildWhatsAppShareUrl, formatVersesForSharing } from '../utils/bibleMath';

interface BibleShareModalProps {
  bookName: string;
  chapter: number;
  verses: BibleVerse[];
  onClose: () => void;
}

export function BibleShareModal({
  bookName,
  chapter,
  verses,
  onClose,
}: BibleShareModalProps) {
  const [includeGroupSignature, setIncludeGroupSignature] = useState(true);
  const [copied, setCopied] = useState(false);

  const shareText = formatVersesForSharing(bookName, chapter, verses, includeGroupSignature);
  const whatsappUrl = buildWhatsAppShareUrl(shareText);
  const supportsWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleNativeShare = async () => {
    if (!supportsWebShare) return;
    try {
      await navigator.share({
        title: `${bookName} ${chapter} (ARA)`,
        text: shareText,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bible-share-title"
    >
      <div className="gp-card w-full max-w-lg rounded-2xl border border-[#dfcfa9] p-5 shadow-2xl sm:p-6 dark:border-[#4a3a14]">
        <div className="flex items-start justify-between gap-3 border-b border-[#ece3d0] pb-4 dark:border-[#261e0c]">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-[#8a6012] uppercase dark:text-[#d9b24c]">
              Compartilhar Palavra · Versão ARA
            </p>
            <h3
              id="bible-share-title"
              className="font-serif-display mt-1 text-2xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]"
            >
              {bookName} {chapter}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar compartilhamento"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] bg-[#faf6ee] text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-[#6f6452] dark:text-[#a69d88]">
            Prévia da mensagem com referência bíblica:
          </p>
          <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 font-sans text-sm leading-relaxed text-[#1c1812] dark:border-[#2f2510] dark:bg-[#060606] dark:text-[#f5efe0]">
            {shareText}
          </pre>

          <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
            <input
              type="checkbox"
              checked={includeGroupSignature}
              onChange={(e) => setIncludeGroupSignature(e.target.checked)}
              className="h-4 w-4 rounded border-[#c9b78e] accent-[#9a6f18] dark:border-[#4a3a14] dark:accent-[#d9b24c]"
            />
            <span>Incluir assinatura “Compartilhado via GP Aliança com Deus”</span>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#ece3d0] pt-4 dark:border-[#261e0c]">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-4 py-2 text-xs font-semibold text-[#1c1812] transition-colors hover:border-[#9a6f18] hover:bg-[#f2ead8] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#16a34a] dark:text-[#4ade80]" aria-hidden="true" />
                <span>Texto copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Copiar texto</span>
              </>
            )}
          </button>

          {supportsWebShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-4 py-2 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Outros aplicativos</span>
            </button>
          )}

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#1e7f46] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#239452]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Enviar no WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}
