/**
 * Utilidades monetarias basadas en enteros seguros (pesos COP sin punto flotante).
 * Evita errores de precisión IEEE-754 y mantiene compatibilidad con BigDecimal / DECIMAL.
 */

export const MAX_SAFE_COP = 999_999_999_999;

export function parseSafeMoneyInput(raw: string | number): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || !Number.isInteger(raw) || raw <= 0 || raw > MAX_SAFE_COP) {
      return null;
    }
    return raw;
  }

  const cleaned = raw.trim();
  if (!/^\d+$/.test(cleaned)) {
    return null;
  }

  const parsed = Number.parseInt(cleaned, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > MAX_SAFE_COP) {
    return null;
  }
  return parsed;
}

export function sumMoney(values: readonly number[]): number {
  let total = 0;
  for (const val of values) {
    total += Math.trunc(val);
  }
  return total;
}

export function subtractMoney(a: number, b: number): number {
  return Math.trunc(a) - Math.trunc(b);
}

/**
 * Calcula porcentaje entero o con 1 decimal usando aritmética entera (décimas de porcentaje).
 */
export function calculateMoneyPercentage(part: number, total: number): number {
  const safePart = Math.trunc(part);
  const safeTotal = Math.trunc(total);
  if (safeTotal <= 0 || safePart <= 0) return 0;
  const tenths = Math.round((safePart * 1000) / safeTotal);
  return tenths / 10;
}

export function clampPercentage(pct: number): number {
  if (pct <= 0) return 0;
  if (pct >= 100) return 100;
  return pct;
}

