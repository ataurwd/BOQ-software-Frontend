const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const LEGACY_TOKEN_STORAGE_KEY = 'boqwiz_auth_token';
const ACCESS_TOKEN_STORAGE_KEY = 'boqwiz_access_token';
const COMPANY_STORAGE_KEY = 'boqwiz_company_id';

function clearLegacyTokenStorage() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access restrictions
  }
}

function readAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

function writeAccessToken(token: string | null) {
  inMemoryAccessToken = token || null;
  if (typeof window === 'undefined') return;
  try {
    if (inMemoryAccessToken) {
      window.sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, inMemoryAccessToken);
    } else {
      window.sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

function readCompanyId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(COMPANY_STORAGE_KEY) || window.localStorage.getItem(COMPANY_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeCompanyId(companyId: string | null, persist = true) {
  if (typeof window === 'undefined') return;
  try {
    if (!companyId) {
      window.sessionStorage.removeItem(COMPANY_STORAGE_KEY);
      window.localStorage.removeItem(COMPANY_STORAGE_KEY);
      return;
    }
    if (persist) {
      window.localStorage.setItem(COMPANY_STORAGE_KEY, companyId);
      window.sessionStorage.removeItem(COMPANY_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(COMPANY_STORAGE_KEY, companyId);
      window.localStorage.removeItem(COMPANY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

// Immediately purge any legacy JWT persisted in localStorage
clearLegacyTokenStorage();

// Keep CSRF token in JS memory and short-lived access token in tab-scoped sessionStorage
// (HttpOnly cookies remain primary; Bearer fallback ensures cross-domain cPanel <-> Vercel auth works
// even when browsers block third-party cookies).
let inMemoryCsrfToken: string | null = null;
let inMemoryAccessToken: string | null = readAccessToken();
let activeCompanyId: string | null = readCompanyId();
let inflightRefresh: Promise<boolean> | null = null;

export function setSessionContext(opts: {
  csrfToken?: string | null;
  accessToken?: string | null;
  companyId?: string | null;
  persistCompany?: boolean;
}) {
  if (opts.csrfToken !== undefined) {
    inMemoryCsrfToken = opts.csrfToken || null;
  }
  if (opts.accessToken !== undefined) {
    writeAccessToken(opts.accessToken || null);
  }
  if (opts.companyId !== undefined) {
    activeCompanyId = opts.companyId || null;
    writeCompanyId(activeCompanyId, opts.persistCompany ?? true);
  }
}

export function clearSessionContext() {
  inMemoryCsrfToken = null;
  writeAccessToken(null);
  activeCompanyId = null;
  clearLegacyTokenStorage();
  writeCompanyId(null);
}

export function getActiveCompanyId(): string | null {
  return activeCompanyId;
}

async function attemptSilentRefresh(): Promise<boolean> {
  if (inflightRefresh) return inflightRefresh;
  inflightRefresh = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BOQWIZ',
        },
        credentials: 'include',
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data?.csrfToken) {
        inMemoryCsrfToken = String(data.csrfToken);
      }
      if (typeof data?.accessToken === 'string' && data.accessToken) {
        writeAccessToken(data.accessToken);
      }
      return Boolean(data?.authenticated);
    } catch {
      return false;
    } finally {
      inflightRefresh = null;
    }
  })();
  return inflightRefresh;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
  _retryAfterRefresh = true
): Promise<T> {
  const method = String(options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'BOQWIZ',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (inMemoryAccessToken && !headers['Authorization'] && !headers['authorization']) {
    headers['Authorization'] = `Bearer ${inMemoryAccessToken}`;
  }
  if (inMemoryCsrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = inMemoryCsrfToken;
  }
  if (activeCompanyId) {
    headers['X-Company-Id'] = activeCompanyId;
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  // Transparently rotate expired 15-minute access token via HttpOnly refresh cookie once
  const isAuthEndpoint = path.startsWith('/api/auth/') || path.startsWith('/api/v1/auth/');
  if (res.status === 401 && _retryAfterRefresh && !isAuthEndpoint) {
    const refreshed = await attemptSilentRefresh();
    if (refreshed) {
      return apiFetch<T>(path, options, false);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (res.ok && typeof data === 'object' && data) {
    if (typeof (data as any).csrfToken === 'string') {
      inMemoryCsrfToken = (data as any).csrfToken;
    }
    if (typeof (data as any).accessToken === 'string' && (data as any).accessToken) {
      writeAccessToken((data as any).accessToken);
    }
  }

  if (!res.ok) {
    const msg = typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return data as T;
}
