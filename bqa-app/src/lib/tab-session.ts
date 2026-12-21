const TAB_SESSION_KEY = "bqa_tab_session";
const LOGOUT_PENDING_KEY = "bqa_logout_pending";
const LEGACY_KEYS = ["bqa_token", "bqa_session_start"] as const;
export const SESSION_DURATION_MS = 5 * 60 * 1000;

type TabSession = { token: string; expiresAt: number };

// Used only if browser storage is blocked; never persist the bearer in localStorage.
let memorySession: TabSession | null = null;
let logoutStartedInDocument = false;

export function isLogoutPending(): boolean {
  if (logoutStartedInDocument) return true;
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(LOGOUT_PENDING_KEY) === "1";
  } catch {
    return false;
  }
}

export function beginLogout(): void {
  logoutStartedInDocument = true;
  clearToken();
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(LOGOUT_PENDING_KEY, "1");
  } catch {
    // Keep the current document locked if browser storage is blocked.
  }
}

export function allowSignInAfterReload(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(LOGOUT_PENDING_KEY);
  } catch {
    // The document stays locked until a full navigation.
  }
  // Keep this document locked so late auth responses cannot restore the token.
}

function removeLegacyCredentials() {
  try {
    for (const key of LEGACY_KEYS) window.localStorage.removeItem(key);
  } catch {
    // A browser policy may prevent access to localStorage altogether.
  }
}

function readSession(): TabSession | null {
  if (typeof window === "undefined" || isLogoutPending()) return null;
  removeLegacyCredentials();

  let session = memorySession;
  try {
    const stored = window.sessionStorage.getItem(TAB_SESSION_KEY);
    if (!session && stored !== null) session = JSON.parse(stored) as TabSession | null;
  } catch {
    // Ignore inaccessible storage or a damaged entry.
  }

  if (
    !session || typeof session.token !== "string" || !session.token ||
    !Number.isFinite(session.expiresAt) ||
    session.expiresAt <= Date.now() ||
    session.expiresAt > Date.now() + SESSION_DURATION_MS
  ) {
    clearToken();
    return null;
  }
  return session;
}

export function getToken(): string | null {
  return readSession()?.token ?? null;
}

export function setToken(token: string): void {
  if (typeof window === "undefined" || isLogoutPending()) return;
  removeLegacyCredentials();
  const session = { token, expiresAt: Date.now() + SESSION_DURATION_MS };
  try {
    window.sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(session));
    memorySession = null;
  } catch {
    memorySession = session;
  }
}

export function clearToken(): void {
  memorySession = null;
  if (typeof window === "undefined") return;
  removeLegacyCredentials();
  try {
    window.sessionStorage.removeItem(TAB_SESSION_KEY);
  } catch {
    // No browser storage can be cleared when access is blocked.
  }
}

export function getSessionTimeRemainingMs(): number {
  const session = readSession();
  return session ? Math.max(0, session.expiresAt - Date.now()) : 0;
}
