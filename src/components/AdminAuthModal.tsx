import { FormEvent, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import { AdminSecurityConfig } from '../types/calendar';
import { DEFAULT_ADMIN_PIN, verifyAdminPin } from '../utils/adminAuth';

interface AdminAuthModalProps {
  isOpen: boolean;
  adminSecurity: AdminSecurityConfig;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AdminAuthModal({
  isOpen,
  adminSecurity,
  onClose,
  onAuthenticated,
}: AdminAuthModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPin('');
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
    if (!pin.trim()) {
      setError('Digite a senha de administrador.');
      return;
    }
    setChecking(true);
    setError('');
    try {
      const ok = await verifyAdminPin(pin, adminSecurity);
      if (ok) {
        onAuthenticated();
        onClose();
      } else {
        setError('Senha incorreta. Tente novamente.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-auth-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[16px] border border-[#8f6f22] bg-black p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#8f6f22] bg-black text-[#d9b24c]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#d9b24c]">
                Área Restrita
              </p>
              <h2
                id="admin-auth-title"
                className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
              >
                Acesso de Administrador
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar login de administrador"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#c8bfa8]">
          Configurações, cadastro de membros, edição do calendário e controle de presença com
          pontuação ficam protegidos apenas para a liderança do grupo.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-pin-input"
              className="mb-1.5 block text-xs font-medium text-[#f5efe0]"
            >
              Senha / PIN de administrador
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#c8bfa8]"
                aria-hidden="true"
              />
              <input
                id="admin-pin-input"
                type="password"
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Digite a senha de administrador"
                className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black py-2 pl-10 pr-3.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
            {error && (
              <p role="alert" className="mt-1.5 text-xs text-[#ffc069]">
                {error}
              </p>
            )}
          </div>

          {adminSecurity.isDefaultPin && (
            <div className="rounded-lg border border-[#4a3a14] bg-black/60 px-3.5 py-2.5 text-xs text-[#c8bfa8]">
              Primeiro acesso: a senha inicial padrão é{' '}
              <strong className="font-semibold text-[#f5dc8e] tabular-nums">
                {DEFAULT_ADMIN_PIN}
              </strong>
              . Você pode alterá-la em <strong>Configurações → Segurança</strong>.
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-[#4a3a14] px-4 py-2 text-xs font-medium text-[#c8bfa8] hover:text-[#f5efe0]"
            >
              Continuar como visitante
            </button>
            <button
              type="submit"
              disabled={checking}
              className="min-h-[40px] rounded-lg bg-[#d9b24c] px-5 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c] disabled:opacity-60"
            >
              {checking ? 'Verificando...' : 'Entrar como admin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
