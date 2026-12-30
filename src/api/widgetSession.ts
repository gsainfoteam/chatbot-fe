const TOKEN = "widgetSessionToken";
const EXPIRES_AT = "widgetSessionTokenExpiresAt";
export const SESSION_EXPIRY_HEADER = "X-Widget-Session-Expires-At";

// storage events only reach other documents.
const listeners = new Set<() => void>();
function notify() {
  for (const listener of listeners) listener();
}

export function getSessionExpiresAt(): number | null {
  const value = Number(localStorage.getItem(EXPIRES_AT));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function getSessionToken(): string | null {
  const expiresAt = getSessionExpiresAt();
  return expiresAt && expiresAt > Date.now() ? localStorage.getItem(TOKEN) : null;
}

export function saveSessionToken(token: string, expiresIn: number) {
  localStorage.setItem(TOKEN, token);
  localStorage.setItem(EXPIRES_AT, String(Date.now() + expiresIn * 1000));
  notify();
}

export function clearSessionToken(expectedToken: string | null) {
  if (!expectedToken || localStorage.getItem(TOKEN) !== expectedToken) return;
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(EXPIRES_AT);
  notify();
}

export function syncSessionExpiry(token: string | null, status: number, header: unknown) {
  if (!token || status === 401 || typeof header !== "string") return;
  // Date.parse also accepts unrelated strings such as "1" or "2099".
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(header)) return;
  const expiresAt = Date.parse(header);
  if (!Number.isFinite(expiresAt) || expiresAt <= (getSessionExpiresAt() ?? 0)) return;
  if (localStorage.getItem(TOKEN) !== token) return;
  localStorage.setItem(EXPIRES_AT, String(expiresAt));
  notify();
}

/** Re-read both keys even if a throttled timer runs before the storage event. */
export function watchWidgetSession(onChange: (token: string | null, expiresAt: number | null) => void) {
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    clearTimeout(timer);
    const token = localStorage.getItem(TOKEN);
    const expiresAt = getSessionExpiresAt();
    if (!token || !expiresAt) {
      onChange(null, null);
      return;
    }
    timer = setTimeout(() => {
      if (localStorage.getItem(TOKEN) !== token || getSessionExpiresAt() !== expiresAt || Date.now() < expiresAt) {
        schedule();
        return;
      }
      clearSessionToken(token);
    }, Math.min(Math.max(expiresAt - Date.now(), 0), 2_147_483_647));
    onChange(token, expiresAt);
  }
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === TOKEN || event.key === EXPIRES_AT) schedule();
  }
  listeners.add(schedule);
  window.addEventListener("storage", onStorage);
  schedule();
  return () => {
    listeners.delete(schedule);
    window.removeEventListener("storage", onStorage);
    clearTimeout(timer);
  };
}
