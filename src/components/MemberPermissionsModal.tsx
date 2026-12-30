import { FormEvent, useEffect, useState } from 'react';
import { Loader2, Phone, ShieldCheck, X } from 'lucide-react';
import type { VerifiedUserProfile } from '../types/userAccess';
import {
  sanitizePhoneLoginInput,
  validateMemberLoginPhone,
} from '../utils/memberPhoneLogin';
import { loginWithMemberPhone } from '../utils/userAccessClient';

interface MemberPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: (user: VerifiedUserProfile) => void;
}

export function MemberPermissionsModal({
  isOpen,
  onClose,
  onVerified,
}: MemberPermissionsModalProps) {
  const [phoneInput, setPhoneInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setPhoneInput('');
    setError('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateMemberLoginPhone(phoneInput);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await loginWithMemberPhone(check.digits);
      if (!res.ok || !res.user) {
        setError(
          res.error ||
            'Telefone não encontrado no cadastro de membros. Peça ao administrador para cadastrar seu número.'
        );
        return;
      }
      onVerified(res.user);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-perms-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#dfd2b5] bg-white p-6 text-[#1c1812] shadow-2xl dark:border-[#8f6f22] dark:bg-black dark:text-[#f5efe0]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d6c6a2] bg-[#faf7f0] text-[#9a6f18] dark:border-[#8f6f22] dark:bg-black dark:text-[#d9b24c]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="member-perms-modal-title"
                className="font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]"
              >
                Acessar minhas permissões
              </h2>
              <p className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Opcional · para membros com abas extras liberadas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar identificação de membro"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#6b5f4d] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#4a3a14] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
          Informe o telefone com DDD cadastrado pelo administrador em Membros para ativar as abas
          que foram liberadas para você.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div>
            <label
              htmlFor="member-perms-phone-input"
              className="mb-1.5 block text-xs font-medium text-[#3d3528] dark:text-[#e5d9bd]"
            >
              Telefone cadastrado (com DDD)
            </label>
            <div className="relative">
              <Phone
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a7d68] dark:text-[#a69d88]"
                aria-hidden="true"
              />
              <input
                id="member-perms-phone-input"
                type="tel"
                inputMode="numeric"
                autoFocus
                maxLength={11}
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(sanitizePhoneLoginInput(e.target.value));
                  if (error) setError('');
                }}
                placeholder="00999990000"
                className="min-h-[46px] w-full rounded-xl border border-[#d6c6a2] bg-[#faf7f0] py-2.5 pl-10 pr-14 font-mono text-base tracking-wider tabular-nums text-[#1c1812] placeholder-[#8a7d68]/80 focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5efe0] dark:placeholder-[#7c7361] dark:focus:border-[#d9b24c]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs tabular-nums text-[#8a7d68]"
              >
                {phoneInput.length}/11
              </span>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-[#dfd2b5] px-4 py-2 text-xs font-medium text-[#5a5143] hover:text-[#1c1812] dark:border-[#4a3a14] dark:text-[#c8bfa8] dark:hover:text-[#f5efe0]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || phoneInput.length < 10}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#9a6f18] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] disabled:opacity-55 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Validando...</span>
                </>
              ) : (
                <span>Ativar permissões</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
