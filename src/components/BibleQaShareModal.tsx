import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  Moon,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import { BibleQaItem, BibleQaShareMode } from '../types/bibleQa';
import { renderBibleQaShareCard } from '../utils/bibleQaCardCanvas';
import { buildBibleQaWhatsAppUrl, formatBibleQaShareText } from '../utils/bibleQaMath';

interface BibleQaShareModalProps {
  item: BibleQaItem | null;
  sectionTitle: string;
  defaultTheme: 'dark' | 'light';
  groupName?: string;
  onClose: () => void;
}

export function BibleQaShareModal({
  item,
  sectionTitle,
  defaultTheme,
  groupName = 'GP Aliança com Deus',
  onClose,
}: BibleQaShareModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<BibleQaShareMode>('qa');
  const [cardTheme, setCardTheme] = useState<'dark' | 'light'>(defaultTheme);
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  useEffect(() => {
    setCardTheme(defaultTheme);
  }, [defaultTheme]);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  useEffect(() => {
    if (!item || !canvasRef.current) return;
    renderBibleQaShareCard(canvasRef.current, {
      item,
      sectionTitle,
      mode,
      theme: cardTheme,
      groupName,
    });
  }, [item, sectionTitle, mode, cardTheme, groupName]);

  if (!item) return null;

  const formattedText = formatBibleQaShareText(item, mode, groupName);
  const whatsappUrl = buildBibleQaWhatsAppUrl(formattedText);
  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setShareStatus('Não foi possível copiar automaticamente neste navegador.');
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download =
      mode === 'question-only'
        ? `1001_Perguntas_Desafio_${item.number}.png`
        : `1001_Perguntas_Questao_${item.number}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setShareStatus('Imagem PNG baixada com sucesso.');
    window.setTimeout(() => setShareStatus(null), 2600);
  };

  const handleNativeShare = async () => {
    if (!canWebShare) return;
    try {
      await navigator.share({
        title: `1001 Perguntas e Respostas da Bíblia · #${item.number}`,
        text: formattedText,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bible-qa-share-title"
      data-testid="bible-qa-share-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gp-card relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#e5dac2] px-5 py-4 dark:border-[#2a210d]">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
              Compartilhar · Questão #{item.number}
            </p>
            <h3
              id="bible-qa-share-title"
              className="font-serif-display text-lg font-semibold text-[#1a150e] dark:text-[#f5dc8e]"
            >
              Cartão Visual e Mensagem para o Grupo
            </h3>
          </div>
          <button
            type="button"
            data-testid="bible-qa-share-close"
            onClick={onClose}
            aria-label="Fechar janela de compartilhamento"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#2a210d] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 gap-6 overflow-y-auto p-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          {/* Live Canvas Preview */}
          <div className="flex flex-col items-center">
            <div className="w-full max-w-[320px] overflow-hidden rounded-xl border border-[#dfd2b5] shadow-md dark:border-[#3a2d10]">
              <canvas
                ref={canvasRef}
                data-testid="bible-qa-share-canvas"
                className="block h-auto w-full"
              />
            </div>
            <p className="mt-2 text-center text-[11px] text-[#6f6452] dark:text-[#a69d88]">
              Formato 1080 × 1350 px (ideal para WhatsApp e redes sociais)
            </p>
          </div>

          {/* Controls & Text Preview */}
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Share Mode Switch */}
              <div>
                <p className="text-xs font-semibold text-[#5a4419] dark:text-[#e6c66a]">
                  Formato de compartilhamento
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    data-testid="bible-qa-share-mode-qa"
                    aria-pressed={mode === 'qa'}
                    onClick={() => setMode('qa')}
                    className={`min-h-[42px] rounded-lg border px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                      mode === 'qa'
                        ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                        : 'border-[#dfd2b5] bg-[#faf7f0] text-[#372f23] hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#e5decb] dark:hover:border-[#d9b24c]'
                    }`}
                  >
                    Pergunta e Resposta
                  </button>
                  <button
                    type="button"
                    data-testid="bible-qa-share-mode-quiz"
                    aria-pressed={mode === 'question-only'}
                    onClick={() => setMode('question-only')}
                    className={`min-h-[42px] rounded-lg border px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                      mode === 'question-only'
                        ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                        : 'border-[#dfd2b5] bg-[#faf7f0] text-[#372f23] hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#e5decb] dark:hover:border-[#d9b24c]'
                    }`}
                  >
                    Somente a Pergunta (Dinâmica)
                  </button>
                </div>
              </div>

              {/* Card Theme Switch */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#5a4419] dark:text-[#e6c66a]">
                  Estilo do cartão visual
                </span>
                <div className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] p-0.5 dark:border-[#2a210d] dark:bg-[#080808]">
                  <button
                    type="button"
                    data-testid="bible-qa-card-theme-dark"
                    aria-pressed={cardTheme === 'dark'}
                    onClick={() => setCardTheme('dark')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                      cardTheme === 'dark'
                        ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                        : 'text-[#5a5143] dark:text-[#c8bfa8]'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Escuro</span>
                  </button>
                  <button
                    type="button"
                    data-testid="bible-qa-card-theme-light"
                    aria-pressed={cardTheme === 'light'}
                    onClick={() => setCardTheme('light')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                      cardTheme === 'light'
                        ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                        : 'text-[#5a5143] dark:text-[#c8bfa8]'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Claro</span>
                  </button>
                </div>
              </div>

              {/* Text Preview */}
              <div>
                <p className="text-xs font-semibold text-[#5a4419] dark:text-[#e6c66a]">
                  Pré-visualização do texto
                </p>
                <pre
                  data-testid="bible-qa-share-text-preview"
                  className="mt-1.5 max-h-44 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-3 font-sans text-xs leading-relaxed text-[#2c2419] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#e5decb]"
                >
                  {formattedText}
                </pre>
              </div>

              {shareStatus && (
                <p className="text-xs font-medium text-[#7a540e] dark:text-[#f5dc8e]" role="status">
                  {shareStatus}
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-[#e5dac2] pt-4 dark:border-[#2a210d]">
              <button
                type="button"
                data-testid="bible-qa-download-png-btn"
                onClick={handleDownloadPng}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Baixar Imagem PNG</span>
              </button>

              <button
                type="button"
                data-testid="bible-qa-copy-text-btn"
                onClick={handleCopyText}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-white px-4 py-2 text-xs font-semibold text-[#1c1812] transition-colors hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-[#0d0b07] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>Texto Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copiar Texto</span>
                  </>
                )}
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="bible-qa-whatsapp-link"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-emerald-700/35 bg-emerald-700/10 px-4 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-700/20 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Enviar no WhatsApp</span>
              </a>

              {canWebShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-white px-3.5 py-2 text-xs font-semibold text-[#1c1812] transition-colors hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-[#0d0b07] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>Compartilhar</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
