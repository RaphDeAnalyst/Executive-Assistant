import {
  AcceptedMergeInfo,
  BreakdownItem,
  ComparisonMetric,
  DailyBriefResult,
  DailySummaryBullet,
  DataWarnings,
  DuplicateRowItem,
  MissingFromStockItem,
  ParsedSheet,
  PossibleRepeatGroup,
  ProductPerformance,
  SalesColumnMapping,
  SalesCostMode,
  SalesRecord,
  SelfCheckItem,
  SkippedRow,
  SlowMoverItem,
  StockColumnMapping,
  StockRecord,
} from '../types/brief';
import {
  isRepeatedHeaderRow,
  isRowBlank,
  parseExcelDate,
  parseExcelTime,
  parseMoney,
  parseQuantity,
} from './excelParser';
import {
  addDays,
  cleanWhitespace,
  daysBetween,
  formatDateDisplay,
  formatDayMonth,
  formatNaira,
  formatNameList,
  formatNumber,
  formatPercent,
  getWeekdayName,
  normalizeProductKey,
  pluralize,
} from './format';
import { findBestStockMatch } from './productMatcher';

interface BuildBriefParams {
  salesSheet: ParsedSheet;
  stockSheet: ParsedSheet | null;
  salesMapping: SalesColumnMapping;
  stockMapping: StockColumnMapping;
  salesCostMode: SalesCostMode;
  selectedDate?: string;
  lowStockThreshold: number;
  excludeConfirmedDuplicates: boolean;
  acceptedMerges: Record<string, string>; // originalSalesKey -> stockKey
  rejectedMerges: string[]; // originalSalesKey[]
}

const UNPAID_STATUS_REGEX =
  /\b(unpaid|pending|credit|partial|part[- ]?paid|owing|not\s*paid|due|balance|outstanding|unsettled)\b/i;

function rowPreview(row: unknown[]): string {
  const parts = row
    .slice(0, 5)
    .map((c) => (c === null || c === undefined ? '' : String(c).trim()))
    .filter(Boolean);
  const text = parts.join(' | ');
  return text.length > 72 ? `${text.slice(0, 69)}...` : text || '(empty)';
}

function cellStr(row: unknown[], idx: number): string {
  if (idx < 0 || row[idx] === null || row[idx] === undefined) return '';
  return cleanWhitespace(String(row[idx]));
}

function getColIndex(headers: string[], mappedHeader: string): number {
  if (!mappedHeader) return -1;
  return headers.indexOf(mappedHeader);
}

export function calculateDailyBrief(params: BuildBriefParams): DailyBriefResult {
  const {
    salesSheet,
    stockSheet,
    salesMapping,
    stockMapping,
    salesCostMode,
    lowStockThreshold,
    excludeConfirmedDuplicates,
    acceptedMerges,
    rejectedMerges,
  } = params;

  const rejectedSet = new Set(rejectedMerges);
  const skippedSalesRows: SkippedRow[] = [];
  const skippedStockRows: SkippedRow[] = [];

  const stockRecords: StockRecord[] = [];
  const stockByKey = new Map<string, StockRecord>();
  const negativeStockItems: {
    rowNumber: number;
    product: string;
    category: string;
    stockOnHand: number;
  }[] = [];

  // 1. Parse Stock sheet if present
  if (stockSheet) {
    const prodIdx = getColIndex(stockSheet.headers, stockMapping.product);
    const catIdx = getColIndex(stockSheet.headers, stockMapping.category);
    const qtyIdx = getColIndex(stockSheet.headers, stockMapping.stockOnHand);
    const costIdx = getColIndex(stockSheet.headers, stockMapping.cost);

    stockSheet.rawRows.forEach((row, idx) => {
      const rowNumber = stockSheet.headerRowIndex + 1 + idx;
      if (isRowBlank(row)) {
        skippedStockRows.push({
          sheetRole: 'stock',
          sheetName: stockSheet.sheetName,
          rowNumber,
          receiptNo: '',
          dateRaw: '',
          productRaw: '',
          amountRaw: '',
          reason: 'blank_row',
          detail: 'Blank row in stock sheet',
          rawPreview: '(blank)',
        });
        return;
      }

      if (isRepeatedHeaderRow(row, stockSheet.headers)) {
        skippedStockRows.push({
          sheetRole: 'stock',
          sheetName: stockSheet.sheetName,
          rowNumber,
          receiptNo: '',
          dateRaw: '',
          productRaw: '',
          amountRaw: '',
          reason: 'repeated_header',
          detail: 'Repeated header row inside stock sheet',
          rawPreview: rowPreview(row),
        });
        return;
      }

      const rawProd = cellStr(row, prodIdx);
      if (!rawProd) {
        skippedStockRows.push({
          sheetRole: 'stock',
          sheetName: stockSheet.sheetName,
          rowNumber,
          receiptNo: '',
          dateRaw: '',
          productRaw: '',
          amountRaw: '',
          reason: 'missing_product',
          detail: 'Missing product name in stock sheet',
          rawPreview: rowPreview(row),
        });
        return;
      }

      const qtyVal = qtyIdx >= 0 ? parseQuantity(row[qtyIdx]) : null;
      if (qtyVal === null) {
        skippedStockRows.push({
          sheetRole: 'stock',
          sheetName: stockSheet.sheetName,
          rowNumber,
          receiptNo: '',
          dateRaw: '',
          productRaw: rawProd,
          amountRaw: cellStr(row, qtyIdx),
          reason: 'invalid_stock_quantity',
          detail: `Unparseable stock on hand value ("${cellStr(row, qtyIdx)}")`,
          rawPreview: rowPreview(row),
        });
        return;
      }

      const category = cellStr(row, catIdx) || 'Uncategorized';
      const unitCost = costIdx >= 0 ? parseMoney(row[costIdx]) : null;
      const productKey = normalizeProductKey(rawProd);

      if (qtyVal < 0) {
        negativeStockItems.push({
          rowNumber,
          product: rawProd,
          category,
          stockOnHand: qtyVal,
        });
      }

      const existing = stockByKey.get(productKey);
      if (existing) {
        existing.stockOnHand += qtyVal;
        if (existing.unitCost === null && unitCost !== null) {
          existing.unitCost = unitCost;
        }
      } else {
        const record: StockRecord = {
          rowNumber,
          sheetName: stockSheet.sheetName,
          productRaw: rawProd,
          productDisplay: rawProd,
          productKey,
          category,
          stockOnHand: qtyVal,
          unitCost,
        };
        stockRecords.push(record);
        stockByKey.set(productKey, record);
      }
    });
  }

  // 2. Parse Sales sheet
  const dateIdx = getColIndex(salesSheet.headers, salesMapping.date);
  const timeIdx = getColIndex(salesSheet.headers, salesMapping.time);
  const receiptIdx = getColIndex(salesSheet.headers, salesMapping.receiptNo);
  const prodIdx = getColIndex(salesSheet.headers, salesMapping.product);
  const catIdx = getColIndex(salesSheet.headers, salesMapping.category);
  const qtyIdx = getColIndex(salesSheet.headers, salesMapping.quantity);
  const amtIdx = getColIndex(salesSheet.headers, salesMapping.amount);
  const statusIdx = getColIndex(salesSheet.headers, salesMapping.paymentStatus);
  const chanIdx = getColIndex(salesSheet.headers, salesMapping.channel);
  const methodIdx = getColIndex(salesSheet.headers, salesMapping.paymentMethod);
  const costIdx = getColIndex(salesSheet.headers, salesMapping.cost);

  const receiptNoMapped = Boolean(salesMapping.receiptNo) && receiptIdx >= 0;
  const timeMapped = Boolean(salesMapping.time) && timeIdx >= 0;

  const parsedSalesRecords: SalesRecord[] = [];
  const acceptedMergesApplied = new Map<string, AcceptedMergeInfo>();

  salesSheet.rawRows.forEach((row, idx) => {
    const rowNumber = salesSheet.headerRowIndex + 1 + idx;
    const receiptNo = cellStr(row, receiptIdx);
    const rawProdPreview = cellStr(row, prodIdx);
    const rawDatePreview = cellStr(row, dateIdx);
    const rawAmtPreview = cellStr(row, amtIdx);

    if (isRowBlank(row)) {
      skippedSalesRows.push({
        sheetRole: 'sales',
        sheetName: salesSheet.sheetName,
        rowNumber,
        receiptNo,
        dateRaw: rawDatePreview,
        productRaw: rawProdPreview,
        amountRaw: rawAmtPreview,
        reason: 'blank_row',
        detail: 'Blank row in sales sheet',
        rawPreview: '(blank)',
      });
      return;
    }

    if (isRepeatedHeaderRow(row, salesSheet.headers)) {
      skippedSalesRows.push({
        sheetRole: 'sales',
        sheetName: salesSheet.sheetName,
        rowNumber,
        receiptNo,
        dateRaw: rawDatePreview,
        productRaw: rawProdPreview,
        amountRaw: rawAmtPreview,
        reason: 'repeated_header',
        detail: 'Repeated header row inside sales sheet',
        rawPreview: rowPreview(row),
      });
      return;
    }

    const rawDateCell = dateIdx >= 0 ? row[dateIdx] : null;
    const parsedDate = parseExcelDate(rawDateCell);
    if (!parsedDate) {
      skippedSalesRows.push({
        sheetRole: 'sales',
        sheetName: salesSheet.sheetName,
        rowNumber,
        receiptNo,
        dateRaw: rawDatePreview,
        productRaw: rawProdPreview,
        amountRaw: rawAmtPreview,
        reason: 'unparseable_date',
        detail: `Could not parse date "${rawDateCell ?? ''}"`,
        rawPreview: rowPreview(row),
      });
      return;
    }

    const rawProd = rawProdPreview;
    if (!rawProd) {
      skippedSalesRows.push({
        sheetRole: 'sales',
        sheetName: salesSheet.sheetName,
        rowNumber,
        receiptNo,
        dateRaw: parsedDate,
        productRaw: '',
        amountRaw: rawAmtPreview,
        reason: 'missing_product',
        detail: 'Missing product name',
        rawPreview: rowPreview(row),
      });
      return;
    }

    const qtyVal = qtyIdx >= 0 ? parseQuantity(row[qtyIdx]) : null;
    if (qtyVal === null || qtyVal <= 0) {
      skippedSalesRows.push({
        sheetRole: 'sales',
        sheetName: salesSheet.sheetName,
        rowNumber,
        receiptNo,
        dateRaw: parsedDate,
        productRaw: rawProd,
        amountRaw: rawAmtPreview,
        reason: 'missing_or_invalid_quantity',
        detail: `Missing or non-positive quantity ("${cellStr(row, qtyIdx)}")`,
        rawPreview: rowPreview(row),
      });
      return;
    }

    const rawAmtCell = amtIdx >= 0 ? row[amtIdx] : null;
    const amtVal = parseMoney(rawAmtCell);
    if (amtVal === null) {
      skippedSalesRows.push({
        sheetRole: 'sales',
        sheetName: salesSheet.sheetName,
        rowNumber,
        receiptNo,
        dateRaw: parsedDate,
        productRaw: rawProd,
        amountRaw: rawAmtPreview,
        reason: 'missing_or_invalid_price',
        detail: `Missing or unparseable price ("${rawAmtCell ?? ''}")`,
        rawPreview: rowPreview(row),
      });
      return;
    }

    const parsedTime = timeIdx >= 0 ? parseExcelTime(row[timeIdx]) : '';
    const originalProductKey = normalizeProductKey(rawProd);

    // Apply accepted product match if user merged this missing product into a stock item
    const mergedTargetKey = acceptedMerges[originalProductKey];
    const mergedStock = mergedTargetKey ? stockByKey.get(mergedTargetKey) : undefined;
    const effectiveKey = mergedStock ? mergedStock.productKey : originalProductKey;
    const directStock = stockByKey.get(effectiveKey);

    if (mergedStock && !acceptedMergesApplied.has(originalProductKey)) {
      acceptedMergesApplied.set(originalProductKey, {
        salesKey: originalProductKey,
        salesDisplay: rawProd,
        stockKey: mergedStock.productKey,
        stockDisplay: mergedStock.productDisplay,
      });
    }

    const productDisplay = directStock ? directStock.productDisplay : rawProd;

    const categoryRaw = cellStr(row, catIdx);
    const category = categoryRaw || directStock?.category || 'Uncategorized';

    const paymentStatus = cellStr(row, statusIdx);
    const isUnpaid = paymentStatus ? UNPAID_STATUS_REGEX.test(paymentStatus) : false;

    const channel = cellStr(row, chanIdx) || 'Unspecified';
    const paymentMethod = cellStr(row, methodIdx) || 'Unspecified';

    let lineCost: number | null = null;
    if (costIdx >= 0) {
      const parsedSalesCost = parseMoney(row[costIdx]);
      if (parsedSalesCost !== null) {
        lineCost = salesCostMode === 'unit' ? parsedSalesCost * qtyVal : parsedSalesCost;
      }
    } else if (directStock && directStock.unitCost !== null) {
      lineCost = directStock.unitCost * qtyVal;
    }

    parsedSalesRecords.push({
      rowNumber,
      sheetName: salesSheet.sheetName,
      date: parsedDate,
      time: parsedTime,
      receiptNo,
      productRaw: rawProd,
      productDisplay,
      productKey: effectiveKey,
      originalProductKey,
      category,
      quantity: qtyVal,
      amount: amtVal,
      hasZeroPrice: amtVal === 0,
      paymentStatus,
      isUnpaid,
      channel,
      paymentMethod,
      cost: lineCost,
    });
  });

  // 3. Duplicate Detection BEFORE aggregation
  const duplicateDetectionMode: 'receipt' | 'time' | 'none' = receiptNoMapped
    ? 'receipt'
    : timeMapped
    ? 'time'
    : 'none';

  const confirmedDuplicates: DuplicateRowItem[] = [];
  const confirmedDupRowSet = new Set<number>();
  const possibleRepeatGroups: PossibleRepeatGroup[] = [];

  if (duplicateDetectionMode === 'receipt') {
    const seenBySig = new Map<string, number>();
    for (const r of parsedSalesRecords) {
      if (!r.receiptNo) continue; // Only confirm duplicates when Receipt No is present
      const sig = [
        r.receiptNo.toLowerCase(),
        r.date,
        r.time.toLowerCase(),
        r.originalProductKey,
        r.category.toLowerCase(),
        r.quantity,
        r.amount,
        r.paymentStatus.toLowerCase(),
        r.channel.toLowerCase(),
        r.paymentMethod.toLowerCase(),
        r.cost ?? '',
      ].join('|');

      const firstRow = seenBySig.get(sig);
      if (firstRow !== undefined) {
        confirmedDupRowSet.add(r.rowNumber);
        confirmedDuplicates.push({
          rowNumber: r.rowNumber,
          originalRowNumber: firstRow,
          receiptNo: r.receiptNo,
          date: r.date,
          time: r.time,
          productDisplay: r.productDisplay,
          quantity: r.quantity,
          amount: r.amount,
        });
      } else {
        seenBySig.set(sig, r.rowNumber);
      }
    }
  } else if (duplicateDetectionMode === 'time') {
    const seenBySig = new Map<string, number>();
    for (const r of parsedSalesRecords) {
      if (!r.time) continue;
      const sig = [
        r.date,
        r.time.toLowerCase(),
        r.originalProductKey,
        r.quantity,
        r.amount,
      ].join('|');

      const firstRow = seenBySig.get(sig);
      if (firstRow !== undefined) {
        confirmedDupRowSet.add(r.rowNumber);
        confirmedDuplicates.push({
          rowNumber: r.rowNumber,
          originalRowNumber: firstRow,
          receiptNo: r.receiptNo,
          date: r.date,
          time: r.time,
          productDisplay: r.productDisplay,
          quantity: r.quantity,
          amount: r.amount,
        });
      } else {
        seenBySig.set(sig, r.rowNumber);
      }
    }
  } else {
    // Neither Receipt No nor Time mapped: low-severity possible repeat sales only
    const repeatBuckets = new Map<
      string,
      {
        date: string;
        productDisplay: string;
        quantity: number;
        amount: number;
        rows: { rowNumber: number; receiptNo: string; time: string }[];
      }
    >();
    for (const r of parsedSalesRecords) {
      const sig = `${r.date}|${r.originalProductKey}|${r.quantity}|${r.amount}`;
      const existing = repeatBuckets.get(sig);
      if (existing) {
        existing.rows.push({ rowNumber: r.rowNumber, receiptNo: r.receiptNo, time: r.time });
      } else {
        repeatBuckets.set(sig, {
          date: r.date,
          productDisplay: r.productDisplay,
          quantity: r.quantity,
          amount: r.amount,
          rows: [{ rowNumber: r.rowNumber, receiptNo: r.receiptNo, time: r.time }],
        });
      }
    }
    for (const g of repeatBuckets.values()) {
      if (g.rows.length > 1) {
        possibleRepeatGroups.push(g);
      }
    }
  }

  const confirmedDuplicatesTotalAmount = confirmedDuplicates.reduce(
    (sum, d) => sum + d.amount,
    0
  );

  // Counted sales records (excluding confirmed duplicates by default)
  const salesRecords = excludeConfirmedDuplicates
    ? parsedSalesRecords.filter((r) => !confirmedDupRowSet.has(r.rowNumber))
    : parsedSalesRecords;

  // Capitalization consistency & zero-price tracking on counted records
  const productCaseForms = new Map<string, Set<string>>();
  const zeroPriceRows: DataWarnings['zeroPriceRows'] = [];

  for (const r of salesRecords) {
    const forms = productCaseForms.get(r.productKey) || new Set<string>();
    forms.add(r.productRaw);
    productCaseForms.set(r.productKey, forms);

    if (r.hasZeroPrice) {
      zeroPriceRows.push({
        rowNumber: r.rowNumber,
        receiptNo: r.receiptNo,
        product: r.productDisplay,
        date: r.date,
        amount: r.amount,
      });
    }
  }

  const canonicalDisplayByKey = new Map<string, string>();
  const capitalizationVariants: { canonical: string; forms: string[] }[] = [];

  for (const [key, forms] of productCaseForms.entries()) {
    const stockMatch = stockByKey.get(key);
    const formArr = Array.from(forms);
    const chosen = stockMatch
      ? stockMatch.productDisplay
      : formArr.find((f) => /[A-Z]/.test(f)) || formArr[0];
    canonicalDisplayByKey.set(key, chosen);

    const allForms = new Set(formArr);
    if (stockMatch) allForms.add(stockMatch.productDisplay);
    if (allForms.size > 1 && !acceptedMergesApplied.has(key)) {
      capitalizationVariants.push({
        canonical: chosen,
        forms: Array.from(allForms),
      });
    }
  }

  for (const rec of salesRecords) {
    rec.productDisplay = canonicalDisplayByKey.get(rec.productKey) || rec.productDisplay;
  }

  // 4. Date index & selected date
  const dateSet = new Set<string>();
  const salesByDate = new Map<string, SalesRecord[]>();
  for (const rec of salesRecords) {
    dateSet.add(rec.date);
    const arr = salesByDate.get(rec.date) || [];
    arr.push(rec);
    salesByDate.set(rec.date, arr);
  }

  const availableDates = Array.from(dateSet).sort();
  const dateRangeStart = availableDates[0] || '';
  const dateRangeEnd = availableDates[availableDates.length - 1] || '';
  const totalDaysInHistory =
    dateRangeStart && dateRangeEnd ? daysBetween(dateRangeStart, dateRangeEnd) + 1 : 0;

  const selectedDate =
    params.selectedDate && dateSet.has(params.selectedDate)
      ? params.selectedDate
      : dateRangeEnd || params.selectedDate || '';

  const selectedDayRows = selectedDate ? salesByDate.get(selectedDate) || [] : [];

  // 5. Core figures for selected day
  const totalSales = selectedDayRows.reduce((acc, r) => acc + r.amount, 0);
  const salesCount = selectedDayRows.length;
  const unitsSold = selectedDayRows.reduce((acc, r) => acc + r.quantity, 0);
  const averageSaleValue = salesCount > 0 ? Math.round(totalSales / salesCount) : 0;

  // 6. Profit (only if cost mapped)
  const costColumnMapped =
    Boolean(salesMapping.cost) || (Boolean(stockSheet) && Boolean(stockMapping.cost));
  let profitTotal: number | null = null;
  let profitRowsCovered = 0;
  let profitNote =
    'Cost column not mapped. Map a Cost column to calculate actual profit (never estimated).';

  if (costColumnMapped) {
    const rowsWithCost = selectedDayRows.filter((r) => r.cost !== null);
    profitRowsCovered = rowsWithCost.length;
    if (rowsWithCost.length > 0) {
      profitTotal = rowsWithCost.reduce((acc, r) => acc + (r.amount - (r.cost as number)), 0);
      if (rowsWithCost.length === selectedDayRows.length) {
        profitNote = `Actual profit across all ${pluralize(rowsWithCost.length, 'sale')} on ${formatDateDisplay(selectedDate)}.`;
      } else {
        profitNote = `Actual profit for ${rowsWithCost.length} of ${selectedDayRows.length} sales with cost data (${selectedDayRows.length - rowsWithCost.length} missing cost, not estimated).`;
      }
    } else {
      profitNote =
        selectedDayRows.length === 0
          ? 'No sales on selected date.'
          : 'Cost column is mapped, but none of the sales on this date have cost data (not estimated).';
    }
  }

  // 7. Payment status / Unpaid sales
  const paymentStatusMapped = Boolean(salesMapping.paymentStatus);
  const selectedDayUnpaidRows = paymentStatusMapped
    ? selectedDayRows.filter((r) => r.isUnpaid)
    : [];
  const selectedDayUnpaidTotal = selectedDayUnpaidRows.reduce((acc, r) => acc + r.amount, 0);
  const selectedDayUnpaidCount = selectedDayUnpaidRows.length;

  const allUnpaidRows = paymentStatusMapped ? salesRecords.filter((r) => r.isUnpaid) : [];
  const allUnpaidTotal = allUnpaidRows.reduce((acc, r) => acc + r.amount, 0);
  const allUnpaidCount = allUnpaidRows.length;

  // 8. Comparisons:
  // Main 1: Same weekday last week (selectedDate - 7 days)
  // Main 2: Previous 7-day average ([selectedDate - 7, selectedDate - 1])
  // Secondary: vs yesterday (selectedDate - 1)
  const priorDays = availableDates.filter((d) => d < selectedDate);
  const totalPriorSalesCount = priorDays.reduce(
    (sum, d) => sum + (salesByDate.get(d)?.length || 0),
    0
  );
  const averageDailySalesCount =
    priorDays.length > 0 ? totalPriorSalesCount / priorDays.length : 0;

  let vsSameWeekdayLastWeek: ComparisonMetric = {
    available: false,
    label: 'Same weekday last week',
    baselineValue: 0,
    baselineSalesCount: 0,
    deltaValue: 0,
    deltaPercent: null,
    reasonIfUnavailable: 'No data 7 days earlier.',
  };

  let vsSevenDayAverage: ComparisonMetric = {
    available: false,
    label: 'Previous 7-day average',
    baselineValue: 0,
    baselineSalesCount: 0,
    deltaValue: 0,
    deltaPercent: null,
    reasonIfUnavailable: 'Need at least 2 prior days of sales data.',
  };

  let vsYesterday: ComparisonMetric = {
    available: false,
    label: 'Yesterday',
    baselineValue: 0,
    baselineSalesCount: 0,
    deltaValue: 0,
    deltaPercent: null,
    reasonIfUnavailable: 'No data for yesterday.',
  };

  if (selectedDate && availableDates.length > 0) {
    // Same weekday last week (-7 days)
    const lastWeekIso = addDays(selectedDate, -7);
    const weekdayName = getWeekdayName(lastWeekIso);
    const lastWeekdayLabel = `last ${weekdayName} (${formatDayMonth(lastWeekIso, selectedDate)})`;
    if (lastWeekIso < dateRangeStart) {
      vsSameWeekdayLastWeek = {
        available: false,
        label: lastWeekdayLabel,
        baselineDate: lastWeekIso,
        baselineValue: 0,
        baselineSalesCount: 0,
        deltaValue: 0,
        deltaPercent: null,
        reasonIfUnavailable: `${formatDateDisplay(lastWeekIso)} is before the earliest date in the file.`,
      };
    } else {
      const lwRows = salesByDate.get(lastWeekIso) || [];
      if (lwRows.length === 0) {
        vsSameWeekdayLastWeek = {
          available: false,
          label: lastWeekdayLabel,
          baselineDate: lastWeekIso,
          baselineValue: 0,
          baselineSalesCount: 0,
          deltaValue: 0,
          deltaPercent: null,
          isUnusuallyQuiet: averageDailySalesCount > 0,
          reasonIfUnavailable: `No sales recorded on ${lastWeekdayLabel}.`,
        };
      } else {
        const lwTotal = lwRows.reduce((s, r) => s + r.amount, 0);
        const deltaValue = totalSales - lwTotal;
        const deltaPercent = lwTotal > 0 ? (deltaValue / lwTotal) * 100 : null;
        const isQuiet =
          averageDailySalesCount > 0 && lwRows.length < 0.3 * averageDailySalesCount;
        vsSameWeekdayLastWeek = {
          available: true,
          label: lastWeekdayLabel,
          baselineDate: lastWeekIso,
          baselineValue: lwTotal,
          baselineSalesCount: lwRows.length,
          deltaValue,
          deltaPercent,
          isUnusuallyQuiet: isQuiet,
        };
      }
    }

    // Previous 7-day average
    const windowStart = addDays(selectedDate, -7);
    const windowEnd = addDays(selectedDate, -1);
    const priorActiveDates = availableDates.filter(
      (d) => d >= windowStart && d <= windowEnd
    );

    if (priorActiveDates.length >= 2) {
      const windowSum = priorActiveDates.reduce((sum, d) => {
        const rows = salesByDate.get(d) || [];
        return sum + rows.reduce((s, r) => s + r.amount, 0);
      }, 0);
      const windowCountSum = priorActiveDates.reduce(
        (sum, d) => sum + (salesByDate.get(d)?.length || 0),
        0
      );
      const avg = windowSum / priorActiveDates.length;
      const deltaValue = totalSales - avg;
      const deltaPercent = avg > 0 ? (deltaValue / avg) * 100 : null;
      vsSevenDayAverage = {
        available: true,
        label: `Previous ${priorActiveDates.length}-day average`,
        baselineValue: avg,
        baselineSalesCount: Math.round(windowCountSum / priorActiveDates.length),
        deltaValue,
        deltaPercent,
        daysInWindow: priorActiveDates.length,
      };
    } else {
      vsSevenDayAverage = {
        available: false,
        label: 'Previous 7-day average',
        baselineValue: 0,
        baselineSalesCount: 0,
        deltaValue: 0,
        deltaPercent: null,
        reasonIfUnavailable: `Only ${pluralize(priorActiveDates.length, 'prior day')} in the 7-day window; at least 2 days needed.`,
      };
    }

    // Secondary: Yesterday (-1 day)
    const prevIso = addDays(selectedDate, -1);
    if (selectedDate <= dateRangeStart) {
      vsYesterday = {
        available: false,
        label: 'Yesterday',
        baselineDate: prevIso,
        baselineValue: 0,
        baselineSalesCount: 0,
        deltaValue: 0,
        deltaPercent: null,
        reasonIfUnavailable: 'Selected date is the earliest day in the uploaded file.',
      };
    } else {
      const prevRows = salesByDate.get(prevIso) || [];
      const isQuiet =
        averageDailySalesCount > 0 && prevRows.length < 0.3 * averageDailySalesCount;
      if (prevRows.length === 0) {
        vsYesterday = {
          available: false,
          label: `Yesterday (${formatDateDisplay(prevIso)})`,
          baselineDate: prevIso,
          baselineValue: 0,
          baselineSalesCount: 0,
          deltaValue: 0,
          deltaPercent: null,
          isUnusuallyQuiet: true,
          reasonIfUnavailable: isQuiet
            ? `Yesterday was unusually quiet (0 sales)`
            : `No sales recorded on ${formatDateDisplay(prevIso)}.`,
        };
      } else {
        const prevTotal = prevRows.reduce((acc, r) => acc + r.amount, 0);
        const deltaValue = totalSales - prevTotal;
        const deltaPercent = prevTotal > 0 ? (deltaValue / prevTotal) * 100 : null;
        vsYesterday = {
          available: true,
          label: `Yesterday (${formatDateDisplay(prevIso)})`,
          baselineDate: prevIso,
          baselineValue: prevTotal,
          baselineSalesCount: prevRows.length,
          deltaValue,
          deltaPercent,
          isUnusuallyQuiet: isQuiet,
        };
      }
    }
  }

  // 9. Top 5 products by revenue & by units
  const prodMap = new Map<string, ProductPerformance>();
  for (const r of selectedDayRows) {
    const existing = prodMap.get(r.productKey);
    const rowProfit = r.cost !== null ? r.amount - r.cost : null;
    if (existing) {
      existing.revenue += r.amount;
      existing.units += r.quantity;
      existing.salesCount += 1;
      if (existing.profit !== null && rowProfit !== null) {
        existing.profit += rowProfit;
      } else if (rowProfit === null) {
        existing.profit = null;
      }
    } else {
      prodMap.set(r.productKey, {
        productKey: r.productKey,
        productDisplay: r.productDisplay,
        category: r.category,
        revenue: r.amount,
        units: r.quantity,
        salesCount: 1,
        profit: costColumnMapped ? rowProfit : null,
      });
    }
  }

  const allProductPerf = Array.from(prodMap.values());
  const topByRevenue = [...allProductPerf]
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 5);
  const topByUnits = [...allProductPerf]
    .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
    .slice(0, 5);

  // 10. Category, Channel, Payment Method breakdowns
  const buildBreakdown = (getKey: (r: SalesRecord) => string): BreakdownItem[] => {
    const map = new Map<string, BreakdownItem>();
    for (const r of selectedDayRows) {
      const label = getKey(r);
      const cur = map.get(label);
      if (cur) {
        cur.revenue += r.amount;
        cur.salesCount += 1;
        cur.units += r.quantity;
      } else {
        map.set(label, {
          label,
          revenue: r.amount,
          salesCount: 1,
          units: r.quantity,
          sharePercent: 0,
        });
      }
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        sharePercent: totalSales > 0 ? (item.revenue / totalSales) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  };

  const categoryMapped =
    Boolean(salesMapping.category) || (Boolean(stockSheet) && Boolean(stockMapping.category));
  const categoryBreakdown = categoryMapped ? buildBreakdown((r) => r.category) : [];
  const bestCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0] : null;

  const channelMapped = Boolean(salesMapping.channel);
  const channelBreakdown = channelMapped ? buildBreakdown((r) => r.channel) : [];

  const paymentMethodMapped = Boolean(salesMapping.paymentMethod);
  const paymentMethodBreakdown = paymentMethodMapped
    ? buildBreakdown((r) => r.paymentMethod)
    : [];

  // 11. Stock & Slow movers
  // Out of stock = strictly === 0. Negative stock = stock record error (excluded from units on hand).
  const hasStockSheet = Boolean(stockSheet);
  const outOfStockItems = hasStockSheet
    ? stockRecords.filter((s) => s.stockOnHand === 0)
    : [];
  const lowStockItems = hasStockSheet
    ? stockRecords
        .filter((s) => s.stockOnHand > 0 && s.stockOnHand <= lowStockThreshold)
        .sort((a, b) => a.stockOnHand - b.stockOnHand)
    : [];
  const totalStockUnits = hasStockSheet
    ? stockRecords
        .filter((s) => s.stockOnHand >= 0)
        .reduce((acc, s) => acc + s.stockOnHand, 0)
    : 0;

  const slowMoverWindowDays = 30;
  const slowMovers: SlowMoverItem[] = [];
  if (hasStockSheet && selectedDate) {
    const windowStart30 = addDays(selectedDate, -(slowMoverWindowDays - 1));
    const soldInLast30 = new Set<string>();
    const lastSoldMap = new Map<string, string>();

    for (const r of salesRecords) {
      if (r.date <= selectedDate) {
        const prevLast = lastSoldMap.get(r.productKey);
        if (!prevLast || r.date > prevLast) {
          lastSoldMap.set(r.productKey, r.date);
        }
        if (r.date >= windowStart30) {
          soldInLast30.add(r.productKey);
        }
      }
    }

    for (const item of stockRecords) {
      if (item.stockOnHand > 0 && !soldInLast30.has(item.productKey)) {
        const lastSoldDate = lastSoldMap.get(item.productKey) || null;
        slowMovers.push({
          productDisplay: item.productDisplay,
          category: item.category,
          stockOnHand: item.stockOnHand,
          unitCost: item.unitCost,
          lastSoldDate,
          daysSinceLastSale: lastSoldDate ? daysBetween(lastSoldDate, selectedDate) : null,
        });
      }
    }
    slowMovers.sort((a, b) => b.stockOnHand - a.stockOnHand);
  }

  // 12. Products missing from Stock sheet -> Suggest closest stock match or list as Not in stock sheet
  const missingBucket = new Map<
    string,
    {
      display: string;
      originalKey: string;
      count: number;
      units: number;
      revenue: number;
      sampleRows: { rowNumber: number; receiptNo: string; date: string; amount: number }[];
    }
  >();

  for (const r of salesRecords) {
    if (hasStockSheet && !stockByKey.has(r.productKey)) {
      const cur = missingBucket.get(r.originalProductKey);
      if (cur) {
        cur.count += 1;
        cur.units += r.quantity;
        cur.revenue += r.amount;
        cur.sampleRows.push({
          rowNumber: r.rowNumber,
          receiptNo: r.receiptNo,
          date: r.date,
          amount: r.amount,
        });
      } else {
        missingBucket.set(r.originalProductKey, {
          display: r.productDisplay,
          originalKey: r.originalProductKey,
          count: 1,
          units: r.quantity,
          revenue: r.amount,
          sampleRows: [
            {
              rowNumber: r.rowNumber,
              receiptNo: r.receiptNo,
              date: r.date,
              amount: r.amount,
            },
          ],
        });
      }
    }
  }

  const suggestedMatches: MissingFromStockItem[] = [];
  const notInStockSheet: MissingFromStockItem[] = [];

  if (hasStockSheet) {
    for (const info of missingBucket.values()) {
      const suggestion = rejectedSet.has(info.originalKey)
        ? null
        : findBestStockMatch(info.display, stockRecords);

      if (suggestion) {
        suggestedMatches.push({
          productDisplay: info.display,
          productKey: info.originalKey,
          salesCount: info.count,
          unitsSold: info.units,
          revenue: info.revenue,
          sampleRows: info.sampleRows,
          suggestedStockKey: suggestion.stockRecord.productKey,
          suggestedStockDisplay: suggestion.stockRecord.productDisplay,
          matchReason: suggestion.reason,
        });
      } else {
        notInStockSheet.push({
          productDisplay: info.display,
          productKey: info.originalKey,
          salesCount: info.count,
          unitsSold: info.units,
          revenue: info.revenue,
          sampleRows: info.sampleRows,
        });
      }
    }
  }

  const warnings: DataWarnings = {
    skippedSalesRows,
    skippedStockRows,
    zeroPriceRows,
    negativeStockItems,
    duplicateDetectionMode,
    confirmedDuplicates,
    confirmedDuplicatesTotalAmount,
    duplicatesExcluded: excludeConfirmedDuplicates,
    possibleRepeatGroups,
    suggestedMatches,
    notInStockSheet,
    acceptedMerges: Array.from(acceptedMergesApplied.values()),
    capitalizationVariants,
  };

  // 13. File reconciliation & Self-check
  const salesRowsRead = salesSheet.rawRows.length;
  const salesRowsSkipped = skippedSalesRows.length;
  const confirmedDuplicatesCount = confirmedDuplicates.length;
  const excludedDupCount = excludeConfirmedDuplicates ? confirmedDuplicatesCount : 0;
  const salesRowsCounted = salesRecords.length;

  const rawRowSumAmount = selectedDayRows.reduce((s, r) => s + r.amount, 0);
  const rawRowSumUnits = selectedDayRows.reduce((s, r) => s + r.quantity, 0);
  const rawRowCount = selectedDayRows.length;
  const allProductsRevenueSum = allProductPerf.reduce((s, p) => s + p.revenue, 0);

  const selfChecks: SelfCheckItem[] = [
    {
      id: 'file_reconciliation',
      label: 'Sales rows read minus skipped and excluded duplicates equals counted rows',
      expected: salesRowsRead - salesRowsSkipped - excludedDupCount,
      actual: salesRowsCounted,
      unit: 'count',
      passed: salesRowsRead - salesRowsSkipped - excludedDupCount === salesRowsCounted,
      note: `${formatNumber(salesRowsRead)} read · ${formatNumber(salesRowsSkipped)} skipped · ${formatNumber(excludedDupCount)} excluded duplicates`,
    },
    {
      id: 'total_sales',
      label: 'Total sales equals sum of selected-day rows',
      expected: rawRowSumAmount,
      actual: totalSales,
      unit: 'currency',
      passed: Math.abs(rawRowSumAmount - totalSales) < 0.01,
      note: `${pluralize(rawRowCount, 'valid row')} on ${formatDateDisplay(selectedDate)}`,
    },
    {
      id: 'units_sold',
      label: 'Units sold equals sum of quantities on selected day',
      expected: rawRowSumUnits,
      actual: unitsSold,
      unit: 'count',
      passed: Math.abs(rawRowSumUnits - unitsSold) < 0.001,
      note: `Sum of Qty across ${pluralize(rawRowCount, 'row')}`,
    },
    {
      id: 'product_rollup',
      label: 'Product breakdown sums to total sales',
      expected: totalSales,
      actual: allProductsRevenueSum,
      unit: 'currency',
      passed: Math.abs(totalSales - allProductsRevenueSum) < 0.01,
      note: `${pluralize(allProductPerf.length, 'distinct product')} sold`,
    },
  ];

  if (channelMapped) {
    const chanSum = channelBreakdown.reduce((s, c) => s + c.revenue, 0);
    selfChecks.push({
      id: 'channel_rollup',
      label: 'Channel breakdown sums to total sales',
      expected: totalSales,
      actual: chanSum,
      unit: 'currency',
      passed: Math.abs(totalSales - chanSum) < 0.01,
      note: pluralize(channelBreakdown.length, 'channel'),
    });
  }

  if (paymentMethodMapped) {
    const methodSum = paymentMethodBreakdown.reduce((s, m) => s + m.revenue, 0);
    selfChecks.push({
      id: 'method_rollup',
      label: 'Payment method breakdown sums to total sales',
      expected: totalSales,
      actual: methodSum,
      unit: 'currency',
      passed: Math.abs(totalSales - methodSum) < 0.01,
      note: pluralize(paymentMethodBreakdown.length, 'payment method'),
    });
  }

  if (costColumnMapped && profitTotal !== null) {
    const manualProfit = selectedDayRows
      .filter((r) => r.cost !== null)
      .reduce((s, r) => s + (r.amount - (r.cost as number)), 0);
    selfChecks.push({
      id: 'profit_rollup',
      label: 'Profit equals (revenue − cost) across costed rows',
      expected: manualProfit,
      actual: profitTotal,
      unit: 'currency',
      passed: Math.abs(manualProfit - profitTotal) < 0.01,
      note: `${profitRowsCovered} of ${selectedDayRows.length} rows have cost data`,
    });
  }

  const allSelfChecksPassed = selfChecks.every((c) => c.passed);

  // 14. One-sentence headline + short bullet list
  let summaryHeadline = '';
  if (!selectedDate || salesCount === 0) {
    summaryHeadline = `No valid sales were recorded for ${selectedDate ? formatDateDisplay(selectedDate) : 'the selected date'}.`;
  } else {
    summaryHeadline = `Sales on ${formatDateDisplay(selectedDate)} were ${formatNaira(totalSales)} from ${pluralize(salesCount, 'sale')} (${pluralize(unitsSold, 'unit')})`;
    if (vsSameWeekdayLastWeek.available && vsSameWeekdayLastWeek.deltaPercent !== null) {
      const dir = vsSameWeekdayLastWeek.deltaValue >= 0 ? 'up' : 'down';
      summaryHeadline += `, ${dir} ${formatPercent(Math.abs(vsSameWeekdayLastWeek.deltaPercent))} on ${vsSameWeekdayLastWeek.label}`;
    } else if (vsSevenDayAverage.available && vsSevenDayAverage.deltaPercent !== null) {
      const dir = vsSevenDayAverage.deltaValue >= 0 ? 'above' : 'below';
      summaryHeadline += `, ${formatPercent(Math.abs(vsSevenDayAverage.deltaPercent))} ${dir} the previous ${vsSevenDayAverage.daysInWindow}-day average`;
    }
    summaryHeadline += '.';
  }

  const summaryBullets: DailySummaryBullet[] = [];

  if (topByRevenue.length > 0) {
    const top = topByRevenue[0];
    let text = `${top.productDisplay} led revenue at ${formatNaira(top.revenue)} (${pluralize(top.units, 'unit')})`;
    if (bestCategory && categoryBreakdown.length > 1) {
      text += `; top category was ${bestCategory.label} (${formatNaira(bestCategory.revenue)})`;
    }
    text += '.';
    summaryBullets.push({
      id: 'best-seller',
      label: 'Best seller',
      text,
    });
  }

  if (paymentStatusMapped && selectedDayUnpaidCount > 0) {
    const unpaidRefs = selectedDayUnpaidRows.map(
      (r) => r.receiptNo || r.productDisplay
    );
    summaryBullets.push({
      id: 'unpaid',
      label: 'Unpaid sales',
      tone: 'warning',
      text: `${pluralize(selectedDayUnpaidCount, 'sale')} on ${formatDateDisplay(selectedDate)} remain unpaid totalling ${formatNaira(selectedDayUnpaidTotal)} (${formatNameList(unpaidRefs, 3)}).`,
    });
  }

  if (hasStockSheet) {
    const stockParts: string[] = [];
    if (outOfStockItems.length > 0) {
      stockParts.push(
        `${pluralize(outOfStockItems.length, 'item')} out of stock (${formatNameList(
          outOfStockItems.map((i) => i.productDisplay),
          3
        )})`
      );
    }
    if (negativeStockItems.length > 0) {
      stockParts.push(
        `${pluralize(negativeStockItems.length, 'stock record error')} (${formatNameList(
          negativeStockItems.map((i) => `${i.product} (${formatNumber(i.stockOnHand)})`),
          3
        )})`
      );
    }
    if (lowStockItems.length > 0) {
      stockParts.push(
        `${pluralize(lowStockItems.length, 'low-stock item')} at ${lowStockThreshold} or fewer (${formatNameList(
          lowStockItems.map((i) => i.productDisplay),
          3
        )})`
      );
    }
    if (stockParts.length > 0) {
      summaryBullets.push({
        id: 'stock-alerts',
        label: 'Stock alerts',
        tone: outOfStockItems.length > 0 || negativeStockItems.length > 0 ? 'danger' : 'warning',
        text: `${stockParts.join('; ')}.`,
      });
    }
  }

  const dataCheckParts: string[] = [];
  let dataCheckTypeCount = 0;
  if (confirmedDuplicatesCount > 0) {
    dataCheckTypeCount += 1;
    dataCheckParts.push(
      `${pluralize(confirmedDuplicatesCount, 'confirmed duplicate')} (${formatNaira(
        confirmedDuplicatesTotalAmount
      )}${excludeConfirmedDuplicates ? ' excluded' : ' included'})`
    );
  }
  if (negativeStockItems.length > 0) {
    dataCheckTypeCount += 1;
  }
  if (suggestedMatches.length > 0) {
    dataCheckTypeCount += 1;
    dataCheckParts.push(
      `${pluralize(suggestedMatches.length, 'suggested match')} (${formatNameList(
        suggestedMatches.map((m) => m.productDisplay),
        3
      )})`
    );
  }
  if (notInStockSheet.length > 0) {
    dataCheckTypeCount += 1;
    dataCheckParts.push(
      `${pluralize(notInStockSheet.length, 'product')} not in stock sheet (${formatNameList(
        notInStockSheet.map((m) => m.productDisplay),
        3
      )})`
    );
  }
  if (salesRowsSkipped + skippedStockRows.length > 0) {
    dataCheckTypeCount += 1;
    dataCheckParts.push(
      `${pluralize(salesRowsSkipped + skippedStockRows.length, 'skipped row')}`
    );
  }
  if (zeroPriceRows.length > 0) {
    dataCheckTypeCount += 1;
    dataCheckParts.push(`${pluralize(zeroPriceRows.length, 'zero-price sale')}`);
  }
  if (dataCheckTypeCount > 0) {
    summaryBullets.push({
      id: 'data-checks',
      label: 'Data checks',
      tone: 'warning',
      text: `${pluralize(dataCheckTypeCount, 'check')} need${dataCheckTypeCount === 1 ? 's' : ''} review${
        dataCheckParts.length > 0 ? `: ${dataCheckParts.join('; ')}` : ''
      }.`,
    });
  }

  const daySubject = selectedDate === dateRangeEnd ? 'Today' : 'This day';

  if (vsSevenDayAverage.available && vsSevenDayAverage.deltaPercent !== null) {
    const dir = vsSevenDayAverage.deltaValue >= 0 ? 'above' : 'below';
    let avgText = `${daySubject} is ${formatPercent(Math.abs(vsSevenDayAverage.deltaPercent))} ${dir} the previous ${vsSevenDayAverage.daysInWindow}-day average (${formatNaira(vsSevenDayAverage.baselineValue)}).`;
    if (vsYesterday.isUnusuallyQuiet) {
      avgText += ` Yesterday was unusually quiet (${pluralize(vsYesterday.baselineSalesCount, 'sale')}).`;
    }
    summaryBullets.push({
      id: '7d-avg',
      label: '7-day average',
      tone: vsSevenDayAverage.deltaValue >= 0 ? 'positive' : 'default',
      text: avgText,
    });
  } else if (vsYesterday.isUnusuallyQuiet) {
    summaryBullets.push({
      id: 'yesterday-quiet',
      label: 'Yesterday',
      text: `Yesterday was unusually quiet (${pluralize(vsYesterday.baselineSalesCount, 'sale')}).`,
    });
  }

  return {
    selectedDate,
    availableDates,
    dateRangeStart,
    dateRangeEnd,
    totalDaysInHistory,
    salesRowsRead,
    salesRowsSkipped,
    confirmedDuplicatesCount,
    salesRowsCounted,
    totalSales,
    salesCount,
    unitsSold,
    averageSaleValue,
    profitSupported: costColumnMapped,
    profitTotal,
    profitRowsCovered,
    profitRowsTotal: selectedDayRows.length,
    profitNote,
    receiptNoMapped,
    timeMapped,
    paymentStatusMapped,
    selectedDayUnpaidTotal,
    selectedDayUnpaidCount,
    selectedDayUnpaidRows,
    allUnpaidTotal,
    allUnpaidCount,
    vsSameWeekdayLastWeek,
    vsSevenDayAverage,
    vsYesterday,
    averageDailySalesCount,
    topByRevenue,
    topByUnits,
    categoryMapped,
    bestCategory,
    categoryBreakdown,
    channelMapped,
    channelBreakdown,
    paymentMethodMapped,
    paymentMethodBreakdown,
    hasStockSheet,
    lowStockThreshold,
    totalStockSkus: stockRecords.length,
    totalStockUnits,
    negativeStockCount: negativeStockItems.length,
    outOfStockItems,
    lowStockItems,
    slowMovers,
    slowMoverWindowDays,
    warnings,
    selfChecks,
    allSelfChecksPassed,
    summaryHeadline,
    summaryBullets,
    selectedDayRows,
    totalSalesRowsParsed: salesRecords.length,
    totalStockRowsParsed: stockRecords.length,
  };
}
