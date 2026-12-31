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
