/**
 * App version metadata and silent update-check helpers.
 * Checks GitHub Releases API (zero cost, works on Desktop EXE, Android APK, PWA, and HTML)
 * or a custom `{ version, downloadUrl, notes }` JSON endpoint.
 * Never throws or spams the console when offline or when no release is published yet.
 */

export const APP_VERSION = '0.80';
export const UPDATE_REPO = 'oscarin14m-sys/PixelAnim-v2';
export const UPDATE_CHECK_URL = `https://api.github.com/repos/${UPDATE_REPO}/releases?per_page=10`;
export const UPDATE_FALLBACK_URL = `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`;
export const RELEASES_PAGE_URL = `https://github.com/${UPDATE_REPO}/releases`;
export const UPDATE_DISMISS_STORAGE_KEY = 'pixelanim_dismissed_update_version';
export const UPDATE_CACHE_STORAGE_KEY = 'pixelanim_update_check_cache';
const UPDATE_CHECK_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes

export interface AvailableUpdateInfo {
  version: string;
  downloadUrl: string;
  notes?: string;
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
 * Compares dotted numeric versions (`"0.80"` vs `"0.81"` vs `"1.0.0"`).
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

function isSafeHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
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

  return { version: latest, downloadUrl, notes };
}

/**
 * Parses either a GitHub Releases API payload (array or single object: `tag_name`, `html_url`, `body`)
 * or a custom JSON payload (`version`, `downloadUrl`, `notes`).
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
