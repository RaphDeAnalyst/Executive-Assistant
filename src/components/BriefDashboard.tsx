import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Lock,
  Printer,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { DailyBriefResult, SalesCostMode } from '../types/brief';
import {
  formatDateDisplay,
  formatDateRangeLabel,
  formatNaira,
  formatNumber,
  formatPercent,
  pluralize,
} from '../utils/format';
import { DataChecksSection } from './DataChecksSection';

interface BriefDashboardProps {
  brief: DailyBriefResult;
  businessName: string;
  onChangeBusinessName: (name: string) => void;
  isSampleData: boolean;
  lowStockThreshold: number;
  onChangeLowStockThreshold: (next: number) => void;
  onChangeSelectedDate: (date: string) => void;
  excludeConfirmedDuplicates: boolean;
  onToggleExcludeDuplicates: () => void;
  onAcceptMerge: (salesKey: string, stockKey: string) => void;
  onRejectMerge: (salesKey: string) => void;
  onUndoMerge: (salesKey: string) => void;
  onEditMapping: () => void;
  onUploadNew: () => void;
  onDownloadSample: () => void;
  salesFileName: string;
  stockFileName: string | null;
  salesCostMode: SalesCostMode;
}

interface ExpandableCalcProps {
  label?: string;
  children: React.ReactNode;
}

const ExpandableCalc: React.FC<ExpandableCalcProps> = ({
  label = 'How this was calculated',
  children,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-3 border-t border-[#2d323a] pt-2">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="no-print flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-xs font-medium text-[#a1a9b5] transition-colors hover:text-[#f4f6f8]"
      >
        <span>{label}</span>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
      </button>
      {open && (
        <div className="pb-2 pt-1 text-xs leading-relaxed tabular-nums text-[#a1a9b5] print-muted">
          {children}
        </div>
      )}
    </div>
  );
};

export const BriefDashboard: React.FC<BriefDashboardProps> = ({
  brief,
  businessName,
  onChangeBusinessName,
  isSampleData,
  lowStockThreshold,
  onChangeLowStockThreshold,
  onChangeSelectedDate,
  excludeConfirmedDuplicates,
  onToggleExcludeDuplicates,
  onAcceptMerge,
  onRejectMerge,
  onUndoMerge,
  onEditMapping,
  onUploadNew,
  onDownloadSample,
  salesFileName,
  stockFileName,
  salesCostMode,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [showPossibleRepeats, setShowPossibleRepeats] = useState(false);

  useEffect(() => {
    const restoreTitle = () => {
      document.title = APP_CONFIG.PRODUCT_NAME;
    };
    window.addEventListener('afterprint', restoreTitle);
    return () => {
      window.removeEventListener('afterprint', restoreTitle);
      document.title = APP_CONFIG.PRODUCT_NAME;
    };
  }, []);

  const handlePrintPdf = () => {
    const pdfSlug = brief.selectedDate ? `daily-brief-${brief.selectedDate}` : 'daily-brief';
    document.title = pdfSlug;
    window.print();
    window.setTimeout(() => {
      document.title = APP_CONFIG.PRODUCT_NAME;
    }, 500);
  };

  const displayBusinessName =
    businessName.trim() ||
    (isSampleData ? APP_CONFIG.SAMPLE_BUSINESS_NAME : APP_CONFIG.BUSINESS_NAME);

  const preparedBy = APP_CONFIG.PREPARED_BY.trim();

  const dateIdx = brief.availableDates.indexOf(brief.selectedDate);
  const prevAvailableDate = dateIdx > 0 ? brief.availableDates[dateIdx - 1] : null;
  const nextAvailableDate =
    dateIdx >= 0 && dateIdx < brief.availableDates.length - 1
      ? brief.availableDates[dateIdx + 1]
      : null;

  const skippedCount =
    brief.warnings.skippedSalesRows.length + brief.warnings.skippedStockRows.length;

  const hasUrgentDataChecks =
    brief.warnings.confirmedDuplicates.length > 0 ||
    brief.warnings.negativeStockItems.length > 0 ||
    skippedCount > 0 ||
    brief.warnings.suggestedMatches.length > 0 ||
    brief.warnings.notInStockSheet.length > 0 ||
    brief.warnings.zeroPriceRows.length > 0;

  const hasAttentionItems =
    (brief.paymentStatusMapped &&
      (brief.selectedDayUnpaidCount > 0 || brief.allUnpaidCount > 0)) ||
    (brief.hasStockSheet &&
      (brief.outOfStockItems.length > 0 ||
        brief.lowStockItems.length > 0 ||
        brief.warnings.negativeStockItems.length > 0)) ||
    hasUrgentDataChecks ||
    !brief.allSelfChecksPassed;

  const attentionWarnings = {
    ...brief.warnings,
    possibleRepeatGroups: [],
  };

  const fileRangeLabel =
    brief.dateRangeStart && brief.dateRangeEnd
      ? formatDateRangeLabel(brief.dateRangeStart, brief.dateRangeEnd)
      : '';

  const isLatestDate = brief.selectedDate === brief.dateRangeEnd;
  const daySubject = isLatestDate ? 'Today' : 'This day';

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      {/* Sample data banner */}
      {isSampleData && (
        <div
          role="region"
          aria-label="Sample data notice"
          className="mb-4 flex flex-col justify-between gap-3 rounded-lg border border-amber-500/40 bg-[#231f16] p-4 sm:flex-row sm:items-center print-surface"
        >
          <div>
            <p className="text-xs font-bold tracking-wide text-amber-300 print-warning">
              SAMPLE DATA · ALL FIGURES ARE INVENTED
            </p>
            <p className="mt-1 text-xs text-[#d6d3cd] print-muted">
              Demonstrating 14 days of electronics retail sales and stock, including stock alerts,
              unpaid orders, confirmed duplicates, missing price, and spelling variants.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadSample}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#2d323a] bg-[#1b1e23] px-3 py-2 text-xs font-medium text-[#f4f6f8] hover:bg-[#22262c] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Download sample Excel</span>
            </button>
            <button
              type="button"
              onClick={onUploadNew}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#16a34a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#15803d] whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Upload your file</span>
            </button>
          </div>
        </div>
      )}

      {/* Privacy & file context strip */}
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#a1a9b5]">
        <div className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#4ade80]" aria-hidden="true" />
          <span>On-device only · Data never leaves your browser</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span>
            {[`Sales: ${salesFileName}`, stockFileName ? `Stock: ${stockFileName}` : '']
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
      </div>

      {/* Executive Header */}
      <header className="border-b border-[#2d323a] pb-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#a1a9b5] print-muted">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm bg-[#16a34a]"
                aria-hidden="true"
              />
              <span>{APP_CONFIG.PRODUCT_NAME}</span>
            </div>

            {editingName ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => onChangeBusinessName(e.target.value)}
                  placeholder={
                    isSampleData ? APP_CONFIG.SAMPLE_BUSINESS_NAME : APP_CONFIG.BUSINESS_NAME
                  }
                  aria-label="Business name"
                  className="min-h-[44px] rounded-md border border-[#2d323a] bg-[#1b1e23] px-3 text-xl font-bold text-[#f4f6f8] placeholder:text-[#76808f] focus:border-[#4ade80] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className="min-h-[44px] rounded-md bg-[#16a34a] px-4 text-sm font-semibold text-white hover:bg-[#15803d]"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-[#f4f6f8] sm:text-3xl [text-wrap:balance]">
                  {displayBusinessName}
                </h1>
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  className="no-print min-h-[44px] px-1 text-xs text-[#76808f] underline underline-offset-4 hover:text-[#f4f6f8]"
                >
                  Edit name
                </button>
              </div>
            )}

            {fileRangeLabel && (
              <p className="mt-1 text-xs tabular-nums text-[#a1a9b5] print-muted">
                File covers {fileRangeLabel}
              </p>
            )}

            {/* Print-only selected date */}
            <p className="hidden mt-1 text-sm font-medium text-[#111827] print-only">
              {brief.selectedDate ? formatDateDisplay(brief.selectedDate) : ''}
            </p>
          </div>

          {/* Date controls & Primary Print button */}
          <div className="no-print flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!prevAvailableDate}
                onClick={() => prevAvailableDate && onChangeSelectedDate(prevAvailableDate)}
                aria-label="Previous day with sales"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#2d323a] bg-[#1b1e23] text-[#f4f6f8] transition-colors hover:bg-[#22262c] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <label htmlFor="brief-date-select" className="sr-only">
                Select brief date
              </label>
              <select
                id="brief-date-select"
                value={brief.selectedDate}
                onChange={(e) => onChangeSelectedDate(e.target.value)}
                className="min-h-[44px] flex-1 rounded-lg border border-[#2d323a] bg-[#1b1e23] px-3 text-sm font-medium tabular-nums text-[#f4f6f8] focus:border-[#4ade80] focus:outline-none sm:flex-initial"
              >
                {[...brief.availableDates].reverse().map((d) => (
                  <option key={d} value={d}>
                    {formatDateDisplay(d)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={!nextAvailableDate}
                onClick={() => nextAvailableDate && onChangeSelectedDate(nextAvailableDate)}
                aria-label="Next day with sales"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#2d323a] bg-[#1b1e23] text-[#f4f6f8] transition-colors hover:bg-[#22262c] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onEditMapping}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#2d323a] bg-[#1b1e23] px-3.5 py-2 text-sm font-medium text-[#f4f6f8] transition-colors hover:bg-[#22262c] whitespace-nowrap"
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Edit mapping</span>
              </button>

              <button
                type="button"
                onClick={onUploadNew}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#2d323a] bg-[#1b1e23] px-3.5 py-2 text-sm font-medium text-[#f4f6f8] transition-colors hover:bg-[#22262c] whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Change file</span>
              </button>

              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#16a34a] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#15803d] whitespace-nowrap"
              >
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Print / Save as PDF</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Daily Summary */}
      <section aria-labelledby="summary-heading" className="mt-6 print-break-inside-avoid">
        <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 sm:p-5 print-surface">
          <h2 id="summary-heading" className="text-sm font-semibold text-[#a1a9b5] print-muted">
            Daily summary
          </h2>
          <p className="mt-2 text-base font-semibold leading-relaxed tabular-nums text-[#f4f6f8] sm:text-lg">
            {brief.summaryHeadline}
          </p>
          {brief.summaryBullets.length > 0 && (
            <ul className="mt-3 space-y-1.5 text-sm leading-relaxed tabular-nums text-[#d1d5db] print-muted">
              {brief.summaryBullets.map((b) => (
                <li key={b.id} className="flex items-start gap-2">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#76808f]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#f4f6f8]">{b.label}:</strong> {b.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 1. NEEDS YOUR ATTENTION */}
      <section aria-labelledby="attention-heading" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="attention-heading" className="text-xl font-bold text-[#f4f6f8]">
            Needs your attention
          </h2>
          {brief.hasStockSheet && (
            <div className="no-print flex items-center gap-2">
              <label htmlFor="low-stock-threshold-input" className="text-xs text-[#a1a9b5]">
                Low-stock threshold:
              </label>
              <input
                id="low-stock-threshold-input"
                type="number"
                min={1}
                max={999}
                value={lowStockThreshold}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 1) {
                    onChangeLowStockThreshold(Math.floor(n));
                  }
                }}
                className="min-h-[44px] w-20 rounded-md border border-[#2d323a] bg-[#1b1e23] px-3 text-center text-sm tabular-nums text-[#f4f6f8] focus:border-[#4ade80] focus:outline-none"
              />
            </div>
          )}
        </div>

        {!hasAttentionItems ? (
          <div className="mt-3 flex items-center gap-3 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface">
            <CheckCircle2
              className="h-5 w-5 shrink-0 text-[#4ade80] print-positive"
              aria-hidden="true"
            />
            <p className="text-sm text-[#f4f6f8]">
              No unpaid sales, stock alerts, or data checks flagged for this date.
            </p>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            {/* Self-check failure alert */}
            {!brief.allSelfChecksPassed && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/50 bg-[#26181a] p-4 print-surface"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-400 print-danger"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-red-200 print-danger">
                      Self-check mismatch detected
                    </p>
                    <p className="mt-1 text-xs text-red-100/80 print-muted">
                      One or more summary totals did not match the underlying rows. Review the
                      Self-check section below.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 1a. Unpaid sales */}
            {brief.paymentStatusMapped &&
              (brief.selectedDayUnpaidCount > 0 || brief.allUnpaidCount > 0) && (
                <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#f4f6f8]">
                      Pending &amp; unpaid sales
                    </h3>
                    <span className="text-sm font-semibold tabular-nums text-amber-300 print-warning">
                      <span className="whitespace-nowrap">
                        {formatNaira(brief.selectedDayUnpaidTotal)}
                      </span>{' '}
                      on {formatDateDisplay(brief.selectedDate)} (
                      {pluralize(brief.selectedDayUnpaidCount, 'sale')})
                    </span>
                  </div>

                  {brief.selectedDayUnpaidRows.length > 0 && (
                    <ul className="mt-3 space-y-2 text-sm">
                      {brief.selectedDayUnpaidRows.map((row) => (
                        <li
                          key={`unpaid-${row.rowNumber}`}
                          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2d323a] pb-2 last:border-b-0 last:pb-0"
                        >
                          <div className="text-[#f4f6f8]">
                            <span>{row.productDisplay}</span>
                            <span className="ml-2 text-xs tabular-nums text-[#a1a9b5] print-muted">
                              {[
                                row.receiptNo
                                  ? `Receipt ${row.receiptNo}`
                                  : `Row ${row.rowNumber}`,
                                row.paymentStatus,
                                row.channel !== 'Unspecified' ? row.channel : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </div>
                          <span className="text-sm font-medium tabular-nums whitespace-nowrap text-amber-300 print-warning">
                            {formatNaira(row.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {brief.allUnpaidCount > brief.selectedDayUnpaidCount && (
                    <p className="mt-2 text-xs tabular-nums text-[#a1a9b5] print-muted">
                      Across the whole uploaded file:{' '}
                      {pluralize(brief.allUnpaidCount, 'unpaid sale')} totalling{' '}
                      <span className="font-medium whitespace-nowrap text-[#f4f6f8]">
                        {formatNaira(brief.allUnpaidTotal)}
                      </span>
                      .
                    </p>
                  )}
                </div>
              )}

            {/* 1b. Stock alerts */}
            {brief.hasStockSheet &&
              (brief.outOfStockItems.length > 0 ||
                brief.warnings.negativeStockItems.length > 0 ||
                brief.lowStockItems.length > 0) && (
                <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
                  <h3 className="text-sm font-semibold text-[#f4f6f8]">
                    {[
                      `Stock alerts: ${pluralize(brief.outOfStockItems.length, 'item')} out of stock`,
                      brief.warnings.negativeStockItems.length > 0
                        ? pluralize(brief.warnings.negativeStockItems.length, 'stock record error')
                        : '',
                      `${pluralize(brief.lowStockItems.length, 'low-stock item')} (1–${brief.lowStockThreshold})`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </h3>

                  {brief.outOfStockItems.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-red-400 print-danger">
                        Out of stock (0 units)
                      </p>
                      <div className="mt-1.5 space-y-2 text-sm">
                        {brief.outOfStockItems.map((item) => (
                          <div
                            key={`oos-${item.productKey}`}
                            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2d323a] pb-2 last:border-b-0 last:pb-0"
                          >
                            <div>
                              <span className="font-medium text-[#f4f6f8]">
                                {item.productDisplay}
                              </span>
                              {item.category !== 'Uncategorized' && (
                                <span className="ml-2 text-xs text-[#a1a9b5] print-muted">
                                  {item.category}
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-semibold tabular-nums whitespace-nowrap text-red-400 print-danger">
                              0 left
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {brief.warnings.negativeStockItems.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-medium text-red-400 print-danger">
                        Check stock record (negative stock)
                      </p>
                      <div className="mt-1.5 space-y-2 text-sm">
                        {brief.warnings.negativeStockItems.map((item) => (
                          <div
                            key={`neg-alert-${item.rowNumber}`}
                            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2d323a] pb-2 last:border-b-0 last:pb-0"
                          >
                            <div>
                              <span className="font-medium text-[#f4f6f8]">{item.product}</span>
                              {item.category !== 'Uncategorized' && (
                                <span className="ml-2 text-xs text-[#a1a9b5] print-muted">
                                  {item.category}
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-semibold tabular-nums whitespace-nowrap text-red-400 print-danger">
                              {formatNumber(item.stockOnHand)} (record error)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {brief.lowStockItems.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-medium text-amber-300 print-warning">
                        Low stock (1 to {brief.lowStockThreshold} units)
                      </p>
                      <div className="mt-1.5 space-y-2 text-sm">
                        {brief.lowStockItems.map((item) => (
                          <div
                            key={`low-${item.productKey}`}
                            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2d323a] pb-2 last:border-b-0 last:pb-0"
                          >
                            <div>
                              <span className="font-medium text-[#f4f6f8]">
                                {item.productDisplay}
                              </span>
                              {item.category !== 'Uncategorized' && (
                                <span className="ml-2 text-xs text-[#a1a9b5] print-muted">
                                  {item.category}
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-semibold tabular-nums whitespace-nowrap text-amber-300 print-warning">
                              {pluralize(item.stockOnHand, 'unit')} left
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

            {/* 1c. Data checks */}
            {(hasUrgentDataChecks || brief.warnings.acceptedMerges.length > 0) && (
              <DataChecksSection
                warnings={attentionWarnings}
                excludeConfirmedDuplicates={excludeConfirmedDuplicates}
                onToggleExcludeDuplicates={onToggleExcludeDuplicates}
                onAcceptMerge={onAcceptMerge}
                onRejectMerge={onRejectMerge}
                onUndoMerge={onUndoMerge}
              />
            )}
          </div>
        )}
      </section>

      {/* 2. KEY FIGURES */}
      <section aria-labelledby="key-figures-heading" className="mt-8">
        <h2 id="key-figures-heading" className="text-xl font-bold text-[#f4f6f8]">
          Key figures
        </h2>

        <div className="mt-3 grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Sales: ONLY total and same weekday last week comparison */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <p className="text-xs font-medium text-[#a1a9b5] print-muted">Total sales</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums whitespace-nowrap text-[#f4f6f8]">
              {formatNaira(brief.totalSales)}
            </p>

            <div className="mt-2 text-xs tabular-nums">
              {brief.vsSameWeekdayLastWeek.available ? (
                <p className="text-[#a1a9b5] print-muted">
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      brief.vsSameWeekdayLastWeek.deltaValue >= 0
                        ? 'text-[#4ade80] print-positive'
                        : 'text-amber-300 print-warning'
                    }`}
                  >
                    {brief.vsSameWeekdayLastWeek.deltaValue >= 0 ? 'up' : 'down'}{' '}
                    {formatPercent(
                      brief.vsSameWeekdayLastWeek.deltaPercent !== null
                        ? Math.abs(brief.vsSameWeekdayLastWeek.deltaPercent)
                        : null
                    )}
                  </span>{' '}
                  on {brief.vsSameWeekdayLastWeek.label}
                </p>
              ) : (
                <p className="text-[#76808f] print-muted">
                  vs same weekday last week: {brief.vsSameWeekdayLastWeek.reasonIfUnavailable}
                </p>
              )}
            </div>

            <ExpandableCalc>
              Sum of the mapped Amount column across {pluralize(brief.salesCount, 'valid sale')} on{' '}
              {formatDateDisplay(brief.selectedDate)}
              {brief.confirmedDuplicatesCount > 0
                ? ` (${pluralize(brief.confirmedDuplicatesCount, 'confirmed duplicate')} ${excludeConfirmedDuplicates ? 'excluded' : 'included'})`
                : ''}
              .
              {brief.vsSameWeekdayLastWeek.available &&
                ` Baseline ${brief.vsSameWeekdayLastWeek.label} totalled ${formatNaira(brief.vsSameWeekdayLastWeek.baselineValue)} (${pluralize(brief.vsSameWeekdayLastWeek.baselineSalesCount, 'sale')}).`}
            </ExpandableCalc>
          </div>

          {/* Number of sales */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <p className="text-xs font-medium text-[#a1a9b5] print-muted">Number of sales</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums whitespace-nowrap text-[#f4f6f8]">
              {formatNumber(brief.salesCount)}
            </p>
            <p className="mt-2 text-xs tabular-nums text-[#a1a9b5] print-muted">
              Average sale:{' '}
              <span className="whitespace-nowrap text-[#f4f6f8]">
                {formatNaira(Math.round(brief.averageSaleValue))}
              </span>
            </p>
            <ExpandableCalc>
              Count of valid sales rows dated {formatDateDisplay(brief.selectedDate)} (
              {pluralize(brief.salesCount, 'row')}). Average sale = {formatNaira(brief.totalSales)}{' '}
              ÷ {brief.salesCount || 1} = {formatNaira(Math.round(brief.averageSaleValue))}{' '}
              (rounded to whole naira).
            </ExpandableCalc>
          </div>

          {/* Units sold */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <p className="text-xs font-medium text-[#a1a9b5] print-muted">Units sold</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums whitespace-nowrap text-[#f4f6f8]">
              {formatNumber(brief.unitsSold)}
            </p>
            <p className="mt-2 text-xs tabular-nums text-[#a1a9b5] print-muted">
              {brief.salesCount > 0
                ? `${(brief.unitsSold / brief.salesCount).toFixed(1)} units per sale`
                : 'No sales on this date'}
            </p>
            <ExpandableCalc>
              Sum of the mapped Quantity column across {pluralize(brief.salesCount, 'valid row')} on{' '}
              {formatDateDisplay(brief.selectedDate)}.
            </ExpandableCalc>
          </div>

          {/* Profit */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <p className="text-xs font-medium text-[#a1a9b5] print-muted">Profit</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums whitespace-nowrap text-[#f4f6f8]">
              {brief.profitSupported && brief.profitTotal !== null
                ? formatNaira(brief.profitTotal)
                : 'Not mapped'}
            </p>
            <p className="mt-2 text-xs tabular-nums text-[#a1a9b5] print-muted">
              {brief.profitNote}
            </p>
            <ExpandableCalc>
              {brief.profitSupported
                ? `Calculated strictly as (Amount − Cost) across ${pluralize(brief.profitRowsCovered, 'sale')} with a valid cost value (${salesCostMode === 'unit' ? 'unit cost × quantity' : 'line cost'}). Missing cost rows are never estimated.`
                : 'No Cost column is mapped on the Sales or Stock sheet, so profit is not shown or estimated.'}
            </ExpandableCalc>
          </div>
        </div>

        {/* Comparisons row below the four key-figure cards */}
        <div className="mt-3 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
          <h3 className="text-xs font-semibold text-[#a1a9b5] print-muted">Comparisons</h3>
          <div className="mt-2 grid grid-cols-1 items-start gap-3 text-xs tabular-nums sm:grid-cols-2 lg:grid-cols-4">
            {/* Sales vs last weekday */}
            <div>
              <p className="text-[#76808f] print-muted">
                Sales vs{' '}
                {brief.vsSameWeekdayLastWeek.label.startsWith('last ')
                  ? brief.vsSameWeekdayLastWeek.label
                  : 'same weekday last week'}
              </p>
              {brief.vsSameWeekdayLastWeek.available ? (
                <p className="mt-1 text-[#f4f6f8]">
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      brief.vsSameWeekdayLastWeek.deltaValue >= 0
                        ? 'text-[#4ade80] print-positive'
                        : 'text-amber-300 print-warning'
                    }`}
                  >
                    {formatPercent(brief.vsSameWeekdayLastWeek.deltaPercent, true)}
                  </span>{' '}
                  (<span className="whitespace-nowrap">{formatNaira(brief.vsSameWeekdayLastWeek.deltaValue, true)}</span>{' '}
                  vs{' '}
                  <span className="whitespace-nowrap">
                    {formatNaira(brief.vsSameWeekdayLastWeek.baselineValue)}
                  </span>
                  )
                </p>
              ) : (
                <p className="mt-1 text-[#a1a9b5] print-muted">
                  {brief.vsSameWeekdayLastWeek.reasonIfUnavailable}
                </p>
              )}
            </div>

            {/* 7-day average */}
            <div>
              <p className="text-[#76808f] print-muted">vs 7-day average</p>
              {brief.vsSevenDayAverage.available ? (
                <p className="mt-1 text-[#f4f6f8]">
                  {daySubject} is{' '}
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      brief.vsSevenDayAverage.deltaValue >= 0
                        ? 'text-[#4ade80] print-positive'
                        : 'text-amber-300 print-warning'
                    }`}
                  >
                    {formatPercent(brief.vsSevenDayAverage.deltaPercent, true)}
                  </span>{' '}
                  (avg{' '}
                  <span className="whitespace-nowrap">
                    {formatNaira(Math.round(brief.vsSevenDayAverage.baselineValue))}
                  </span>
                  )
                </p>
              ) : (
                <p className="mt-1 text-[#a1a9b5] print-muted">
                  {brief.vsSevenDayAverage.reasonIfUnavailable}
                </p>
              )}
            </div>

            {/* Yesterday (quiet note or secondary delta) */}
            <div>
              <p className="text-[#76808f] print-muted">Yesterday</p>
              {brief.vsYesterday.isUnusuallyQuiet ? (
                <p className="mt-1 text-[#a1a9b5] print-muted">
                  Yesterday was unusually quiet ({pluralize(brief.vsYesterday.baselineSalesCount, 'sale')})
                </p>
              ) : brief.vsYesterday.available ? (
                <p className="mt-1 text-[#a1a9b5] print-muted">
                  <span className="font-medium whitespace-nowrap text-[#f4f6f8]">
                    {formatPercent(brief.vsYesterday.deltaPercent, true)}
                  </span>{' '}
                  (
                  <span className="whitespace-nowrap">
                    {formatNaira(brief.vsYesterday.baselineValue)}
                  </span>
                  )
                </p>
              ) : (
                <p className="mt-1 text-[#a1a9b5] print-muted">
                  {brief.vsYesterday.reasonIfUnavailable}
                </p>
              )}
            </div>

            {/* Confirmed duplicates note */}
            <div>
              <p className="text-[#76808f] print-muted">Duplicate check</p>
              {brief.confirmedDuplicatesCount > 0 ? (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="text-amber-300 print-warning">
                    {pluralize(brief.confirmedDuplicatesCount, 'duplicate row')} (
                    <span className="whitespace-nowrap">
                      {formatNaira(brief.warnings.confirmedDuplicatesTotalAmount)}
                    </span>
                    ) {excludeConfirmedDuplicates ? 'excluded' : 'included'}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleExcludeDuplicates}
                    className="no-print min-h-[44px] px-1 text-xs font-medium text-[#f4f6f8] underline underline-offset-4"
                  >
                    {excludeConfirmedDuplicates ? 'Include' : 'Exclude'}
                  </button>
                </div>
              ) : (
                <p className="mt-1 text-[#a1a9b5] print-muted">No confirmed duplicates</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. BEST SELLERS & CHANNELS */}
      <section aria-labelledby="best-sellers-heading" className="mt-8">
        <h2 id="best-sellers-heading" className="text-xl font-bold text-[#f4f6f8]">
          Best sellers and channels
        </h2>

        <div className="mt-3 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {/* Top 5 by revenue */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <h3 className="text-base font-semibold text-[#f4f6f8]">Top 5 products by revenue</h3>
            {brief.topByRevenue.length === 0 ? (
              <p className="mt-3 text-sm text-[#a1a9b5]">No sales recorded for this date.</p>
            ) : (
              <div className="mt-3 overflow-x-auto print-table-wrap">
                <table className="w-full min-w-[320px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#2d323a] text-xs text-[#a1a9b5] print-muted">
                      <th className="py-2 pr-3 font-medium">Product</th>
                      <th className="py-2 px-2 text-right font-medium">Units</th>
                      <th className="py-2 pl-2 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brief.topByRevenue.map((item) => (
                      <tr
                        key={`rev-${item.productKey}`}
                        className="border-b border-[#2d323a]/60 last:border-b-0"
                      >
                        <td className="py-2.5 pr-3 font-medium text-[#f4f6f8]">
                          {item.productDisplay}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                          {formatNumber(item.units)}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-semibold tabular-nums whitespace-nowrap text-[#f4f6f8]">
                          {formatNaira(item.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <ExpandableCalc>
              Grouped {pluralize(brief.salesCount, 'sales row')} on{' '}
              {formatDateDisplay(brief.selectedDate)} by product name (trimmed, case-insensitive)
              and sorted descending by sum of Amount.
            </ExpandableCalc>
          </div>

          {/* Top 5 by units */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <h3 className="text-base font-semibold text-[#f4f6f8]">Top 5 products by units</h3>
            {brief.topByUnits.length === 0 ? (
              <p className="mt-3 text-sm text-[#a1a9b5]">No sales recorded for this date.</p>
            ) : (
              <div className="mt-3 overflow-x-auto print-table-wrap">
                <table className="w-full min-w-[320px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#2d323a] text-xs text-[#a1a9b5] print-muted">
                      <th className="py-2 pr-3 font-medium">Product</th>
                      <th className="py-2 px-2 text-right font-medium">Units</th>
                      <th className="py-2 pl-2 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brief.topByUnits.map((item) => (
                      <tr
                        key={`unit-${item.productKey}`}
                        className="border-b border-[#2d323a]/60 last:border-b-0"
                      >
                        <td className="py-2.5 pr-3 font-medium text-[#f4f6f8]">
                          {item.productDisplay}
                        </td>
                        <td className="py-2.5 px-2 text-right font-semibold tabular-nums whitespace-nowrap text-[#f4f6f8]">
                          {formatNumber(item.units)}
                        </td>
                        <td className="py-2.5 pl-2 text-right tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                          {formatNaira(item.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <ExpandableCalc>
              Grouped {pluralize(brief.salesCount, 'sales row')} on{' '}
              {formatDateDisplay(brief.selectedDate)} by product name and sorted descending by sum
              of Quantity.
            </ExpandableCalc>
          </div>
        </div>

        {/* Category, Channel, Payment method */}
        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
          {/* Best category */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <h3 className="text-base font-semibold text-[#f4f6f8]">Category performance</h3>
            {!brief.categoryMapped ? (
              <p className="mt-3 text-sm text-[#a1a9b5]">
                No Category column mapped. Map Category to see your best category.
              </p>
            ) : brief.categoryBreakdown.length === 0 ? (
              <p className="mt-3 text-sm text-[#a1a9b5]">No category sales on this date.</p>
            ) : (
              <>
                {brief.bestCategory && (
                  <p className="mt-2 text-sm tabular-nums text-[#a1a9b5] print-muted">
                    Best category:{' '}
                    <strong className="text-[#f4f6f8]">{brief.bestCategory.label}</strong> (
                    <span className="whitespace-nowrap text-[#f4f6f8]">
                      {formatNaira(brief.bestCategory.revenue)}
                    </span>
                    , {formatPercent(brief.bestCategory.sharePercent)})
                  </p>
                )}
                <div className="mt-3 overflow-x-auto print-table-wrap">
                  <table className="w-full min-w-[260px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#2d323a] text-xs text-[#a1a9b5] print-muted">
                        <th className="py-1.5 pr-2 font-medium">Category</th>
                        <th className="py-1.5 px-2 text-right font-medium">Share</th>
                        <th className="py-1.5 pl-2 text-right font-medium">Sales</th>
                      </tr>
                    </thead>
                    <tbody>
                      {brief.categoryBreakdown.map((c) => (
                        <tr
                          key={c.label}
                          className="border-b border-[#2d323a]/60 last:border-b-0"
                        >
                          <td className="py-2 pr-2 text-[#f4f6f8]">{c.label}</td>
                          <td className="py-2 px-2 text-right text-xs tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                            {formatPercent(c.sharePercent)}
                          </td>
                          <td className="py-2 pl-2 text-right tabular-nums whitespace-nowrap text-[#f4f6f8]">
                            {formatNaira(c.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            <ExpandableCalc>
              Summed Amount for each category on {formatDateDisplay(brief.selectedDate)} and divided
              by total day sales ({formatNaira(brief.totalSales)}) for share %.
            </ExpandableCalc>
          </div>

          {/* Channel breakdown */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <h3 className="text-base font-semibold text-[#f4f6f8]">By channel</h3>
            {!brief.channelMapped ? (
              <p className="mt-3 text-sm text-[#a1a9b5]">
                No Channel column mapped. Map Channel to compare sales sources.
              </p>
            ) : brief.channelBreakdown.length === 0 ? (
              <p className="mt-3 text-sm text-[#a1a9b5]">No channel sales on this date.</p>
            ) : (
              <div className="mt-3 overflow-x-auto print-table-wrap">
                <table className="w-full min-w-[260px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#2d323a] text-xs text-[#a1a9b5] print-muted">
                      <th className="py-1.5 pr-2 font-medium">Channel</th>
                      <th className="py-1.5 px-2 text-right font-medium">Count</th>
                      <th className="py-1.5 pl-2 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brief.channelBreakdown.map((ch) => (
                      <tr
                        key={ch.label}
                        className="border-b border-[#2d323a]/60 last:border-b-0"
                      >
                        <td className="py-2 pr-2 text-[#f4f6f8]">
                          {ch.label}{' '}
                          <span className="text-xs tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                            ({formatPercent(ch.sharePercent)})
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right text-xs tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                          {ch.salesCount}
                        </td>
                        <td className="py-2 pl-2 text-right tabular-nums whitespace-nowrap text-[#f4f6f8]">
                          {formatNaira(ch.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <ExpandableCalc>
              Grouped selected-day rows by the mapped Channel column and summed Amount and row
              counts.
            </ExpandableCalc>
          </div>

          {/* Payment method breakdown */}
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
            <h3 className="text-base font-semibold text-[#f4f6f8]">By payment method</h3>
            {!brief.paymentMethodMapped ? (
              <p className="mt-3 text-sm text-[#a1a9b5]">
                No Payment method column mapped. Map Payment method to compare Transfer, POS, Cash,
                etc.
              </p>
            ) : brief.paymentMethodBreakdown.length === 0 ? (
              <p className="mt-3 text-sm text-[#a1a9b5]">No payment method sales on this date.</p>
            ) : (
              <div className="mt-3 overflow-x-auto print-table-wrap">
                <table className="w-full min-w-[260px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#2d323a] text-xs text-[#a1a9b5] print-muted">
                      <th className="py-1.5 pr-2 font-medium">Method</th>
                      <th className="py-1.5 px-2 text-right font-medium">Count</th>
                      <th className="py-1.5 pl-2 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brief.paymentMethodBreakdown.map((pm) => (
                      <tr
                        key={pm.label}
                        className="border-b border-[#2d323a]/60 last:border-b-0"
                      >
                        <td className="py-2 pr-2 text-[#f4f6f8]">
                          {pm.label}{' '}
                          <span className="text-xs tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                            ({formatPercent(pm.sharePercent)})
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right text-xs tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                          {pm.salesCount}
                        </td>
                        <td className="py-2 pl-2 text-right tabular-nums whitespace-nowrap text-[#f4f6f8]">
                          {formatNaira(pm.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <ExpandableCalc>
              Grouped selected-day rows by the mapped Payment method column and summed Amount and
              row counts.
            </ExpandableCalc>
          </div>
        </div>
      </section>

      {/* 4. STOCK & SLOW MOVERS */}
      <section aria-labelledby="stock-heading" className="mt-8">
        <h2 id="stock-heading" className="text-xl font-bold text-[#f4f6f8]">
          Stock and slow movers
        </h2>

        {!brief.hasStockSheet ? (
          <div className="mt-3 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 text-sm text-[#a1a9b5] print-surface">
            Stock cannot be calculated because no stock sheet is loaded. Click “Edit mapping” or
            upload a Stock file/sheet to check low stock, out-of-stock items, and slow movers.
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface">
                <p className="text-xs text-[#a1a9b5] print-muted">Stock SKUs</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#f4f6f8]">
                  {formatNumber(brief.totalStockSkus)}
                </p>
              </div>
              <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface">
                <p className="text-xs text-[#a1a9b5] print-muted">Total units on hand</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#f4f6f8]">
                  {formatNumber(brief.totalStockUnits)}
                </p>
                {brief.negativeStockCount > 0 && (
                  <p className="mt-1 text-[11px] tabular-nums text-[#76808f] print-muted">
                    Excludes {pluralize(brief.negativeStockCount, 'item')} with negative stock
                  </p>
                )}
              </div>
              <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface">
                <p className="text-xs text-[#a1a9b5] print-muted">Out of stock (0)</p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    brief.outOfStockItems.length > 0
                      ? 'text-red-400 print-danger'
                      : 'text-[#4ade80] print-positive'
                  }`}
                >
                  {formatNumber(brief.outOfStockItems.length)}
                </p>
              </div>
              <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface">
                <p className="text-xs text-[#a1a9b5] print-muted">
                  Low stock (1–{brief.lowStockThreshold})
                </p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    brief.lowStockItems.length > 0
                      ? 'text-amber-300 print-warning'
                      : 'text-[#4ade80] print-positive'
                  }`}
                >
                  {formatNumber(brief.lowStockItems.length)}
                </p>
              </div>
            </div>

            {/* Slow movers table */}
            <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-[#f4f6f8]">
                  Slow movers (no sales in last 30 days)
                </h3>
                {brief.totalDaysInHistory < 30 && (
                  <span className="text-xs tabular-nums text-[#a1a9b5] print-muted">
                    Uploaded sales history spans {pluralize(brief.totalDaysInHistory, 'day')}
                  </span>
                )}
              </div>

              {brief.slowMovers.length === 0 ? (
                <p className="mt-3 text-sm text-[#a1a9b5]">
                  Every item in stock recorded at least one sale during the available window.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto print-table-wrap">
                  <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#2d323a] text-xs text-[#a1a9b5] print-muted">
                        <th className="py-2 pr-3 font-medium">Product</th>
                        <th className="py-2 px-2 font-medium">Category</th>
                        <th className="py-2 px-2 text-right font-medium">Stock on hand</th>
                        <th className="py-2 pl-2 text-right font-medium">Last sold</th>
                      </tr>
                    </thead>
                    <tbody>
                      {brief.slowMovers.map((sm) => (
                        <tr
                          key={sm.productDisplay}
                          className="border-b border-[#2d323a]/60 last:border-b-0"
                        >
                          <td className="py-2.5 pr-3 font-medium text-[#f4f6f8]">
                            {sm.productDisplay}
                          </td>
                          <td className="py-2.5 px-2 text-[#a1a9b5] print-muted">
                            {sm.category}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap text-[#f4f6f8]">
                            {formatNumber(sm.stockOnHand)}
                          </td>
                          <td className="py-2.5 pl-2 text-right text-xs tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                            {sm.lastSoldDate
                              ? `${formatDateDisplay(sm.lastSoldDate)} (${pluralize(sm.daysSinceLastSale || 0, 'day')} ago)`
                              : 'No sales in file'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <ExpandableCalc>
                Checked all {pluralize(brief.totalStockSkus, 'stock item')} with Stock on hand &gt;
                0 against sales dated within the 30-day window ending{' '}
                {formatDateDisplay(brief.selectedDate)}. Out-of-stock (0) and negative-stock errors
                are excluded from slow movers.
              </ExpandableCalc>
            </div>
          </div>
        )}
      </section>

      {/* Low-severity possible repeat sales (only when neither Receipt No nor Time is mapped; never in Needs your attention) */}
      {brief.warnings.possibleRepeatGroups.length > 0 && (
        <section aria-labelledby="repeat-sales-heading" className="no-print mt-8">
          <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#76808f]"
                  aria-hidden="true"
                />
                <h2 id="repeat-sales-heading" className="text-sm font-semibold text-[#f4f6f8]">
                  Possible repeat sales (may be genuine)
                </h2>
                <span className="text-xs text-[#a1a9b5]">
                  {pluralize(brief.warnings.possibleRepeatGroups.length, 'group')} · Low
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowPossibleRepeats((prev) => !prev)}
                className="min-h-[44px] rounded-md border border-[#2d323a] bg-[#22262c] px-3 py-2 text-xs font-medium text-[#f4f6f8] hover:bg-[#2a2f37] whitespace-nowrap"
              >
                {showPossibleRepeats ? 'Hide' : 'Show'}
              </button>
            </div>
            <p className="mt-1 text-xs text-[#a1a9b5]">
              Neither Receipt No nor Time is mapped, so identical Date + Product + Quantity +
              Amount rows cannot be confirmed as duplicates and are all kept in totals.
            </p>
            {showPossibleRepeats && (
              <div className="mt-3 overflow-x-auto border-t border-[#2d323a] pt-3">
                <table className="w-full min-w-[420px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#2d323a] text-[#a1a9b5]">
                      <th className="py-2 pr-3 font-medium">Rows</th>
                      <th className="py-2 px-2 font-medium">Date</th>
                      <th className="py-2 px-2 font-medium">Product</th>
                      <th className="py-2 pl-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brief.warnings.possibleRepeatGroups.slice(0, 10).map((g, idx) => (
                      <tr key={`prg-${idx}`} className="border-b border-[#2d323a]/60 last:border-b-0">
                        <td className="py-2 pr-3 tabular-nums text-[#a1a9b5]">
                          {g.rows.map((r) => `Row ${r.rowNumber}`).join(', ')}
                        </td>
                        <td className="py-2 px-2 tabular-nums whitespace-nowrap text-[#a1a9b5]">
                          {formatDateDisplay(g.date)}
                        </td>
                        <td className="py-2 px-2 text-[#f4f6f8]">{g.productDisplay}</td>
                        <td className="py-2 pl-2 text-right tabular-nums whitespace-nowrap text-[#f4f6f8]">
                          {formatNaira(g.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. SELF-CHECK PANEL */}
      <section aria-labelledby="self-check-heading" className="mt-8 print-break-inside-avoid">
        <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 sm:p-5 print-surface">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="self-check-heading" className="text-lg font-bold text-[#f4f6f8]">
              Self-check
            </h2>
            <span
              className={`text-xs font-semibold ${
                brief.allSelfChecksPassed
                  ? 'text-[#4ade80] print-positive'
                  : 'text-red-400 print-danger'
              }`}
            >
              {brief.allSelfChecksPassed
                ? 'All totals verified against underlying rows'
                : 'Mismatch detected'}
            </span>
          </div>

          <p className="mt-2 text-xs font-medium tabular-nums text-[#a1a9b5] print-muted">
            {[
              `Rows read ${formatNumber(brief.salesRowsRead)}`,
              `skipped ${formatNumber(brief.salesRowsSkipped)}`,
              `confirmed duplicates ${formatNumber(brief.confirmedDuplicatesCount)}${
                brief.confirmedDuplicatesCount > 0 && !excludeConfirmedDuplicates
                  ? ' (included)'
                  : ''
              }`,
              `counted ${formatNumber(brief.salesRowsCounted)}`,
            ].join(' · ')}
          </p>

          <div className="mt-3 overflow-x-auto print-table-wrap">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#2d323a] text-xs text-[#a1a9b5] print-muted">
                  <th className="py-2 pr-3 font-medium">Check</th>
                  <th className="py-2 px-2 text-right font-medium">Shown</th>
                  <th className="py-2 px-2 text-right font-medium">Row sum</th>
                  <th className="py-2 pl-2 text-right font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {brief.selfChecks.map((check) => (
                  <tr
                    key={check.id}
                    className="border-b border-[#2d323a]/60 last:border-b-0"
                  >
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-[#f4f6f8]">{check.label}</p>
                      <p className="text-xs tabular-nums text-[#76808f] print-muted">
                        {check.note}
                      </p>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap text-[#f4f6f8]">
                      {check.unit === 'currency'
                        ? formatNaira(check.actual)
                        : formatNumber(check.actual)}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap text-[#a1a9b5] print-muted">
                      {check.unit === 'currency'
                        ? formatNaira(check.expected)
                        : formatNumber(check.expected)}
                    </td>
                    <td className="py-2.5 pl-2 text-right text-xs font-semibold">
                      {check.passed ? (
                        <span className="text-[#4ade80] print-positive">Match</span>
                      ) : (
                        <span className="text-red-400 print-danger">Mismatch</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 6. DISABLED STUB: Ask a question */}
      <section aria-labelledby="ask-stub-heading" className="no-print mt-8">
        <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 sm:p-5 opacity-75">
          <h2 id="ask-stub-heading" className="text-base font-semibold text-[#f4f6f8]">
            Ask a question
          </h2>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              disabled
              placeholder="Ask in plain English about today's sales or stock"
              aria-label="Ask a question"
              className="min-h-[44px] flex-1 cursor-not-allowed rounded-lg border border-[#2d323a] bg-[#141619] px-3 text-sm text-[#76808f] placeholder:text-[#76808f]"
            />
            <button
              type="button"
              disabled
              className="min-h-[44px] cursor-not-allowed rounded-lg border border-[#2d323a] bg-[#22262c] px-4 py-2 text-sm font-medium text-[#76808f] whitespace-nowrap"
            >
              Coming soon
            </button>
          </div>
        </div>
      </section>

      {/* Optional PREPARED_BY footer (shown in footer & printed PDF only when configured) */}
      {preparedBy && (
        <footer className="mt-8 border-t border-[#2d323a] pt-4 text-xs text-[#76808f] print-muted">
          {preparedBy}
        </footer>
      )}
    </div>
  );
};
