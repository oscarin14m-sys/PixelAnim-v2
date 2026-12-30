import React from 'react';
import { AlertTriangle, Download, RefreshCw, Trash2 } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
  confirmReset: boolean;
  exportedCount: number | null;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

export function collectPixelAnimBackup(): {
  payload: Record<string, unknown>;
  keyCount: number;
} {
  const data: Record<string, unknown> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith('pixelanim_')) continue;
      const raw = window.localStorage.getItem(key);
      if (raw === null) continue;
      try {
        data[key] = JSON.parse(raw);
      } catch {
        data[key] = raw;
      }
    }
  } catch {
    // Ignore storage access errors (private browsing / quota restrictions)
  }
  const keyCount = Object.keys(data).length;
  return {
    keyCount,
    payload: {
      app: 'PixelAnim Studio',
      version: '0.75',
      exportedAt: new Date().toISOString(),
      keyCount,
      storage: data,
    },
  };
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: '',
      confirmReset: false,
      exportedCount: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado al cargar la aplicación.',
      errorStack: error?.stack ? String(error.stack).split('\n').slice(0, 6).join('\n') : '',
      confirmReset: false,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('PixelAnim ErrorBoundary capturó un error:', error, info.componentStack);
  }

  private handleExportBackup = (): void => {
    const { payload, keyCount } = collectPixelAnimBackup();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pixelanim_respaldo_${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.setState({ exportedCount: keyCount });
  };

  private handleRetry = (): void => {
    this.setState({
      hasError: false,
      errorMessage: '',
      errorStack: '',
      confirmReset: false,
      exportedCount: null,
    });
  };

  private handleResetAndReload = (): void => {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith('pixelanim_')) {
          toRemove.push(key);
        }
      }
      for (const key of toRemove) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage removal errors
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        data-testid="error-boundary-screen"
        className="flex h-full w-full items-center justify-center overflow-y-auto bg-[var(--studio-bg)] p-4 text-[var(--studio-text)]"
      >
        <div className="flex w-full max-w-lg flex-col gap-4 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-5 shadow-2xl sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-bold text-[var(--studio-text)]">
                Algo salió mal al cargar PixelAnim
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[var(--studio-muted)]">
                Se detectó un problema al abrir un proyecto guardado o renderizar la interfaz.
                Puedes exportar tus datos en JSON antes de reiniciar para no perder tus obras.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--studio-muted)]">
              Detalle del error
            </div>
            <div className="mt-1 break-words font-mono text-xs text-rose-300">
              {this.state.errorMessage}
            </div>
            {this.state.errorStack && (
              <pre className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-[10px] leading-snug text-[var(--studio-muted)]">
                {this.state.errorStack}
              </pre>
            )}
          </div>

          {this.state.exportedCount !== null && (
            <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              Respaldo exportado correctamente ({this.state.exportedCount}{' '}
              {this.state.exportedCount === 1 ? 'registro guardado' : 'registros guardados'}).
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={this.handleExportBackup}
              data-testid="error-export-json"
              className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--studio-accent)] px-4 py-2 text-xs font-bold text-[var(--studio-accent-fg)] transition hover:brightness-110"
            >
              <Download className="h-4 w-4" />
              Exportar respaldo JSON
            </button>
            <button
              type="button"
              onClick={this.handleRetry}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--studio-hover)]"
            >
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </button>
          </div>

          <div className="border-t border-[var(--studio-border)] pt-3">
            {this.state.confirmReset ? (
              <div className="flex flex-col gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3">
                <p className="text-xs text-rose-200">
                  Se borrarán los proyectos y ajustes locales de este navegador y se recargará la app.
                  Asegúrate de haber exportado tu respaldo JSON primero.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={this.handleResetAndReload}
                    data-testid="error-confirm-reset"
                    className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Sí, reiniciar y recargar
                  </button>
                  <button
                    type="button"
                    onClick={() => this.setState({ confirmReset: false })}
                    className="flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--studio-hover)]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => this.setState({ confirmReset: true })}
                data-testid="error-reset-trigger"
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] px-3 py-2 text-xs font-semibold text-[var(--studio-muted)] transition hover:border-rose-400/50 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Reiniciar datos guardados y recargar
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
