import axios, { AxiosError, AxiosHeaders, InternalAxiosRequestConfig } from 'axios';
import { ApiErrorResponseDto } from '../types/finance';
import { authTokenStore } from './authTokenStore';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 15000;

export interface ApiClientError extends Error {
  status: number;
  message: string;
  validationErrors?: Record<string, string> | null;
  isNetworkError: boolean;
  isTimeout: boolean;
  isUnauthorized: boolean;
  isForbidden: boolean;
  isRateLimited: boolean;
  isServiceUnavailable: boolean;
  retryAfterSeconds?: number;
  path?: string;
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

function isSameApiOrigin(url: string | undefined, baseURL: string | undefined): boolean {
  if (!url) return true;
  // Relative URLs always target the configured API baseURL
  if (!/^https?:\/\//i.test(url)) {
    return true;
  }
  try {
    const targetOrigin = new URL(url).origin;
    const baseOrigin = baseURL && /^https?:\/\//i.test(baseURL)
      ? new URL(baseURL).origin
      : window.location.origin;
    return targetOrigin === baseOrigin;
  } catch {
    return false;
  }
}

function isPublicAuthEndpoint(url: string | undefined): boolean {
  if (!url) return false;
  return url.includes('/auth/login') || url.includes('/auth/register');
}

function isAuthLogoutEndpoint(url: string | undefined): boolean {
  if (!url) return false;
  return url.includes('/auth/logout');
}

function parseRetryAfterSeconds(headers: unknown): number | undefined {
  if (!headers || typeof headers !== 'object') return undefined;
  const record = headers as Record<string, unknown>;
  const raw = record['retry-after'] ?? record['Retry-After'];
  if (typeof raw === 'string' || typeof raw === 'number') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.ceil(parsed);
    }
  }
  return undefined;
}

function formatValidationErrors(validationErrors?: Record<string, string> | null): string | null {
  if (!validationErrors) return null;
  const entries = Object.values(validationErrors).filter(Boolean);
  return entries.length > 0 ? entries[0] : null;
}

export function buildApiClientError(error: unknown): ApiClientError {
  if (isApiClientError(error)) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<ApiErrorResponseDto>;
    const status = axiosError.response?.status ?? 0;
    const data = axiosError.response?.data;
    const retryAfterSeconds = parseRetryAfterSeconds(axiosError.response?.headers);
    const isTimeout = axiosError.code === 'ECONNABORTED' || axiosError.message.toLowerCase().includes('timeout');
    const isNetworkError = !axiosError.response;

    let message = 'Ocurrió un error al comunicarse con el servidor.';

    if (isTimeout) {
      message = 'La solicitud tardó demasiado en responder. Inténtalo nuevamente.';
    } else if (isNetworkError) {
      message = 'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.';
    } else if (status === 401) {
      message = data?.message || 'Tu sesión ha expirado o las credenciales no son válidas.';
    } else if (status === 403) {
      message = data?.message || 'No tienes permisos para realizar esta acción.';
    } else if (status === 404) {
      message = data?.message || 'El recurso solicitado no fue encontrado.';
    } else if (status === 409) {
      message = data?.message || 'Existe un conflicto con los datos existentes.';
    } else if (status === 429) {
      message =
        data?.message ||
        (retryAfterSeconds
          ? `Demasiados intentos. Espera ${retryAfterSeconds} segundos antes de reintentar.`
          : 'Demasiados intentos. Espera unos minutos antes de reintentar.');
    } else if (status === 503) {
      message = data?.message || 'El servicio no está disponible temporalmente. Intenta nuevamente en unos momentos.';
    } else if (status === 400) {
      const validationMsg = formatValidationErrors(data?.validationErrors);
      message = validationMsg || data?.message || 'Los datos enviados no son válidos.';
    } else if (status >= 500) {
      message = data?.message || 'Error interno en el servidor. Inténtalo más tarde.';
    } else if (data?.message) {
      message = data.message;
    }

    const enriched = new Error(message) as ApiClientError;
    enriched.name = 'ApiClientError';
    enriched.status = status;
    enriched.message = message;
    enriched.validationErrors = data?.validationErrors ?? null;
    enriched.isNetworkError = isNetworkError;
    enriched.isTimeout = isTimeout;
    enriched.isUnauthorized = status === 401;
    enriched.isForbidden = status === 403;
    enriched.isRateLimited = status === 429;
    enriched.isServiceUnavailable = status === 503;
    enriched.retryAfterSeconds = retryAfterSeconds;
    enriched.path = data?.path ?? axiosError.config?.url;
    return enriched;
  }

  const fallback = new Error(error instanceof Error ? error.message : 'Error inesperado') as ApiClientError;
  fallback.name = 'ApiClientError';
  fallback.status = 0;
  fallback.isNetworkError = false;
  fallback.isTimeout = false;
  fallback.isUnauthorized = false;
  fallback.isForbidden = false;
  fallback.isRateLimited = false;
  fallback.isServiceUnavailable = false;
  return fallback;
}

export function isApiClientError(err: unknown): err is ApiClientError {
  return err instanceof Error && err.name === 'ApiClientError';
}

export function getApiErrorMessage(err: unknown, fallback = 'No se pudo completar la operación.'): string {
  if (isApiClientError(err)) {
    return err.message;
  }
  if (axios.isAxiosError(err)) {
    return buildApiClientError(err).message;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: REQUEST_TIMEOUT_MS,
});

type TokenBoundRequestConfig = InternalAxiosRequestConfig & { _requestAuthToken?: string };

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = authTokenStore.getToken();
    const shouldAttachAuth =
      token &&
      !isPublicAuthEndpoint(config.url) &&
      isSameApiOrigin(config.url, config.baseURL);

    if (shouldAttachAuth) {
      const headers = AxiosHeaders.from(config.headers);
      headers.set('Authorization', `Bearer ${token}`);
      config.headers = headers;
      (config as TokenBoundRequestConfig)._requestAuthToken = token;
    }

    return config;
  },
  (error) => Promise.reject(buildApiClientError(error))
);

apiClient.interceptors.response.use(
  (response) => {
    // Normaliza respuestas 204 No Content o cuerpos vacíos
    if (response.status === 204 || response.data === '') {
      response.data = undefined;
    }
    return response;
  },
  (error: AxiosError<ApiErrorResponseDto>) => {
    const normalized = buildApiClientError(error);
    const requestUrl = error.config?.url;

    const requestToken = (error.config as TokenBoundRequestConfig | undefined)?._requestAuthToken;
    const isSameSessionToken = !requestToken || requestToken === authTokenStore.getToken();

    if (
      normalized.isUnauthorized &&
      !isPublicAuthEndpoint(requestUrl) &&
      !isAuthLogoutEndpoint(requestUrl) &&
      isSameSessionToken
    ) {
      authTokenStore.clearToken();
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }

    return Promise.reject(normalized);
  }
);
