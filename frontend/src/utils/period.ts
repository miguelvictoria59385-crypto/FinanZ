import { PeriodFilterKey } from '../types/finance';

export const PERIOD_OPTIONS: { value: PeriodFilterKey; label: string }[] = [
  { value: 'THIS_MONTH', label: 'Este mes' },
  { value: 'LAST_MONTH', label: 'Mes anterior' },
  { value: 'LAST_3_MONTHS', label: 'Últimos 3 meses' },
  { value: 'LAST_6_MONTHS', label: 'Últimos 6 meses' },
  { value: 'THIS_YEAR', label: 'Este año' },
];

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

const MONTH_NAMES_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/**
 * Obtiene YYYY-MM-DD local sin conversiones UTC que desfasen la fecha.
 */
export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getReferenceYearMonth(): { year: number; month: number } {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function shiftYearMonth(year: number, month: number, deltaMonths: number): { year: number; month: number } {
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

export function formatYearMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatYearMonthLabel(year: number, month: number): string {
  return `${MONTH_NAMES_ES[month - 1]} ${String(year).slice(-2)}`;
}

export function getDateRangeForPeriod(
  period: PeriodFilterKey,
  refYear = getReferenceYearMonth().year,
  refMonth = getReferenceYearMonth().month
): DateRange {
  if (period === 'THIS_MONTH') {
    const ym = formatYearMonthKey(refYear, refMonth);
    return {
      startDate: `${ym}-01`,
      endDate: `${ym}-${String(daysInMonth(refYear, refMonth)).padStart(2, '0')}`,
    };
  }

  if (period === 'LAST_MONTH') {
    const prev = shiftYearMonth(refYear, refMonth, -1);
    const ym = formatYearMonthKey(prev.year, prev.month);
    return {
      startDate: `${ym}-01`,
      endDate: `${ym}-${String(daysInMonth(prev.year, prev.month)).padStart(2, '0')}`,
    };
  }

  if (period === 'LAST_3_MONTHS') {
    const startYm = shiftYearMonth(refYear, refMonth, -2);
    return {
      startDate: `${formatYearMonthKey(startYm.year, startYm.month)}-01`,
      endDate: `${formatYearMonthKey(refYear, refMonth)}-${String(daysInMonth(refYear, refMonth)).padStart(2, '0')}`,
    };
  }

  if (period === 'LAST_6_MONTHS') {
    const startYm = shiftYearMonth(refYear, refMonth, -5);
    return {
      startDate: `${formatYearMonthKey(startYm.year, startYm.month)}-01`,
      endDate: `${formatYearMonthKey(refYear, refMonth)}-${String(daysInMonth(refYear, refMonth)).padStart(2, '0')}`,
    };
  }

  // THIS_YEAR
  return {
    startDate: `${refYear}-01-01`,
    endDate: `${refYear}-12-31`,
  };
}

export function isIsoDateInRange(isoDate: string, range: DateRange): boolean {
  return isoDate >= range.startDate && isoDate <= range.endDate;
}

export function listYearMonthsInPeriod(
  period: PeriodFilterKey,
  refYear = getReferenceYearMonth().year,
  refMonth = getReferenceYearMonth().month
): { year: number; month: number; key: string; label: string }[] {
  let count = 6;
  let endYear = refYear;
  let endMonth = refMonth;

  if (period === 'THIS_MONTH') {
    count = 1;
  } else if (period === 'LAST_MONTH') {
    const prev = shiftYearMonth(refYear, refMonth, -1);
    endYear = prev.year;
    endMonth = prev.month;
    count = 1;
  } else if (period === 'LAST_3_MONTHS') {
    count = 3;
  } else if (period === 'LAST_6_MONTHS') {
    count = 6;
  } else if (period === 'THIS_YEAR') {
    count = refMonth;
  }

  const list: { year: number; month: number; key: string; label: string }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const ym = shiftYearMonth(endYear, endMonth, -i);
    list.push({
      year: ym.year,
      month: ym.month,
      key: formatYearMonthKey(ym.year, ym.month),
      label: formatYearMonthLabel(ym.year, ym.month),
    });
  }
  return list;
}

