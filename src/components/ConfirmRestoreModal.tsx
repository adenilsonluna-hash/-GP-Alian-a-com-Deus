import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, Check, Edit3, X } from 'lucide-react';

export interface ConfirmRestoreModalProps {
  open: boolean;
  title: string;
  description: string;
  warningText?: string;
  eyebrow?: string;
  variant?: 'edit' | 'warning';
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmRestoreModal: React.FC<ConfirmRestoreModalProps> = ({
  open,
  title,
  description,
  warningText,
  eyebrow = 'Confirmação de Edição',
  variant = 'edit',
  confirmLabel = 'Confirmar edição',
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    cancelButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        data-testid="confirm-restore-modal"
        data-confirm-variant={variant}
        className="gp-card w-full max-w-md rounded-2xl border border-[#8f6f22] bg-black p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                variant === 'warning'
                  ? 'border-[#ff9a1f]/40 bg-[#ff9a1f]/10 text-[#ffc069]'
                  : 'border-[#d9b24c]/50 bg-[#d9b24c]/12 text-[#f5dc8e]'
              }`}
            >
              {variant === 'warning' ? (
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Edit3 className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#d9b24c]">
                {eyebrow}
              </p>
              <h2
                id={titleId}
                className="font-serif-display mt-0.5 text-2xl font-bold leading-snug text-[#f5dc8e]"
              >
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar confirmação"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#3e3115] text-[#c8bfa8] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p id={descriptionId} className="mt-4 text-sm leading-relaxed text-[#f5efe0]">
          {description}
        </p>

        {warningText && (
          <div className="mt-3 rounded-xl border border-[#6e5520]/70 bg-black/80 px-3.5 py-2.5 text-xs leading-relaxed text-[#ffc069]">
            {warningText}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#4a3a14] bg-black px-4 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

