/**
 * API client for the Vasdol EduSphere backend (Django + SQLite).
 *
 * All application data is read from and written to SQLite through these calls.
 * Only the short-lived login tokens are kept in localStorage.
 */

const ENV = (import.meta as unknown as { env?: Record<string, string | boolean | undefined> }).env ?? {};
// Production builds call the Render backend unless VITE_API_BASE_URL is set at build time.
const PROD_API_BASE_URL = 'https://vasdol-management-system.onrender.com/api';
const configuredBase = typeof ENV.VITE_API_BASE_URL === 'string' ? ENV.VITE_API_BASE_URL.trim() : '';
const BASE = (configuredBase || (ENV.PROD ? PROD_API_BASE_URL : '/api')).replace(/\/$/, '');
const TOKEN_KEY = 'edusphere-token';

export interface StoredTokens {
  access: string;
  refresh: string;
}

export function getTokens(): StoredTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as StoredTokens) : null;
  } catch {
    return null;
  }
}

export function setTokens(tokens: StoredTokens | null) {
  try {
    if (tokens) localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage is not available: the session ends when the tab closes */
  }
}

export function logoutTokens() {
  setTokens(null);
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let errorHandler: ((message: string) => void) | null = null;

/** Called when a background save fails, so the UI can show a message and reload the data. */
export function setApiErrorHandler(fn: ((message: string) => void) | null) {
  errorHandler = fn;
}

let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const tokens = getTokens();
  if (!tokens?.refresh) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(`${BASE}/auth/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh: tokens.refresh }),
        });
        if (!res.ok) return false;
        const data = (await res.json()) as { access?: string; refresh?: string };
        if (!data.access) return false;
        setTokens({ access: data.access, refresh: data.refresh ?? tokens.refresh });
        return true;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

export async function apiRequest<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  opts: { auth?: boolean; retry?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.auth !== false) {
    let tokens = getTokens();
    if (!tokens?.access && tokens?.refresh) {
      const ok = await refreshTokens();
      if (ok) tokens = getTokens();
    }
    if (!tokens?.access) {
      throw new ApiError('Your session has expired. Sign in again.', 401);
    }
    headers.Authorization = `Bearer ${tokens.access}`;
  }
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    console.error(`[API] Network error: ${method} ${path}`);
    throw new ApiError('Cannot reach the server. Check that the backend is running and try again.', 0);
  }
  if (res.status === 401 && opts.auth !== false && opts.retry !== false) {
    const ok = await refreshTokens();
    if (ok) return apiRequest<T>(method, path, body, { ...opts, retry: false });
    setTokens(null);
    throw new ApiError('Your session has expired. Sign in again.', 401);
  }
  if (res.status === 204) return undefined as T;
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const data = payload as { detail?: string } | null;
    const fallback = res.status === 401 ? 'Incorrect email or password.'
      : res.status === 429 ? 'Too many attempts. Wait a minute and try again.'
      : res.status >= 500 ? 'The server had a problem. Try again in a moment.'
      : `Request failed (${res.status}).`;
    const message = data?.detail || fallback;
    console.error(`[API] ${method} ${path} failed (${res.status}): ${message}`);
    throw new ApiError(message, res.status);
  }
  if (payload === null || typeof payload !== 'object') {
    console.error(`[API] ${method} ${path} returned invalid JSON payload`);
    throw new ApiError('Invalid response received from server.', res.status);
  }
  return payload as T;
}

export async function apiLogin(email: string, password: string): Promise<StoredTokens> {
  const data = await apiRequest<{ access: string; refresh: string }>('POST', '/auth/login/', { email, password }, { auth: false });
  if (!data?.access || !data?.refresh) {
    throw new ApiError('Invalid login response from server.', 500);
  }
  setTokens({ access: data.access, refresh: data.refresh });
  return { access: data.access, refresh: data.refresh };
}

// Writes run one after another so a new record is always created before a later
// update or delete for the same record is sent.
let queue: Promise<unknown> = Promise.resolve();

export function syncWrite<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  onError?: (message: string) => void,
): Promise<T> {
  const run = queue.then(async () => {
    try {
      return await apiRequest<T>(method, path, body);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save the change to the database.';
      if (onError) onError(message);
      else if (errorHandler) errorHandler(message);
      throw err;
    }
  });
  queue = run.catch(() => undefined);
  return run;
}
