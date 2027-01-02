/**
 * Unified native runtime bridge for PixelAnim Studio.
 * - Inside Tauri v2 (Windows/macOS/Linux/Android APK), calls real Rust commands
 *   via `window.__TAURI_INTERNALS__.invoke`.
 * - Inside browsers, PWAs, AI Studio preview, and standalone `.html` files,
 *   automatically falls back to browser APIs with zero errors.
 */

export type RuntimeKind = 'tauri-desktop' | 'tauri-android' | 'tauri-ios' | 'pwa' | 'browser';

export interface RuntimePlatformInfo {
  kind: RuntimeKind;
  isTauri: boolean;
  isMobileOS: boolean;
  supportsDiskTileSwap: boolean;
  supportsNativeFileDialog: boolean;
}

interface TauriInternals {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

function getTauriInternals(): TauriInternals | null {
  if (typeof window === 'undefined') return null;
  const internals = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__;
  if (internals && typeof internals.invoke === 'function') return internals;
  return null;
}

export function detectRuntimePlatform(): RuntimePlatformInfo {
  if (typeof window === 'undefined') {
    return {
      kind: 'browser',
      isTauri: false,
      isMobileOS: false,
      supportsDiskTileSwap: false,
      supportsNativeFileDialog: false,
    };
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const isAndroid = /android/.test(ua);
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isMobileOS = isAndroid || isIOS;
  const isTauri = !!getTauriInternals();

  if (isTauri) {
    return {
      kind: isAndroid ? 'tauri-android' : isIOS ? 'tauri-ios' : 'tauri-desktop',
      isTauri: true,
      isMobileOS,
      supportsDiskTileSwap: true,
      supportsNativeFileDialog: true,
    };
  }

  const isStandalone =
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  return {
    kind: isStandalone ? 'pwa' : 'browser',
    isTauri: false,
    isMobileOS,
    supportsDiskTileSwap: false,
    supportsNativeFileDialog: false,
  };
}

export async function invokeNative<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  const tauri = getTauriInternals();
  if (!tauri) return null;
  return tauri.invoke<T>(cmd, args);
}

/**
 * Persists a canvas tile to the native Rust SSD scratch cache when running in Tauri.
 * Returns `false` in browser/preview mode so callers keep tiles in memory.
 */
export async function nativeWriteTile(
  projectId: string,
  layerId: string,
  tx: number,
  ty: number,
  bytes: Uint8Array
): Promise<boolean> {
  const tauri = getTauriInternals();
  if (!tauri) return false;
  await tauri.invoke('write_tile', {
    projectId,
    layerId,
    tx,
    ty,
    bytes: Array.from(bytes),
  });
  return true;
}

/**
 * Loads a swapped canvas tile from the native Rust SSD scratch cache.
 */
export async function nativeReadTile(
  projectId: string,
  layerId: string,
  tx: number,
  ty: number
): Promise<Uint8Array | null> {
  const tauri = getTauriInternals();
  if (!tauri) return null;
  const res = await tauri.invoke<number[] | null>('read_tile', {
    projectId,
    layerId,
    tx,
    ty,
  });
  if (!res) return null;
  return Uint8Array.from(res);
}

/**
 * Removes all scratch-disk tiles for a closed or deleted project.
 */
export async function nativeClearProjectTiles(projectId: string): Promise<boolean> {
  const tauri = getTauriInternals();
  if (!tauri) return false;
  await tauri.invoke('clear_project_tiles', { projectId });
  return true;
}

/**
 * Writes an exported file natively in Tauri (or returns false so web download fallback runs).
 */
export async function nativeSaveExportFile(fileName: string, bytes: Uint8Array): Promise<string | null> {
  const tauri = getTauriInternals();
  if (!tauri) return null;
  return tauri.invoke<string>('save_export_file', {
    fileName,
    bytes: Array.from(bytes),
  });
}

export interface NativeSystemInfo {
  os: string;
  arch: string;
  cacheDir: string;
  availableThreads: number;
}

export async function getNativeSystemInfo(): Promise<NativeSystemInfo | null> {
  return invokeNative<NativeSystemInfo>('get_system_info');
}

export interface UpdateDownloadProgress {
  fileName: string;
  downloadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
  done: boolean;
  path: string | null;
  error: string | null;
}

interface TauriEventInternals {
  transformCallback?: (cb: (ev: { payload: UpdateDownloadProgress }) => void, once?: boolean) => number;
  unregisterCallback?: (id: number) => void;
}

async function listenUpdateProgress(
  onProgress: (progress: UpdateDownloadProgress) => void
): Promise<(() => void) | null> {
  const win = window as unknown as {
    __TAURI_INTERNALS__?: TauriInternals & TauriEventInternals;
  };
  const internals = win.__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== 'function' || typeof internals.transformCallback !== 'function') {
    return null;
  }
  const handlerId = internals.transformCallback((ev) => {
    if (ev && ev.payload) onProgress(ev.payload);
  });
  try {
    const eventId = await internals.invoke<number>('plugin:event|listen', {
      event: 'update-download-progress',
      target: { kind: 'Any' },
      handler: handlerId,
    });
    return () => {
      void internals.invoke('plugin:event|unlisten', {
        event: 'update-download-progress',
        eventId,
      }).catch(() => {});
      internals.unregisterCallback?.(handlerId);
    };
  } catch {
    internals.unregisterCallback?.(handlerId);
    return null;
  }
}

/**
 * Downloads a release installer directly inside the Tauri app (never launching Edge/external browser).
 * Emits live progress updates via `onProgress`. Returns the saved file path on success.
 */
export async function nativeDownloadUpdate(
  url: string,
  fileName: string,
  onProgress?: (progress: UpdateDownloadProgress) => void
): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const tauri = getTauriInternals();
  if (!tauri) return { ok: false, error: 'NOT_TAURI' };

  const unlisten = onProgress ? await listenUpdateProgress(onProgress) : null;
  try {
    const savedPath = await tauri.invoke<string>('download_update_file', { url, fileName });
    return { ok: true, path: savedPath };
  } catch (err) {
    return {
      ok: false,
      error: typeof err === 'string' ? err : err instanceof Error ? err.message : 'Error al descargar',
    };
  } finally {
    unlisten?.();
  }
}

export async function nativeOpenDownloadedFile(
  path: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const tauri = getTauriInternals();
  if (!tauri) return { ok: false, error: 'NOT_TAURI' };
  try {
    await tauri.invoke('open_downloaded_file', { path });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: typeof err === 'string' ? err : err instanceof Error ? err.message : 'No se pudo abrir',
    };
  }
}

export async function nativeRevealInFolder(path: string): Promise<boolean> {
  const tauri = getTauriInternals();
  if (!tauri) return false;
  try {
    await tauri.invoke('reveal_in_folder', { path });
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens an external http(s) URL in the OS default browser when running inside Tauri.
 * Returns `true` if the native Rust opener succeeded, or `false` so callers can fall back.
 */
export async function nativeOpenExternalUrl(url: string): Promise<boolean> {
  const tauri = getTauriInternals();
  if (!tauri) return false;
  try {
    await tauri.invoke('open_external_url', { url });
    return true;
  } catch {
    return false;
  }
}
