import {useCallback, useEffect, useState} from 'react';
import {InstallTaquillaModal, OfflineIndicator} from './components/InstallTaquillaModal';
import {TaquillaLoginScreen} from './components/TaquillaLoginScreen';
import {TaquillaWorkspace} from './components/TaquillaWorkspace';
import {ThermalReceipt} from './components/ThermalReceipt';
import {api, setAuthToken} from './lib/api';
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
  header_title: 'MHPLAY TAQUILLA',
  header_subtitle: 'Taquilla Oficial de Animalitos',
  footer_note: 'Conserve su ticket. Valido por 3 dias.',
  auto_print: 1,
  show_qr: 1,
  copies: 1,
};

export default function TaquillaApp() {
  const [currentUser, setCurrentUser] = useState<HierarchyNode | null>(null);
  const [permissions, setPermissions] = useState<EffectivePermissions>(
    DEFAULT_EFFECTIVE_PERMISSIONS
  );
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [nodes, setNodes] = useState<HierarchyNode[]>([]);
  const [products, setProducts] = useState<LotteryProduct[]>([]);
  const [printerSettings, setPrinterSettings] = useState<PrinterSettings>(DEFAULT_PRINTER);
  const [ticketToPrint, setTicketToPrint] = useState<Ticket | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const loadWorkspaceData = useCallback(async () => {
    const [hRes, pRes, prRes, permRes] = await Promise.all([
      api.getHierarchy(),
      api.getProducts(),
      api.getPrinterSettings(),
      api.getMyPermissions().catch(() => null),
    ]);
    setNodes(hRes.nodes);
    setProducts(pRes.products);
    setPrinterSettings(prRes.settings);
    if (permRes?.permissions) {
      setPermissions(permRes.permissions);
    } else {
      setPermissions(DEFAULT_EFFECTIVE_PERMISSIONS);
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    loadWorkspaceData().catch(() => {});
  }, [currentUser, loadWorkspaceData]);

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

  return (
    <>
      {!currentUser ? (
        <TaquillaLoginScreen
          onAuthenticated={setCurrentUser}
          onOpenInstallModal={() => setInstallModalOpen(true)}
        />
      ) : (
        <TaquillaWorkspace
          currentUser={currentUser}
          permissions={permissions}
          nodes={nodes}
          products={products}
          printerSettings={printerSettings}
          refreshSignal={refreshSignal}
          onPrinterSettingsChange={setPrinterSettings}
          onBumpRefresh={bumpRefresh}
          onPrintTicket={handlePrintTicket}
          onOpenInstallModal={() => setInstallModalOpen(true)}
          onLogout={handleLogout}
        />
      )}

      <ThermalReceipt
        ticket={ticketToPrint}
        settings={printerSettings}
        products={products}
        isPrintMount
      />

      <InstallTaquillaModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />

      <OfflineIndicator />
    </>
  );
}
