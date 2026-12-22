import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Download,
  ImagePlus,
  KeyRound,
  Link2,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { AdminSecurityConfig, AppSettings } from '../types/calendar';
import { DEFAULT_ADMIN_PIN, hashAdminPin } from '../utils/adminAuth';
import {
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
  clampCalendarYear,
  getYearOverviewInfo,
} from '../utils/calendarYearMath';
import {
  countAnnualStudiesForSchedule,
  getStudyCadenceBadgeLabel,
} from '../utils/studyScheduleMath';
import { ConfirmRestoreModal } from './ConfirmRestoreModal';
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
  shareUrl: string;
  onUpdateSettings: (next: AppSettings) => void;
  onChangeCalendarYear: (nextYear: number) => void;
  onUpdateAdminSecurity: (next: AdminSecurityConfig) => void;
  onCopyShareLink: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
  onOpenGuidePlanner?: () => void;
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
  shareUrl,
  onUpdateSettings,
  onChangeCalendarYear,
  onUpdateAdminSecurity,
  onCopyShareLink,
  onExportBackup,
  onImportBackup,
  onOpenGuidePlanner,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [savedBanner, setSavedBanner] = useState(false);
  const [yearSavedBanner, setYearSavedBanner] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [pendingAction, setPendingAction] = useState<PendingConfirmAction | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const activeYear = clampCalendarYear(settings.calendarYear ?? 2027);
  const yearOverview = getYearOverviewInfo(activeYear);
  const selectableYears = Array.from(
    new Set([
      ...Array.from({ length: 21 }, (_, idx) => 2020 + idx),
      activeYear - 1,
      activeYear,
      activeYear + 1,
    ])
  )
    .filter((y) => y >= MIN_CALENDAR_YEAR && y <= MAX_CALENDAR_YEAR)
    .sort((a, b) => a - b);

  const activeStudyCadence = settings.studyCadence ?? 'biweekly';
  const activeStudyWeekday = settings.studyWeekday ?? 5;
  const activeAnnualStudiesCount = countAnnualStudiesForSchedule(
    activeYear,
    activeStudyCadence,
    activeStudyWeekday
  );

  const handleSelectYear = (nextYear: number) => {
    const clamped = clampCalendarYear(nextYear);
    if (clamped === activeYear) return;
    setPendingAction({
      eyebrow: 'Confirmação de Edição',
      variant: 'edit',
      title: `Alterar o ano do calendário para ${clamped}?`,
      description: `Todos os 12 meses, encontros do GP, cultos na igreja, feriados e Leitura 365 dias serão ajustados automaticamente para ${clamped}.`,
      confirmLabel: `Confirmar ano ${clamped}`,
      onConfirm: () => {
        onChangeCalendarYear(clamped);
        setYearSavedBanner(`Calendário atualizado automaticamente para ${clamped}.`);
        window.setTimeout(() => setYearSavedBanner(null), 3200);
      },
    });
  };

  // Share link & admin security controls
  const [copiedLink, setCopiedLink] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminError, setAdminError] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinStatus, setPinStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
    const cleaned = newPin.trim();
    if (cleaned.length < 4) {
      setPinStatus({ type: 'err', text: 'A nova senha deve ter pelo menos 4 caracteres.' });
      return;
    }
    if (cleaned !== confirmPin.trim()) {
      setPinStatus({ type: 'err', text: 'As senhas digitadas não conferem.' });
      return;
    }
    const nextHash = await hashAdminPin(cleaned);
    setPendingAction({
      eyebrow: 'Confirmação de Segurança',
      variant: 'edit',
      title: 'Confirmar alteração da senha administrativa?',
      description:
        'A nova senha passará a ser exigida para desbloquear o Painel do Guia, Membros e Configurações.',
      confirmLabel: 'Confirmar nova senha',
      onConfirm: () => {
        onUpdateAdminSecurity({
          ...adminSecurity,
          pinHash: nextHash,
          isDefaultPin: false,
        });
        setNewPin('');
        setConfirmPin('');
        setPinStatus({ type: 'ok', text: 'Senha de administrador atualizada com segurança.' });
      },
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: AppSettings = {
      ...draft,
      calendarYear: activeYear,
      groupName: draft.groupName.trim() || 'GP Aliança com Deus',
      calendarTitle: draft.calendarTitle.trim() || `Calendário ${activeYear}`,
      description: draft.description.trim(),
      churchNotice: draft.churchNotice.trim() || 'todas as quartas-feiras e todos os domingos.',
      footerNotice: draft.footerNotice.trim(),
      defaultStudyTime: draft.defaultStudyTime || '20:00',
      defaultLocation: draft.defaultLocation.trim(),
      readingStartDate: draft.readingStartDate || `${activeYear}-01-01`,
    };

    setPendingAction({
      eyebrow: 'Confirmação de Edição',
      variant: 'edit',
      title: 'Confirmar alterações nas configurações?',
      description:
        'As informações editadas (nome do grupo, título, horários padrão, avisos e início da leitura) serão aplicadas em todo o aplicativo e nos PDFs.',
      confirmLabel: 'Confirmar e salvar',
      onConfirm: () => {
        setDraft(cleaned);
        onUpdateSettings(cleaned);
        setSavedBanner(true);
        window.setTimeout(() => setSavedBanner(false), 3000);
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

      {/* Calendar Year Switcher + Guide Hub Shortcut */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div
          aria-label="Ano do calendário e atualização automática"
          data-testid="settings-calendar-year"
          className="gp-card rounded-2xl border border-[#8f6f22]/75 p-5 sm:p-6 lg:col-span-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#d9b24c]">
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Atualização Automática do Calendário</span>
              </div>
              <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#f5dc8e]">
                Ano do Calendário
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
                Altere para anos anteriores ou posteriores. Meses, encontros, cultos, feriados e
                Leitura 365 dias são recalculados automaticamente.
              </p>
            </div>
            <span className="rounded-lg border border-[#4a3a14] bg-black px-3.5 py-1.5 font-serif-display text-2xl font-bold leading-none text-[#f5dc8e] tabular-nums">
              {activeYear}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSelectYear(activeYear - 1)}
              disabled={activeYear <= MIN_CALENDAR_YEAR}
              aria-label={`Mudar para o ano anterior (${activeYear - 1})`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
              <span className="tabular-nums">{activeYear - 1}</span>
            </button>

            <div className="flex items-center gap-2">
              <label htmlFor="setting-calendar-year" className="sr-only">
                Selecionar ano do calendário
              </label>
              <select
                id="setting-calendar-year"
                value={activeYear}
                onChange={(e) => handleSelectYear(Number(e.target.value))}
                className="min-h-[40px] rounded-lg border border-[#8f6f22] bg-black px-3.5 py-2 text-sm font-semibold text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none"
              >
                {selectableYears.map((y) => (
                  <option key={y} value={y}>
                    Ano {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleSelectYear(activeYear + 1)}
              disabled={activeYear >= MAX_CALENDAR_YEAR}
              aria-label={`Mudar para o próximo ano (${activeYear + 1})`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e] disabled:opacity-40"
            >
              <span className="tabular-nums">{activeYear + 1}</span>
              <ChevronRight className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
            </button>

            <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
              {[2025, 2026, 2027, 2028, 2029].map((presetYear) => (
                <button
                  key={presetYear}
                  type="button"
                  onClick={() => handleSelectYear(presetYear)}
                  className={`min-h-[34px] rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                    activeYear === presetYear
                      ? 'border-[#d9b24c] bg-[#d9b24c] font-semibold text-black'
                      : 'border-[#3e3115] bg-black/70 text-[#c8bfa8] hover:border-[#8f6f22] hover:text-[#f5dc8e]'
                  }`}
                >
                  {presetYear}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-[#2a210d] bg-black/75 p-3 text-xs tabular-nums sm:grid-cols-3">
            <div>
              <span className="block text-[11px] text-[#a69d88]">Tipo do ano</span>
              <span className="font-medium text-[#f5efe0]">
                {yearOverview.isLeap ? 'Bissexto (Fev até 29)' : 'Regular (365 dias)'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[#a69d88]">Páscoa / Sexta Santa</span>
              <span className="font-medium text-[#ffc069]">
                {yearOverview.easterFormatted} · {yearOverview.goodFridayFormatted}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[#a69d88]">Cultos na igreja</span>
              <span className="font-medium text-[#72e0a1]">
                {yearOverview.totalChurchServices} ({yearOverview.totalWednesdays} qua ·{' '}
                {yearOverview.totalSundays} dom)
              </span>
            </div>
          </div>

          {yearSavedBanner && (
            <p
              role="status"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#72e0a1]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{yearSavedBanner}</span>
            </p>
          )}
        </div>

        {/* Shortcut to Painel do Guia for Study Schedule & Monthly Themes */}
        <div
          data-testid="settings-guide-planner-redirect"
          className="gp-card flex flex-col justify-between rounded-2xl border border-[#4a3a14] p-5 sm:p-6 lg:col-span-4"
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#d9b24c]">
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Centralizado no Painel do Guia</span>
            </div>
            <h2 className="font-serif-display mt-1 text-xl font-bold text-[#f5dc8e]">
              Estudos e Temas Mensais
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#c8bfa8]">
              O <strong>Ritmo e Dia dos Estudos</strong>, o{' '}
              <strong>Gerador de Periodicidade</strong> e os{' '}
              <strong>Temas Mensais do Calendário</strong> agora são editados diretamente no{' '}
              <strong>Painel do Guia</strong>.
            </p>
            <div className="mt-3 rounded-xl border border-[#2a210d] bg-black/75 p-3 text-xs">
              <p className="text-[11px] text-[#a69d88]">Configuração ativa</p>
              <p className="mt-0.5 font-semibold text-[#ffc069]">
                {getStudyCadenceBadgeLabel(activeStudyCadence, activeStudyWeekday)} ·{' '}
                {activeAnnualStudiesCount} estudos
              </p>
            </div>
          </div>

          {onOpenGuidePlanner && (
            <button
              type="button"
              data-testid="settings-open-guide-planner-btn"
              onClick={onOpenGuidePlanner}
              className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
            >
              <span>Abrir no Painel do Guia</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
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
            Compartilhe este link no WhatsApp do grupo. Quem abrir visualiza o calendário, agenda,
            frequência, Leitura 365 dias e impressão — sem acesso às Configurações ou ao cadastro
            privado.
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
            {adminSecurity.isDefaultPin && (
              <p className="text-xs text-[#ffc069]">
                Senha inicial ativa ({DEFAULT_ADMIN_PIN}) — defina uma nova abaixo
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
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label htmlFor="admin-new-pin" className="sr-only">
                  Nova senha de administrador
                </label>
                <input
                  id="admin-new-pin"
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Nova senha (mín. 4)"
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="admin-confirm-pin" className="sr-only">
                  Confirmar nova senha
                </label>
                <input
                  id="admin-confirm-pin"
                  type="password"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Confirmar senha"
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                  <span>Atualizar senha</span>
                </button>
              </div>
            </div>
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
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Identity live preview + Logo uploader + Backup */}
        <div className="space-y-6 lg:col-span-5">
          <div className="gp-card rounded-2xl border p-5 sm:p-6">
            <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
              Logo e Identidade
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
              A logo, o nome e a descrição aparecem no cabeçalho do calendário e em todas as
              versões para impressão e PDF.
            </p>

            <div className="mt-5 rounded-xl border border-[#4a3a14]/80 bg-black p-5 text-center">
              <img
                src={draft.logoUrl || '/logo-gp.jpg'}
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
          <div className="gp-card rounded-2xl border p-5 sm:p-6">
            <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
              Cópia de Segurança (Backup)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
              Exporte ou importe um arquivo de segurança com configurações, eventos, membros,
              aniversariantes e plano de Leitura 365 dias.
            </p>

            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportBackupFile}
              className="sr-only"
              aria-label="Importar arquivo de backup JSON"
            />

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black/50 px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <Download className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                <span>Exportar backup (.json)</span>
              </button>

              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black/50 px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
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

        {/* Right column: General calendar information */}
        <div className="space-y-6 lg:col-span-7">
          <div className="gp-card rounded-2xl border p-5 sm:p-6">
            <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
              Informações do Calendário
            </h2>
            <p className="mt-1 text-xs text-[#c8bfa8]">
              Edite títulos, descrição, horários padrão e avisos exibidos no aplicativo e no PDF.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="setting-group-name"
                  className="mb-1.5 block text-xs font-medium text-[#d9b24c]"
                >
                  Nome do Grupo / GP
                </label>
                <input
                  id="setting-group-name"
                  type="text"
                  value={draft.groupName}
                  onChange={(e) => setDraft({ ...draft, groupName: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-calendar-title"
                  className="mb-1.5 block text-xs font-medium text-[#d9b24c]"
                >
                  Título do Calendário
                </label>
                <input
                  id="setting-calendar-title"
                  type="text"
                  value={draft.calendarTitle}
                  onChange={(e) => setDraft({ ...draft, calendarTitle: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-description"
                  className="mb-1.5 block text-xs font-medium text-[#d9b24c]"
                >
                  Descrição principal
                </label>
                <textarea
                  id="setting-description"
                  rows={3}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  className="w-full rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2.5 text-sm leading-relaxed text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-default-time"
                  className="mb-1.5 block text-xs font-medium text-[#d9b24c]"
                >
                  Horário padrão dos encontros
                </label>
                <input
                  id="setting-default-time"
                  type="time"
                  value={draft.defaultStudyTime}
                  onChange={(e) => setDraft({ ...draft, defaultStudyTime: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-reading-start"
                  className="mb-1.5 block text-xs font-medium text-[#d9b24c]"
                >
                  Data de início da Leitura 365 dias
                </label>
                <input
                  id="setting-reading-start"
                  type="date"
                  value={draft.readingStartDate}
                  onChange={(e) => setDraft({ ...draft, readingStartDate: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-default-location"
                  className="mb-1.5 block text-xs font-medium text-[#d9b24c]"
                >
                  Local padrão dos encontros (usado ao criar novos eventos)
                </label>
                <input
                  id="setting-default-location"
                  type="text"
                  placeholder="Ex: Casa dos anfitriões ou Salão da Igreja"
                  value={draft.defaultLocation}
                  onChange={(e) => setDraft({ ...draft, defaultLocation: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-church-notice"
                  className="mb-1.5 block text-xs font-medium text-[#72e0a1]"
                >
                  Aviso de Cultos na Igreja
                </label>
                <input
                  id="setting-church-notice"
                  type="text"
                  value={draft.churchNotice}
                  onChange={(e) => setDraft({ ...draft, churchNotice: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-footer-notice"
                  className="mb-1.5 block text-xs font-medium text-[#d9b24c]"
                >
                  Observação de rodapé (recessos e avisos)
                </label>
                <textarea
                  id="setting-footer-notice"
                  rows={2}
                  value={draft.footerNotice}
                  onChange={(e) => setDraft({ ...draft, footerNotice: e.target.value })}
                  className="w-full rounded-lg border border-[#4a3a14] bg-black px-3.5 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Save bar */}
          <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4">
            <div className="text-xs text-[#c8bfa8]">
              {savedBanner ? (
                <span className="inline-flex items-center gap-1.5 text-[#72e0a1]">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Configurações editadas e aplicadas em todo o calendário.</span>
                </span>
              ) : (
                <span>Ao salvar, será solicitada confirmação antes de aplicar as edições.</span>
              )}
            </div>

            <button
              type="submit"
              data-testid="settings-save-btn"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#f2d98c]"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Salvar configurações</span>
            </button>
          </div>
        </div>
      </form>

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
