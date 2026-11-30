import axios, { AxiosInstance, AxiosError } from 'axios';
import { UserRole } from '@/types';

/**
 * Enterprise Axios API Client for PharmaLead AI (FastAPI v1)
 * Attaches ephemeral session Bearer tokens issued by /api/v1/auth/login or /api/v1/demo/session.
 * Never embeds hardcoded secrets. Gracefully falls back when backend is unreachable.
 */
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let activeAccessToken: string | null = null;

export function setSessionAccessToken(token: string | null): void {
  activeAccessToken = token;
}

export function getSessionAccessToken(): string | null {
  return activeAccessToken;
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 6000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    if (activeAccessToken) {
      config.headers.Authorization = `Bearer ${activeAccessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (import.meta.env.DEV && error.code !== 'ERR_CANCELED') {
      console.debug(
        `[PharmaLead API] ${error.config?.method?.toUpperCase()} ${error.config?.url}:`,
        error.message
      );
    }
    return Promise.reject(error);
  }
);

export async function syncBackendRoleSession(roleName: UserRole): Promise<{
  connected: boolean;
  userEmail?: string;
}> {
  try {
    const res = await apiClient.post('/demo/session', { role_name: roleName });
    const data = res.data?.data;
    if (data?.access_token) {
      setSessionAccessToken(data.access_token);
      return { connected: true, userEmail: data.user?.email };
    }
  } catch {
    // Offline or standalone frontend build — fall back cleanly
  }
  return { connected: false };
}

export async function resetBackendDemoEnvironment(): Promise<boolean> {
  try {
    await apiClient.post('/demo/reset');
    return true;
  } catch {
    return false;
  }
}
