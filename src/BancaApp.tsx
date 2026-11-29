import {useCallback, useEffect, useState} from 'react';
import {BancaLoginScreen} from './components/BancaLoginScreen';
import {BancaWorkspace} from './components/BancaWorkspace';
import {ThermalReceipt} from './components/ThermalReceipt';
import {api, SchemaNotMigratedError, setAuthToken} from './lib/api';
import type {
  HierarchyNode,
  LotteryProduct,
  PrinterSettings,
  Ticket,
} from './shared/animalitos';

const DEFAULT_PRINTER: PrinterSettings = {
  node_id: 0,
  paper_width: '58mm',
  header_title: 'MHPLAY',
  header_subtitle: 'Panel Administrativo',
  footer_note: 'Copia de control administrativo.',
  auto_print: 0,
  show_qr: 1,
  copies: 1,
};

export default function BancaApp() {
  const [booting, setBooting] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [currentUser, setCurrentUser] = useState<HierarchyNode | null>(null);

  const [nodes, setNodes] = useState<HierarchyNode[]>([]);
  const [products, setProducts] = useState<LotteryProduct[]>([]);
  const [printerSettings, setPrinterSettings] = useState<PrinterSettings>(DEFAULT_PRINTER);
  const [ticketToPrint, setTicketToPrint] = useState<Ticket | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const checkAuthStatus = useCallback(() => {
    setBooting(true);
    api
      .getAuthStatus()
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setSchemaMissing(false);
      })
      .catch((err) => {
        if (err instanceof SchemaNotMigratedError) {
          setSchemaMissing(true);
        }
      })
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const loadWorkspaceData = useCallback(async () => {
    const [hRes, pRes, prRes] = await Promise.all([
      api.getHierarchy(),
      api.getProducts(),
      api.getPrinterSettings(),
    ]);
    setNodes(hRes.nodes);
    setProducts(pRes.products);
    setPrinterSettings(prRes.settings);
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    loadWorkspaceData().catch(() => {});
  }, [currentUser, loadWorkspaceData]);

  const handleAuthenticated = (user: HierarchyNode) => {
    setNeedsSetup(false);
    setSchemaMissing(false);
    setCurrentUser(user);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    setAuthToken(null);
    setCurrentUser(null);
    setNodes([]);
    setProducts([]);
  };

  const handlePrintTicket = useCallback((ticket: Ticket) => {
    setTicketToPrint(ticket);
    setTimeout(() => {
      window.print();
    }, 80);
  }, []);

  const bumpRefresh = useCallback(async () => {
    setRefreshSignal((s) => s + 1);
  }, []);

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-300">
        Conectando con Supabase MHplay...
      </div>
    );
  }

  return (
    <>
      {!currentUser ? (
        <BancaLoginScreen
          needsSetup={needsSetup}
          schemaMissing={schemaMissing}
          onRetryStatus={checkAuthStatus}
          onAuthenticated={handleAuthenticated}
        />
      ) : (
        <BancaWorkspace
          currentUser={currentUser}
          nodes={nodes}
          products={products}
          printerSettings={printerSettings}
          refreshSignal={refreshSignal}
          onRefreshWorkspace={loadWorkspaceData}
          onBumpRefresh={bumpRefresh}
          onPrintTicket={handlePrintTicket}
          onLogout={handleLogout}
        />
      )}

      <ThermalReceipt ticket={ticketToPrint} settings={printerSettings} isPrintMount />
    </>
  );
}
