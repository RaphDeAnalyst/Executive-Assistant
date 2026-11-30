import * as XLSX from 'xlsx';
import {
  ParsedSheet,
  SalesColumnMapping,
  SheetCell,
  StockColumnMapping,
} from '../types/brief';
import { cleanWhitespace } from './format';

const HEADER_HINT_KEYWORDS = [
  'date',
  'time',
  'receipt',
  'invoice',
  'ref',
  'product',
  'item',
  'name',
  'category',
  'qty',
  'quantity',
  'units',
  'amount',
  'total',
  'price',
  'sales',
  'revenue',
  'status',
  'payment',
  'channel',
  'method',
  'stock',
  'hand',
  'inventory',
  'cost',
];

function scoreHeaderRow(row: SheetCell[]): number {
  let nonEmpty = 0;
  let keywordHits = 0;
  for (const cell of row) {
    if (cell === null || cell === undefined) continue;
    const str = String(cell).trim().toLowerCase();
    if (!str) continue;
    nonEmpty++;
    if (HEADER_HINT_KEYWORDS.some((kw) => str.includes(kw))) {
      keywordHits++;
    }
  }
  if (nonEmpty < 2) return -1;
  return keywordHits * 10 + nonEmpty;
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSheet[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    raw: true,
    cellDates: false,
    dense: false,
  });

  const sheets: ParsedSheet[] = [];

  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    if (!ws) continue;

    const matrix = XLSX.utils.sheet_to_json<SheetCell[]>(ws, {
      header: 1,
      raw: true,
      defval: null,
      blankrows: true,
    });

    if (!matrix || matrix.length === 0) continue;

    // Find the best header row in the first 10 rows
    let headerIdx = -1;
    let bestScore = -1;
    const scanLimit = Math.min(matrix.length, 10);
    for (let i = 0; i < scanLimit; i++) {
      const row = matrix[i] || [];
      const score = scoreHeaderRow(row);
      if (score > bestScore) {
        bestScore = score;
        headerIdx = i;
      }
      // If first non-empty row already matches >= 2 header keywords, pick it immediately
      if (score >= 22) break;
    }

    if (headerIdx === -1) {
      // Fallback: first non-empty row
      headerIdx = matrix.findIndex((r) =>
        (r || []).some((c) => c !== null && c !== undefined && String(c).trim() !== '')
      );
    }

    if (headerIdx === -1) continue;

    const rawHeaderRow = matrix[headerIdx] || [];
    // Trim trailing empty columns
    let lastCol = rawHeaderRow.length - 1;
    while (
      lastCol >= 0 &&
      (rawHeaderRow[lastCol] === null ||
        rawHeaderRow[lastCol] === undefined ||
        String(rawHeaderRow[lastCol]).trim() === '')
    ) {
      lastCol--;
    }

    if (lastCol < 0) continue;

    const seenHeaders = new Map<string, number>();
    const headers: string[] = [];
    for (let c = 0; c <= lastCol; c++) {
      const rawName =
        rawHeaderRow[c] !== null && rawHeaderRow[c] !== undefined
          ? cleanWhitespace(String(rawHeaderRow[c]))
          : '';
      const base = rawName || `Column ${c + 1}`;
      const count = seenHeaders.get(base.toLowerCase()) || 0;
      seenHeaders.set(base.toLowerCase(), count + 1);
      headers.push(count === 0 ? base : `${base} (${count + 1})`);
    }

    const rawRows = matrix.slice(headerIdx + 1);

    sheets.push({
      id: `${file.name}::${sheetName}`,
      fileName: file.name,
      sheetName,
      headers,
      rawRows,
      headerRowIndex: headerIdx + 1,
    });
  }

  return sheets;
}

export function guessSheetRoles(sheets: ParsedSheet[]): {
  salesSheetId: string;
  stockSheetId: string;
} {
  if (sheets.length === 0) {
    return { salesSheetId: '', stockSheetId: '' };
  }

  let bestSales = { id: sheets[0].id, score: -Infinity };
  let bestStock = { id: '', score: 0 };

  for (const sheet of sheets) {
    const nameLower = sheet.sheetName.toLowerCase();
    const headerStr = sheet.headers.map((h) => h.toLowerCase()).join(' | ');

    let salesScore = 0;
    if (nameLower.includes('sale') || nameLower.includes('order') || nameLower.includes('txn')) {
      salesScore += 20;
    }
    if (headerStr.includes('date')) salesScore += 10;
    if (headerStr.includes('amount') || headerStr.includes('total') || headerStr.includes('revenue')) {
      salesScore += 8;
    }
    if (headerStr.includes('qty') || headerStr.includes('quantity')) salesScore += 6;
    if (nameLower.includes('stock') || nameLower.includes('inventory')) salesScore -= 15;

    if (salesScore > bestSales.score) {
      bestSales = { id: sheet.id, score: salesScore };
    }

    let stockScore = 0;
    if (
      nameLower.includes('stock') ||
      nameLower.includes('inventory') ||
      nameLower.includes('catalog')
    ) {
      stockScore += 25;
    }
    if (
      headerStr.includes('stock') ||
      headerStr.includes('on hand') ||
      headerStr.includes('in stock') ||
      headerStr.includes('available') ||
      headerStr.includes('balance')
    ) {
      stockScore += 15;
    }
    if (headerStr.includes('date')) stockScore -= 8;

    if (stockScore > bestStock.score) {
      bestStock = { id: sheet.id, score: stockScore };
    }
  }

  const salesSheetId = bestSales.id;
  const stockSheetId =
    bestStock.id && bestStock.id !== salesSheetId && bestStock.score >= 10
      ? bestStock.id
      : '';

  return { salesSheetId, stockSheetId };
}

function findMatchingHeader(
  headers: string[],
  patterns: RegExp[],
  used: Set<string>
): string {
  const normalized = headers.map((h) => ({
    raw: h,
    clean: cleanWhitespace(h).toLowerCase(),
  }));

  for (const pattern of patterns) {
    for (const h of normalized) {
      if (used.has(h.raw)) continue;
      if (pattern.test(h.clean)) {
        used.add(h.raw);
        return h.raw;
      }
    }
  }
  return '';
}

export function guessSalesMapping(headers: string[]): SalesColumnMapping {
  const used = new Set<string>();

  const date = findMatchingHeader(
    headers,
    [
      /^(sale\s*date|order\s*date|txn\s*date|transaction\s*date|date)$/,
      /\b(date|day)\b/,
    ],
    used
  );

  const time = findMatchingHeader(
    headers,
    [
      /^(sale\s*time|order\s*time|txn\s*time|time|timestamp)$/,
      /\b(time|timestamp)\b/,
    ],
    used
  );

  const receiptNo = findMatchingHeader(
    headers,
    [
      /^(receipt(\s*no\.?|\s*number|\s*#)?|invoice(\s*no\.?|\s*number|\s*#)?|ref(erence)?(\s*no\.?|\s*#)?|txn\s*ref|order\s*(no\.?|#))$/,
      /\b(receipt|invoice|ref|voucher)\b/,
    ],
    used
  );

  const product = findMatchingHeader(
    headers,
    [
      /^(product(\s*name)?|item(\s*name)?|sku\s*name|description|merchandise)$/,
      /\b(product|item|model|device|sku|description)\b/,
    ],
    used
  );

  const category = findMatchingHeader(
    headers,
    [/^(category|cat|group|department|brand|type)$/, /\b(category|department)\b/],
    used
  );

  const quantity = findMatchingHeader(
    headers,
    [
      /^(qty|quantity|units(\s*sold)?|pcs|count)$/,
      /\b(qty|quantity|units|pcs)\b/,
    ],
    used
  );

  const cost = findMatchingHeader(
    headers,
    [
      /^(unit\s*cost|cost\s*price|cogs|total\s*cost|cost)$/,
      /\b(cost|cogs)\b/,
    ],
    used
  );

  const amount = findMatchingHeader(
    headers,
    [
      /^(total\s*amount|total\s*sales|line\s*total|amount|total|revenue|sales|selling\s*price|price)$/,
      /\b(amount|total|revenue|sales|price|value)\b/,
    ],
    used
  );

  const paymentStatus = findMatchingHeader(
    headers,
    [
      /^(payment\s*status|pay\s*status|paid\s*status|status|paid\??|settlement)$/,
      /\b(status|paid|unpaid|settlement)\b/,
    ],
    used
  );

  const paymentMethod = findMatchingHeader(
    headers,
    [
      /^(payment\s*method|pay\s*method|payment\s*mode|method|mode|tender)$/,
      /\b(method|mode|tender|transfer|pos)\b/,
    ],
    used
  );

  const channel = findMatchingHeader(
    headers,
    [
      /^(sales\s*channel|channel|source|platform|storefront|origin)$/,
      /\b(channel|source|platform|storefront|origin)\b/,
    ],
    used
  );

  return {
    date,
    time,
    receiptNo,
    product,
    category,
    quantity,
    amount,
    paymentStatus,
    channel,
    paymentMethod,
    cost,
  };
}

export function guessStockMapping(headers: string[]): StockColumnMapping {
  const used = new Set<string>();

  const product = findMatchingHeader(
    headers,
    [
      /^(product(\s*name)?|item(\s*name)?|sku\s*name|description)$/,
      /\b(product|item|model|device|sku|description)\b/,
    ],
    used
  );

  const category = findMatchingHeader(
    headers,
    [/^(category|cat|group|department|brand)$/, /\b(category|department)\b/],
    used
  );

  const stockOnHand = findMatchingHeader(
    headers,
    [
      /^(stock(\s*on\s*hand)?|qty\s*on\s*hand|on\s*hand|available(\s*qty)?|in\s*stock|closing\s*stock|inventory|balance|qty|quantity)$/,
      /\b(stock|hand|available|inventory|balance|qty|quantity)\b/,
    ],
    used
  );

  const cost = findMatchingHeader(
    headers,
    [
      /^(unit\s*cost|cost\s*price|cost|purchase\s*price|buying\s*price)$/,
      /\b(cost|buying)\b/,
    ],
    used
  );

  return {
    product,
    category,
    stockOnHand,
    cost,
  };
}

export function isRowBlank(row: SheetCell[]): boolean {
  return row.every(
    (cell) => cell === null || cell === undefined || String(cell).trim() === ''
  );
}

export function isRepeatedHeaderRow(row: SheetCell[], headers: string[]): boolean {
  let matched = 0;
  let checked = 0;
  for (let i = 0; i < headers.length; i++) {
    const h = cleanWhitespace(headers[i]).toLowerCase();
    const cell = row[i];
    if (cell === null || cell === undefined) continue;
    const c = cleanWhitespace(String(cell)).toLowerCase();
    if (!c) continue;
    checked++;
    if (c === h) matched++;
  }
  return checked >= 2 && matched === checked;
}

export function parseMoney(cell: SheetCell): number | null {
  if (cell === null || cell === undefined) return null;
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? cell : null;
  }
  let raw = String(cell).trim();
  if (!raw || raw === '-' || raw === '—' || /^n\/?a$/i.test(raw) || /^nil$/i.test(raw)) {
    return null;
  }

  let isNegative = false;
  if (raw.startsWith('(') && raw.endsWith(')')) {
    isNegative = true;
    raw = raw.slice(1, -1).trim();
  }

  // Handle sign before or after currency prefix
  if (raw.startsWith('-')) {
    isNegative = true;
    raw = raw.slice(1).trim();
  } else if (raw.startsWith('+')) {
    raw = raw.slice(1).trim();
  }

  // Strip ₦, NGN, or N currency prefix when followed by digits/spaces/dots
  raw = raw.replace(/^(?:₦|NGN|N(?=\s*[.\d,+-]))\s*\.?\s*/i, '');
  raw = raw.replace(/\s*(?:NGN|₦)$/i, '');

  if (raw.startsWith('-')) {
    isNegative = true;
    raw = raw.slice(1).trim();
  }

  // Strip commas and internal spaces
  const cleaned = raw.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return isNegative ? -num : num;
}

export function parseQuantity(cell: SheetCell): number | null {
  if (cell === null || cell === undefined) return null;
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? cell : null;
  }
  const raw = String(cell).trim();
  if (!raw || raw === '-' || raw === '—') return null;

  // Allow optional trailing unit words like "2 pcs", "3 units"
  const strippedUnits = raw.replace(/\s*(pcs|pc|units?|items?)$/i, '').trim();
  const cleaned = strippedUnits.replace(/[,\s]/g, '');
  if (!/^[+-]?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function toIsoDate(y: number, m: number, d: number): string | null {
  if (!isValidCalendarDate(y, m, d)) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function parseExcelDate(cell: SheetCell): string | null {
  if (cell === null || cell === undefined) return null;

  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    return toIsoDate(cell.getFullYear(), cell.getMonth() + 1, cell.getDate());
  }

  if (typeof cell === 'number') {
    if (!Number.isFinite(cell) || cell < 20000 || cell > 90000) return null;
    const parsed = XLSX.SSF.parse_date_code(cell);
    if (!parsed) return null;
    return toIsoDate(parsed.y, parsed.m, parsed.d);
  }

  const raw = cleanWhitespace(String(cell));
  if (!raw) return null;

  // Numeric string representing Excel serial number (e.g. "46345")
  if (/^\d{5}(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    if (serial >= 20000 && serial <= 90000) {
      const parsed = XLSX.SSF.parse_date_code(serial);
      if (parsed) return toIsoDate(parsed.y, parsed.m, parsed.d);
    }
  }

  // ISO yyyy-mm-dd or yyyy/mm/dd (with optional time)
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return toIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // dd/mm/yyyy or dd-mm-yyyy or dd.mm.yyyy (with optional time)
  const dmyMatch = raw.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})(?:\s.*)?$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y += 2000;
    return toIsoDate(y, m, d);
  }

  // dd MMM yyyy or dd-MMM-yyyy
  const dMonY = raw.match(/^(\d{1,2})[\s\-]([A-Za-z]+)[\s\-,]+(\d{2,4})$/);
  if (dMonY) {
    const d = Number(dMonY[1]);
    const m = MONTH_MAP[dMonY[2].toLowerCase()];
    let y = Number(dMonY[3]);
    if (y < 100) y += 2000;
    if (m) return toIsoDate(y, m, d);
  }

  return null;
}

export function parseExcelTime(cell: SheetCell): string {
  if (cell === null || cell === undefined) return '';

  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    const hh = String(cell.getHours()).padStart(2, '0');
    const mm = String(cell.getMinutes()).padStart(2, '0');
    const ss = String(cell.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  if (typeof cell === 'number' && Number.isFinite(cell)) {
    const frac = cell >= 1 ? cell - Math.floor(cell) : cell;
    if (frac >= 0 && frac < 1) {
      const totalSeconds = Math.round(frac * 86400);
      const hh = String(Math.floor(totalSeconds / 3600) % 24).padStart(2, '0');
      const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
      const ss = String(totalSeconds % 60).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    }
    return '';
  }

  const raw = cleanWhitespace(String(cell));
  if (!raw) return '';

  // ISO datetime or space datetime
  const dtMatch = raw.match(/(?:T|\s)(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)$/i);
  const candidate = dtMatch ? dtMatch[1] : raw;

  // 12-hour format e.g. "2:15 PM"
  const ampm = candidate.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)$/i);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = Number(ampm[2]);
    const s = ampm[3] ? Number(ampm[3]) : 0;
    const meridiem = ampm[4].toUpperCase();
    if (meridiem === 'PM' && h < 12) h += 12;
    if (meridiem === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // 24-hour format e.g. "14:22" or "14:22:05"
  const hms = candidate.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (hms) {
    const h = String(Number(hms[1])).padStart(2, '0');
    const m = String(Number(hms[2])).padStart(2, '0');
    const s = String(hms[3] ? Number(hms[3]) : 0).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  return raw;
}

export function exportWorkbookDownload(
  salesRows: SheetCell[][],
  salesHeaders: string[],
  stockRows: SheetCell[][],
  stockHeaders: string[],
  fileName = 'sample_sales_and_stock.xlsx'
): void {
  const wb = XLSX.utils.book_new();
  const salesWs = XLSX.utils.aoa_to_sheet([salesHeaders, ...salesRows]);
  const stockWs = XLSX.utils.aoa_to_sheet([stockHeaders, ...stockRows]);
  XLSX.utils.book_append_sheet(wb, salesWs, 'Sales');
  XLSX.utils.book_append_sheet(wb, stockWs, 'Stock');
  XLSX.writeFile(wb, fileName);
}
