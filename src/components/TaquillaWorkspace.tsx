import React, {useState} from 'react';
import {LogOut} from 'lucide-react';
import {
  DEFAULT_EFFECTIVE_PERMISSIONS,
  type EffectivePermissions,
  type HierarchyNode,
  type LotteryProduct,
  type PrinterSettings,
  type Ticket,
} from '../shared/animalitos';
import {isCapacitorNative} from '../lib/mobileBridge';
import {PWAInstallButton} from './InstallTaquillaModal';
import {PremiacionPanel} from './PremiacionPanel';
import {PrinterSettingsPanel} from './PrinterSettingsPanel';
import {TaquillaPOS} from './TaquillaPOS';
import {TicketsAndReportsPanel} from './TicketsAndReportsPanel';

type TaquillaTab = 'vender' | 'tickets' | 'resultados' | 'impresora';

interface TaquillaWorkspaceProps {
  currentUser: HierarchyNode;
  permissions?: EffectivePermissions;
  nodes: HierarchyNode[];
  products: LotteryProduct[];
  printerSettings: PrinterSettings;
  refreshSignal: number;
  onPrinterSettingsChange: (next: PrinterSettings) => void;
  onBumpRefresh: () => Promise<void>;
  onPrintTicket: (ticket: Ticket) => void;
  onOpenInstallModal: () => void;
  onLogout: () => void;
}

export const TaquillaWorkspace: React.FC<TaquillaWorkspaceProps> = ({
  currentUser,
  permissions = DEFAULT_EFFECTIVE_PERMISSIONS,
  nodes,
  products,
  printerSettings,
  refreshSignal,
  onPrinterSettingsChange,
  onBumpRefresh,
  onPrintTicket,
  onOpenInstallModal,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<TaquillaTab>('vender');

  const tabs: {id: TaquillaTab; label: string}[] = [
    {id: 'vender', label: 'Ventas'},
    {id: 'tickets', label: 'Reportes'},
    {id: 'resultados', label: 'Resultados'},
    {id: 'impresora', label: 'Herramientas'},
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#141724] text-slate-100">
      {/* 1-row 3-zone POS Top Bar */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1b1f30]/95 px-3 py-2 backdrop-blur-md sm:flex-nowrap sm:gap-6 sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2 shrink-0">
          <img
            src="/assets/aistudio/image_ddb9b366.png"
            alt="MHplay"
            className="h-7 w-7 rounded-lg border border-white/10 object-cover sm:h-8 sm:w-8"
          />
          <span className="max-w-[140px] truncate font-display text-xs font-extrabold tracking-tight text-white sm:max-w-none sm:text-sm">
            MHplay · {currentUser.name}
          </span>
        </div>

        <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto text-sm font-medium sm:order-2 sm:w-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-3.5 sm:py-2 ${
                  active
                    ? 'bg-[#2a3047] text-white'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex items-center gap-2 shrink-0 sm:order-3">
          {!isCapacitorNative() && <PWAInstallButton onOpenInstallGuide={onOpenInstallModal} />}
          <button
            type="button"
            onClick={onLogout}
            title={`Cerrar sesión (${currentUser.code})`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-rose-500/20 hover:text-rose-200 whitespace-nowrap shrink-0 sm:px-3"
          >
            <LogOut className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 p-3 lg:p-4">
        {activeTab === 'vender' && (
          <TaquillaPOS
            currentUser={currentUser}
            permissions={permissions}
            nodes={nodes}
            products={products}
            printerSettings={printerSettings}
            onPrintTicket={onPrintTicket}
            onTicketSold={onBumpRefresh}
            onOpenResultsTab={() => setActiveTab('resultados')}
          />
        )}

        {activeTab === 'tickets' && (
          <TicketsAndReportsPanel
            mode="taquilla"
            currentUser={currentUser}
            products={products}
            permissions={permissions}
            printerSettings={printerSettings}
            onPrintTicket={onPrintTicket}
            refreshSignal={refreshSignal}
          />
        )}

        {activeTab === 'resultados' && (
          <PremiacionPanel
            products={products}
            userRole={currentUser.role}
            onDrawPublished={onBumpRefresh}
          />
        )}

        {activeTab === 'impresora' && (
          <PrinterSettingsPanel
            settings={printerSettings}
            onSettingsChange={onPrinterSettingsChange}
            onTriggerSystemPrint={onPrintTicket}
            agencyName={currentUser.name}
            agencyCode={currentUser.code}
            agencyRazonSocial={currentUser.razon_social}
            agencyRif={currentUser.rif}
            agencyDireccionFiscal={currentUser.direccion_fiscal}
            agencyTelefonoContacto={currentUser.telefono_contacto}
          />
        )}
      </main>
    </div>
  );
};
