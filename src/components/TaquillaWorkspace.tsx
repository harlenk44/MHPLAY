import React, {useState} from 'react';
import {LogOut} from 'lucide-react';
import type {
  HierarchyNode,
  LotteryProduct,
  PrinterSettings,
  Ticket,
} from '../shared/animalitos';
import {PWAInstallButton} from './InstallTaquillaModal';
import {PremiacionPanel} from './PremiacionPanel';
import {PrinterSettingsPanel} from './PrinterSettingsPanel';
import {TaquillaPOS} from './TaquillaPOS';
import {TicketsAndReportsPanel} from './TicketsAndReportsPanel';

type TaquillaTab = 'vender' | 'tickets' | 'resultados' | 'impresora';

interface TaquillaWorkspaceProps {
  currentUser: HierarchyNode;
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
    {id: 'vender', label: 'Vender'},
    {id: 'tickets', label: 'Mis Tickets'},
    {id: 'resultados', label: 'Resultados'},
    {id: 'impresora', label: 'Impresora'},
  ];

  return (
    <div className="flex min-h-screen flex-col text-slate-100">
      {/* Lightweight 1-row 3-zone POS Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-6 border-b border-white/10 bg-[#0d171d]/85 px-6 py-3.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5 shrink-0">
          <img
            src="/assets/aistudio/image_ddb9b366.png"
            alt="MHplay"
            className="h-8 w-8 rounded-lg border border-white/10 object-cover"
          />
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold leading-tight tracking-tight text-white whitespace-nowrap">
              MHplay
            </div>
            <div className="truncate text-[11px] font-medium text-slate-400 whitespace-nowrap">
              {currentUser.name}
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 py-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-emerald-400 text-emerald-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton onOpenInstallGuide={onOpenInstallModal} />
          <button
            type="button"
            onClick={onLogout}
            title={`Cerrar sesión (${currentUser.code})`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-red-500/20 hover:text-red-200 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
        {activeTab === 'vender' && (
          <TaquillaPOS
            currentUser={currentUser}
            nodes={nodes}
            products={products}
            printerSettings={printerSettings}
            onPrintTicket={onPrintTicket}
            onTicketSold={onBumpRefresh}
          />
        )}

        {activeTab === 'tickets' && (
          <TicketsAndReportsPanel
            mode="taquilla"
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
          />
        )}
      </main>
    </div>
  );
};
