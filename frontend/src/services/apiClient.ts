import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { AuthUser } from '@/types/api';
import { UserRole } from '@/types';

/**
 * Centralized Enterprise Axios API Client for PharmaLead AI (FastAPI v1).
 * Configuration via VITE_API_BASE_URL (default /api/v1 via Vite dev proxy).
 * Handles Bearer access tokens, single-flight refresh-token rotation on 401,
 * and authorization/session-expiry notifications without embedding any secrets.
 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
export const ENABLE_DEMO_SESSION = import.meta.env.VITE_ENABLE_DEMO_SESSION !== 'false';

const TOKEN_STORAGE_KEY = 'pharmalead_access_token_v1';
const REFRESH_STORAGE_KEY = 'pharmalead_refresh_token_v1';
const USER_STORAGE_KEY = 'pharmalead_auth_user_v1';

let activeAccessToken: string | null = null;
let activeRefreshToken: string | null = null;
let cachedAuthUser: AuthUser | null = null;
let refreshPromise: Promise<string | null> | null = null;

function hydrateTokensOnce() {
  if (activeAccessToken !== null) return;
  try {
    activeAccessToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    activeRefreshToken = sessionStorage.getItem(REFRESH_STORAGE_KEY);
    const rawUser = sessionStorage.getItem(USER_STORAGE_KEY);
    if (rawUser) {
      cachedAuthUser = JSON.parse(rawUser) as AuthUser;
    }
  } catch {
    // ignore storage errors
  }
}

export function setAuthSession(params: {
  accessToken: string | null;
  refreshToken?: string | null;
  user?: AuthUser | null;
}): void {
  activeAccessToken = params.accessToken;
  if (params.refreshToken !== undefined) {
    activeRefreshToken = params.refreshToken;
  }
  if (params.user !== undefined) {
    cachedAuthUser = params.user;
  }
  try {
    if (params.accessToken) sessionStorage.setItem(TOKEN_STORAGE_KEY, params.accessToken);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);

    if (params.refreshToken !== undefined) {
      if (params.refreshToken) sessionStorage.setItem(REFRESH_STORAGE_KEY, params.refreshToken);
      else sessionStorage.removeItem(REFRESH_STORAGE_KEY);
    }
    if (params.user !== undefined) {
      if (params.user) sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(params.user));
      else sessionStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAuthSession(): void {
  setAuthSession({ accessToken: null, refreshToken: null, user: null });
}

export function setSessionAccessToken(token: string | null): void {
  setAuthSession({ accessToken: token });
}

export function getSessionAccessToken(): string | null {
  hydrateTokensOnce();
  return activeAccessToken;
}

export function getSessionRefreshToken(): string | null {
  hydrateTokensOnce();
  return activeRefreshToken;
}

export function getStoredAuthUser(): AuthUser | null {
  hydrateTokensOnce();
  return cachedAuthUser;
}

export function extractApiErrorMessage(error: unknown, fallback = 'Request failed'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as {
      detail?: string | Array<{ msg?: string }>;
      message?: string;
      error?: { message?: string; code?: string };
    } | undefined;
    if (data?.error?.message) return data.error.message;
    if (typeof data?.message === 'string' && data.message) return data.message;
    if (typeof data?.detail === 'string' && data.detail) return data.detail;
    if (Array.isArray(data?.detail) && data.detail[0]?.msg) return data.detail[0].msg;
    if (error.response?.status === 401) return 'Session expired or authentication required.';
    if (error.response?.status === 403) return 'You do not have permission to perform this action.';
    return error.message || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getSessionAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

async function attemptTokenRefresh(): Promise<string | null> {
  const refresh = getSessionRefreshToken();
  if (!refresh) return null;
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refresh })
      .then((res) => {
        const data = res.data?.data;
        if (data?.access_token) {
          setAuthSession({
            accessToken: data.access_token,
            refreshToken: data.refresh_token ?? refresh,
          });
          return data.access_token as string;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = originalRequest?.url || '';

    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/demo/session');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      originalRequest._retry = true;
      const newToken = await attemptTokenRefresh();
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      }
      if (getSessionAccessToken()) {
        clearAuthSession();
        window.dispatchEvent(
          new CustomEvent('pharmalead:session-expired', {
            detail: { message: 'Your session has expired. Please sign in again.' },
          })
        );
      }
    } else if (status === 403 && !url.includes('/audit/logs') && !url.includes('/users')) {
      window.dispatchEvent(
        new CustomEvent('pharmalead:forbidden', {
          detail: { message: extractApiErrorMessage(error, 'Access denied for your role.') },
        })
      );
    }

    if (import.meta.env.DEV && error.code !== 'ERR_CANCELED') {
      console.debug(
        `[PharmaLead API] ${originalRequest?.method?.toUpperCase()} ${originalRequest?.url} -> ${status ?? error.message}`
      );
    }
    return Promise.reject(error);
  }
);

export async function syncBackendRoleSession(roleName: UserRole): Promise<{
  connected: boolean;
  user?: AuthUser;
  userEmail?: string;
}> {
  if (!ENABLE_DEMO_SESSION) {
    return { connected: false };
  }
  try {
    const res = await apiClient.post('/demo/session', { role_name: roleName });
    const data = res.data?.data;
    if (data?.access_token && data?.user) {
      setAuthSession({
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? null,
        user: data.user as AuthUser,
      });
      return {
        connected: true,
        user: data.user as AuthUser,
        userEmail: data.user?.email,
      };
    }
  } catch {
    // Backend unavailable or demo endpoints disabled in production
  }
  return { connected: false };
}

export async function resetBackendDemoEnvironment(): Promise<boolean> {
  if (!ENABLE_DEMO_SESSION) return false;
  try {
    await apiClient.post('/demo/reset');
    return true;
  } catch {
    return false;
  }
}
