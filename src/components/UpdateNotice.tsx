import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  APP_VERSION,
  AvailableUpdateInfo,
  UpdateCheckResult,
  checkForAppUpdateDetailed,
  dismissUpdateVersion,
  getDismissedUpdateVersion,
} from '../utils/appVersion';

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

export const UpdatePendingBanner: React.FC<{
  update: AvailableUpdateInfo | null;
  onDismiss: () => void;
}> = ({ update, onDismiss }) => {
  if (!update) return null;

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
        <div className="mt-2 flex items-center gap-2">
          <a
            href={update.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="link-download-update"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--studio-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--studio-accent-fg)] transition hover:brightness-110"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            <span>Descargar</span>
          </a>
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
