import axios, { AxiosInstance, AxiosError } from 'axios';

/**
 * Enterprise Axios API Client for PharmaLead AI
 * Configured with environment-based base URL, timeouts, and standard interceptors.
 * If backend endpoints are unreachable, callers gracefully fall back to isolated mock adapters.
 */
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request interceptor: Attach auth tokens when available in the future
apiClient.interceptors.request.use(
  (config) => {
    // Reserved for future Bearer token injection
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Uniform error handling and telemetry
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    // Log network/server errors for diagnostics
    if (import.meta.env.DEV && error.code !== 'ERR_CANCELED') {
      console.warn(`[PharmaLead API] ${error.config?.method?.toUpperCase()} ${error.config?.url} failed:`, error.message);
    }
    return Promise.reject(error);
  }
);
