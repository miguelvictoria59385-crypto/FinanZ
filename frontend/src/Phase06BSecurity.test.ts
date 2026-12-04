import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { buildApiClientError, apiClient, registerUnauthorizedHandler } from './services/apiClient';
import { authTokenStore } from './services/authTokenStore';

describe('Phase 06-B Frontend Security Error & Session Handling', () => {
  beforeEach(() => {
    authTokenStore.clearToken();
    registerUnauthorizedHandler(null);
  });

  it('normalizes 429 Retry-After and 503 service unavailable errors cleanly', () => {
    const err429 = new AxiosError(
      'Too Many Requests',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: { 'retry-after': '120' },
        config: { headers: new AxiosHeaders() },
        data: { message: 'Demasiados intentos.' },
      }
    );
    const normalized429 = buildApiClientError(err429);
    expect(normalized429.status).toBe(429);
    expect(normalized429.isRateLimited).toBe(true);
    expect(normalized429.retryAfterSeconds).toBe(120);
    expect(normalized429.message).toContain('Demasiados intentos');

    const err503 = new AxiosError(
      'Service Unavailable',
      'ERR_BAD_RESPONSE',
      undefined,
      undefined,
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      }
    );
    const normalized503 = buildApiClientError(err503);
    expect(normalized503.status).toBe(503);
    expect(normalized503.isServiceUnavailable).toBe(true);
    expect(normalized503.message).toContain('temporalmente');
  });

  it('does not trigger unauthorizedHandler on /auth/logout 401 and does trigger on protected 401', async () => {
    const handler = vi.fn();
    registerUnauthorizedHandler(handler);
    authTokenStore.setToken('dummy-jwt');

    const originalAdapter = apiClient.defaults.adapter;
    try {
      apiClient.defaults.adapter = async (config) => {
        throw new AxiosError(
          'Unauthorized',
          'ERR_BAD_REQUEST',
          config,
          undefined,
          {
            status: 401,
            statusText: 'Unauthorized',
            headers: {},
            config,
            data: { message: 'Token revocado' },
          }
        );
      };

      await expect(apiClient.post('/auth/logout')).rejects.toMatchObject({ status: 401 });
      expect(handler).not.toHaveBeenCalled();

      await expect(apiClient.get('/auth/me')).rejects.toMatchObject({ status: 401 });
      expect(handler).toHaveBeenCalledTimes(1);
      expect(authTokenStore.hasToken()).toBe(false);
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });
});

