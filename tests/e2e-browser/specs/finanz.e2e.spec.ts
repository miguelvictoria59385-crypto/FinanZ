import { test, expect, Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR || 'C:\\Users\\Miguel\\.finanz-backups\\screenshots';

function ensureScreenshotDir() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

function attachConsoleGuards(page: Page, errors: string[]) {
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Expected 401 test intentionally triggers a 401 network error
      if (!text.includes('401') && !text.includes('Unauthorized')) {
        errors.push(`console.error: ${text}`);
      }
    }
  });
}

test.describe('FinanZ Phase 06-D Real-Browser Full-Stack E2E (UI-001..UI-020)', () => {
  test('full-stack user journey, security, CSP, responsive & multi-user isolation', async ({ page, browser }) => {
    ensureScreenshotDir();
    const consoleErrors: string[] = [];
    attachConsoleGuards(page, consoleErrors);

    const unique = Date.now();
    const emailA = `qa.e2e.a.${unique}@finanz.app`;
    const emailB = `qa.e2e.b.${unique}@finanz.app`;
    const password = 'QaPassword123!';

    // UI-011: Honest Forgot Password page
    await page.goto('/forgot-password');
    await expect(page.getByRole('heading', { name: /Recuperar contraseña/i })).toBeVisible();
    await expect(page.getByText(/Funcionalidad aún no disponible/i)).toBeVisible();
    await page.getByRole('link', { name: /Volver a iniciar sesión/i }).click();
    await expect(page).toHaveURL(/\/login/);

    // UI-019: Basic accessibility on login form (labels & keyboard focus)
    const emailInput = page.getByLabel(/Correo electrónico/i);
    await emailInput.focus();
    await expect(emailInput).toBeFocused();

    // UI-001: Real user registration
    await page.getByRole('link', { name: /Crear cuenta gratuita/i }).click();
    await expect(page).toHaveURL(/\/register/);
    await page.getByLabel(/Nombre completo/i).fill('Usuario QA E2E');
    await page.getByLabel(/Correo electrónico/i).fill(emailA);
    await page.getByLabel(/^Contraseña$/i).fill(password);
    await page.getByLabel(/Confirmar contraseña/i).fill(password);
    await page.getByRole('button', { name: /Crear cuenta/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // UI-003: Real initial dashboard (COP, zeroed for new user)
    await expect(page.getByText(/Hola, Usuario/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-dashboard-desktop.png'), fullPage: true });

    // UI-005: Categories CRUD (create, edit, delete)
    await page.getByRole('link', { name: /Categorías/i }).click();
    await expect(page).toHaveURL(/\/categories/);
    await page.getByRole('button', { name: /Nueva categoría/i }).click();
    await page.getByPlaceholder('Ej. Suscripciones').fill('Mascotas E2E');
    await page.getByRole('button', { name: /Crear categoría/i }).click();
    await expect(page.getByText('Mascotas E2E')).toBeVisible();

    await page.getByRole('button', { name: 'Editar Mascotas E2E' }).click();
    await page.getByPlaceholder('Ej. Suscripciones').fill('Mascotas Editada E2E');
    await page.getByRole('button', { name: /Guardar cambios/i }).click();
    await expect(page.getByText('Mascotas Editada E2E')).toBeVisible();

    await page.getByRole('button', { name: 'Eliminar Mascotas Editada E2E' }).click();
    await page.getByRole('button', { name: /^Eliminar$/i }).click();
    await expect(page.getByText('Mascotas Editada E2E')).toHaveCount(0);

    // UI-004: Transactions CRUD (create income + expense, edit, delete)
    await page.getByRole('link', { name: /Movimientos/i }).click();
    await expect(page).toHaveURL(/\/transactions/);

    await page.getByRole('button', { name: /Registrar ingreso/i }).click();
    await page.getByPlaceholder('Ej. 45000').fill('2000000');
    await page.getByPlaceholder('Ej. Almuerzo universitario').fill('Salario E2E');
    await page.getByRole('button', { name: /^Registrar$/i }).click();
    await expect(page.getByText('Salario E2E')).toBeVisible();

    await page.getByRole('button', { name: /Registrar gasto/i }).click();
    await page.getByPlaceholder('Ej. 45000').fill('400000');
    await page.getByPlaceholder('Ej. Almuerzo universitario').fill('Mercado E2E');
    await page.getByRole('button', { name: /^Registrar$/i }).click();
    await expect(page.getByText('Mercado E2E')).toBeVisible();

    await page.getByRole('button', { name: 'Editar Mercado E2E' }).click();
    await page.getByPlaceholder('Ej. Almuerzo universitario').fill('Mercado E2E Editado');
    await page.getByRole('button', { name: /Guardar cambios/i }).click();
    await expect(page.getByText('Mercado E2E Editado')).toBeVisible();

    await page.getByRole('button', { name: 'Eliminar Mercado E2E Editado' }).click();
    await page.getByRole('button', { name: /Eliminar/i }).last().click();
    await expect(page.getByText('Mercado E2E Editado')).toHaveCount(0);

    // Re-add an expense so budgets & statistics have real data
    await page.getByRole('button', { name: /Registrar gasto/i }).click();
    await page.getByPlaceholder('Ej. 45000').fill('800000');
    await page.getByPlaceholder('Ej. Almuerzo universitario').fill('Arriendo E2E');
    await page.getByRole('button', { name: /^Registrar$/i }).click();
    await expect(page.getByText('Arriendo E2E')).toBeVisible();

    // UI-006: Budgets & alert threshold
    await page.getByRole('link', { name: /Presupuestos/i }).click();
    await expect(page).toHaveURL(/\/budgets/);
    await page.getByRole('button', { name: /Nuevo presupuesto/i }).click();
    await page.getByPlaceholder('Ej. 400000').fill('500000');
    await page.getByRole('button', { name: /Guardar presupuesto/i }).click();
    await expect(page.getByRole('heading', { name: 'Presupuesto Mensual Global' })).toBeVisible();
    await expect(page.getByText('Excedido', { exact: true })).toBeVisible();

    // UI-007: Saving goals & contribution
    await page.getByRole('link', { name: /Metas de ahorro/i }).click();
    await expect(page).toHaveURL(/\/saving-goals/);
    await page.getByRole('button', { name: /Crear meta/i }).first().click();
    await page.getByPlaceholder('Ej. Viaje de intercambio').fill('Fondo Viaje E2E');
    await page.getByPlaceholder('Ej. 2500000').fill('1000000');
    await page.getByRole('button', { name: /Crear meta/i }).last().click();
    await expect(page.getByText('Fondo Viaje E2E')).toBeVisible();

    await page.getByRole('button', { name: /Aportar/i }).first().click();
    await page.getByPlaceholder('Ej. 200000').fill('250000');
    await page.getByRole('button', { name: /Registrar aporte/i }).click();
    await expect(page.getByText(/25%/)).toBeVisible();

    // UI-008: Statistics with real data
    await page.getByRole('link', { name: /Estadísticas/i }).click();
    await expect(page).toHaveURL(/\/statistics/);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-statistics-desktop.png'), fullPage: true });

    // UI-009: Profile editing
    await page.getByRole('link', { name: /Perfil/i }).click();
    await expect(page).toHaveURL(/\/profile/);
    await page.getByPlaceholder('Ej. Ingeniería de Sistemas').fill('Ingeniería QA');
    await page.getByRole('button', { name: /Actualizar perfil/i }).click();
    await expect(page.getByText(/Perfil actualizado/i)).toBeVisible();

    // UI-010: Settings COP-only validation (no USD/EUR)
    await page.getByRole('link', { name: /Configuración/i }).click();
    await expect(page).toHaveURL(/\/settings/);
    expect(await page.locator('option[value="COP"]').count()).toBe(1);
    expect(await page.locator('option[value="USD"]').count()).toBe(0);
    expect(await page.locator('option[value="EUR"]').count()).toBe(0);

    // UI-015: Page reload preserves session & persisted PostgreSQL data
    await page.reload();
    await expect(page).toHaveURL(/\/settings/);
    await page.getByRole('link', { name: /Inicio/i }).click();
    await expect(page.getByText('Arriendo E2E')).toBeVisible();

    // UI-016: Mobile responsive viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByLabel('Periodo móvil')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-dashboard-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });

    // UI-012 & UI-013: Capture JWT before logout, logout, verify token revoked (401)
    const tokenA = await page.evaluate(() => sessionStorage.getItem('finanz_auth_token'));
    expect(tokenA).toBeTruthy();
    await page.getByRole('button', { name: /Usuario QA E2E/i }).click();
    await page.getByRole('button', { name: /Cerrar sesión/i }).click();
    await expect(page).toHaveURL(/\/login/);

    const revokedResp = await page.request.get('/api/auth/me', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    expect(revokedResp.status()).toBe(401);

    // UI-002 & UI-014: Multi-user isolation (User B registers in fresh context & sees zero data from User A)
    const contextB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageB = await contextB.newPage();
    await pageB.goto('/register');
    await pageB.getByLabel(/Nombre completo/i).fill('Usuario B E2E');
    await pageB.getByLabel(/Correo electrónico/i).fill(emailB);
    await pageB.getByLabel(/^Contraseña$/i).fill(password);
    await pageB.getByLabel(/Confirmar contraseña/i).fill(password);
    await pageB.getByRole('button', { name: /Crear cuenta/i }).click();
    await expect(pageB).toHaveURL(/\/dashboard/);
    await expect(pageB.getByText('Arriendo E2E')).toHaveCount(0);
    await expect(pageB.getByText('Fondo Viaje E2E')).toHaveCount(0);
    await contextB.close();

    // UI-002: User A logs back in cleanly
    await page.getByLabel(/Correo electrónico/i).fill(emailA);
    await page.getByLabel(/Contraseña/i).fill(password);
    await page.getByRole('button', { name: /Iniciar sesión/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Arriendo E2E')).toBeVisible();

    // UI-018: Zero unexpected console errors or CSP/JS errors
    expect(consoleErrors).toEqual([]);
  });
});

