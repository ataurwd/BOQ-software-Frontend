const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'boqwiz_auth_token';
const COMPANY_STORAGE_KEY = 'boqwiz_company_id';

function readStoredValue(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key) || window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredValue(key: string, value: string | null, persist = true): void {
  try {
    if (!value) {
      window.sessionStorage.removeItem(key);
      window.localStorage.removeItem(key);
      return;
    }
    if (persist) {
      window.localStorage.setItem(key, value);
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

let inMemoryToken: string | null = typeof window !== 'undefined' ? readStoredValue(TOKEN_STORAGE_KEY) : null;
let activeCompanyId: string | null = typeof window !== 'undefined' ? readStoredValue(COMPANY_STORAGE_KEY) : null;

export function setAuthToken(token: string | null, companyId?: string | null, persist = true) {
  inMemoryToken = token;
  if (typeof window !== 'undefined') {
    writeStoredValue(TOKEN_STORAGE_KEY, token, persist);
  }
  if (companyId !== undefined) {
    activeCompanyId = companyId;
    if (typeof window !== 'undefined') {
      writeStoredValue(COMPANY_STORAGE_KEY, companyId, persist);
    }
  }
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'BOQWIZ',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }
  if (activeCompanyId) {
    headers['X-Company-Id'] = activeCompanyId;
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const msg = typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return data as T;
}
