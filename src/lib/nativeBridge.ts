interface YapNativeBridge {
  setSession?: (token: string) => void;
  getSession?: () => string;
  clearSession?: () => void;
  requestBatteryUnrestricted?: () => void;
}

function getNativeBridge(): YapNativeBridge | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { YapNative?: YapNativeBridge }).YapNative;
  return candidate && typeof candidate === 'object' ? candidate : null;
}

export function getNativeSession(): string | null {
  try {
    const raw = getNativeBridge()?.getSession?.();
    return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function syncNativeSession(token: string | null) {
  try {
    const bridge = getNativeBridge();
    if (!bridge) return;
    if (token) {
      bridge.setSession?.(token);
    } else {
      bridge.clearSession?.();
    }
  } catch {
    // ignore outside native wrapper
  }
}

export function requestNativeBatteryExemption() {
  try {
    getNativeBridge()?.requestBatteryUnrestricted?.();
  } catch {
    // ignore outside native wrapper
  }
}
