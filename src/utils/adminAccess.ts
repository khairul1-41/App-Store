const DEFAULT_ADMIN_ROUTE_SLUG = 'pb-vault-9k4m';
const DISALLOWED_COMMON_SLUGS = new Set([
  'admin',
  'administrator',
  'login',
  'signin',
  'sign-in',
  'panel',
  'dashboard',
  'manage',
  'wp-admin',
  'cpanel',
  'console',
  'backend',
]);

export const ADMIN_LOCKOUT_MAX_ATTEMPTS = 3;
export const ADMIN_LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes
export const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const LOCKOUT_STORAGE_KEY = 'potobox_console_guard_v1';

export interface AdminLockoutState {
  attempts: number;
  lockedUntilMs: number;
}

/**
 * Normalizes and validates a non-obvious admin route slug.
 * Rejects common guessable words (like "admin" or "login") and short strings.
 */
export function normalizeAdminRouteSlug(raw?: string): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/^#\/?/, '')
    .replace(/^\/+/, '')
    .toLowerCase();
  if (!/^[a-z0-9\-]{8,64}$/.test(cleaned)) return DEFAULT_ADMIN_ROUTE_SLUG;
  if (DISALLOWED_COMMON_SLUGS.has(cleaned)) return DEFAULT_ADMIN_ROUTE_SLUG;
  return cleaned;
}

export function getConfiguredAdminRouteSlug(): string {
  try {
    const envVal = import.meta?.env?.VITE_ADMIN_ROUTE_SLUG as string | undefined;
    return normalizeAdminRouteSlug(envVal);
  } catch {
    return DEFAULT_ADMIN_ROUTE_SLUG;
  }
}

export function buildAdminRouteHash(slug: string): string {
  return `#${normalizeAdminRouteSlug(slug)}`;
}

/**
 * Matches only the exact configured secret hash route (ignoring query/trailing slashes).
 */
export function isAdminRouteHash(hash: string, slug: string): boolean {
  const normalizedTarget = normalizeAdminRouteSlug(slug);
  const candidate = (hash || '')
    .trim()
    .replace(/^#\/?/, '')
    .replace(/\/+$/, '')
    .toLowerCase();
  return candidate.length > 0 && candidate === normalizedTarget;
}

export function evaluateAdminLockout(
  state: AdminLockoutState | null | undefined,
  nowMs = Date.now()
): { locked: boolean; waitSeconds: number; attempts: number } {
  const attempts = Math.max(0, Number(state?.attempts) || 0);
  const lockedUntilMs = Math.max(0, Number(state?.lockedUntilMs) || 0);
  if (lockedUntilMs > nowMs) {
    return {
      locked: true,
      waitSeconds: Math.ceil((lockedUntilMs - nowMs) / 1000),
      attempts,
    };
  }
  return { locked: false, waitSeconds: 0, attempts };
}

export function nextLockoutAfterFailure(
  prev: AdminLockoutState | null | undefined,
  nowMs = Date.now()
): AdminLockoutState {
  const current = evaluateAdminLockout(prev, nowMs);
  const baseAttempts = current.locked ? current.attempts : (prev && prev.lockedUntilMs > 0 && prev.lockedUntilMs <= nowMs ? 0 : current.attempts);
  const attempts = baseAttempts + 1;
  if (attempts >= ADMIN_LOCKOUT_MAX_ATTEMPTS) {
    return {
      attempts,
      lockedUntilMs: nowMs + ADMIN_LOCKOUT_DURATION_MS,
    };
  }
  return { attempts, lockedUntilMs: 0 };
}

export function loadAdminLockoutState(): AdminLockoutState {
  if (typeof window === 'undefined') return { attempts: 0, lockedUntilMs: 0 };
  try {
    const raw = window.localStorage.getItem(LOCKOUT_STORAGE_KEY);
    if (!raw) return { attempts: 0, lockedUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<AdminLockoutState>;
    return {
      attempts: Math.max(0, Number(parsed?.attempts) || 0),
      lockedUntilMs: Math.max(0, Number(parsed?.lockedUntilMs) || 0),
    };
  } catch {
    return { attempts: 0, lockedUntilMs: 0 };
  }
}

export function saveAdminLockoutState(state: AdminLockoutState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function clearAdminLockoutState() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCKOUT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
