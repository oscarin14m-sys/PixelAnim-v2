import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Copy,
  FolderOpen,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  APP_VERSION,
  AvailableUpdateInfo,
  UpdateCheckResult,
  checkForAppUpdateDetailed,
  dismissUpdateVersion,
  getDismissedUpdateVersion,
  selectUpdateAsset,
} from '../utils/appVersion';
import {
  detectRuntimePlatform,
  nativeDownloadUpdate,
  nativeOpenDownloadedFile,
  nativeRevealInFolder,
} from '../utils/nativePlatform';

export function useAppUpdateCheck() {
  const [update, setUpdate] = useState<AvailableUpdateInfo | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;
    void checkForAppUpdateDetailed().then((res) => {
      if (!active || !res.update) return;
      if (getDismissedUpdateVersion() === res.update.version) return;
      setUpdate(res.update);
    });
    return () => {
      active = false;
    };
  }, []);

  const checkNow = useCallback(async (): Promise<UpdateCheckResult> => {
    setChecking(true);
    try {
      const res = await checkForAppUpdateDetailed({ force: true });
      if (res.status === 'update' && res.update) {
        setUpdate(res.update);
      } else if (res.status === 'up-to-date') {
        setUpdate(null);
      }
      return res;
    } finally {
      setChecking(false);
    }
  }, []);

  const dismiss = useCallback(() => {
    if (update) dismissUpdateVersion(update.version);
    setUpdate(null);
  }, [update]);

  return { update, checking, checkNow, dismiss };
}

function formatBytesMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

type DownloadPhase = 'idle' | 'downloading' | 'done' | 'error';

export const UpdatePendingBanner: React.FC<{
  update: AvailableUpdateInfo | null;
  onDismiss: () => void;
}> = ({ update, onDismiss }) => {
  const [copied, setCopied] = useState(false);
  const [phase, setPhase] = useState<DownloadPhase>('idle');
  const [progressPct, setProgressPct] = useState<number | null>(null);
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState<number | null>(null);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showUrlFallback, setShowUrlFallback] = useState(false);

  useEffect(() => {
    setCopied(false);
    setPhase('idle');
    setProgressPct(null);
    setDownloadedBytes(0);
    setTotalBytes(null);
    setSavedPath(null);
    setStatusMsg(null);
    setShowUrlFallback(false);
  }, [update?.version]);

  if (!update) return null;

  const targetAsset = selectUpdateAsset(update);
  const fallbackUrl = targetAsset?.url || update.downloadUrl;

  const handleCopy = async () => {
    const ok = await copyTextSafe(fallbackUrl);
    if (ok) {
      setCopied(true);
      setStatusMsg('Enlace copiado al portapapeles.');
      window.setTimeout(() => setCopied(false), 2400);
    } else {
      setShowUrlFallback(true);
    }
  };

  const handleBrowserStreamDownload = async (assetUrl: string, assetName: string) => {
    setPhase('downloading');
    setProgressPct(0);
    setDownloadedBytes(0);
    setTotalBytes(targetAsset?.size ?? null);
    setStatusMsg(`Descargando ${assetName} dentro de la app...`);
    try {
      const res = await fetch(assetUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const contentLen = Number(res.headers.get('content-length') || '0') || targetAsset?.size || 0;
      if (contentLen > 0) setTotalBytes(contentLen);

      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            setDownloadedBytes(received);
            if (contentLen > 0) {
              setProgressPct(Math.min(99, Math.round((received * 100) / contentLen)));
            }
          }
        }
        const blob = new Blob(chunks as BlobPart[]);
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = assetName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
      } else {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = assetName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
      }

      setProgressPct(100);
      setPhase('done');
      setStatusMsg(`Descarga lista: ${assetName}`);
    } catch {
      setPhase('error');
      setShowUrlFallback(true);
      setStatusMsg('El servidor bloqueó la descarga directa en navegador. Copia el enlace abajo.');
    }
  };

  const handleDownloadClick = async () => {
    if (phase === 'downloading') return;
    const platform = detectRuntimePlatform();

    if (!targetAsset) {
      setPhase('error');
      setShowUrlFallback(true);
      setStatusMsg(
        'Este release aún no incluye el archivo instalador directo para tu dispositivo. Copia el enlace para ver los archivos.'
      );
      return;
    }

    if (!platform.isTauri) {
      await handleBrowserStreamDownload(targetAsset.url, targetAsset.name);
      return;
    }

    // Native in-app HTTPS download via Rust (zero Edge / external browser)
    setPhase('downloading');
    setProgressPct(0);
    setDownloadedBytes(0);
    setTotalBytes(targetAsset.size ?? null);
    setSavedPath(null);
    setShowUrlFallback(false);
    setStatusMsg(`Descargando ${targetAsset.name}...`);

    const result = await nativeDownloadUpdate(targetAsset.url, targetAsset.name, (prog) => {
      setDownloadedBytes(prog.downloadedBytes);
      if (prog.totalBytes) setTotalBytes(prog.totalBytes);
      if (prog.percent !== null) setProgressPct(prog.percent);
      if (prog.error) {
        setStatusMsg(prog.error);
      }
    });

    if (result.ok) {
      setPhase('done');
      setProgressPct(100);
      setSavedPath(result.path);
      setStatusMsg(
        platform.kind === 'tauri-android'
          ? `APK guardada en Descargas (${targetAsset.name}). Ábrela desde tu carpeta Descargas para instalar.`
          : `Descarga completada: ${targetAsset.name}`
      );
    } else {
      setPhase('error');
      setShowUrlFallback(true);
      setStatusMsg(result.error || 'No se pudo descargar la actualización.');
    }
  };

  const handleInstallOpen = async () => {
    if (!savedPath) return;
    const res = await nativeOpenDownloadedFile(savedPath);
    if (!res.ok) {
      if (res.error === 'ANDROID_OPEN_MANUAL') {
        setStatusMsg('Abre la carpeta Descargas de tu teléfono y toca el archivo APK para instalar.');
      } else {
        setStatusMsg(res.error);
      }
    } else {
      setStatusMsg('Iniciando instalador...');
    }
  };

  const handleRevealFolder = async () => {
    if (!savedPath) return;
    const ok = await nativeRevealInFolder(savedPath);
    if (!ok) {
      setStatusMsg(`Guardado en: ${savedPath}`);
    }
  };

  return (
    <div
      role="status"
      data-testid="banner-update-pending"
      className="fixed bottom-4 right-4 z-[95] flex max-w-sm items-start gap-3 rounded-2xl border border-[var(--studio-accent)]/60 bg-[var(--studio-panel)] p-3.5 shadow-2xl"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--studio-accent)]/15 text-[var(--studio-accent)]">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-[var(--studio-text)]">
          Actualización pendiente · v{update.version}
        </div>
        <p className="mt-0.5 text-[11px] leading-snug text-[var(--studio-muted)]">
          {update.notes || `Tienes v${APP_VERSION}. Hay una versión más reciente disponible.`}
        </p>

        {phase === 'downloading' && (
          <div className="mt-2" data-testid="update-download-progress">
            <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--studio-text)]">
              <span>{progressPct !== null ? `${progressPct}%` : 'Descargando...'}</span>
              <span className="font-mono text-[var(--studio-muted)]">
                {formatBytesMB(downloadedBytes)}
                {totalBytes ? ` / ${formatBytesMB(totalBytes)}` : ''}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--studio-surface)]">
              <div
                className="h-full rounded-full bg-[var(--studio-accent)] transition-all duration-150"
                style={{ width: `${progressPct !== null ? Math.max(4, progressPct) : 35}%` }}
              />
            </div>
          </div>
        )}

        {statusMsg && (
          <p
            className={`mt-1 text-[10px] font-semibold ${
              phase === 'error' ? 'text-amber-300' : 'text-emerald-300'
            }`}
            data-testid="text-update-status"
          >
            {statusMsg}
          </p>
        )}

        {showUrlFallback && (
          <input
            type="text"
            readOnly
            value={fallbackUrl}
            onFocus={(ev) => ev.currentTarget.select()}
            aria-label="Enlace de descarga"
            className="mt-1.5 w-full rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 font-mono text-[10px] text-[var(--studio-text)] outline-none"
          />
        )}

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {phase === 'done' && savedPath ? (
            <>
              <button
                type="button"
                onClick={() => void handleInstallOpen()}
                data-testid="btn-install-update"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:brightness-110"
              >
                <Play className="h-3 w-3" />
                <span>Instalar</span>
              </button>
              <button
                type="button"
                onClick={() => void handleRevealFolder()}
                data-testid="btn-reveal-update"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--studio-text)] transition hover:bg-[var(--studio-hover)]"
              >
                <FolderOpen className="h-3 w-3" />
                <span>Carpeta</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={phase === 'downloading'}
              onClick={() => void handleDownloadClick()}
              data-testid="link-download-update"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--studio-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--studio-accent-fg)] transition hover:brightness-110 disabled:opacity-65"
            >
              {phase === 'downloading' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowDownToLine className="h-3.5 w-3.5" />
              )}
              <span>{phase === 'downloading' ? 'Descargando...' : 'Descargar'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            data-testid="btn-copy-update-link"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--studio-text)] transition hover:bg-[var(--studio-hover)]"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--studio-muted)] transition hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]"
          >
            Más tarde
          </button>
        </div>
      </div>
      <button
        type="button"
        aria-label="Ocultar aviso de actualización"
        onClick={onDismiss}
        className="rounded-md p-0.5 text-[var(--studio-muted)] transition hover:text-[var(--studio-text)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

export const CheckUpdateMenuItem: React.FC<{
  checking: boolean;
  hasUpdate: boolean;
  latestVersion?: string;
  onCheckNow: () => Promise<UpdateCheckResult>;
  onAfterAction?: () => void;
  onShowToast?: (msg: string) => void;
}> = ({ checking, hasUpdate, latestVersion, onCheckNow, onAfterAction, onShowToast }) => {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={checking}
      data-testid="btn-check-updates"
      onClick={async () => {
        const res = await onCheckNow();
        if (onShowToast) {
          if (res.status === 'update' && res.update) {
            onShowToast(`Actualización pendiente: v${res.update.version}`);
          } else if (res.status === 'offline') {
            onShowToast('Sin conexión a internet para buscar actualizaciones');
          } else if (res.status === 'error') {
            onShowToast('No se pudo conectar con GitHub para buscar actualizaciones');
          } else {
            onShowToast(`Ya tienes la última versión (v${APP_VERSION})`);
          }
        }
        if (onAfterAction) onAfterAction();
      }}
      className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--studio-text)] transition hover:bg-[var(--studio-hover)] disabled:opacity-60"
    >
      <span className="flex items-center gap-2.5">
        <RefreshCw
          className={`h-4 w-4 shrink-0 text-[var(--studio-accent)] ${checking ? 'animate-spin' : ''}`}
        />
        <span>{checking ? 'Buscando actualización...' : 'Buscar actualizaciones'}</span>
      </span>
      {hasUpdate && latestVersion && (
        <span className="rounded-full bg-[var(--studio-accent)]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--studio-accent)]">
          v{latestVersion}
        </span>
      )}
    </button>
  );
};
