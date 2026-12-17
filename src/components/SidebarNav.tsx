import { useState } from 'react';
import {
  BookOpen,
  Cake,
  CalendarDays,
  ClipboardCheck,
  Compass,
  Lock,
  LogOut,
  Menu,
  Printer,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { ViewMode } from '../types/calendar';
import { PresenceWorkspaceMode } from './AnalyticsView';

export type SidebarNavTarget =
  | { view: 'grid' }
  | { view: 'guide' }
  | { view: 'members' }
  | { view: 'analytics'; presenceTab: PresenceWorkspaceMode }
  | { view: 'birthdays' }
  | { view: 'reading' }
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
  onNavigate: (target: SidebarNavTarget) => void;
  onRequestAdminLogin: () => void;
  onLogoutAdmin: () => void;
}

interface NavEntry {
  key: string;
  label: string;
  icon: typeof CalendarDays;
  target: SidebarNavTarget;
  isActive: (view: ViewMode, tab: PresenceWorkspaceMode) => boolean;
  adminOnly?: boolean;
}

const PRIMARY_ITEMS: NavEntry[] = [
  {
    key: 'calendar',
    label: 'Calendário',
    icon: CalendarDays,
    target: { view: 'grid' },
    isActive: (v) => v === 'grid' || v === 'agenda' || v === 'church',
  },
  {
    key: 'guide',
    label: 'Painel do Guia',
    icon: Compass,
    target: { view: 'guide' },
    isActive: (v) => v === 'guide',
    adminOnly: true,
  },
  {
    key: 'members',
    label: 'Membros',
    icon: Users,
    target: { view: 'members' },
    isActive: (v) => v === 'members',
    adminOnly: true,
  },
  {
    key: 'chamada',
    label: 'Frequência',
    icon: ClipboardCheck,
    target: { view: 'analytics', presenceTab: 'chamada' },
    isActive: (v) => v === 'analytics',
  },
  {
    key: 'birthdays',
    label: 'Aniversariantes',
    icon: Cake,
    target: { view: 'birthdays' },
    isActive: (v) => v === 'birthdays',
  },
  {
    key: 'reading',
    label: 'Leitura 365 dias',
    icon: BookOpen,
    target: { view: 'reading' },
    isActive: (v) => v === 'reading',
  },
];

const TOOL_ITEMS: NavEntry[] = [
  {
    key: 'whatsapp',
    label: 'Convites IA',
    icon: Sparkles,
    target: { view: 'whatsapp' },
    isActive: (v) => v === 'whatsapp',
    adminOnly: true,
  },
  {
    key: 'print',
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
  onNavigate,
  onRequestAdminLogin,
  onLogoutAdmin,
}: SidebarNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (target: SidebarNavTarget) => {
    onNavigate(target);
    setMobileOpen(false);
  };

  const renderNavButton = (item: NavEntry) => {
    const active = item.isActive(activeView, presenceTab);
    const Icon = item.icon;
    const locked = Boolean(item.adminOnly && !isAdmin);

    return (
      <button
        key={item.key}
        type="button"
        onClick={() => handleSelect(item.target)}
        aria-current={active ? 'page' : undefined}
        className={`group flex min-h-[40px] w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-all ${
          active
            ? 'border-[#d9b24c]/55 bg-[#0a0a0a] text-[#f5dc8e]'
            : 'border-transparent text-[#c8bfa8] hover:border-[#2a210d] hover:bg-[#0d0d0d] hover:text-[#f5efe0]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 transition-colors ${
              active ? 'text-[#d9b24c]' : 'text-[#a69d88] group-hover:text-[#d9b24c]'
            }`}
            aria-hidden="true"
          />
          <span className="truncate whitespace-nowrap">{item.label}</span>
        </span>
        {locked && (
          <Lock
            className="h-3.5 w-3.5 shrink-0 text-[#a69d88]"
            aria-label="Restrito a administradores"
          />
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-black">
      <div className="space-y-5 overflow-y-auto px-3.5 py-5">
        {/* Brand lockup */}
        <button
          type="button"
          onClick={() => handleSelect({ view: 'grid' })}
          className="flex w-full items-center gap-3 rounded-xl px-1.5 py-1 text-left transition-opacity hover:opacity-90"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#d9b24c]/55 bg-black">
            <img
              src={logoUrl}
              alt={`Logo ${groupName}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="font-serif-display truncate text-[17px] font-semibold leading-tight text-[#f5dc8e]">
              {groupName}
            </p>
            <p className="truncate text-[11px] text-[#a69d88]">{calendarTitle}</p>
          </div>
        </button>

        {/* Primary navigation */}
        <nav aria-label="Navegação principal" className="space-y-1">
          {PRIMARY_ITEMS.map(renderNavButton)}
        </nav>

        {/* Tools & Reports */}
        <div className="border-t border-[#261e0c] pt-4">
          <p className="mb-2 px-3 text-[11px] font-medium text-[#a69d88]">Ferramentas</p>
          <nav aria-label="Ferramentas e relatórios" className="space-y-1">
            {TOOL_ITEMS.map(renderNavButton)}
          </nav>
        </div>
      </div>

      {/* Bottom Admin / Settings Footer */}
      <div className="space-y-1.5 border-t border-[#261e0c] p-3.5">
        {isAdmin ? (
          <>
            <button
              type="button"
              onClick={() => handleSelect({ view: 'settings' })}
              aria-current={activeView === 'settings' ? 'page' : undefined}
              className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-all ${
                activeView === 'settings'
                  ? 'border-[#d9b24c]/55 bg-[#0a0a0a] text-[#f5dc8e]'
                  : 'border-transparent text-[#c8bfa8] hover:border-[#2a210d] hover:bg-[#0d0d0d] hover:text-[#f5efe0]'
              }`}
            >
              <Settings
                className={`h-4 w-4 shrink-0 ${
                  activeView === 'settings' ? 'text-[#d9b24c]' : 'text-[#a69d88]'
                }`}
                aria-hidden="true"
              />
              <span className="truncate whitespace-nowrap">Configurações</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onLogoutAdmin();
              }}
              className="flex min-h-[38px] w-full items-center gap-2.5 rounded-lg border border-[#2f2510] bg-black px-3 py-1.5 text-left text-xs font-medium text-[#c8bfa8] transition-colors hover:border-[#ffc069]/60 hover:text-[#ffc069]"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate whitespace-nowrap">Sair do modo admin</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onRequestAdminLogin();
            }}
            aria-label="Acesso de administrador"
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" aria-hidden="true" />
            <span className="whitespace-nowrap">Acesso Admin</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside
        aria-label="Barra lateral de navegação"
        className="no-print sidebar-surface sticky top-0 hidden h-screen w-[256px] shrink-0 border-r border-[#261e0c] lg:block"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sticky Top Header (< 10% viewport height) */}
      <header className="no-print sidebar-surface sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#261e0c] px-4 lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu lateral"
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#3a2d10] bg-black text-[#f5dc8e]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleSelect({ view: 'grid' })}
            className="font-serif-display truncate whitespace-nowrap text-lg font-semibold text-[#f5dc8e]"
          >
            {groupName}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelect({ view: 'print' })}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#d9b24c] px-3 py-1.5 text-xs font-semibold text-black"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Impressão</span>
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu de navegação">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="sidebar-surface relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col border-r border-[#4a3a14] shadow-2xl">
            <div className="flex items-center justify-end px-3 pt-3">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu lateral"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] hover:text-[#f5dc8e]"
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
