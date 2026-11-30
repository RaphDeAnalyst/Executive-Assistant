import { APP_CONFIG } from '../config/appConfig';

export function formatNaira(value: number, showSign = false): string {
  const sym = APP_CONFIG.CURRENCY_SYMBOL;
  const abs = Math.abs(value);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.005;
  const formatted = new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(abs);

  if (value < 0) {
    return `-${sym}${formatted}`;
  }
  if (showSign && value > 0) {
    return `+${sym}${formatted}`;
  }
  return `${sym}${formatted}`;
}

export function formatNumber(value: number): string {
  const isWhole = Math.abs(value - Math.round(value)) < 0.005;
  return new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(value);
}

export function formatPercent(value: number | null, showSign = false): string {
  if (value === null || !Number.isFinite(value)) {
    return 'N/A';
  }
  const rounded = Math.round(value * 10) / 10;
  const sign = showSign && rounded > 0 ? '+' : '';
  return `${sign}${rounded.toFixed(1)}%`;
}

/**
 * Single consistent date format everywhere: "29 Nov 2026"
 */
export function formatDateDisplay(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return isoDate;
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export const formatShortDate = formatDateDisplay;

/**
 * Formats "23 Nov" (or "23 Nov 2025" when year differs from reference)
 */
export function formatDayMonth(isoDate: string, referenceIso?: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return isoDate;
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const refYear = referenceIso && /^\d{4}/.test(referenceIso) ? Number(referenceIso.slice(0, 4)) : y;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (y !== refYear) {
    return formatDateDisplay(isoDate);
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDateRangeLabel(startIso: string, endIso: string): string {
  if (!startIso || !endIso) return '';
  if (startIso === endIso) return formatDateDisplay(startIso);
  const sameYear = startIso.slice(0, 4) === endIso.slice(0, 4);
  if (sameYear) {
    return `${formatDayMonth(startIso, endIso)} to ${formatDateDisplay(endIso)}`;
  }
  return `${formatDateDisplay(startIso)} to ${formatDateDisplay(endIso)}`;
}

export function getWeekdayName(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return '';
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(dt);
}

export function pluralize(count: number, singular: string, plural?: string): string {
  const p = plural || `${singular}s`;
  return `${formatNumber(count)} ${count === 1 ? singular : p}`;
}

export function formatNameList(names: string[], maxNames = 3): string {
  if (names.length === 0) return '';
  if (names.length <= maxNames) {
    return names.join(', ');
  }
  const shown = names.slice(0, maxNames).join(', ');
  const remaining = names.length - maxNames;
  return `${shown} and ${formatNumber(remaining)} more`;
}

export function addDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function daysBetween(earlierIso: string, laterIso: string): number {
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

export function cleanWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeProductKey(name: string): string {
  return cleanWhitespace(name).toLowerCase();
}

export function canonicalProductSkeleton(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}
