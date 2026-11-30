export type SheetCell = string | number | boolean | Date | null | undefined;

export interface ParsedSheet {
  id: string;
  fileName: string;
  sheetName: string;
  headers: string[];
  rawRows: SheetCell[][];
  headerRowIndex: number; // 1-based Excel row index of header
}

export interface SalesColumnMapping {
  date: string;
  time: string;
  receiptNo: string;
  product: string;
  category: string;
  quantity: string;
  amount: string;
  paymentStatus: string;
  channel: string;
  paymentMethod: string;
  cost: string;
}

export interface StockColumnMapping {
  product: string;
  category: string;
  stockOnHand: string;
  cost: string;
}

export type SalesCostMode = 'unit' | 'line';

export interface SalesRecord {
  rowNumber: number; // 1-based Excel row number
  sheetName: string;
  date: string; // YYYY-MM-DD
  time: string; // normalized HH:MM:SS or ''
  receiptNo: string; // trimmed or ''
  productRaw: string;
  productDisplay: string;
  productKey: string; // normalized lowercase single-space (after any accepted user merge)
  originalProductKey: string;
  category: string;
  quantity: number;
  amount: number;
  hasZeroPrice: boolean;
  paymentStatus: string;
  isUnpaid: boolean;
  channel: string;
  paymentMethod: string;
  cost: number | null;
}

export interface StockRecord {
  rowNumber: number;
  sheetName: string;
  productRaw: string;
  productDisplay: string;
  productKey: string;
  category: string;
  stockOnHand: number;
  unitCost: number | null;
}

export type SkipReason =
  | 'blank_row'
  | 'repeated_header'
  | 'unparseable_date'
  | 'missing_product'
  | 'missing_or_invalid_quantity'
  | 'missing_or_invalid_price'
  | 'invalid_stock_quantity';

export interface SkippedRow {
  sheetRole: 'sales' | 'stock';
  sheetName: string;
  rowNumber: number;
  receiptNo: string;
  dateRaw: string;
  productRaw: string;
  amountRaw: string;
  reason: SkipReason;
  detail: string;
  rawPreview: string;
}

export interface DuplicateRowItem {
  rowNumber: number;
  originalRowNumber: number;
  receiptNo: string;
  date: string;
  time: string;
  productDisplay: string;
  quantity: number;
  amount: number;
}

export interface PossibleRepeatGroup {
  date: string;
  productDisplay: string;
  quantity: number;
  amount: number;
  rows: { rowNumber: number; receiptNo: string; time: string }[];
}

export interface MissingFromStockItem {
  productDisplay: string;
  productKey: string;
  salesCount: number;
  unitsSold: number;
  revenue: number;
  sampleRows: { rowNumber: number; receiptNo: string; date: string; amount: number }[];
  suggestedStockKey?: string;
  suggestedStockDisplay?: string;
  matchReason?: string;
}

export interface AcceptedMergeInfo {
  salesKey: string;
  salesDisplay: string;
  stockKey: string;
  stockDisplay: string;
}

export interface DataWarnings {
  skippedSalesRows: SkippedRow[];
  skippedStockRows: SkippedRow[];
  zeroPriceRows: {
    rowNumber: number;
    receiptNo: string;
    product: string;
    date: string;
    amount: number;
  }[];
  negativeStockItems: {
    rowNumber: number;
    product: string;
    category: string;
    stockOnHand: number;
  }[];
  duplicateDetectionMode: 'receipt' | 'time' | 'none';
  confirmedDuplicates: DuplicateRowItem[];
  confirmedDuplicatesTotalAmount: number;
  duplicatesExcluded: boolean;
  possibleRepeatGroups: PossibleRepeatGroup[];
  suggestedMatches: MissingFromStockItem[];
  notInStockSheet: MissingFromStockItem[];
  acceptedMerges: AcceptedMergeInfo[];
  capitalizationVariants: { canonical: string; forms: string[] }[];
}

export interface ProductPerformance {
  productKey: string;
  productDisplay: string;
  category: string;
  revenue: number;
  units: number;
  salesCount: number;
  profit: number | null;
}

export interface BreakdownItem {
  label: string;
  revenue: number;
  salesCount: number;
  units: number;
  sharePercent: number;
}

export interface SlowMoverItem {
  productDisplay: string;
  category: string;
  stockOnHand: number;
  unitCost: number | null;
  lastSoldDate: string | null;
  daysSinceLastSale: number | null;
}

export interface SelfCheckItem {
  id: string;
  label: string;
  expected: number;
  actual: number;
  unit: 'currency' | 'count';
  passed: boolean;
  note: string;
}

export interface ComparisonMetric {
  available: boolean;
  label: string;
  baselineDate?: string;
  baselineValue: number;
  baselineSalesCount: number;
  deltaValue: number;
  deltaPercent: number | null;
  isUnusuallyQuiet?: boolean;
  reasonIfUnavailable?: string;
  daysInWindow?: number;
}

export interface DailySummaryBullet {
  id: string;
  label: string;
  text: string;
  tone?: 'default' | 'positive' | 'warning' | 'danger';
}

export interface DailyBriefResult {
  selectedDate: string;
  availableDates: string[];
  dateRangeStart: string;
  dateRangeEnd: string;
  totalDaysInHistory: number;

  // File reconciliation counts (Sales sheet)
  salesRowsRead: number;
  salesRowsSkipped: number;
  confirmedDuplicatesCount: number;
  salesRowsCounted: number;

  // Selected day core figures
  totalSales: number;
  salesCount: number;
  unitsSold: number;
  averageSaleValue: number;

  // Optional / mapped figures
  profitSupported: boolean;
  profitTotal: number | null;
  profitRowsCovered: number;
  profitRowsTotal: number;
  profitNote: string;

  receiptNoMapped: boolean;
  timeMapped: boolean;
  paymentStatusMapped: boolean;
  selectedDayUnpaidTotal: number;
  selectedDayUnpaidCount: number;
  selectedDayUnpaidRows: SalesRecord[];
  allUnpaidTotal: number;
  allUnpaidCount: number;

  // Comparisons
  vsSameWeekdayLastWeek: ComparisonMetric;
  vsSevenDayAverage: ComparisonMetric;
  vsYesterday: ComparisonMetric;
  averageDailySalesCount: number;

  // Rankings & breakdowns
  topByRevenue: ProductPerformance[];
  topByUnits: ProductPerformance[];
  categoryMapped: boolean;
  bestCategory: BreakdownItem | null;
  categoryBreakdown: BreakdownItem[];
  channelMapped: boolean;
  channelBreakdown: BreakdownItem[];
  paymentMethodMapped: boolean;
  paymentMethodBreakdown: BreakdownItem[];

  // Stock & slow movers
  hasStockSheet: boolean;
  lowStockThreshold: number;
  totalStockSkus: number;
  totalStockUnits: number;
  negativeStockCount: number;
  outOfStockItems: StockRecord[];
  lowStockItems: StockRecord[];
  slowMovers: SlowMoverItem[];
  slowMoverWindowDays: number;

  // Warnings & Self-check
  warnings: DataWarnings;
  selfChecks: SelfCheckItem[];
  allSelfChecksPassed: boolean;

  // Structured executive summary
  summaryHeadline: string;
  summaryBullets: DailySummaryBullet[];

  // Underlying records
  selectedDayRows: SalesRecord[];
  totalSalesRowsParsed: number;
  totalStockRowsParsed: number;
}
