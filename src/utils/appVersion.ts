/**
 * App version metadata and silent update-check helpers.
 * Checks GitHub Releases API (zero cost, works on Desktop EXE, Android APK, PWA, and HTML)
 * or a custom `{ version, downloadUrl, notes }` JSON endpoint.
 * Never throws or spams the console when offline or when no release is published yet.
 */

export const APP_VERSION = '0.83';
export const UPDATE_REPO = 'oscarin14m-sys/PixelAnim-v2';
export const UPDATE_CHECK_URL = `https://api.github.com/repos/${UPDATE_REPO}/releases?per_page=10`;
export const UPDATE_FALLBACK_URL = `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`;
export const RELEASES_PAGE_URL = `https://github.com/${UPDATE_REPO}/releases`;
export const UPDATE_DISMISS_STORAGE_KEY = 'pixelanim_dismissed_update_version';
export const UPDATE_CACHE_STORAGE_KEY = 'pixelanim_update_check_cache';
const UPDATE_CHECK_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes

export interface ReleaseAssetInfo {
  name: string;
  url: string;
  size?: number;
}

export interface AvailableUpdateInfo {
  version: string;
  downloadUrl: string;
  notes?: string;
  assets?: ReleaseAssetInfo[];
}

export interface UpdateCheckResult {
  status: 'update' | 'up-to-date' | 'offline' | 'error';
  update: AvailableUpdateInfo | null;
}

export function normalizeVersionTag(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^[vV]/, '')
    .replace(/[^0-9.]/g, '');
}

/**
 * Compares dotted numeric versions (`"0.82"` vs `"0.83"` vs `"1.0.0"`).
 * Returns `1` if `a > b`, `-1` if `a < b`, or `0` if equal.
 */
export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  const pa = normalizeVersionTag(a)
    .split('.')
    .filter(Boolean)
    .map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersionTag(b)
    .split('.')
    .filter(Boolean)
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 2);
  for (let i = 0; i < len; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

const ALLOWED_ASSET_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

const ALLOWED_ASSET_EXT_RE = /\.(exe|msi|apk|dmg|appimage|deb|zip)$/i;

function isSafeHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isAllowedUpdateAssetUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_ASSET_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function parseReleaseAssets(rawAssets: unknown): ReleaseAssetInfo[] {
  if (!Array.isArray(rawAssets)) return [];
  const list: ReleaseAssetInfo[] = [];
  for (const item of rawAssets) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    const url = obj.browser_download_url ?? obj.url;
    if (!name || !ALLOWED_ASSET_EXT_RE.test(name)) continue;
    if (!isAllowedUpdateAssetUrl(url)) continue;
    const size = typeof obj.size === 'number' && Number.isFinite(obj.size) && obj.size > 0 ? obj.size : undefined;
    list.push({ name, url, size });
  }
  return list;
}

export type UpdateOsHint = 'windows' | 'android' | 'macos' | 'linux' | 'unknown';

export function detectUpdateOsHint(): UpdateOsHint {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = (navigator.userAgent || '').toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/windows|win32|win64/.test(ua)) return 'windows';
  if (/macintosh|mac os x/.test(ua)) return 'macos';
  if (/linux|x11/.test(ua)) return 'linux';
  return 'unknown';
}

/**
 * Picks the best direct binary installer asset for the user's operating system.
 * Returns `null` if the release does not publish a matching downloadable asset.
 */
export function selectUpdateAsset(
  update: AvailableUpdateInfo,
  osHint: UpdateOsHint = detectUpdateOsHint()
): ReleaseAssetInfo | null {
  const assets = update.assets ?? [];
  if (assets.length === 0) {
    // Custom JSON endpoint may pass a direct binary downloadUrl
    if (isAllowedUpdateAssetUrl(update.downloadUrl)) {
      try {
        const pathname = new URL(update.downloadUrl).pathname;
        const tail = pathname.split('/').pop() || '';
        if (tail && ALLOWED_ASSET_EXT_RE.test(tail)) {
          return { name: tail, url: update.downloadUrl };
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  const pickByPatterns = (patterns: RegExp[]): ReleaseAssetInfo | null => {
    for (const re of patterns) {
      const match = assets.find((a) => re.test(a.name));
      if (match) return match;
    }
    return null;
  };

  if (osHint === 'android') {
    return pickByPatterns([/universal.*\.apk$/i, /arm64.*\.apk$/i, /\.apk$/i]);
  }
  if (osHint === 'windows') {
    return pickByPatterns([/setup.*\.exe$/i, /x64.*\.exe$/i, /\.exe$/i, /\.msi$/i]);
  }
  if (osHint === 'macos') {
    return pickByPatterns([/aarch64.*\.dmg$/i, /\.dmg$/i]);
  }
  if (osHint === 'linux') {
    return pickByPatterns([/\.appimage$/i, /\.deb$/i]);
  }

  return pickByPatterns([/\.exe$/i, /\.apk$/i, /\.msi$/i, /\.dmg$/i, /\.appimage$/i, /\.deb$/i]);
}

function parseSingleReleaseItem(
  item: unknown,
  currentVersion: string
): AvailableUpdateInfo | null {
  if (!item || typeof item !== 'object') return null;
  const obj = item as Record<string, unknown>;
  // Skip unpublished drafts or prereleases
  if (obj.draft === true || obj.prerelease === true) return null;

  const rawTag =
    typeof obj.tag_name === 'string'
      ? obj.tag_name
      : typeof obj.version === 'string'
        ? obj.version
        : '';
  const latest = normalizeVersionTag(rawTag);
  if (!latest || compareVersions(latest, currentVersion) <= 0) return null;

  const candidateUrl = obj.downloadUrl ?? obj.html_url;
  const downloadUrl = isSafeHttpsUrl(candidateUrl) ? candidateUrl : RELEASES_PAGE_URL;
  const rawNotes =
    typeof obj.body === 'string'
      ? obj.body
      : typeof obj.notes === 'string'
        ? obj.notes
        : '';
  const notes = rawNotes.trim().split('\n')[0]?.slice(0, 140) || undefined;
  const assets = parseReleaseAssets(obj.assets);

  return assets.length > 0
    ? { version: latest, downloadUrl, notes, assets }
    : { version: latest, downloadUrl, notes };
}

/**
 * Parses either a GitHub Releases API payload (array or single object: `tag_name`, `html_url`, `body`, `assets`)
 * or a custom JSON payload (`version`, `downloadUrl`, `notes`, `assets`).
 * For arrays, ignores drafts/prereleases and picks the highest published version.
 */
export function parseUpdateCheckResponse(
  payload: unknown,
  currentVersion: string = APP_VERSION
): AvailableUpdateInfo | null {
  if (Array.isArray(payload)) {
    let best: AvailableUpdateInfo | null = null;
    for (const item of payload) {
      const parsed = parseSingleReleaseItem(item, currentVersion);
      if (parsed && (!best || compareVersions(parsed.version, best.version) > 0)) {
        best = parsed;
      }
    }
    return best;
  }
  return parseSingleReleaseItem(payload, currentVersion);
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function checkForAppUpdateDetailed(options?: {
  force?: boolean;
  url?: string;
  currentVersion?: string;
}): Promise<UpdateCheckResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', update: null };
  }

  const currentVersion = options?.currentVersion ?? APP_VERSION;
  const url = options?.url ?? UPDATE_CHECK_URL;
  const force = Boolean(options?.force);

  if (!force && typeof localStorage !== 'undefined') {
    try {
      const cachedRaw = localStorage.getItem(UPDATE_CACHE_STORAGE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as {
          checkedAt?: number;
          update?: AvailableUpdateInfo | null;
        };
        if (cached.checkedAt && Date.now() - cached.checkedAt < UPDATE_CHECK_COOLDOWN_MS) {
          if (cached.update && compareVersions(cached.update.version, currentVersion) > 0) {
            return { status: 'update', update: cached.update };
          }
          return { status: 'up-to-date', update: null };
        }
      }
    } catch {
      // Ignore storage parsing errors
    }
  }

  const urls = options?.url ? [url] : [url, UPDATE_FALLBACK_URL];
  let succeeded = false;
  let update: AvailableUpdateInfo | null = null;

  for (const targetUrl of urls) {
    try {
      const json = await fetchJsonWithTimeout(targetUrl);
      update = parseUpdateCheckResponse(json, currentVersion);
      succeeded = true;
      break;
    } catch {
      // Try fallback endpoint
    }
  }

  if (!succeeded) {
    return { status: 'error', update: null };
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        UPDATE_CACHE_STORAGE_KEY,
        JSON.stringify({ checkedAt: Date.now(), update })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  return update ? { status: 'update', update } : { status: 'up-to-date', update: null };
}

export async function checkForAppUpdate(options?: {
  force?: boolean;
  url?: string;
  currentVersion?: string;
}): Promise<AvailableUpdateInfo | null> {
  const result = await checkForAppUpdateDetailed(options);
  return result.update;
}

export function getDismissedUpdateVersion(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(UPDATE_DISMISS_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function dismissUpdateVersion(version: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(UPDATE_DISMISS_STORAGE_KEY, normalizeVersionTag(version));
  } catch {
    // Ignore storage quota errors
  }
}
