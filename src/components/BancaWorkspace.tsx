import React, {useEffect, useState} from 'react';
import {
  Award,
  BarChart3,
  Grid2x2,
  LogOut,
  Menu,
  Network,
  X,
} from 'lucide-react';
import {
  DEFAULT_EFFECTIVE_PERMISSIONS,
  ROLE_LABELS,
  type EffectivePermissions,
  type HierarchyNode,
  type LotteryProduct,
  type PrinterSettings,
  type Ticket,
} from '../shared/animalitos';
import {HierarchyPanel} from './HierarchyPanel';
import {PremiacionPanel} from './PremiacionPanel';
import {ProductsPanel} from './ProductsPanel';
import {TicketsAndReportsPanel} from './TicketsAndReportsPanel';

type BancaView = 'jerarquia' | 'premiacion' | 'productos' | 'reportes';

const BANCA_VIEW_TITLES: Record<BancaView, string> = {
  jerarquia: 'Red Jerárquica (Bancas · Listeros · Agencias)',
  premiacion: 'Premiación y Resultados',
  productos: 'Catálogo de Productos',
  reportes: 'Reportes de Venta y Tickets',
};

interface BancaWorkspaceProps {
  currentUser: HierarchyNode;
  permissions?: EffectivePermissions;
  nodes: HierarchyNode[];
  products: LotteryProduct[];
  printerSettings: PrinterSettings;
  refreshSignal: number;
  onRefreshWorkspace: () => Promise<void>;
  onBumpRefresh: () => Promise<void>;
  onPrintTicket: (ticket: Ticket) => void;
  onLogout: () => void;
}

export const BancaWorkspace: React.FC<BancaWorkspaceProps> = ({
  currentUser,
  permissions = DEFAULT_EFFECTIVE_PERMISSIONS,
  nodes,
  products,
  printerSettings,
  refreshSignal,
  onRefreshWorkspace,
  onBumpRefresh,
  onPrintTicket,
  onLogout,
}) => {
  const [activeView, setActiveView] = useState<BancaView>('jerarquia');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const allNavItems: {id: BancaView; label: string; icon: React.ReactNode; visible: boolean}[] = [
    {
      id: 'jerarquia',
      label: 'Red Jerárquica',
      icon: <Network className="h-4 w-4 shrink-0" />,
      visible: permissions.mod_jerarquia,
    },
    {
      id: 'premiacion',
      label: 'Premiación',
      icon: <Award className="h-4 w-4 shrink-0" />,
      visible: permissions.mod_premiacion,
    },
    {
      id: 'productos',
      label: 'Productos',
      icon: <Grid2x2 className="h-4 w-4 shrink-0" />,
      visible:
        permissions.mod_productos &&
        (currentUser.role === 'superbanca' || currentUser.role === 'banca'),
    },
    {
      id: 'reportes',
      label: 'Reportes y Tickets',
      icon: <BarChart3 className="h-4 w-4 shrink-0" />,
      visible: permissions.mod_reportes,
    },
  ];
  const navItems = allNavItems.filter((item) => item.visible);

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((item) => item.id === activeView)) {
      setActiveView(navItems[0].id);
    }
  }, [navItems, activeView]);

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-white/10 bg-[#101821]/90 backdrop-blur-xl text-slate-100">
      <div className="border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/image_ddb9b366.png"
            alt="MHplay"
            className="h-10 w-10 shrink-0 rounded-lg border border-white/10 object-cover"
          />
          <div className="min-w-0">
            <div className="font-display text-lg font-extrabold tracking-tight text-white">
              MHplay
            </div>
            <div className="truncate text-xs text-slate-400">
              {currentUser.name} · {ROLE_LABELS[currentUser.role]}
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1.5 p-3">
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'btn-emerald text-white border border-emerald-400/30'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-xs font-semibold text-slate-400 transition-colors hover:bg-red-500/15 hover:text-red-300 whitespace-nowrap"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Cerrar Sesión ({currentUser.code})</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[272px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[276px] bg-[#101821] shadow-2xl">
            <div className="flex justify-end p-2">
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="h-[calc(100%-48px)]">{sidebarContent}</div>
          </div>
          <div className="flex-1 bg-black/60 backdrop-blur-xs" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Administrative Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-6 border-b border-white/10 bg-[#0d171d]/80 px-6 py-4 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Abrir navegación"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">Panel de Banca</span>
              <span className="hidden text-slate-600 sm:inline">/</span>
              <h1 className="truncate font-display font-bold text-white">
                {BANCA_VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="text-xs font-medium text-slate-300 whitespace-nowrap shrink-0">
            {currentUser.name} · <span className="font-mono text-emerald-300">{currentUser.code}</span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-5 lg:p-7">
          {navItems.length === 0 ? (
            <div className="glass-surface rounded-xl border border-amber-400/25 p-8 text-center text-sm text-amber-200">
              Todos los módulos administrativos han sido restringidos temporalmente para este nivel.
            </div>
          ) : (
            <>
              {activeView === 'jerarquia' && permissions.mod_jerarquia && (
                <HierarchyPanel
                  nodes={nodes}
                  products={products}
                  currentUser={currentUser}
                  permissions={permissions}
                  onRefresh={onRefreshWorkspace}
                />
              )}

              {activeView === 'premiacion' && permissions.mod_premiacion && (
                <PremiacionPanel
                  products={products}
                  userRole={currentUser.role}
                  canPublishOverride={permissions.act_publicar_resultados}
                  onDrawPublished={onBumpRefresh}
                />
              )}

              {activeView === 'productos' && permissions.mod_productos && (
                <ProductsPanel
                  products={products}
                  userRole={currentUser.role}
                  canManageOverride={permissions.act_gestionar_productos}
                  onRefresh={onRefreshWorkspace}
                />
              )}

              {activeView === 'reportes' && permissions.mod_reportes && (
                <TicketsAndReportsPanel
                  mode="banca"
                  permissions={permissions}
                  printerSettings={printerSettings}
                  onPrintTicket={onPrintTicket}
                  refreshSignal={refreshSignal}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
