/**
 * App version metadata and silent update-check helpers.
 * Checks GitHub Releases API (zero cost, works on Desktop EXE, Android APK, PWA, and HTML)
 * or a custom `{ version, downloadUrl, notes }` JSON endpoint.
 * Never throws or spams the console when offline or when no release is published yet.
 */

export const APP_VERSION = '0.75';
export const UPDATE_REPO = 'oscarin14m-sys/PixelAnim-v2';
export const UPDATE_CHECK_URL = `https://api.github.com/repos/${UPDATE_REPO}/releases?per_page=1`;
export const RELEASES_PAGE_URL = `https://github.com/${UPDATE_REPO}/releases`;
export const UPDATE_DISMISS_STORAGE_KEY = 'pixelanim_dismissed_update_version';
export const UPDATE_CACHE_STORAGE_KEY = 'pixelanim_update_check_cache';
const UPDATE_CHECK_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours

export interface AvailableUpdateInfo {
  version: string;
  downloadUrl: string;
  notes?: string;
}

export function normalizeVersionTag(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^[vV]/, '')
    .replace(/[^0-9.]/g, '');
}

/**
 * Compares dotted numeric versions (`"0.75"` vs `"0.80"` vs `"1.0.0"`).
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

/**
 * Parses either a GitHub Releases API payload (`tag_name`, `html_url`, `body`)
 * or a custom JSON payload (`version`, `downloadUrl`, `notes`).
 */
export function parseUpdateCheckResponse(
  payload: unknown,
  currentVersion: string = APP_VERSION
): AvailableUpdateInfo | null {
  const item = Array.isArray(payload) ? payload[0] : payload;
  if (!item || typeof item !== 'object') return null;
  const obj = item as Record<string, unknown>;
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

export async function checkForAppUpdate(options?: {
  force?: boolean;
  url?: string;
  currentVersion?: string;
}): Promise<AvailableUpdateInfo | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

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
            return cached.update;
          }
          return null;
        }
      }
    } catch {
      // Ignore storage parsing errors
    }
  }

  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as unknown;
    const update = parseUpdateCheckResponse(json, currentVersion);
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
    return update;
  } catch {
    return null;
  }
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
