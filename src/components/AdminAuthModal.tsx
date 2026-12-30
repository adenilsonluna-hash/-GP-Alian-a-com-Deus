import { FormEvent, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import { AdminSecurityConfig } from '../types/calendar';
import {
  AdminAuthStatusResponse,
  fetchAdminAuthStatus,
  setupAdminPassword,
  verifyAdminPassword,
} from '../utils/adminAuth';

interface AdminAuthModalProps {
  isOpen: boolean;
  adminSecurity: AdminSecurityConfig;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AdminAuthModal({
  isOpen,
  onClose,
  onAuthenticated,
}: AdminAuthModalProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatusResponse | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPin('');
    setConfirmPin('');
    setError('');

    let cancelled = false;
    setLoadingStatus(true);
    void fetchAdminAuthStatus()
      .then((status) => {
        if (!cancelled) setAuthStatus(status);
      })
      .catch(() => {
        if (!cancelled) setAuthStatus({ configured: true, source: 'server_hash' });
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false);
      });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isFirstRunSetup = authStatus !== null && !authStatus.configured;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = pin.trim();
    if (!cleaned) {
      setError('Digite a senha de administrador.');
      return;
    }

    if (isFirstRunSetup) {
      if (cleaned.length < 6) {
        setError('A senha inicial de administrador deve ter pelo menos 6 caracteres.');
        return;
      }
      if (cleaned !== confirmPin.trim()) {
        setError('As senhas digitadas não conferem.');
        return;
      }
      setChecking(true);
      setError('');
      try {
        const res = await setupAdminPassword(cleaned);
        if (res.ok) {
          onAuthenticated();
          onClose();
        } else {
          setError(res.error || 'Não foi possível configurar a senha de administrador.');
        }
      } finally {
        setChecking(false);
      }
      return;
    }

    setChecking(true);
    setError('');
    try {
      const res = await verifyAdminPassword(cleaned);
      if (res.ok) {
        onAuthenticated();
        onClose();
      } else {
        setError(res.error || 'Senha incorreta. Tente novamente.');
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
                {isFirstRunSetup ? 'Configurar Senha Admin' : 'Acesso de Administrador'}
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
          {isFirstRunSetup
            ? 'Primeiro acesso: defina uma senha segura de administrador (mínimo de 6 caracteres). Ela será armazenada com criptografia exclusivamente no servidor.'
            : 'Configurações, cadastro de membros, edição do calendário e controle de presença com pontuação ficam protegidos apenas para a liderança do grupo.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-pin-input"
              className="mb-1.5 block text-xs font-medium text-[#f5efe0]"
            >
              {isFirstRunSetup ? 'Nova senha de administrador' : 'Senha de administrador'}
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
                autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError('');
                }}
                placeholder={
                  isFirstRunSetup
                    ? 'Defina a senha inicial (mín. 6 caracteres)'
                    : 'Digite a senha de administrador'
                }
                className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black py-2 pl-10 pr-3.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
          </div>

          {isFirstRunSetup && (
            <div>
              <label
                htmlFor="admin-pin-confirm"
                className="mb-1.5 block text-xs font-medium text-[#f5efe0]"
              >
                Confirmar senha de administrador
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#c8bfa8]"
                  aria-hidden="true"
                />
                <input
                  id="admin-pin-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Repita a senha inicial"
                  className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black py-2 pl-10 pr-3.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-[#ffc069]">
              {error}
            </p>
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
              disabled={checking || loadingStatus}
              className="min-h-[40px] rounded-lg bg-[#d9b24c] px-5 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c] disabled:opacity-60"
            >
              {loadingStatus
                ? 'Carregando...'
                : checking
                  ? 'Verificando...'
                  : isFirstRunSetup
                    ? 'Salvar e entrar'
                    : 'Entrar como admin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
