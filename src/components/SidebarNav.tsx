import { useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Cake,
  CalendarDays,
  ClipboardCheck,
  Compass,
  Disc3,
  HelpCircle,
  ListMusic,
  Lock,
  LogOut,
  Menu,
  Moon,
  Music,
  Printer,
  Settings,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AccessTabKey, ViewMode } from '../types/calendar';
import type { VerifiedUserProfile } from '../types/userAccess';
import { sanitizeImageSrc } from '../utils/safeUrl';
import { AppThemeMode } from '../utils/theme';
import { PresenceWorkspaceMode } from './AnalyticsView';

export type SidebarNavTarget =
  | { view: 'grid' }
  | { view: 'guide' }
  | { view: 'members' }
  | { view: 'analytics'; presenceTab: PresenceWorkspaceMode }
  | { view: 'birthdays' }
  | { view: 'bible' }
  | { view: 'reading' }
  | { view: 'hymnal' }
  | { view: 'songbook' }
  | { view: 'bible-qa' }
  | { view: 'roleta' }
  | { view: 'whatsapp' }
  | { view: 'print' }
  | { view: 'settings' };

interface SidebarNavProps {
  groupName: string;
  calendarTitle: string;
  logoUrl: string;
  activeView: ViewMode;
  presenceTab: PresenceWorkspaceMode;
  isAdmin: boolean;
  hideAdminAccess?: boolean;
  allowedTabs?: ReadonlySet<AccessTabKey> | null;
  canOpenSettings?: boolean;
  currentUser: VerifiedUserProfile | null;
  theme: AppThemeMode;
  onToggleTheme: () => void;
  onNavigate: (target: SidebarNavTarget) => void;
  onRequestAdminLogin: () => void;
  onRequestMemberPermissions?: () => void;
  onLogoutAdmin: () => void;
  onLogoutUser: () => void;
}

interface NavEntry {
  key: string;
  tabKey: AccessTabKey;
  label: string;
  icon: typeof CalendarDays;
  target: SidebarNavTarget;
  isActive: (view: ViewMode, tab: PresenceWorkspaceMode) => boolean;
  adminOnly?: boolean;
}

const PRIMARY_ITEMS: NavEntry[] = [
  {
    key: 'calendar',
    tabKey: 'grid',
    label: 'Calendário',
    icon: CalendarDays,
    target: { view: 'grid' },
    isActive: (v) => v === 'grid' || v === 'agenda' || v === 'church',
  },
  {
    key: 'guide',
    tabKey: 'guide',
    label: 'Painel do Guia',
    icon: Compass,
    target: { view: 'guide' },
    isActive: (v) =>
      v === 'guide' || v === 'members' || v === 'analytics' || v === 'birthdays',
    adminOnly: true,
  },
  {
    key: 'bible',
    tabKey: 'bible',
    label: 'Bíblia Sagrada (Versão ARA)',
    icon: BookMarked,
    target: { view: 'bible' },
    isActive: (v) => v === 'bible',
  },
  {
    key: 'reading',
    tabKey: 'reading',
    label: 'Leitura 365 dias',
    icon: BookOpen,
    target: { view: 'reading' },
    isActive: (v) => v === 'reading',
  },
  {
    key: 'hymnal',
    tabKey: 'hymnal',
    label: 'Cantor Cristão',
    icon: Music,
    target: { view: 'hymnal' },
    isActive: (v) => v === 'hymnal',
  },
  {
    key: 'songbook',
    tabKey: 'songbook',
    label: 'Caderno de Corinhos',
    icon: ListMusic,
    target: { view: 'songbook' },
    isActive: (v) => v === 'songbook',
  },
  {
    key: 'bible-qa',
    tabKey: 'bible-qa',
    label: '1001 Perguntas e Respostas da Bíblia',
    icon: HelpCircle,
    target: { view: 'bible-qa' },
    isActive: (v) => v === 'bible-qa',
  },
  {
    key: 'roleta',
    tabKey: 'roleta',
    label: 'Roda da Verdade',
    icon: Disc3,
    target: { view: 'roleta' },
    isActive: (v) => v === 'roleta',
  },
];

const STANDALONE_MANAGEMENT_ITEMS: NavEntry[] = [
  {
    key: 'members',
    tabKey: 'members',
    label: 'Membros',
    icon: Users,
    target: { view: 'members' },
    isActive: (v) => v === 'members',
  },
  {
    key: 'analytics',
    tabKey: 'analytics',
    label: 'Frequência e Álbum',
    icon: ClipboardCheck,
    target: { view: 'analytics', presenceTab: 'chamada' },
    isActive: (v) => v === 'analytics',
  },
  {
    key: 'birthdays',
    tabKey: 'birthdays',
    label: 'Aniversariantes',
    icon: Cake,
    target: { view: 'birthdays' },
    isActive: (v) => v === 'birthdays',
  },
];

const TOOL_ITEMS: NavEntry[] = [
  {
    key: 'whatsapp',
    tabKey: 'whatsapp',
    label: 'Convites IA',
    icon: Sparkles,
    target: { view: 'whatsapp' },
    isActive: (v) => v === 'whatsapp',
    adminOnly: true,
  },
  {
    key: 'print',
    tabKey: 'print',
    label: 'Impressão',
    icon: Printer,
    target: { view: 'print' },
    isActive: (v) => v === 'print',
  },
];

export function SidebarNav({
  groupName,
  calendarTitle,
  logoUrl,
  activeView,
  presenceTab,
  isAdmin,
  hideAdminAccess = false,
  allowedTabs = null,
  canOpenSettings = false,
  currentUser,
  theme,
  onToggleTheme,
  onNavigate,
  onRequestAdminLogin,
  onRequestMemberPermissions,
  onLogoutAdmin,
  onLogoutUser,
}: SidebarNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isMemberScoped = !isAdmin && allowedTabs !== null;

  const visiblePrimaryItems: NavEntry[] = (() => {
    if (isMemberScoped && allowedTabs) {
      const base = PRIMARY_ITEMS.filter((item) => allowedTabs.has(item.tabKey));
      if (!allowedTabs.has('guide')) {
        const directMgmt = STANDALONE_MANAGEMENT_ITEMS.filter((item) =>
          allowedTabs.has(item.tabKey)
        );
        if (directMgmt.length > 0) {
          const calIdx = base.findIndex((item) => item.tabKey === 'grid');
          if (calIdx >= 0) {
            base.splice(calIdx + 1, 0, ...directMgmt);
          } else {
            base.unshift(...directMgmt);
          }
        }
      }
      return base;
    }
    return hideAdminAccess ? PRIMARY_ITEMS.filter((item) => !item.adminOnly) : PRIMARY_ITEMS;
  })();

  const visibleToolItems: NavEntry[] = (() => {
    if (isMemberScoped && allowedTabs) {
      return TOOL_ITEMS.filter((item) => allowedTabs.has(item.tabKey));
    }
    return hideAdminAccess ? TOOL_ITEMS.filter((item) => !item.adminOnly) : TOOL_ITEMS;
  })();

  const canUseGuideShortcut = isAdmin || Boolean(allowedTabs?.has('guide'));
  const canUseGridShortcut = isAdmin || !allowedTabs || allowedTabs.has('grid');
  const showSettingsButton = isAdmin || canOpenSettings;

  const handleSelect = (target: SidebarNavTarget) => {
    onNavigate(target);
    setMobileOpen(false);
  };

  const renderNavButton = (item: NavEntry) => {
    const active = item.isActive(activeView, presenceTab);
    const Icon = item.icon;
    const hasTabAutonomy = isAdmin || Boolean(allowedTabs?.has(item.tabKey));
    const locked = Boolean(item.adminOnly && !hasTabAutonomy);

    return (
      <button
        key={item.key}
        type="button"
        title={item.label}
        onClick={() => handleSelect(item.target)}
        aria-current={active ? 'page' : undefined}
        className={`group flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-all lg:min-h-[40px] ${
          active
            ? 'border-[#b98c2b]/60 bg-white text-[#7a540e] shadow-xs dark:border-[#d9b24c]/55 dark:bg-[#0a0a0a] dark:text-[#f5dc8e] dark:shadow-none'
            : 'border-transparent text-[#4b4234] hover:border-[#e3d7be] hover:bg-white/70 hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:border-[#2a210d] dark:hover:bg-[#0d0d0d] dark:hover:text-[#f5efe0]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 transition-colors ${
              active
                ? 'text-[#9a6f18] dark:text-[#d9b24c]'
                : 'text-[#7c715e] group-hover:text-[#9a6f18] dark:text-[#a69d88] dark:group-hover:text-[#d9b24c]'
            }`}
            aria-hidden="true"
          />
          <span className="truncate whitespace-nowrap">{item.label}</span>
        </span>
        {locked && (
          <Lock
            className="h-3.5 w-3.5 shrink-0 text-[#8a7d68] dark:text-[#a69d88]"
            aria-label="Restrito a administradores"
          />
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#f5f0e6] dark:bg-black">
      <div className="space-y-5 overflow-y-auto px-3.5 py-5">
        {/* Brand lockup */}
        <button
          type="button"
          onClick={() => handleSelect({ view: 'grid' })}
          className="flex w-full items-center gap-3 rounded-xl px-1.5 py-1 text-left transition-opacity hover:opacity-90"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#b98c2b]/60 bg-black dark:border-[#d9b24c]/55">
            <img
              src={sanitizeImageSrc(logoUrl, '/logo-gp.jpg')}
              alt={`Logo ${groupName}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="font-serif-display truncate text-[17px] font-semibold leading-tight text-[#7a540e] dark:text-[#f5dc8e]">
              {groupName}
            </p>
            <p className="truncate text-[11px] text-[#6f6452] dark:text-[#a69d88]">{calendarTitle}</p>
          </div>
        </button>

        {/* Primary navigation */}
        <nav aria-label="Navegação principal" className="space-y-1">
          {visiblePrimaryItems.map(renderNavButton)}
        </nav>

        {/* Tools & Reports */}
        {visibleToolItems.length > 0 && (
          <div className="border-t border-[#e3d7be] pt-4 dark:border-[#261e0c]">
            <p className="mb-2 px-3 text-[11px] font-medium text-[#7c715e] dark:text-[#a69d88]">
              Ferramentas
            </p>
            <nav aria-label="Ferramentas e relatórios" className="space-y-1">
              {visibleToolItems.map(renderNavButton)}
            </nav>
          </div>
        )}
      </div>

      {/* Bottom User Identity, Theme & Admin Footer */}
      <div className="pb-safe space-y-2 border-t border-[#e3d7be] p-3.5 dark:border-[#261e0c]">
        {currentUser && (
          <div
            data-testid="sidebar-identified-user"
            className="flex items-center justify-between gap-2 border-b border-[#e3d7be] pb-2.5 dark:border-[#261e0c]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <UserCheck
                className="h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                  {currentUser.fullName}
                </p>
                <p className="truncate text-[11px] tabular-nums text-[#6f6452] dark:text-[#a69d88]">
                  {currentUser.phoneMasked || currentUser.emailMasked || 'Identificado'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onLogoutUser();
              }}
              aria-label="Sair da identificação de usuário"
              title="Trocar usuário ou sair"
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium text-[#6f6452] transition-colors hover:bg-white hover:text-[#7a540e] dark:text-[#a69d88] dark:hover:bg-[#14110b] dark:hover:text-[#f5dc8e]"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        )}

        {/* Global Light / Dark Theme Toggle */}
        <button
          type="button"
          data-testid="sidebar-theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
          className="flex min-h-[38px] w-full items-center justify-between rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-medium text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#2f2510] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
        >
          <span className="inline-flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#9a6f18]" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}</span>
          </span>
          <span className="text-[11px] text-[#7c715e] dark:text-[#8f856e]">
            {theme === 'dark' ? 'Escuro' : 'Claro'}
          </span>
        </button>

        {showSettingsButton && (
          <button
            type="button"
            onClick={() => handleSelect({ view: 'settings' })}
            aria-current={activeView === 'settings' ? 'page' : undefined}
            className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-all ${
              activeView === 'settings'
                ? 'border-[#b98c2b]/60 bg-white text-[#7a540e] dark:border-[#d9b24c]/55 dark:bg-[#0a0a0a] dark:text-[#f5dc8e]'
                : 'border-transparent text-[#4b4234] hover:border-[#e3d7be] hover:bg-white/70 hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:border-[#2a210d] dark:hover:bg-[#0d0d0d] dark:hover:text-[#f5efe0]'
            }`}
          >
            <Settings
              className={`h-4 w-4 shrink-0 ${
                activeView === 'settings'
                  ? 'text-[#9a6f18] dark:text-[#d9b24c]'
                  : 'text-[#7c715e] dark:text-[#a69d88]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate whitespace-nowrap">Configurações</span>
          </button>
        )}

        {isAdmin ? (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onLogoutAdmin();
            }}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-left text-xs font-medium text-[#5a5143] transition-colors hover:border-[#b45309] hover:text-[#b45309] dark:border-[#2f2510] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#ffc069]/60 dark:hover:text-[#ffc069]"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate whitespace-nowrap">Sair do modo admin</span>
          </button>
        ) : (
          <div className="space-y-1.5">
            {!currentUser && onRequestMemberPermissions && (
              <button
                type="button"
                data-testid="sidebar-member-permissions-btn"
                onClick={() => {
                  setMobileOpen(false);
                  onRequestMemberPermissions();
                }}
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#342911] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span className="whitespace-nowrap">Minhas permissões</span>
              </button>
            )}
            {!hideAdminAccess && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onRequestAdminLogin();
                }}
                aria-label="Entrar com admin"
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-[#cbb78c] bg-white px-3 py-1.5 text-xs font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span className="whitespace-nowrap">Entrar com admin</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside
        aria-label="Barra lateral de navegação"
        className="no-print sidebar-surface sticky top-0 hidden h-screen w-[272px] shrink-0 border-r border-[#e3d7be] lg:block dark:border-[#261e0c]"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sticky Top Header (< 10% viewport height) */}
      <header className="no-print sidebar-surface sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#e3d7be] px-3 sm:px-4 lg:hidden dark:border-[#261e0c]">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu lateral"
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b5] bg-white text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleSelect({ view: 'grid' })}
            className="flex min-w-0 items-center gap-2 text-left"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#b98c2b]/60 bg-black dark:border-[#d9b24c]/55">
              <img
                src={sanitizeImageSrc(logoUrl, '/logo-gp.jpg')}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </span>
            <span className="font-serif-display truncate whitespace-nowrap text-base font-semibold text-[#7a540e] sm:text-lg dark:text-[#f5dc8e]">
              {groupName}
            </span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2b5] bg-white text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {canUseGuideShortcut ? (
            <button
              type="button"
              onClick={() =>
                handleSelect(
                  activeView === 'guide' && canUseGridShortcut
                    ? { view: 'grid' }
                    : { view: 'guide' }
                )
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              {activeView === 'guide' && canUseGridShortcut ? (
                <>
                  <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Calendário</span>
                </>
              ) : (
                <>
                  <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Painel</span>
                </>
              )}
            </button>
          ) : !hideAdminAccess ? (
            <button
              type="button"
              onClick={() => onRequestAdminLogin()}
              aria-label="Acesso de administrador"
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Admin</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs dark:bg-black/75"
            onClick={() => setMobileOpen(false)}
          />
          <div className="sidebar-surface relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col border-r border-[#dfd2b5] shadow-2xl dark:border-[#4a3a14]">
            <div className="flex items-center justify-end px-3 pt-3">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu lateral"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] hover:text-[#1c1812] dark:border-[#4a3a14] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
          </div>
        </div>
      )}
    </>
  );
}
