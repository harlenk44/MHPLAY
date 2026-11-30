import React, {useCallback, useEffect, useState} from 'react';
import {
  Award,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Grid2x2,
  LogOut,
  Menu,
  Network,
  Store,
  Ticket as TicketIcon,
  TrendingUp,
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
import {TaquillaPOS} from './TaquillaPOS';
import {
  TicketsAndReportsPanel,
  type ReportCategorySection,
} from './TicketsAndReportsPanel';

type BancaView = 'jerarquia' | 'taquilla' | 'premiacion' | 'productos' | 'reportes';

const BANCA_VIEW_TITLES: Record<BancaView, string> = {
  jerarquia: 'Red Jerárquica (Bancas · Listeros · Agencias)',
  taquilla: 'Taquilla POS (Modo Prueba / Venta Directa)',
  premiacion: 'Premiación y Resultados',
  productos: 'Catálogo de Productos',
  reportes: 'Reportes y Tickets',
};

const REPORT_SECTION_TITLES: Record<ReportCategorySection, string> = {
  ventas_general: 'Reportes Financieros · Reporte General de Ventas',
  ventas_productos: 'Reportes Financieros · Ventas por Productos',
  tickets: 'Reporte de Tickets (Vendidos · Premiados · Pendientes · Pagados · Anulados)',
  resultados: 'Reporte de Resultados por Sorteo',
};

const HASH_TO_ROUTE: Record<string, {view: BancaView; section?: ReportCategorySection}> = {
  '#/jerarquia': {view: 'jerarquia'},
  '#/taquilla': {view: 'taquilla'},
  '#/premiacion': {view: 'premiacion'},
  '#/productos': {view: 'productos'},
  '#/reportes': {view: 'reportes', section: 'ventas_general'},
  '#/reportes/ventas-general': {view: 'reportes', section: 'ventas_general'},
  '#/reportes/ventas-productos': {view: 'reportes', section: 'ventas_productos'},
  '#/reportes/tickets': {view: 'reportes', section: 'tickets'},
  '#/reportes/resultados': {view: 'reportes', section: 'resultados'},
};

const ROUTE_TO_HASH = (view: BancaView, section: ReportCategorySection): string => {
  if (view !== 'reportes') return `#/${view}`;
  switch (section) {
    case 'ventas_productos':
      return '#/reportes/ventas-productos';
    case 'tickets':
      return '#/reportes/tickets';
    case 'resultados':
      return '#/reportes/resultados';
    default:
      return '#/reportes/ventas-general';
  }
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
  const initialRoute = HASH_TO_ROUTE[window.location.hash];
  const [activeView, setActiveView] = useState<BancaView>(initialRoute?.view ?? 'jerarquia');
  const [reportSection, setReportSection] = useState<ReportCategorySection>(
    initialRoute?.section ?? 'ventas_general'
  );
  const [reportsMenuOpen, setReportsMenuOpen] = useState<boolean>(
    initialRoute?.view === 'reportes'
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navigateToView = useCallback(
    (view: BancaView, section?: ReportCategorySection) => {
      const nextSection = section ?? reportSection;
      setActiveView(view);
      if (view === 'reportes') {
        setReportSection(nextSection);
        setReportsMenuOpen(true);
      }
      const nextHash = ROUTE_TO_HASH(view, nextSection);
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
      setMobileNavOpen(false);
    },
    [reportSection]
  );

  useEffect(() => {
    const onHashChange = () => {
      const parsed = HASH_TO_ROUTE[window.location.hash];
      if (!parsed) return;
      setActiveView(parsed.view);
      if (parsed.view === 'reportes' && parsed.section) {
        setReportSection(parsed.section);
        setReportsMenuOpen(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const topNavItems: {
    id: Exclude<BancaView, 'reportes'>;
    label: string;
    icon: React.ReactNode;
    visible: boolean;
  }[] = [
    {
      id: 'jerarquia',
      label: 'Red Jerárquica',
      icon: <Network className="h-4 w-4 shrink-0" />,
      visible: permissions.mod_jerarquia,
    },
    {
      id: 'taquilla',
      label: 'Taquilla POS',
      icon: <Store className="h-4 w-4 shrink-0" />,
      visible: true,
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
  ];

  const visibleTopItems = topNavItems.filter((item) => item.visible);
  const hasAnyVisibleModule = visibleTopItems.length > 0 || permissions.mod_reportes;

  useEffect(() => {
    if (activeView === 'reportes') {
      if (!permissions.mod_reportes && visibleTopItems.length > 0) {
        navigateToView(visibleTopItems[0].id);
      }
      return;
    }
    if (!visibleTopItems.some((item) => item.id === activeView)) {
      if (visibleTopItems.length > 0) {
        navigateToView(visibleTopItems[0].id);
      } else if (permissions.mod_reportes) {
        navigateToView('reportes', 'ventas_general');
      }
    }
  }, [visibleTopItems, permissions.mod_reportes, activeView, navigateToView]);

  const handleToggleReportsGroup = () => {
    if (activeView !== 'reportes') {
      navigateToView('reportes', reportSection);
    } else {
      setReportsMenuOpen((prev) => !prev);
    }
  };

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

      <nav className="flex-1 space-y-1.5 overflow-y-auto p-3">
        {visibleTopItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateToView(item.id)}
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

        {/* Menú colapsable (Accordion) para Reportes y Tickets */}
        {permissions.mod_reportes && (
          <div className="space-y-1">
            <button
              type="button"
              onClick={handleToggleReportsGroup}
              aria-expanded={reportsMenuOpen}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-left text-sm font-semibold transition-all whitespace-nowrap ${
                activeView === 'reportes'
                  ? 'btn-emerald text-white border border-emerald-400/30'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <BarChart3 className="h-4 w-4 shrink-0" />
                <span className="truncate">Reportes y Tickets</span>
              </span>
              {reportsMenuOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 opacity-80" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 opacity-80" />
              )}
            </button>

            {reportsMenuOpen && (
              <div className="ml-4 space-y-2 border-l border-white/10 pl-2.5 pt-1 pb-1">
                {/* Categoría 1: Reportes Financieros / Ventas */}
                <div className="space-y-0.5">
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                    Financieros / Ventas
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToView('reportes', 'ventas_general')}
                    className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      activeView === 'reportes' && reportSection === 'ventas_general'
                        ? 'bg-emerald-500/15 font-semibold text-emerald-300'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Reporte General de Ventas</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToView('reportes', 'ventas_productos')}
                    className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      activeView === 'reportes' && reportSection === 'ventas_productos'
                        ? 'bg-emerald-500/15 font-semibold text-emerald-300'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <Grid2x2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Ventas por Productos</span>
                  </button>
                </div>

                {/* Categoría 2: Reporte de Tickets */}
                <div className="space-y-0.5">
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                    Control de Jugadas
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToView('reportes', 'tickets')}
                    className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      activeView === 'reportes' && reportSection === 'tickets'
                        ? 'bg-emerald-500/15 font-semibold text-emerald-300'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <TicketIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Reporte de Tickets</span>
                  </button>
                </div>

                {/* Categoría 3: Reporte de Resultados */}
                <div className="space-y-0.5">
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                    Sorteos Oficiales
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToView('reportes', 'resultados')}
                    className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      activeView === 'reportes' && reportSection === 'resultados'
                        ? 'bg-emerald-500/15 font-semibold text-emerald-300'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Reporte de Resultados</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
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

  const headerTitle =
    activeView === 'reportes' ? REPORT_SECTION_TITLES[reportSection] : BANCA_VIEW_TITLES[activeView];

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
              <h1 className="truncate font-display font-bold text-white">{headerTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="/taquilla"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 whitespace-nowrap"
            >
              <Store className="h-3.5 w-3.5" />
              Portal Taquilla
            </a>
            <div className="text-xs font-medium text-slate-300 whitespace-nowrap">
              {currentUser.name} · <span className="font-mono text-emerald-300">{currentUser.code}</span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-5 lg:p-7">
          {!hasAnyVisibleModule ? (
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

              {activeView === 'taquilla' && (
                <TaquillaPOS
                  currentUser={currentUser}
                  permissions={permissions}
                  nodes={nodes}
                  products={products}
                  printerSettings={printerSettings}
                  onPrintTicket={onPrintTicket}
                  onTicketSold={onBumpRefresh}
                  onOpenResultsTab={() => navigateToView('premiacion')}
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
                  section={reportSection}
                  onSectionChange={(sec) => navigateToView('reportes', sec)}
                  products={products}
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
