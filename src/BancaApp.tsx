import {useCallback, useEffect, useState} from 'react';
import {BancaLoginScreen} from './components/BancaLoginScreen';
import {BancaWorkspace} from './components/BancaWorkspace';
import {MasterAdminWorkspace} from './components/MasterAdminWorkspace';
import {SuperbancaMaestraWorkspace} from './components/SuperbancaMaestraWorkspace';
import {ThermalReceipt} from './components/ThermalReceipt';
import {api, SchemaNotMigratedError, setAuthToken} from './lib/api';
import {
  DEFAULT_EFFECTIVE_PERMISSIONS,
  type EffectivePermissions,
  type HierarchyNode,
  type LotteryProduct,
  type PrinterSettings,
  type Ticket,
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
  const [permissions, setPermissions] = useState<EffectivePermissions>(
    DEFAULT_EFFECTIVE_PERMISSIONS
  );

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
    const [hRes, pRes, prRes, permRes] = await Promise.all([
      api.getHierarchy(),
      api.getProducts(),
      api.getPrinterSettings(),
      api.getMyPermissions().catch(() => null),
    ]);
    setNodes(Array.isArray(hRes?.nodes) ? hRes.nodes : []);
    setProducts(Array.isArray(pRes?.products) ? pRes.products : []);
    setPrinterSettings(prRes.settings);
    if (permRes?.permissions) {
      setPermissions(permRes.permissions);
    } else {
      setPermissions(DEFAULT_EFFECTIVE_PERMISSIONS);
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'ROLE_SUPERBANCA_MAESTRA') return;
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
    setPermissions(DEFAULT_EFFECTIVE_PERMISSIONS);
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
      ) : currentUser.role === 'ROLE_MASTER_ADMIN' ? (
        <MasterAdminWorkspace
          currentUser={currentUser}
          nodes={nodes}
          products={products}
          onRefreshWorkspace={loadWorkspaceData}
          onLogout={handleLogout}
        />
      ) : currentUser.role === 'ROLE_SUPERBANCA_MAESTRA' ? (
        <SuperbancaMaestraWorkspace
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      ) : (
        <BancaWorkspace
          currentUser={currentUser}
          permissions={permissions}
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

      <ThermalReceipt
        ticket={ticketToPrint}
        settings={printerSettings}
        products={products}
        isPrintMount
      />
    </>
  );
}
