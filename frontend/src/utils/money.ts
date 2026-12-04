/**
 * Utilidades monetarias de precisión segura compatibles con BigDecimal / DECIMAL(15,2).
 * Opera en centavos enteros para evitar errores de punto flotante IEEE-754.
 */

export const MAX_SAFE_COP = 999_999_999_999;

/**
 * Convierte un número o string decimal (como BigDecimal serializado) a centavos enteros exactos.
 */
export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const raw = typeof value === 'number' ? value.toFixed(2) : String(value).trim();
  if (!raw) return 0;

  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [intPart = '0', decPart = ''] = unsigned.split('.');

  const cleanInt = intPart.replace(/\D/g, '') || '0';
  const cleanDec = decPart.replace(/\D/g, '').padEnd(2, '0').slice(0, 2);

  const cents = Number.parseInt(cleanInt, 10) * 100 + Number.parseInt(cleanDec, 10);
  if (!Number.isSafeInteger(cents)) return 0;
  return negative ? -cents : cents;
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function parseBigDecimalValue(raw: string | number | null | undefined): number {
  return fromCents(toCents(raw));
}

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

/**
 * Parsea un monto monetario permitiendo decimales para USD/EUR o enteros estrictos para COP.
 */
export function parseMoneyInputByCurrency(
  raw: string | number,
  currency: 'COP' | 'USD' | 'EUR' = 'COP'
): number | null {
  if (currency === 'COP') {
    return parseSafeMoneyInput(raw);
  }
  const str = typeof raw === 'number' ? String(raw) : raw.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return null;
  }
  const cents = toCents(str);
  if (cents <= 0 || cents > MAX_SAFE_COP * 100) {
    return null;
  }
  return fromCents(cents);
}

export function sumMoney(values: readonly number[]): number {
  let totalCents = 0;
  for (const val of values) {
    totalCents += toCents(val);
  }
  return fromCents(totalCents);
}

export function subtractMoney(a: number, b: number): number {
  return fromCents(toCents(a) - toCents(b));
}

/**
 * Calcula porcentaje con 1 decimal usando aritmética entera en centavos.
 */
export function calculateMoneyPercentage(part: number, total: number): number {
  const safePart = toCents(part);
  const safeTotal = toCents(total);
  if (safeTotal <= 0 || safePart <= 0) return 0;
  const tenths = Math.round((safePart * 1000) / safeTotal);
  return tenths / 10;
}

export function clampPercentage(pct: number): number {
  if (pct <= 0) return 0;
  if (pct >= 100) return 100;
  return pct;
}
