import React, {useState} from 'react';
import {Download, ExternalLink, Monitor, Printer, Smartphone, WifiOff, X} from 'lucide-react';
import {downloadDesktopLauncher, useOnlineStatus, usePWAInstall} from '../lib/pwa';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-600/90 px-3.5 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Sin conexión — Modo offline activo (los recursos de taquilla están en caché).</span>
    </div>
  );
};

interface PWAInstallButtonProps {
  onOpenInstallGuide?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({onOpenInstallGuide}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="btn-emerald inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 px-3.5 py-2 text-xs font-semibold text-white transition-all whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        Instalar Taquilla
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.12] whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          Instalar en iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
            <div className="glass-surface w-full max-w-sm rounded-xl border border-white/15 p-6 text-slate-100">
              <h3 className="font-display text-base font-bold text-white">
                Instalar Taquilla en iPhone / iPad
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                1. Pulsa el botón <strong>Compartir</strong> en la barra de Safari.
                <br />
                2. Desliza hacia abajo y selecciona <strong>Agregar a inicio</strong>.
                <br />
                3. Se abrirá como aplicación independiente sin barra del navegador.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="btn-emerald mt-5 w-full rounded-lg border border-emerald-400/30 py-2 text-sm font-semibold text-white"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (onOpenInstallGuide) {
    return (
      <button
        type="button"
        onClick={onOpenInstallGuide}
        className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.12] whitespace-nowrap shrink-0"
      >
        <Monitor className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        Taquilla de Escritorio
      </button>
    );
  }

  return null;
};

interface InstallTaquillaModalProps {
  open: boolean;
  onClose: () => void;
}

export const InstallTaquillaModal: React.FC<InstallTaquillaModalProps> = ({open, onClose}) => {
  const {isInstallable, isInstalled, install} = usePWAInstall();
  const [downloadedOs, setDownloadedOs] = useState<string | null>(null);
  const [downloadingWinZip, setDownloadingWinZip] = useState(false);
  const [winZipError, setWinZipError] = useState<string | null>(null);

  if (!open) return null;

  const handleDownloadWinPackage = async () => {
    setWinZipError(null);
    setDownloadingWinZip(true);
    try {
      const candidates = [
        '/downloads/MHplay-Taquilla-Win7-11.zip',
        '/api/downloads/taquilla-win7.zip',
      ];
      let validBuffer: ArrayBuffer | null = null;

      for (const url of candidates) {
        try {
          const res = await fetch(url, {
            method: 'GET',
            cache: 'no-store',
            credentials: 'same-origin',
          });
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          const bytes = new Uint8Array(buf);
          if (
            bytes.length > 1024 &&
            bytes[0] === 0x50 &&
            bytes[1] === 0x4b &&
            bytes[2] === 0x03 &&
            bytes[3] === 0x04
          ) {
            validBuffer = buf;
            break;
          }
        } catch {
          // Try next endpoint
        }
      }

      if (!validBuffer) {
        throw new Error(
          'No se pudo obtener un archivo .zip válido desde este servidor. Intenta descargarlo desde tu enlace público *.pages.dev.'
        );
      }

      const blob = new Blob([validBuffer], {type: 'application/zip'});
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'MHplay-Taquilla-Win7-11.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch (err) {
      setWinZipError(
        err instanceof Error ? err.message : 'Error descargando el paquete .zip.'
      );
    } finally {
      setDownloadingWinZip(false);
    }
  };

  const handleDownload = (os: 'windows' | 'macos' | 'linux') => {
    downloadDesktopLauncher(os);
    setDownloadedOs(os);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="glass-surface w-full max-w-2xl rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Taquilla Instalable Liviana (Sin Navegador)
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Abre la taquilla en una ventana dedicada de escritorio o móvil, sin pestañas ni barra de
              direcciones, con consumo mínimo de memoria e impresión térmica directa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Featured Native .NET Framework Executable for Windows 7 / 8 / 10 / 11 */}
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-md space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Monitor className="h-4 w-4 text-emerald-400" />
                  Ejecutable Nativo Windows 7 / 8 / 10 / 11 (.NET Framework)
                </div>
                <p className="text-xs leading-relaxed text-slate-200">
                  Ideal para PCs viejas de pocos recursos (25–45 MB RAM, sin navegador, impresión
                  térmica silenciosa ESC/POS). Compatible con tu dominio{' '}
                  <code className="font-mono text-emerald-300">*.pages.dev</code> y conexión directa a
                  Supabase. Incluye <code className="font-mono text-emerald-300">COMPILAR-EXE-WINDOWS.bat</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadWinPackage}
                disabled={downloadingWinZip}
                className="btn-emerald inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {downloadingWinZip ? 'Descargando .zip...' : 'Descargar Paquete .NET (.zip)'}
              </button>
            </div>
            {winZipError && (
              <p className="mt-3 rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {winZipError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">Taquilla Web Directa</div>
              <div className="truncate font-mono text-[11px] text-emerald-300">
                {typeof window !== 'undefined' ? `${window.location.origin}/taquilla` : '/taquilla'}
              </div>
            </div>
            <a
              href="/taquilla"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.12] whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5 text-emerald-400" />
              Abrir /taquilla
            </a>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-3 border-b border-white/10 pb-5 md:border-r md:border-b-0 md:pr-6 md:pb-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Smartphone className="h-4 w-4 text-emerald-400" />
                Opción 2 · Instalación directa (PWA)
              </div>
              <p className="text-xs leading-relaxed text-slate-300">
                Instala un acceso directo nativo en Windows 10/11, macOS, Linux o Android en modo{' '}
                <strong>ventana independiente</strong> sin interfaz de navegador.
              </p>
              {isInstalled ? (
                <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200">
                  Esta taquilla ya se está ejecutando en modo instalado independiente.
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="btn-emerald inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/30 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <Download className="h-4 w-4" />
                  Instalar Ahora (1 Clic)
                </button>
              ) : (
                <p className="text-xs text-slate-400">
                  Si abres esta URL directamente en Chrome o Edge, verás el icono de instalación en la
                  barra superior.
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Monitor className="h-4 w-4 text-emerald-400" />
                Opción 3 · Lanzador Rápido (&lt; 1 KB)
              </div>
              <p className="text-xs leading-relaxed text-slate-300">
                Lanzadores ligeros para abrir MHplay Taquilla sin pestañas ni barra de direcciones.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload('windows')}
                  className="flex items-center justify-between rounded-lg border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.1]"
                >
                  <span>Lanzador Windows (.bat)</span>
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload('macos')}
                  className="flex items-center justify-between rounded-lg border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.1]"
                >
                  <span>Lanzador macOS (.command)</span>
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload('linux')}
                  className="flex items-center justify-between rounded-lg border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.1]"
                >
                  <span>Lanzador Linux (.desktop)</span>
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                </button>
              </div>
              {downloadedOs && (
                <p className="text-xs font-medium text-emerald-300">
                  Lanzador ({downloadedOs}) descargado. Guárdalo en el escritorio de la taquilla.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <Printer className="h-4 w-4 text-emerald-400" />
            <span>Compatible con impresoras térmicas USB/Bluetooth de 58mm y 80mm (ESC/POS).</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.12] whitespace-nowrap shrink-0"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
