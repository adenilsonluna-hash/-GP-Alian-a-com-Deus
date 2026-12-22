import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { BibleQaDataset } from '../types/bibleQa';
import { generateEnhancedBibleQaPdf } from '../utils/bibleQaPdfGenerator';

interface BibleQaPdfModalProps {
  isOpen: boolean;
  dataset: BibleQaDataset;
  onClose: () => void;
}

export function BibleQaPdfModal({ isOpen, dataset, onClose }: BibleQaPdfModalProps) {
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [generatedFileName, setGeneratedFileName] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGenerateEnhanced = async () => {
    if (generating) return;
    setGenerating(true);
    setGenError(null);
    setGeneratedFileName(null);
    setProgress(5);
    try {
      const filename = await generateEnhancedBibleQaPdf(dataset, (pct) => {
        setProgress(pct);
      });
      setProgress(100);
      setGeneratedFileName(filename);
    } catch {
      setGenError('Não foi possível gerar o PDF digital aprimorado. Tente novamente.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bible-qa-pdf-title"
      data-testid="bible-qa-pdf-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gp-card relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#e5dac2] px-5 py-4 dark:border-[#2a210d]">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
              Visualização e Download do Livro Completo
            </p>
            <h3
              id="bible-qa-pdf-title"
              className="font-serif-display text-lg font-semibold text-[#1a150e] dark:text-[#f5dc8e]"
            >
              {dataset.book.title}
            </h3>
          </div>
          <button
            type="button"
            data-testid="bible-qa-pdf-close"
            onClick={onClose}
            aria-label="Fechar janela do livro em PDF"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#2a210d] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
          {/* Two Download Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Original Unmodified PDF */}
            <div className="flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 dark:border-[#2a210d] dark:bg-[#080808]">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7a540e] dark:text-[#e6c66a]">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>PDF Original Integral (Inalterado)</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5a5143] dark:text-[#b7ae96]">
                  Arquivo PDF original de {dataset.book.totalPages} páginas preservado fielmente sem
                  qualquer modificação ({dataset.book.author} · {dataset.book.publisher},{' '}
                  {dataset.book.year}).
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a
                  href={dataset.book.originalPdfPath}
                  download="1001_Perguntas_e_Respostas_da_Biblia_Original.pdf"
                  data-testid="bible-qa-download-original-pdf"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Baixar PDF Original</span>
                </a>
                <a
                  href={dataset.book.originalPdfPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#cbb78c] bg-white px-3.5 py-2 text-xs font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-[#0e0c07] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Abrir em nova aba</span>
                </a>
              </div>
            </div>

            {/* Enhanced Searchable Digital PDF */}
            <div className="flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 dark:border-[#2a210d] dark:bg-[#080808]">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7a540e] dark:text-[#e6c66a]">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Edição Digital Aprimorada (Pesquisável)</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5a5143] dark:text-[#b7ae96]">
                  Gera um PDF tipografado em alta legibilidade com capa editorial, sumário,
                  introdução integral e todas as {dataset.book.totalItems} questões com texto
                  pesquisável e rodapés numerados.
                </p>
              </div>

              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  data-testid="bible-qa-generate-enhanced-pdf"
                  disabled={generating}
                  onClick={handleGenerateEnhanced}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#9a6f18] bg-[#9a6f18]/10 px-4 py-2 text-xs font-semibold text-[#7a540e] transition-colors hover:bg-[#9a6f18] hover:text-white disabled:opacity-60 dark:border-[#d9b24c] dark:bg-[#d9b24c]/15 dark:text-[#f5dc8e] dark:hover:bg-[#d9b24c] dark:hover:text-black"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span className="tabular-nums">Gerando PDF ({progress}%)...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Gerar e Baixar PDF Digital</span>
                    </>
                  )}
                </button>

                {generating && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e5dac2] dark:bg-[#231b0b]">
                    <div
                      className="h-full rounded-full bg-[#9a6f18] transition-all duration-200 dark:bg-[#d9b24c]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}

                {generatedFileName && (
                  <p
                    data-testid="bible-qa-enhanced-pdf-success"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>PDF gerado e baixado ({generatedFileName}).</span>
                  </p>
                )}

                {genError && (
                  <p className="text-xs font-medium text-rose-700 dark:text-rose-400" role="alert">
                    {genError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Embedded Original PDF Viewer */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-[#dfd2b5] bg-[#f4efe4] dark:border-[#2a210d] dark:bg-[#050505]">
            <div className="flex items-center justify-between border-b border-[#dfd2b5] px-4 py-2.5 text-xs dark:border-[#2a210d]">
              <span className="font-semibold text-[#5a4419] dark:text-[#e6c66a]">
                Leitor do PDF Original Incorporado
              </span>
              <span className="tabular-nums text-[#6f6452] dark:text-[#a69d88]">
                {dataset.book.totalPages} páginas
              </span>
            </div>
            <iframe
              src={dataset.book.originalPdfPath}
              title="Visualizador do PDF original 1001 Perguntas e Respostas da Bíblia"
              data-testid="bible-qa-pdf-iframe"
              className="h-[440px] w-full bg-white sm:h-[520px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
