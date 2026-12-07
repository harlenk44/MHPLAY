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
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    setWorkspaceError(null);
    const [hResult, pResult, prResult, permResult] = await Promise.allSettled([
      api.getHierarchy(),
      api.getProductsLite(),
      api.getPrinterSettings(),
      api.getMyPermissions(),
    ]);

    const errors: string[] = [];

    if (hResult.status === 'fulfilled') {
      const hVal = hResult.value as {nodes?: HierarchyNode[]} | HierarchyNode[] | null;
      const nextNodes = Array.isArray(hVal)
        ? hVal
        : Array.isArray(hVal?.nodes)
        ? hVal.nodes
        : [];
      setNodes(nextNodes);
    } else {
      const msg = hResult.reason instanceof Error ? hResult.reason.message : String(hResult.reason);
      errors.push(`Jerarquía: ${msg}`);
    }

    if (pResult.status === 'fulfilled') {
      const pVal = pResult.value as {products?: LotteryProduct[]} | LotteryProduct[] | null;
      const nextProducts = Array.isArray(pVal)
        ? pVal
        : Array.isArray(pVal?.products)
        ? pVal.products
        : [];
      setProducts(nextProducts);

      const productsNeedingImages = nextProducts.filter((prod) =>
        prod.animals?.some((a) => a.has_image && !a.image_url)
      );
      if (productsNeedingImages.length > 0) {
        void (async () => {
          for (const prod of productsNeedingImages) {
            try {
              const res = await api.getProductAnimals(prod.id);
              if (res && Array.isArray(res.animals)) {
                setProducts((prev) =>
                  prev.map((item) =>
                    item.id === prod.id ? {...item, animals: res.animals} : item
                  )
                );
              }
            } catch {
              // Keep lite animals if single product image fetch fails
            }
          }
        })();
      }
    } else {
      const msg = pResult.reason instanceof Error ? pResult.reason.message : String(pResult.reason);
      errors.push(`Productos: ${msg}`);
    }

    if (prResult.status === 'fulfilled' && prResult.value?.settings) {
      setPrinterSettings(prResult.value.settings);
    } else {
      setPrinterSettings(DEFAULT_PRINTER);
    }

    if (permResult.status === 'fulfilled' && permResult.value?.permissions) {
      setPermissions(permResult.value.permissions);
    } else {
      setPermissions(DEFAULT_EFFECTIVE_PERMISSIONS);
    }

    if (errors.length > 0) {
      setWorkspaceError(errors.join(' · '));
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    loadWorkspaceData().catch((err) => {
      setWorkspaceError(err instanceof Error ? err.message : 'Error cargando datos de taquilla.');
    });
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
    setWorkspaceError(null);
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
      {currentUser && workspaceError && (
        <div
          role="alert"
          className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 border-b border-rose-500/40 bg-rose-950/95 px-4 py-2.5 text-xs text-rose-100 backdrop-blur-md"
        >
          <span className="font-medium">
            Error cargando datos desde Supabase: {workspaceError}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadWorkspaceData()}
              className="rounded border border-rose-300/40 bg-rose-500/25 px-2.5 py-1 font-semibold text-white hover:bg-rose-500/40"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceError(null)}
              className="rounded border border-white/15 bg-white/10 px-2 py-1 text-rose-200 hover:bg-white/20"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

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
