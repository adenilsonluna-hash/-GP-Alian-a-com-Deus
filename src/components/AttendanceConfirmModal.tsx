import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Lock, ShieldAlert, ShieldCheck, Unlock, X } from 'lucide-react';

export type AttendanceConfirmTone = 'gold' | 'amber' | 'danger' | 'emerald';

export interface AttendanceConfirmSummaryItem {
  label: string;
  value: string | number;
  accent?: 'emerald' | 'amber' | 'gold' | 'neutral';
}

export interface AttendanceStatusTransition {
  coupleName: string;
  fromLabel: string;
  toLabel: string;
}

export interface AttendanceConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  tone?: AttendanceConfirmTone;
  icon?: 'lock' | 'unlock' | 'shield' | 'warning';
  statusTransition?: AttendanceStatusTransition;
  summaryItems?: AttendanceConfirmSummaryItem[];
  warningNote?: string;
  requireCheckboxLabel?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AttendanceConfirmModal({
  open,
  title,
  description,
  tone = 'amber',
  icon = 'shield',
  statusTransition,
  summaryItems,
  warningNote,
  requireCheckboxLabel,
  confirmLabel,
  cancelLabel = 'Manter como está',
  onConfirm,
  onCancel,
}: AttendanceConfirmModalProps) {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (open) {
      setChecked(false);
    }
  }, [open, title, requireCheckboxLabel]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const canConfirm = !requireCheckboxLabel || checked;

  const toneBorder =
    tone === 'danger'
      ? 'border-[#b84a14]/70'
      : tone === 'emerald'
        ? 'border-[#1e7f46]/80'
        : tone === 'gold'
          ? 'border-[#d9b24c]/80'
          : 'border-[#c88a1e]/80';

  const toneIconBg =
    tone === 'danger'
      ? 'border-[#b84a14]/60 bg-[#2a1106] text-[#ffc069]'
      : tone === 'emerald'
        ? 'border-[#1e7f46]/70 bg-[#081a0f] text-[#72e0a1]'
        : tone === 'gold'
          ? 'border-[#d9b24c]/60 bg-[#1a1406] text-[#f5dc8e]'
          : 'border-[#c88a1e]/60 bg-[#1e1404] text-[#ffc069]';

  const toneConfirmBtn =
    tone === 'danger'
      ? 'bg-[#b84a14] text-white hover:bg-[#d1591d]'
      : tone === 'emerald'
        ? 'bg-[#1e7f46] text-white hover:bg-[#259b56]'
        : 'bg-[#d9b24c] text-black hover:bg-[#f2d98c]';

  const IconComponent =
    icon === 'lock'
      ? Lock
      : icon === 'unlock'
        ? Unlock
        : icon === 'warning'
          ? AlertTriangle
          : tone === 'emerald'
            ? ShieldCheck
            : ShieldAlert;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="attendance-confirm-title"
        aria-describedby="attendance-confirm-desc"
        data-testid="attendance-confirm-dialog"
        className={`w-full max-w-md rounded-[16px] border ${toneBorder} bg-[#090909] p-5 text-[#f5efe0] shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${toneIconBg}`}
              aria-hidden="true"
            >
              <IconComponent className="h-5 w-5" />
            </span>
            <div>
              <h3
                id="attendance-confirm-title"
                className="font-serif-display text-xl font-bold leading-snug text-[#f5dc8e]"
              >
                {title}
              </h3>
              <p id="attendance-confirm-desc" className="mt-1 text-xs leading-relaxed text-[#cfc6b0]">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar confirmação"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2f2510] text-[#a69d88] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {statusTransition && (
          <div className="mt-4 rounded-xl border border-[#3a2d10] bg-black p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a69d88]">
              Casal selecionado
            </p>
            <p className="font-serif-display mt-0.5 text-lg font-bold text-[#f5dc8e]">
              {statusTransition.coupleName}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md border border-[#3a2d10] bg-[#12100a] px-2.5 py-1 font-medium text-[#cfc6b0]">
                Atual: <strong className="text-[#f5efe0]">{statusTransition.fromLabel}</strong>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
              <span className="rounded-md border border-[#d9b24c]/50 bg-[#1a1406] px-2.5 py-1 font-semibold text-[#f5dc8e]">
                Novo: {statusTransition.toLabel}
              </span>
            </div>
          </div>
        )}

        {summaryItems && summaryItems.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {summaryItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[#2f2510] bg-black px-3 py-2.5 text-center"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#a69d88]">
                  {item.label}
                </p>
                <p
                  className={`mt-0.5 text-lg font-bold tabular-nums ${
                    item.accent === 'emerald'
                      ? 'text-[#72e0a1]'
                      : item.accent === 'amber'
                        ? 'text-[#ffc069]'
                        : item.accent === 'gold'
                          ? 'text-[#f5dc8e]'
                          : 'text-[#f5efe0]'
                  }`}
                >
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {warningNote && (
          <div
            role="note"
            className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#8f6f22]/50 bg-[#181205] px-3 py-2.5 text-xs text-[#f5dc8e]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ffc069]" aria-hidden="true" />
            <span className="leading-relaxed">{warningNote}</span>
          </div>
        )}

        {requireCheckboxLabel && (
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#3a2d10] bg-black px-3 py-2.5 text-xs text-[#f5efe0] transition-colors hover:border-[#d9b24c]/70">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              data-testid="attendance-confirm-checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#d9b24c]"
            />
            <span className="leading-snug">{requireCheckboxLabel}</span>
          </label>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            data-testid="attendance-confirm-cancel"
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#3a2d10] bg-black px-4 text-xs font-semibold text-[#cfc6b0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={onConfirm}
            data-testid="attendance-confirm-accept"
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${toneConfirmBtn}`}
          >
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
