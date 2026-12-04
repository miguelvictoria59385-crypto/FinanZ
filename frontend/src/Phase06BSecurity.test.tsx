import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { buildApiClientError, apiClient, registerUnauthorizedHandler } from './services/apiClient';
import { authTokenStore } from './services/authTokenStore';
import { FinanzProvider, useFinanz } from './context/FinanzContext';
import { useEffect } from 'react';

function SessionRaceHarness({
  onReady,
}: {
  onReady: (ctx: ReturnType<typeof useFinanz>) => void;
}) {
  const ctx = useFinanz();
  useEffect(() => {
    onReady(ctx);
  }, [ctx, onReady]);

  return (
    <div>
      <span data-testid="auth-user">{ctx.user.email || 'anonymous'}</span>
      <span data-testid="auth-error">{ctx.authError || 'none'}</span>
      <span data-testid="tx-count">{ctx.transactionsPage.content.length}</span>
      <span data-testid="tx-first-desc">{ctx.transactionsPage.content[0]?.description || 'none'}</span>
    </div>
  );
}

describe('Phase 06-B Frontend Security Error & Session Isolation', () => {
  beforeEach(() => {
    authTokenStore.clearToken();
    registerUnauthorizedHandler(null);
  });

  it('normalizes 403, 429 Retry-After, and 503 service unavailable errors cleanly', () => {
    const err403 = new AxiosError(
      'Forbidden',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { message: 'Acceso denegado.' },
      }
    );
    const normalized403 = buildApiClientError(err403);
    expect(normalized403.status).toBe(403);
    expect(normalized403.isForbidden).toBe(true);
    expect(normalized403.isUnauthorized).toBe(false);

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
    expect(normalized503.isUnauthorized).toBe(false);
    expect(normalized503.message).toContain('temporalmente');
  });

  it('does not trigger unauthorizedHandler for stale session token 401 or /auth/logout 401', async () => {
    const handler = vi.fn();
    registerUnauthorizedHandler(handler);

    let resolveStale!: (value: never) => void;
    let rejectStale!: (reason?: unknown) => void;

    const originalAdapter = apiClient.defaults.adapter;
    try {
      authTokenStore.setToken('token-user-a');
      apiClient.defaults.adapter = async (config) => {
        if (config.url?.includes('/transactions')) {
          return new Promise((res, rej) => {
            resolveStale = res as (value: never) => void;
            rejectStale = rej;
          });
        }
        throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config,
          data: { message: 'Token revocado' },
        });
      };

      // Logout 401 does not fire unauthorizedHandler
      await expect(apiClient.post('/auth/logout')).rejects.toMatchObject({ status: 401 });
      expect(handler).not.toHaveBeenCalled();

      // Start request as User A, wait for adapter to capture request config, then switch token to User B
      authTokenStore.setToken('token-user-a');
      let staleConfig: unknown;
      apiClient.defaults.adapter = async (config) => {
        staleConfig = config;
        return new Promise((res, rej) => {
          resolveStale = res as (value: never) => void;
          rejectStale = rej;
        });
      };
      const stalePromise = apiClient.get('/transactions');
      await waitFor(() => expect(rejectStale).toBeTypeOf('function'));
      authTokenStore.setToken('token-user-b');

      rejectStale(
        new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', staleConfig as never, undefined, {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config: staleConfig as never,
          data: { message: 'Sesión A expirada' },
        })
      );

      await expect(stalePromise).rejects.toMatchObject({ status: 401 });
      expect(handler).not.toHaveBeenCalled();
      expect(authTokenStore.getToken()).toBe('token-user-b');
      void resolveStale;
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('ignores in-flight financial response from User A after logout and User B login', async () => {
    let latestCtx!: ReturnType<typeof useFinanz>;
    let releaseUserATx!: (res: unknown) => void;
    let txCalls = 0;

    const originalAdapter = apiClient.defaults.adapter;
    try {
      apiClient.defaults.adapter = async (config) => {
        const url = config.url || '';
        const auth = String(config.headers?.Authorization || '');

        if (url.endsWith('/auth/login')) {
          const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
          const isA = body.email === 'usera@finanz.app';
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              token: isA ? 'jwt-a' : 'jwt-b',
              user: {
                id: isA ? 1 : 2,
                fullName: isA ? 'User A' : 'User B',
                email: body.email,
                role: 'USER',
                currency: 'COP',
              },
            },
          };
        }

        if (url.endsWith('/auth/logout')) {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { message: 'OK' } };
        }

        if (url.includes('/transactions')) {
          txCalls += 1;
          if (auth.includes('jwt-a') && txCalls === 2) {
            return new Promise((resolve) => {
              releaseUserATx = () =>
                resolve({
                  status: 200,
                  statusText: 'OK',
                  headers: {},
                  config,
                  data: {
                    content: [
                      {
                        id: 999,
                        categoryId: 1,
                        categoryName: 'Comida',
                        categoryColor: '#ef4444',
                        type: 'EXPENSE',
                        amount: 500000,
                        description: 'DATO_SECRETO_USER_A',
                        transactionDate: '2026-12-03',
                      },
                    ],
                    page: 0,
                    size: 6,
                    totalElements: 1,
                    totalPages: 1,
                    last: true,
                  },
                });
            });
          }
          if (auth.includes('jwt-b')) {
            return {
              status: 200,
              statusText: 'OK',
              headers: {},
              config,
              data: {
                content: [
                  {
                    id: 200,
                    categoryId: 2,
                    categoryName: 'Salario',
                    categoryColor: '#10b981',
                    type: 'INCOME',
                    amount: 3000000,
                    description: 'SALARIO_USER_B',
                    transactionDate: '2026-12-03',
                  },
                ],
                page: 0,
                size: 6,
                totalElements: 1,
                totalPages: 1,
                last: true,
              },
            };
          }
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: { content: [], page: 0, size: 6, totalElements: 0, totalPages: 0, last: true },
          };
        }

        if (url.includes('/dashboard/summary') || url.includes('/statistics/summary')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: { totalBalance: 0, monthlyIncome: 0, monthlyExpense: 0, totalSavedInGoals: 0 },
          };
        }

        return { status: 200, statusText: 'OK', headers: {}, config, data: [] };
      };

      render(
        <FinanzProvider>
          <SessionRaceHarness onReady={(ctx) => { latestCtx = ctx; }} />
        </FinanzProvider>
      );

      await latestCtx.login('usera@finanz.app', 'Password123!');
      await waitFor(() => expect(screen.getByTestId('auth-user').textContent).toBe('usera@finanz.app'));

      // 1. User A starts pending financial request
      const pendingA = latestCtx.fetchTransactions({ page: 0, size: 6 });

      // 2. User A logs out while request is pending
      await latestCtx.logout();

      // 3. User B logs in
      await latestCtx.login('userb@finanz.app', 'Password123!');
      await waitFor(() => expect(screen.getByTestId('tx-first-desc').textContent).toBe('SALARIO_USER_B'));

      // 4. User A's stale response finally resolves
      releaseUserATx(undefined);
      await pendingA;

      // 5. User B's state remains intact
      expect(screen.getByTestId('auth-user').textContent).toBe('userb@finanz.app');
      expect(screen.getByTestId('tx-first-desc').textContent).toBe('SALARIO_USER_B');
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('shows honest warning and clears local session when remote logout fails with 503', async () => {
    let latestCtx!: ReturnType<typeof useFinanz>;
    const originalAdapter = apiClient.defaults.adapter;
    try {
      apiClient.defaults.adapter = async (config) => {
        const url = config.url || '';
        if (url.endsWith('/auth/login')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              token: 'jwt-logout-503',
              user: { id: 10, fullName: 'Logout User', email: 'logout503@finanz.app', role: 'USER', currency: 'COP' },
            },
          };
        }
        if (url.endsWith('/auth/logout')) {
          throw new AxiosError('Service Unavailable', 'ERR_BAD_RESPONSE', config, undefined, {
            status: 503,
            statusText: 'Service Unavailable',
            headers: {},
            config,
            data: { message: 'Almacén no disponible' },
          });
        }
        if (url.includes('/transactions')) {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { content: [], page: 0, size: 6, totalElements: 0, totalPages: 0, last: true } };
        }
        if (url.includes('/dashboard/summary') || url.includes('/statistics/summary')) {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { totalBalance: 0, monthlyIncome: 0, monthlyExpense: 0, totalSavedInGoals: 0 } };
        }
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] };
      };

      render(
        <FinanzProvider>
          <SessionRaceHarness onReady={(ctx) => { latestCtx = ctx; }} />
        </FinanzProvider>
      );

      await latestCtx.login('logout503@finanz.app', 'Password123!');
      await waitFor(() => expect(screen.getByTestId('auth-user').textContent).toBe('logout503@finanz.app'));

      await latestCtx.logout();
      await waitFor(() => expect(screen.getByTestId('auth-user').textContent).toBe('anonymous'));
      expect(authTokenStore.hasToken()).toBe(false);
      expect(screen.getByTestId('auth-error').textContent).toContain('no se pudo confirmar la revocación');
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });
});
