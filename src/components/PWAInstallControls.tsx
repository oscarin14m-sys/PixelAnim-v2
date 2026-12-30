import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, MonitorSmartphone, WifiOff, X } from 'lucide-react';
import { detectRuntimePlatform } from '../utils/nativePlatform';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isTauri, setIsTauri] = useState(false);

  useEffect(() => {
    const info = detectRuntimePlatform();
    if (info.isTauri) {
      setIsTauri(true);
      setIsInstalled(true);
      return;
    }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isTauri,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const PWAInstallMenuItem: React.FC<{
  onAfterAction?: () => void;
  onShowToast?: (msg: string) => void;
}> = ({ onAfterAction, onShowToast }) => {
  const { isInstallable, isInstalled, isIOS, isTauri, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || isTauri) return null;

  const modal =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
                <h3 className="text-sm font-bold text-[var(--studio-text)]">
                  Instalar PixelAnim Studio
                </h3>
                <button
                  type="button"
                  aria-label="Cerrar guía de instalación"
                  onClick={() => setShowGuide(false)}
                  className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--studio-muted)]">
                {isIOS ? (
                  <p>
                    En Safari toca el botón{' '}
                    <strong className="text-[var(--studio-text)]">Compartir</strong> y luego
                    selecciona{' '}
                    <strong className="text-[var(--studio-text)]">
                      Añadir a pantalla de inicio
                    </strong>
                    .
                  </p>
                ) : (
                  <>
                    <p>
                      <strong className="text-[var(--studio-text)]">PC (Chrome / Edge):</strong>{' '}
                      haz clic en el ícono de instalar en la barra de direcciones o en Menú →
                      Instalar PixelAnim Studio.
                    </p>
                    <p>
                      <strong className="text-[var(--studio-text)]">Android:</strong> abre el menú
                      del navegador y elige{' '}
                      <strong className="text-[var(--studio-text)]">Instalar aplicación</strong>.
                      También puedes compilar el instalador nativo{' '}
                      <strong className="text-[var(--studio-text)]">.exe / .dmg / .apk</strong>{' '}
                      desde el proyecto{' '}
                      <code className="text-[var(--studio-accent)]">src-tauri</code> incluido.
                    </p>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowGuide(false);
                  if (onAfterAction) onAfterAction();
                }}
                className="mt-4 w-full rounded-xl bg-[var(--studio-accent)] py-2 text-xs font-bold text-[var(--studio-accent-fg)] transition hover:brightness-110"
              >
                Entendido
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        role="menuitem"
        data-testid="btn-install-app"
        onClick={async () => {
          if (isInstallable) {
            const ok = await install();
            if (ok && onShowToast) onShowToast('PixelAnim Studio instalado');
            if (onAfterAction) onAfterAction();
          } else {
            setShowGuide(true);
          }
        }}
        className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-[var(--studio-hover)]"
      >
        {isInstallable ? (
          <Download className="h-4 w-4 shrink-0" />
        ) : (
          <MonitorSmartphone className="h-4 w-4 shrink-0" />
        )}
        <span>{isIOS ? 'Instalar en iPhone / iPad' : 'Instalar app (PC / móvil)'}</span>
      </button>
      {modal}
    </>
  );
};

export const OfflineStatusNotice: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-[90] flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/90 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>Modo sin conexión — tus obras se guardan localmente</span>
    </div>
  );
};
