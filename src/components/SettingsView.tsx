import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Copy,
  Download,
  ImagePlus,
  KeyRound,
  Link2,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { AdminSecurityConfig, AppSettings, GroupCouple, MemberAccessConfig } from '../types/calendar';
import {
  AdminAuthStatusResponse,
  changeAdminPassword,
  fetchAdminAuthStatus,
} from '../utils/adminAuth';
import { sanitizeImageSrc } from '../utils/safeUrl';
import { clampCalendarYear } from '../utils/calendarYearMath';
import {
  countAnnualStudiesForSchedule,
  getStudyCadenceBadgeLabel,
} from '../utils/studyScheduleMath';
import { ConfirmRestoreModal } from './ConfirmRestoreModal';
import { MemberAccessPermissionsPanel } from './MemberAccessPermissionsPanel';
import { TabDashboardSummary } from './TabDashboardSummary';

interface PendingConfirmAction {
  title: string;
  description: string;
  warningText?: string;
  eyebrow?: string;
  variant?: 'edit' | 'warning';
  confirmLabel: string;
  onConfirm: () => void;
}

interface SettingsViewProps {
  settings: AppSettings;
  adminSecurity: AdminSecurityConfig;
  couples?: GroupCouple[];
  isRealAdmin?: boolean;
  shareUrl: string;
  onUpdateSettings: (next: AppSettings) => void;
  onChangeCalendarYear: (nextYear: number) => void;
  onUpdateAdminSecurity: (next: AdminSecurityConfig) => void;
  onCopyShareLink: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
  onOpenGuidePlanner?: () => void;
  onOpenMembers?: () => void;
}

function resizeImageToDataUrl(file: File, maxDim = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Imagem vazia'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(src);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        } catch {
          resolve(src);
        }
      };
      img.onerror = () => reject(new Error('Formato de imagem inválido'));
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function SettingsView({
  settings,
  adminSecurity,
  couples = [],
  isRealAdmin = true,
  shareUrl,
  onUpdateSettings,
  onUpdateAdminSecurity,
  onCopyShareLink,
  onExportBackup,
  onImportBackup,
  onOpenGuidePlanner,
  onOpenMembers,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [pendingAction, setPendingAction] = useState<PendingConfirmAction | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const activeYear = clampCalendarYear(settings.calendarYear ?? 2027);
  const activeStudyCadence = settings.studyCadence ?? 'biweekly';
  const activeStudyWeekday = settings.studyWeekday ?? 5;
  const activeAnnualStudiesCount = countAnnualStudiesForSchedule(
    activeYear,
    activeStudyCadence,
    activeStudyWeekday
  );

  // Share link & admin security controls
  const [copiedLink, setCopiedLink] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminError, setAdminError] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinStatus, setPinStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [adminAuthSource, setAdminAuthSource] = useState<AdminAuthStatusResponse['source']>('server_hash');

  useEffect(() => {
    let cancelled = false;
    void fetchAdminAuthStatus()
      .then((status) => {
        if (!cancelled) setAdminAuthSource(status.source);
      })
      .catch(() => {
        // Keep default status
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const handleCopyLinkClick = () => {
    onCopyShareLink();
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2400);
  };

  const handleAddAdmin = (e: FormEvent) => {
    e.preventDefault();
    const name = newAdminName.trim();
    const email = newAdminEmail.trim().toLowerCase();
    if (!name) {
      setAdminError('Informe o nome do administrador.');
      return;
    }
    if (!email || !email.includes('@')) {
      setAdminError('Informe um e-mail válido.');
      return;
    }
    if (adminSecurity.admins.some((a) => a.email.toLowerCase() === email)) {
      setAdminError('Este e-mail já está na lista de administradores.');
      return;
    }
    onUpdateAdminSecurity({
      ...adminSecurity,
      admins: [
        ...adminSecurity.admins,
        {
          id: `adm-${Date.now()}`,
          name,
          email,
          role: 'administrador',
        },
      ],
    });
    setNewAdminName('');
    setNewAdminEmail('');
    setAdminError('');
  };

  const handleRemoveAdmin = (id: string) => {
    const target = adminSecurity.admins.find((a) => a.id === id);
    if (!target || target.role === 'principal' || adminSecurity.admins.length <= 1) return;
    setPendingAction({
      eyebrow: 'Confirmação de Edição',
      variant: 'warning',
      title: `Remover administrador ${target.name}?`,
      description: `O acesso administrativo de ${target.email} será revogado imediatamente.`,
      confirmLabel: 'Confirmar remoção',
      onConfirm: () => {
        onUpdateAdminSecurity({
          ...adminSecurity,
          admins: adminSecurity.admins.filter((a) => a.id !== id),
        });
      },
    });
  };

  const handleUpdatePin = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedCurrent = currentPin.trim();
    const cleaned = newPin.trim();
    if (!cleanedCurrent) {
      setPinStatus({ type: 'err', text: 'Informe a senha atual de administrador.' });
      return;
    }
    if (cleaned.length < 6) {
      setPinStatus({ type: 'err', text: 'A nova senha deve ter pelo menos 6 caracteres.' });
      return;
    }
    if (cleaned !== confirmPin.trim()) {
      setPinStatus({ type: 'err', text: 'As senhas digitadas não conferem.' });
      return;
    }
    setPendingAction({
      eyebrow: 'Confirmação de Segurança',
      variant: 'edit',
      title: 'Confirmar alteração da senha administrativa?',
      description:
        'A nova senha passará a ser validada no servidor para desbloquear o Painel do Guia, Membros e Configurações.',
      confirmLabel: 'Confirmar nova senha',
      onConfirm: () => {
        void changeAdminPassword({
          currentPassword: cleanedCurrent,
          newPassword: cleaned,
        }).then((res) => {
          if (res.ok) {
            setCurrentPin('');
            setNewPin('');
            setConfirmPin('');
            setPinStatus({
              type: 'ok',
              text: 'Senha de administrador atualizada com segurança no servidor.',
            });
          } else {
            setPinStatus({
              type: 'err',
              text: res.error || 'Não foi possível atualizar a senha de administrador.',
            });
          }
        });
      },
    });
  };

  const handleLogoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('Selecione um arquivo de imagem (JPG, PNG ou WebP).');
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setPendingAction({
        eyebrow: 'Confirmação de Edição',
        variant: 'edit',
        title: 'Confirmar atualização da logo?',
        description: `A imagem "${file.name}" passará a ser exibida no cabeçalho do sistema e nos documentos em PDF.`,
        confirmLabel: 'Aplicar nova logo',
        onConfirm: () => {
          const next = { ...draft, logoUrl: dataUrl };
          setDraft(next);
          onUpdateSettings(next);
        },
      });
    } catch {
      setUploadError('Não foi possível processar esta imagem. Tente outro arquivo.');
    }
  };

  const handleImportBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setPendingAction({
        eyebrow: 'Confirmação de Importação',
        variant: 'warning',
        title: 'Confirmar importação deste backup?',
        description: `O arquivo "${file.name}" será aplicado ao sistema, atualizando configurações, calendário, membros, frequência e Leitura 365 dias.`,
        warningText:
          'Os dados atualmente salvos neste navegador serão substituídos pelo conteúdo do arquivo selecionado.',
        confirmLabel: 'Confirmar importação',
        onConfirm: () => {
          const ok = onImportBackup(text);
          if (ok) {
            setBackupMessage({ type: 'ok', text: 'Backup importado com sucesso.' });
          } else {
            setBackupMessage({
              type: 'err',
              text: 'Arquivo de backup inválido. Use um .json exportado por este aplicativo.',
            });
          }
        },
      });
    } catch {
      setBackupMessage({ type: 'err', text: 'Erro ao ler o arquivo selecionado.' });
    }
  };

  const readingStartLabel = draft.readingStartDate
    ? draft.readingStartDate.split('-').reverse().join('/')
    : '01/01/2027';

  return (
    <section
      aria-label="Configurações do aplicativo"
      className="mx-auto max-w-[1200px] space-y-5 px-4 pb-16 pt-2 sm:px-6"
    >
      {/* Top Dashboard Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo das configurações do grupo"
        testId="settings-dashboard-summary"
        items={[
          {
            id: 'set-year',
            label: 'Ano do calendário',
            value: activeYear,
            subtext: settings.groupName,
            tone: 'gold',
          },
          {
            id: 'set-admins',
            label: 'Administradores',
            value: adminSecurity.admins.length,
            subtext: 'Com acesso protegido por PIN',
            tone: 'emerald',
          },
          {
            id: 'set-study-cadence',
            label: 'Ritmo (Painel do Guia)',
            value: getStudyCadenceBadgeLabel(activeStudyCadence, activeStudyWeekday),
            subtext: `${activeAnnualStudiesCount} estudos em ${activeYear}`,
            tone: 'amber',
          },
          {
            id: 'set-reading-start',
            label: 'Início Leitura 365 dias',
            value: readingStartLabel,
            subtext: `Horário padrão: ${draft.defaultStudyTime}`,
            tone: 'neutral',
          },
        ]}
      />

      {/* Centralização no Painel do Guia */}
      <div
        data-testid="settings-guide-planner-redirect"
        className="gp-card flex flex-col justify-between gap-4 rounded-2xl border border-[#8f6f22]/75 p-5 sm:flex-row sm:items-center sm:p-6"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-[#d9b24c]">
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Gestão Centralizada no Painel do Guia</span>
          </div>
          <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#f5dc8e]">
            Calendário, Estudos, Frequência, Roleta e Projetos
          </h2>
          <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[#c8bfa8]">
            Para evitar duplicidade, todas as configurações de gestão — <strong>Ano do Calendário</strong>,{' '}
            <strong>Título e Descrição</strong>, <strong>Ritmo e Temas Mensais</strong>,{' '}
            <strong>Categorias/Legenda</strong>, <strong>Senha Exclusiva de Publicação</strong>,{' '}
            <strong>Critérios de Frequência</strong>, <strong>Roda da Verdade</strong> e{' '}
            <strong>Leitura 365 dias</strong> — ficam centralizadas em{' '}
            <strong>Painel do Guia → Planejamento do Calendário → Configurações do Calendário</strong>.
          </p>
        </div>

        {onOpenGuidePlanner && (
          <button
            type="button"
            data-testid="settings-open-guide-planner-btn"
            onClick={onOpenGuidePlanner}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#d9b24c] px-5 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
          >
            <span>Abrir no Painel do Guia</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Shareable Public Calendar Link & Administrator Security */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="gp-card rounded-2xl border p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-[#d9b24c]">
            <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-medium tracking-wide">
              Compartilhamento do Calendário
            </span>
          </div>
          <h2 className="font-serif-display mt-1.5 text-2xl font-bold text-[#f5dc8e]">
            Link para o Grupo
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
            Compartilhe este link no WhatsApp do grupo. Ao abrir, o participante vê apenas{' '}
            <strong>Entrar no sistema</strong> (acesso livre) e, abaixo,{' '}
            <strong>Entrar com admin</strong> protegido por senha.
          </p>

          <div className="mt-4 space-y-2.5">
            <label htmlFor="public-calendar-share-url" className="sr-only">
              Endereço público do calendário
            </label>
            <input
              id="public-calendar-share-url"
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopyLinkClick}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#d9b24c] px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#f2d98c]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Link público copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copiar link do calendário</span>
                </>
              )}
            </button>
          </div>
        </div>

        {isRealAdmin ? (
          <div className="gp-card rounded-2xl border p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-[#d9b24c]">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium tracking-wide">Acesso Restrito</span>
              </div>
              <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#f5dc8e]">
                Administradores e Senha
              </h2>
            </div>
            {adminAuthSource === 'env' && (
              <p className="text-xs text-[#72e0a1]">
                Protegida por variável segura do servidor
              </p>
            )}
          </div>

          <ul className="mt-4 divide-y divide-[#4a3a14]/60 rounded-lg border border-[#4a3a14]/70 bg-black/40">
            {adminSecurity.admins.map((adm) => (
              <li
                key={adm.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#f5efe0]">{adm.name}</p>
                  <p className="text-[#c8bfa8]">{adm.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-[#d9b24c]">
                    {adm.role === 'principal' ? 'Administrador principal' : 'Administrador'}
                  </span>
                  {adm.role !== 'principal' && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAdmin(adm.id)}
                      aria-label={`Remover administrador ${adm.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded border border-[#4a3a14] text-[#c8bfa8] hover:border-[#ffc069] hover:text-[#ffc069]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <form onSubmit={handleAddAdmin} className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label htmlFor="new-admin-name" className="sr-only">
                Nome do novo administrador
              </label>
              <input
                id="new-admin-name"
                type="text"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Nome do administrador"
                className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="new-admin-email" className="sr-only">
                E-mail do novo administrador
              </label>
              <input
                id="new-admin-email"
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="email@exemplo.com"
                className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d9b24c] bg-[#d9b24c]/12 px-3 py-1.5 text-xs font-medium text-[#f5dc8e] hover:bg-[#d9b24c]/22"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Incluir</span>
              </button>
            </div>
          </form>
          {adminError && (
            <p role="alert" className="mt-1.5 text-xs text-[#ffc069]">
              {adminError}
            </p>
          )}

          <form onSubmit={handleUpdatePin} className="mt-4 border-t border-[#4a3a14]/70 pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#d9b24c]">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Alterar senha de acesso administrativo</span>
            </p>
            {adminAuthSource === 'env' ? (
              <p className="text-xs leading-relaxed text-[#c8bfa8]">
                A senha administrativa está definida na variável de ambiente{' '}
                <code className="text-[#f5dc8e]">ADMIN_ACCESS_PASSWORD</code> do servidor. Para
                alterá-la, atualize o segredo nas configurações do ambiente.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label htmlFor="admin-current-pin" className="sr-only">
                    Senha atual de administrador
                  </label>
                  <input
                    id="admin-current-pin"
                    type="password"
                    autoComplete="current-password"
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value)}
                    placeholder="Senha atual"
                    className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="admin-new-pin" className="sr-only">
                    Nova senha de administrador
                  </label>
                  <input
                    id="admin-new-pin"
                    type="password"
                    autoComplete="new-password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Nova senha (mín. 6)"
                    className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="admin-confirm-pin" className="sr-only">
                    Confirmar nova senha
                  </label>
                  <input
                    id="admin-confirm-pin"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder="Confirmar senha"
                    className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                    <span>Atualizar senha</span>
                  </button>
                </div>
              </div>
            )}
            {pinStatus && (
              <p
                role="status"
                className={`mt-2 text-xs ${
                  pinStatus.type === 'ok' ? 'text-[#72e0a1]' : 'text-[#ffc069]'
                }`}
              >
                {pinStatus.text}
              </p>
            )}
          </form>
        </div>
        ) : (
          <div className="gp-card flex flex-col justify-center rounded-2xl border p-5 sm:p-6 lg:col-span-7">
            <div className="flex items-center gap-2 text-[#9a6f18] dark:text-[#d9b24c]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-xs font-medium tracking-wide">Segurança do Sistema</span>
            </div>
            <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Administradores e Permissões
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
              A alteração da senha administrativa e a liberação de abas por usuário são exclusivas
              do administrador principal. Você pode gerenciar normalmente o link público, a logo e o
              backup do grupo abaixo.
            </p>
          </div>
        )}
      </div>

      {/* Granular Per-User Tab Autonomy (Real Administrator only) */}
      {isRealAdmin && (
        <MemberAccessPermissionsPanel
          couples={couples}
          config={settings.memberAccessConfig}
          onOpenMembers={onOpenMembers}
          onChangeConfig={(nextConfig: MemberAccessConfig) => {
            const nextSettings: AppSettings = {
              ...settings,
              memberAccessConfig: nextConfig,
            };
            setDraft((prev) => ({ ...prev, memberAccessConfig: nextConfig }));
            onUpdateSettings(nextSettings);
          }}
        />
      )}

      {/* Logo Oficial & Backup JSON (System-level settings) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="gp-card rounded-2xl border p-5 sm:p-6 lg:col-span-6">
          <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
            Logo Oficial do Grupo
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
            A logo oficial aparece centralizada no cabeçalho do calendário e em todas as versões
            para impressão e PDF.
          </p>

          <div className="mt-5 rounded-xl border border-[#4a3a14]/80 bg-black p-5 text-center">
            <img
              src={sanitizeImageSrc(draft.logoUrl, '/logo-gp.jpg')}
              alt={`Prévia da logo de ${draft.groupName}`}
              referrerPolicy="no-referrer"
              className="logo-halo mx-auto h-24 w-24 rounded-full object-cover"
            />
            <p className="mt-3 text-xs tracking-wide text-[#d9b24c]">
              {draft.groupName || 'GP Aliança com Deus'}
            </p>
            <p className="font-serif-display mt-0.5 text-2xl font-semibold text-[#f5dc8e]">
              {draft.calendarTitle || `Calendário ${activeYear}`}
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-[#c8bfa8]">
              {draft.description}
            </p>
          </div>

          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoFileChange}
            className="sr-only"
            aria-label="Enviar nova imagem de logo"
          />

          <div className="mt-4">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#d9b24c] bg-[#d9b24c]/12 px-4 py-2 text-sm font-medium text-[#f5dc8e] transition-colors hover:bg-[#d9b24c]/22"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span>Editar logo do grupo</span>
            </button>
          </div>

          {uploadError && (
            <p role="alert" className="mt-2.5 text-xs text-[#ffc069]">
              {uploadError}
            </p>
          )}
        </div>

        {/* Backup Card (Export & Import only — no destructive reset buttons) */}
        <div className="gp-card flex flex-col justify-between rounded-2xl border p-5 sm:p-6 lg:col-span-6">
          <div>
            <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
              Cópia de Segurança (Backup)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
              Exporte ou importe um arquivo de segurança com configurações, eventos oficiais,
              rascunho do planejamento, histórico de publicações, membros, frequência e Leitura 365
              dias.
            </p>

            <div className="mt-5 rounded-xl border border-[#2a210d] bg-black/70 p-4 text-xs leading-relaxed text-[#c8bfa8]">
              <p className="font-semibold text-[#f5dc8e]">O que é preservado no backup:</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px]">
                <li>Calendário oficial, rascunho de planejamento e histórico de publicações</li>
                <li>Cadastro completo de casais, integrantes, filhos e aniversariantes</li>
                <li>Registros de frequência, fidelidade e progresso da Leitura 365 dias</li>
                <li>Configurações administrativas e estrutura de liderança do GP</li>
              </ul>
            </div>
          </div>

          <div>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportBackupFile}
              className="sr-only"
              aria-label="Importar arquivo de backup JSON"
            />

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black/50 px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <Download className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                <span>Exportar backup (.json)</span>
              </button>

              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black/50 px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <Upload className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                <span>Importar backup</span>
              </button>
            </div>

            {backupMessage && (
              <p
                role="status"
                className={`mt-2.5 text-xs ${
                  backupMessage.type === 'ok' ? 'text-[#72e0a1]' : 'text-[#ffc069]'
                }`}
              >
                {backupMessage.text}
              </p>
            )}
          </div>
        </div>
      </div>

      <ConfirmRestoreModal
        open={pendingAction !== null}
        eyebrow={pendingAction?.eyebrow}
        variant={pendingAction?.variant}
        title={pendingAction?.title ?? ''}
        description={pendingAction?.description ?? ''}
        warningText={pendingAction?.warningText}
        confirmLabel={pendingAction?.confirmLabel}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          action?.onConfirm();
        }}
      />
    </section>
  );
}
