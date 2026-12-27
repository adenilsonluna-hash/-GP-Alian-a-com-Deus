import { AlertTriangle, X } from 'lucide-react';

export interface AlbumConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'gold';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AlbumConfirmModal({
  open,
  title,
  description,
  details = [],
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: AlbumConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="album-confirm-title"
      data-testid="album-confirm-modal"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#e3d7be] bg-white p-5 shadow-2xl dark:border-[#4a3a14] dark:bg-[#0d0c08]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                tone === 'danger'
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-[#f5ebd1] text-[#8f6714] dark:bg-[#231b0b] dark:text-[#f5dc8e]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="album-confirm-title"
                className="text-base font-semibold text-[#1e1b14] dark:text-[#f5efe0]"
              >
                {title}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Fechar confirmação"
            className="rounded-lg p-1.5 text-[#6f6452] hover:bg-[#f2ead9] dark:text-[#a69d88] dark:hover:bg-[#1e180c]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {details.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-xl border border-[#ece3cf] bg-[#faf7f0] p-3 text-xs text-[#4b4235] dark:border-[#2c2310] dark:bg-[#14110a] dark:text-[#d8cfb9]">
            {details.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[40px] rounded-lg border border-[#dfd2b6] bg-white px-4 py-2 text-sm font-medium text-[#4b4235] hover:bg-[#f7f2e7] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6] dark:hover:bg-[#1e180c]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            data-testid="album-confirm-accept"
            className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
              tone === 'danger'
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-[#9a6f18] text-white hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]'
            }`}
          >
            {busy ? 'Processando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
