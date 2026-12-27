import { useEffect } from 'react';
import { AlertTriangle, Check, Edit3, X } from 'lucide-react';

export interface DuplicateGuardItem {
  badge: string;
  text: string;
  detail?: string;
}

interface DuplicateGuardModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  items: DuplicateGuardItem[];
  changeLabel?: string;
  keepLabel?: string;
  onChooseChange: () => void;
  onChooseKeep: () => void;
}

export function DuplicateGuardModal({
  isOpen,
  title,
  description,
  items,
  changeLabel = 'Alterar',
  keepLabel = 'Manter assim',
  onChooseChange,
  onChooseKeep,
}: DuplicateGuardModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onChooseChange();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onChooseChange]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="duplicate-guard-title"
      data-testid="duplicate-guard-modal"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-amber-500/50 bg-white p-5 shadow-2xl sm:p-6 dark:border-[#d9b24c]/55 dark:bg-[#0c0a06]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-50 text-amber-700 dark:border-[#d9b24c]/40 dark:bg-[#1f1708] dark:text-[#f5dc8e]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-[#d9b24c]">
                Atenção · Conteúdo repetido
              </p>
              <h3
                id="duplicate-guard-title"
                className="font-serif-display mt-0.5 text-xl font-bold leading-snug text-[#1e1b14] dark:text-[#f5dc8e]"
              >
                {title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onChooseChange}
            aria-label="Fechar aviso e alterar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#6b6050] transition-colors hover:border-[#dfd2b5] hover:bg-[#faf7f0] hover:text-[#1e1b14] dark:text-[#a89e8a] dark:hover:border-[#3e3115] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#4a4134] dark:text-[#d8cfb9]">
          {description}
        </p>

        {items.length > 0 && (
          <ul
            data-testid="duplicate-guard-list"
            className="mt-3.5 max-h-56 space-y-2 overflow-y-auto rounded-xl border border-amber-500/30 bg-amber-50/50 p-3 dark:border-[#4a3a14] dark:bg-[#141008]"
          >
            {items.map((item, idx) => (
              <li
                key={`${item.badge}-${item.text}-${idx}`}
                className="rounded-lg border border-amber-500/20 bg-white/90 px-3 py-2 text-xs dark:border-[#332912] dark:bg-black/75"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-amber-800 dark:text-[#d9b24c]">
                    {item.badge}
                  </span>
                  <span className="text-[#9a8e7a] dark:text-[#6f6552]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                    {item.text}
                  </span>
                </div>
                {item.detail && (
                  <p className="mt-1 text-[11px] text-[#6b6050] dark:text-[#b5ac96]">
                    {item.detail}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onChooseKeep}
            data-testid="duplicate-guard-keep-btn"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#d6c39a] bg-white px-4 py-2 text-sm font-semibold text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1e1b14] sm:w-auto dark:border-[#4a3a14] dark:bg-black dark:text-[#d8cfb9] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{keepLabel}</span>
          </button>

          <button
            type="button"
            onClick={onChooseChange}
            data-testid="duplicate-guard-change-btn"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#9a6f18] px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#7a540e] sm:w-auto dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
          >
            <Edit3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{changeLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
