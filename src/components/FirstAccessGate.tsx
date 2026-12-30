import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, Loader2, Lock, Moon, Sun } from 'lucide-react';
import {
  AdminAuthStatusResponse,
  fetchAdminAuthStatus,
  setupAdminPassword,
  verifyAdminPassword,
} from '../utils/adminAuth';
import { sanitizeImageSrc } from '../utils/safeUrl';
import type { AppThemeMode } from '../utils/theme';

interface FirstAccessGateProps {
  groupName: string;
  calendarTitle: string;
  logoUrl: string;
  theme: AppThemeMode;
  hideAdminAccess?: boolean;
  onToggleTheme: () => void;
  onEnterFreeAccess: () => void;
  onAdminAuthenticated: () => void;
}

export function FirstAccessGate({
  groupName,
  calendarTitle,
  logoUrl,
  theme,
  hideAdminAccess = false,
  onToggleTheme,
  onEnterFreeAccess,
  onAdminAuthenticated,
}: FirstAccessGateProps) {
  const [adminMode, setAdminMode] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatusResponse | null>(null);

  useEffect(() => {
    if (!adminMode) return;
    setPassword('');
    setConfirmPassword('');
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

    return () => {
      cancelled = true;
    };
  }, [adminMode]);

  const isFirstRunSetup = authStatus !== null && !authStatus.configured;

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = password.trim();
    if (!cleaned) {
      setError('Digite a senha.');
      return;
    }

    if (isFirstRunSetup) {
      if (cleaned.length < 6) {
        setError('A senha deve ter pelo menos 6 caracteres.');
        return;
      }
      if (cleaned !== confirmPassword.trim()) {
        setError('As senhas não conferem.');
        return;
      }
      setSubmitting(true);
      setError('');
      try {
        const res = await setupAdminPassword(cleaned);
        if (res.ok) {
          onAdminAuthenticated();
        } else {
          setError(res.error || 'Não foi possível salvar a senha.');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await verifyAdminPassword(cleaned);
      if (res.ok) {
        onAdminAuthenticated();
      } else {
        setError(res.error || 'Senha incorreta.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="simple-entry-gate"
      className="app-bg-gradient flex min-h-screen flex-col text-[#1c1812] dark:text-[#f5efe0]"
    >
      {/* Minimal top theme button */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-end px-5 py-5 sm:px-8">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#d6c6a2] bg-white px-3.5 py-2 text-xs font-medium text-[#3d3528] transition-colors hover:border-[#b98c2b] dark:border-[#3e3115] dark:bg-[#090909] dark:text-[#e5d9bd] dark:hover:border-[#d9b24c]"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4 text-[#9a6f18]" aria-hidden="true" />
          )}
          <span>{theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}</span>
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 pb-16 pt-2 sm:px-8">
        <section
          aria-label="Acesso ao sistema"
          className="w-full rounded-2xl border border-[#dfd2b5] bg-white px-6 py-10 text-center sm:px-10 sm:py-12 dark:border-[#3e3115] dark:bg-[#080808]"
        >
          {/* Logo & Group Title */}
          <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-[#b98c2b]/70 bg-black sm:h-24 sm:w-24 dark:border-[#d9b24c]/65">
            <img
              src={sanitizeImageSrc(logoUrl, '/logo-gp.jpg')}
              alt={`Logo ${groupName}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <h1 className="font-serif-display mt-5 text-balance text-3xl font-bold leading-tight text-[#7a540e] sm:text-4xl dark:text-[#f5dc8e]">
            {groupName}
          </h1>
          <p className="mt-1.5 text-sm text-[#6b5f4d] dark:text-[#a69d88]">{calendarTitle}</p>

          {!adminMode ? (
            <div className="mt-9 flex flex-col items-center gap-4">
              {/* Primary Large Button: Entrar no sistema */}
              <button
                type="button"
                data-testid="enter-system-btn"
                onClick={onEnterFreeAccess}
                className="flex min-h-[64px] w-full items-center justify-center gap-3 whitespace-nowrap rounded-2xl bg-[#9a6f18] px-6 py-4 text-xl font-bold tracking-tight text-white transition-colors hover:bg-[#7a540e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b24c] sm:text-2xl dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
              >
                <span>Entrar no sistema</span>
                <ArrowRight className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" aria-hidden="true" />
              </button>

              {/* Subtle Small Action Below: Entrar com admin */}
              {!hideAdminAccess && (
                <button
                  type="button"
                  data-testid="enter-admin-btn"
                  onClick={() => setAdminMode(true)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-[#6b5f4d] underline-offset-4 transition-colors hover:text-[#7a540e] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b24c] dark:text-[#a69d88] dark:hover:text-[#f5dc8e]"
                >
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Entrar com admin</span>
                </button>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleAdminSubmit}
              data-testid="entry-admin-password-form"
              className="mt-8 space-y-4 text-left"
              noValidate
            >
              <div className="text-center">
                <h2 className="font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  {isFirstRunSetup ? 'Definir senha de admin' : 'Entrar com admin'}
                </h2>
              </div>

              <div>
                <label
                  htmlFor="entry-admin-password"
                  className="mb-1.5 block text-xs font-medium text-[#3d3528] dark:text-[#e5d9bd]"
                >
                  {isFirstRunSetup ? 'Nova senha (mínimo 6 caracteres)' : 'Senha'}
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a7d68] dark:text-[#a69d88]"
                    aria-hidden="true"
                  />
                  <input
                    id="entry-admin-password"
                    type="password"
                    autoFocus
                    autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Digite a senha"
                    className="min-h-[48px] w-full rounded-xl border border-[#d6c6a2] bg-[#faf7f0] py-2.5 pl-10 pr-4 text-sm text-[#1c1812] placeholder-[#8a7d68] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5efe0] dark:placeholder-[#7c7361] dark:focus:border-[#d9b24c]"
                  />
                </div>
              </div>

              {isFirstRunSetup && (
                <div>
                  <label
                    htmlFor="entry-admin-password-confirm"
                    className="mb-1.5 block text-xs font-medium text-[#3d3528] dark:text-[#e5d9bd]"
                  >
                    Confirmar senha
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a7d68] dark:text-[#a69d88]"
                      aria-hidden="true"
                    />
                    <input
                      id="entry-admin-password-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Repita a senha"
                      className="min-h-[48px] w-full rounded-xl border border-[#d6c6a2] bg-[#faf7f0] py-2.5 pl-10 pr-4 text-sm text-[#1c1812] placeholder-[#8a7d68] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5efe0] dark:placeholder-[#7c7361] dark:focus:border-[#d9b24c]"
                    />
                  </div>
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || loadingStatus}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#9a6f18] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#7a540e] disabled:opacity-55 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
              >
                {submitting || loadingStatus ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{loadingStatus ? 'Carregando...' : 'Verificando...'}</span>
                  </>
                ) : (
                  <span>{isFirstRunSetup ? 'Salvar e entrar' : 'Entrar'}</span>
                )}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setAdminMode(false);
                    setError('');
                  }}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 text-xs font-medium text-[#6b5f4d] hover:text-[#7a540e] hover:underline dark:text-[#a69d88] dark:hover:text-[#f5dc8e]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Voltar</span>
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
