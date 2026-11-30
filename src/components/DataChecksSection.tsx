import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { DataWarnings } from '../types/brief';
import { formatDateDisplay, formatNaira, formatNumber, pluralize } from '../utils/format';

interface DataChecksSectionProps {
  warnings: DataWarnings;
  excludeConfirmedDuplicates: boolean;
  onToggleExcludeDuplicates: () => void;
  onAcceptMerge: (salesKey: string, stockKey: string) => void;
  onRejectMerge: (salesKey: string) => void;
  onUndoMerge: (salesKey: string) => void;
}

interface TableRowData {
  key: string;
  receiptNo: string;
  rowNumber: number;
  date: string;
  product: string;
  amountText: string;
  note?: string;
}

interface IssueCardProps {
  severity: 'danger' | 'warning' | 'low';
  title: string;
  countLabel: string;
  explanation: string;
  rows?: TableRowData[];
  columns?: { receiptHeader?: string; dateHeader?: string; productHeader?: string; amountHeader?: string };
  headerActions?: React.ReactNode;
  children?: React.ReactNode;
}

const IssueCard: React.FC<IssueCardProps> = ({
  severity,
  title,
  countLabel,
  explanation,
  rows,
  columns,
  headerActions,
  children,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const dotClass =
    severity === 'danger'
      ? 'bg-red-400'
      : severity === 'warning'
      ? 'bg-amber-400'
      : 'bg-[#76808f]';

  const severityWord =
    severity === 'danger' ? 'Error' : severity === 'warning' ? 'Review' : 'Low';

  const visibleRows = rows ? (showAll ? rows : rows.slice(0, 10)) : [];

  return (
    <div className="rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 print-surface print-break-inside-avoid">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`}
              aria-hidden="true"
            />
            <h3 className="text-sm font-semibold text-[#f4f6f8]">{title}</h3>
            <span className="text-xs font-medium text-[#a1a9b5] print-muted">
              {countLabel} · {severityWord}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#a1a9b5] print-muted">{explanation}</p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          {headerActions}
          {rows && rows.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#2d323a] bg-[#22262c] px-3 py-2 text-xs font-medium text-[#f4f6f8] transition-colors hover:bg-[#2a2f37] whitespace-nowrap"
            >
              <span>{expanded ? 'Hide rows' : `View ${pluralize(rows.length, 'row')}`}</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {children && <div className="mt-3">{children}</div>}

      {expanded && rows && rows.length > 0 && (
        <div className="mt-3 border-t border-[#2d323a] pt-3">
          <div className="overflow-x-auto print-table-wrap">
            <table className="w-full min-w-[420px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#2d323a] text-[#a1a9b5] print-muted">
                  <th className="py-2 pr-3 font-medium">
                    {columns?.receiptHeader || 'Receipt No'}
                  </th>
                  <th className="py-2 px-2 font-medium">{columns?.dateHeader || 'Date'}</th>
                  <th className="py-2 px-2 font-medium">{columns?.productHeader || 'Product'}</th>
                  <th className="py-2 pl-2 text-right font-medium">
                    {columns?.amountHeader || 'Amount'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.key} className="border-b border-[#2d323a]/60 last:border-b-0">
                    <td className="py-2 pr-3 tabular-nums text-[#f4f6f8]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{row.receiptNo || '—'}</span>
                        <span className="rounded border border-[#2d323a] bg-[#141619] px-1.5 py-0.5 text-[10px] text-[#76808f]">
                          Row {row.rowNumber}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-2 tabular-nums text-[#a1a9b5] print-muted">
                      {row.date || '—'}
                    </td>
                    <td className="py-2 px-2 text-[#f4f6f8]">
                      <div>{row.product || '—'}</div>
                      {row.note && (
                        <div className="text-[11px] text-[#76808f] print-muted">{row.note}</div>
                      )}
                    </td>
                    <td className="py-2 pl-2 text-right tabular-nums text-[#f4f6f8]">
                      {row.amountText}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rows.length > 10 && !showAll && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="no-print min-h-[44px] px-2 text-xs font-medium text-[#4ade80] underline underline-offset-4"
              >
                Show all {formatNumber(rows.length)}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const DataChecksSection: React.FC<DataChecksSectionProps> = ({
  warnings,
  excludeConfirmedDuplicates,
  onToggleExcludeDuplicates,
  onAcceptMerge,
  onRejectMerge,
  onUndoMerge,
}) => {
  const skippedAll = [...warnings.skippedSalesRows, ...warnings.skippedStockRows];

  const activeCheckCount =
    (warnings.confirmedDuplicates.length > 0 ? 1 : 0) +
    (warnings.negativeStockItems.length > 0 ? 1 : 0) +
    (warnings.suggestedMatches.length > 0 ? 1 : 0) +
    (warnings.notInStockSheet.length > 0 ? 1 : 0) +
    (skippedAll.length > 0 ? 1 : 0) +
    (warnings.zeroPriceRows.length > 0 ? 1 : 0) +
    (warnings.possibleRepeatGroups.length > 0 ? 1 : 0);

  const dupRows: TableRowData[] = warnings.confirmedDuplicates.map((d) => ({
    key: `dup-${d.rowNumber}`,
    receiptNo: d.receiptNo || `Matches Row ${d.originalRowNumber}`,
    rowNumber: d.rowNumber,
    date: formatDateDisplay(d.date),
    product: d.productDisplay,
    amountText: formatNaira(d.amount),
    note: d.time ? `Time: ${d.time} · Qty: ${formatNumber(d.quantity)}` : `Qty: ${formatNumber(d.quantity)}`,
  }));

  const negativeRows: TableRowData[] = warnings.negativeStockItems.map((n) => ({
    key: `neg-${n.rowNumber}`,
    receiptNo: 'Stock sheet',
    rowNumber: n.rowNumber,
    date: n.category,
    product: n.product,
    amountText: formatNumber(n.stockOnHand),
  }));

  const skippedRowsTable: TableRowData[] = skippedAll.map((s, idx) => ({
    key: `skip-${s.sheetName}-${s.rowNumber}-${idx}`,
    receiptNo: s.receiptNo || s.sheetName,
    rowNumber: s.rowNumber,
    date: /^\d{4}-\d{2}-\d{2}$/.test(s.dateRaw) ? formatDateDisplay(s.dateRaw) : s.dateRaw || '—',
    product: s.productRaw || '(missing product)',
    amountText: s.amountRaw || '—',
    note: s.detail,
  }));

  const notInStockRows: TableRowData[] = warnings.notInStockSheet.flatMap((m) =>
    m.sampleRows.map((sr, i) => ({
      key: `nis-${m.productKey}-${sr.rowNumber}-${i}`,
      receiptNo: sr.receiptNo,
      rowNumber: sr.rowNumber,
      date: formatDateDisplay(sr.date),
      product: m.productDisplay,
      amountText: formatNaira(sr.amount),
    }))
  );

  const suggestedMatchRows: TableRowData[] = warnings.suggestedMatches.flatMap((m) =>
    m.sampleRows.map((sr, i) => ({
      key: `sug-${m.productKey}-${sr.rowNumber}-${i}`,
      receiptNo: sr.receiptNo,
      rowNumber: sr.rowNumber,
      date: formatDateDisplay(sr.date),
      product: `${m.productDisplay} → ${m.suggestedStockDisplay}`,
      amountText: formatNaira(sr.amount),
    }))
  );

  const zeroPriceTableRows: TableRowData[] = warnings.zeroPriceRows.map((z) => ({
    key: `zero-${z.rowNumber}`,
    receiptNo: z.receiptNo,
    rowNumber: z.rowNumber,
    date: formatDateDisplay(z.date),
    product: z.product,
    amountText: formatNaira(z.amount),
  }));

  const repeatRows: TableRowData[] = warnings.possibleRepeatGroups.flatMap((g, gi) =>
    g.rows.map((r) => ({
      key: `rep-${gi}-${r.rowNumber}`,
      receiptNo: r.receiptNo,
      rowNumber: r.rowNumber,
      date: formatDateDisplay(g.date),
      product: g.productDisplay,
      amountText: formatNaira(g.amount),
      note: `Qty: ${formatNumber(g.quantity)}${r.time ? ` · Time: ${r.time}` : ''}`,
    }))
  );

  return (
    <section aria-labelledby="data-checks-heading" className="mt-6">
      <h3 id="data-checks-heading" className="text-base font-semibold text-[#f4f6f8]">
        Data checks: {pluralize(activeCheckCount, 'check')} to review
      </h3>

      {activeCheckCount === 0 && warnings.acceptedMerges.length === 0 ? (
        <p className="mt-2 text-sm text-[#a1a9b5] print-muted">
          No duplicate rows, skipped rows, negative stock, or unmatched products detected.
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {/* 1. Confirmed duplicates */}
          {warnings.confirmedDuplicates.length > 0 && (
            <IssueCard
              severity="warning"
              title="Confirmed duplicate rows"
              countLabel={`${pluralize(warnings.confirmedDuplicates.length, 'duplicate row')} (${formatNaira(warnings.confirmedDuplicatesTotalAmount)} ${excludeConfirmedDuplicates ? 'excluded' : 'included'})`}
              explanation={
                warnings.duplicateDetectionMode === 'receipt'
                  ? 'Rows with identical Receipt No and details to an earlier row are excluded by default so totals are not double-counted.'
                  : 'Rows with identical Date, Time, Product, Quantity, and Amount are excluded by default so totals are not double-counted.'
              }
              rows={dupRows}
              headerActions={
                <button
                  type="button"
                  onClick={onToggleExcludeDuplicates}
                  className="min-h-[44px] rounded-md border border-[#2d323a] bg-[#141619] px-3 py-2 text-xs font-medium text-[#f4f6f8] transition-colors hover:bg-[#22262c] whitespace-nowrap"
                >
                  {excludeConfirmedDuplicates ? 'Include in totals' : 'Exclude from totals'}
                </button>
              }
            />
          )}

          {/* 2. Stock record errors (negative stock) */}
          {warnings.negativeStockItems.length > 0 && (
            <IssueCard
              severity="danger"
              title="Check stock record"
              countLabel={pluralize(warnings.negativeStockItems.length, 'item')}
              explanation="Negative stock quantities indicate a stock sheet recording error and are excluded from units on hand."
              rows={negativeRows}
              columns={{
                receiptHeader: 'Source',
                dateHeader: 'Category',
                productHeader: 'Product',
                amountHeader: 'Stock on hand',
              }}
            />
          )}

          {/* 3. Name matches suggested */}
          {warnings.suggestedMatches.length > 0 && (
            <IssueCard
              severity="warning"
              title="Name matches suggested"
              countLabel={pluralize(warnings.suggestedMatches.length, 'product')}
              explanation="Sold under a slightly different spelling from your stock sheet; merge to combine rankings and stock tracking."
              rows={suggestedMatchRows}
            >
              <div className="space-y-2 border-t border-[#2d323a] pt-3">
                {warnings.suggestedMatches.map((m) => (
                  <div
                    key={m.productKey}
                    className="flex flex-col justify-between gap-2 rounded-md border border-[#2d323a] bg-[#141619] p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 text-xs">
                      <p className="font-medium text-[#f4f6f8]">
                        “{m.productDisplay}” → “{m.suggestedStockDisplay}”
                      </p>
                      <p className="mt-0.5 tabular-nums text-[#a1a9b5]">
                        {m.matchReason} · {pluralize(m.salesCount, 'sale')} ·{' '}
                        {formatNaira(m.revenue)}
                      </p>
                    </div>
                    <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          m.suggestedStockKey && onAcceptMerge(m.productKey, m.suggestedStockKey)
                        }
                        className="min-h-[44px] rounded-md bg-[#16a34a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#15803d] whitespace-nowrap"
                      >
                        Merge
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectMerge(m.productKey)}
                        className="min-h-[44px] rounded-md border border-[#2d323a] bg-[#1b1e23] px-3 py-2 text-xs font-medium text-[#f4f6f8] transition-colors hover:bg-[#22262c] whitespace-nowrap"
                      >
                        Not the same
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </IssueCard>
          )}

          {/* Accepted merges summary (with Undo) */}
          {warnings.acceptedMerges.length > 0 && (
            <div className="no-print rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4">
              <p className="text-xs font-semibold text-[#4ade80]">
                Applied product merges ({warnings.acceptedMerges.length})
              </p>
              <div className="mt-2 space-y-2">
                {warnings.acceptedMerges.map((am) => (
                  <div
                    key={am.salesKey}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#a1a9b5]"
                  >
                    <span>
                      “{am.salesDisplay}” merged into “{am.stockDisplay}”
                    </span>
                    <button
                      type="button"
                      onClick={() => onUndoMerge(am.salesKey)}
                      className="min-h-[44px] px-2 font-medium text-[#f4f6f8] underline underline-offset-4"
                    >
                      Undo
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Not in stock sheet */}
          {warnings.notInStockSheet.length > 0 && (
            <IssueCard
              severity="warning"
              title="Not in stock sheet"
              countLabel={pluralize(warnings.notInStockSheet.length, 'product')}
              explanation="Sold products with no matching row in your stock sheet cannot be checked for low stock or slow movement."
              rows={notInStockRows}
            />
          )}

          {/* 5. Skipped rows */}
          {skippedAll.length > 0 && (
            <IssueCard
              severity="warning"
              title="Skipped rows"
              countLabel={pluralize(skippedAll.length, 'row')}
              explanation="Blank rows, repeated headers, unparseable dates, or missing prices were excluded rather than guessed."
              rows={skippedRowsTable}
            />
          )}

          {/* 6. Zero-price sales */}
          {warnings.zeroPriceRows.length > 0 && (
            <IssueCard
              severity="warning"
              title="Zero-price sales"
              countLabel={pluralize(warnings.zeroPriceRows.length, 'row')}
              explanation="Rows with ₦0 amount are included in sale counts; verify they were intentional free items."
              rows={zeroPriceTableRows}
            />
          )}

          {/* 7. Possible repeat sales (low severity, only if Receipt No & Time unmapped) */}
          {warnings.possibleRepeatGroups.length > 0 && (
            <IssueCard
              severity="low"
              title="Possible repeat sales (may be genuine)"
              countLabel={pluralize(warnings.possibleRepeatGroups.length, 'group')}
              explanation="Same product, date, and amount appeared multiple times; map Receipt No or Time to verify duplicates."
              rows={repeatRows}
            />
          )}
        </div>
      )}
    </section>
  );
};
