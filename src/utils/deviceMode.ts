export type DeviceMode = 'mobile' | 'desktop';

export const STORAGE_DEVICE_MODE = 'pixelanim_device_v1';

export function normalizeDeviceMode(raw: unknown): DeviceMode | null {
  if (raw === 'mobile' || raw === 'desktop') return raw;
  return null;
}

export function resolveDefaultDeviceMode(viewportWidth: number): DeviceMode {
  return viewportWidth < 768 ? 'mobile' : 'desktop';
}

export function loadDeviceMode(): DeviceMode {
  try {
    const raw = localStorage.getItem(STORAGE_DEVICE_MODE);
    const normalized = normalizeDeviceMode(raw);
    if (normalized) return normalized;
  } catch {
    // Ignore storage issues
  }
  if (typeof window !== 'undefined') {
    return resolveDefaultDeviceMode(window.innerWidth);
  }
  return 'desktop';
}

export function saveDeviceMode(mode: DeviceMode): void {
  try {
    localStorage.setItem(STORAGE_DEVICE_MODE, mode);
  } catch {
    // Ignore storage issues
  }
}
