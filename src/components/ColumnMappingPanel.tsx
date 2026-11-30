import React, { useRef } from 'react';
import { ArrowLeft, Check, Plus, ShieldCheck } from 'lucide-react';
import {
  ParsedSheet,
  SalesColumnMapping,
  SalesCostMode,
  StockColumnMapping,
} from '../types/brief';

interface ColumnMappingPanelProps {
  sheets: ParsedSheet[];
  salesSheetId: string;
  stockSheetId: string;
  salesMapping: SalesColumnMapping;
  stockMapping: StockColumnMapping;
  salesCostMode: SalesCostMode;
  isSampleData: boolean;
  onChangeSalesSheet: (id: string) => void;
  onChangeStockSheet: (id: string) => void;
  onChangeSalesMapping: (next: SalesColumnMapping) => void;
  onChangeStockMapping: (next: StockColumnMapping) => void;
  onChangeSalesCostMode: (mode: SalesCostMode) => void;
  onAddMoreFiles: (files: File[]) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

function getSamplePreview(sheet: ParsedSheet | undefined, headerName: string): string {
  if (!sheet || !headerName) return 'Not mapped';
  const colIdx = sheet.headers.indexOf(headerName);
  if (colIdx < 0) return 'Not found';
  for (const row of sheet.rawRows.slice(0, 12)) {
    const val = row[colIdx];
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      const s = String(val).trim();
      return s.length > 32 ? `${s.slice(0, 29)}...` : s;
    }
  }
  return 'Empty in first 12 rows';
}

interface MappingFieldProps {
  id: string;
  label: string;
  required?: boolean;
  value: string;
  options: string[];
  sheet: ParsedSheet | undefined;
  onChange: (val: string) => void;
}

const MappingField: React.FC<MappingFieldProps> = ({
  id,
  label,
  required,
  value,
  options,
  sheet,
  onChange,
}) => {
  const preview = getSamplePreview(sheet, value);
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-[#2d323a] bg-[#22262c] p-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-[#f4f6f8]">
          {label}
          {!required && <span className="ml-1.5 text-xs font-normal text-[#76808f]">(optional)</span>}
        </label>
        {required && !value && (
          <span className="text-xs font-medium text-amber-400">Required</span>
        )}
      </div>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[44px] w-full rounded-md border border-[#2d323a] bg-[#141619] px-3 text-sm text-[#f4f6f8] focus:border-[#4ade80] focus:outline-none"
      >
        <option value="">— Not mapped —</option>
        {options.map((header) => (
          <option key={header} value={header}>
            {header}
          </option>
        ))}
      </select>
      <p className="truncate text-xs text-[#a1a9b5]">
        Sample value: <span className="tabular-nums text-[#f4f6f8]">{preview}</span>
      </p>
    </div>
  );
};

export const ColumnMappingPanel: React.FC<ColumnMappingPanelProps> = ({
  sheets,
  salesSheetId,
  stockSheetId,
  salesMapping,
  stockMapping,
  salesCostMode,
  isSampleData,
  onChangeSalesSheet,
  onChangeStockSheet,
  onChangeSalesMapping,
  onChangeStockMapping,
  onChangeSalesCostMode,
  onAddMoreFiles,
  onCancel,
  onConfirm,
}) => {
  const addFileRef = useRef<HTMLInputElement>(null);

  const salesSheet = sheets.find((s) => s.id === salesSheetId);
  const stockSheet = sheets.find((s) => s.id === stockSheetId);

  const salesRequiredOk =
    Boolean(salesSheet) &&
    Boolean(salesMapping.date) &&
    Boolean(salesMapping.product) &&
    Boolean(salesMapping.quantity) &&
    Boolean(salesMapping.amount);

  const stockRequiredOk =
    !stockSheet || (Boolean(stockMapping.product) && Boolean(stockMapping.stockOnHand));

  const canProceed = salesRequiredOk && stockRequiredOk;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#2d323a] bg-[#1b1e23] px-4 py-2 text-sm font-medium text-[#f4f6f8] transition-colors hover:bg-[#22262c] whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Choose another file</span>
        </button>

        {!isSampleData && (
          <div>
            <input
              ref={addFileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                if (files.length > 0) onAddMoreFiles(files);
                e.target.value = '';
              }}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => addFileRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#2d323a] bg-[#1b1e23] px-4 py-2 text-sm font-medium text-[#f4f6f8] transition-colors hover:bg-[#22262c] whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add another file (e.g. Stock)</span>
            </button>
          </div>
        )}
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#f4f6f8] sm:text-3xl">
          Confirm sheet &amp; column mapping
        </h1>
        <p className="mt-2 text-sm text-[#a1a9b5]">
          We auto-guessed your columns from the spreadsheet headers. Check the sample values and
          adjust anything that looks off. All parsing stays on your device.
        </p>
      </div>

      {/* Sheet selector */}
      <section className="mb-6 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 sm:p-5">
        <h2 className="text-base font-semibold text-[#f4f6f8]">1. Which sheets to read</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sales-sheet-select" className="block text-sm font-medium text-[#f4f6f8]">
              Sales sheet
            </label>
            <select
              id="sales-sheet-select"
              value={salesSheetId}
              onChange={(e) => onChangeSalesSheet(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#2d323a] bg-[#141619] px-3 text-sm text-[#f4f6f8] focus:border-[#4ade80] focus:outline-none"
            >
              {sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fileName} — {s.sheetName} ({s.rawRows.length} rows)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="stock-sheet-select" className="block text-sm font-medium text-[#f4f6f8]">
              Stock sheet <span className="text-xs font-normal text-[#76808f]">(optional)</span>
            </label>
            <select
              id="stock-sheet-select"
              value={stockSheetId}
              onChange={(e) => onChangeStockSheet(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#2d323a] bg-[#141619] px-3 text-sm text-[#f4f6f8] focus:border-[#4ade80] focus:outline-none"
            >
              <option value="">None — no stock sheet loaded</option>
              {sheets
                .filter((s) => s.id !== salesSheetId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fileName} — {s.sheetName} ({s.rawRows.length} rows)
                  </option>
                ))}
            </select>
          </div>
        </div>
      </section>

      {/* Sales mapping */}
      {salesSheet && (
        <section className="mb-6 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#f4f6f8]">
              2. Sales columns ({salesSheet.sheetName})
            </h2>
            <p className="text-xs text-[#a1a9b5]">
              Header detected at row {salesSheet.headerRowIndex} · {salesSheet.headers.length} columns
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <MappingField
              id="map-sales-date"
              label="Date"
              required
              value={salesMapping.date}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, date: v })}
            />
            <MappingField
              id="map-sales-time"
              label="Time"
              value={salesMapping.time}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, time: v })}
            />
            <MappingField
              id="map-sales-receipt"
              label="Receipt No"
              value={salesMapping.receiptNo}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, receiptNo: v })}
            />
            <MappingField
              id="map-sales-product"
              label="Product"
              required
              value={salesMapping.product}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, product: v })}
            />
            <MappingField
              id="map-sales-qty"
              label="Quantity"
              required
              value={salesMapping.quantity}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, quantity: v })}
            />
            <MappingField
              id="map-sales-amount"
              label="Amount"
              required
              value={salesMapping.amount}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, amount: v })}
            />
            <MappingField
              id="map-sales-category"
              label="Category"
              value={salesMapping.category}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, category: v })}
            />
            <MappingField
              id="map-sales-status"
              label="Payment status"
              value={salesMapping.paymentStatus}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, paymentStatus: v })}
            />
            <MappingField
              id="map-sales-channel"
              label="Channel"
              value={salesMapping.channel}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, channel: v })}
            />
            <MappingField
              id="map-sales-method"
              label="Payment method"
              value={salesMapping.paymentMethod}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, paymentMethod: v })}
            />
            <MappingField
              id="map-sales-cost"
              label="Cost"
              value={salesMapping.cost}
              options={salesSheet.headers}
              sheet={salesSheet}
              onChange={(v) => onChangeSalesMapping({ ...salesMapping, cost: v })}
            />
          </div>

          {salesMapping.cost && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-[#2d323a] bg-[#141619] p-3">
              <span className="text-xs font-medium text-[#a1a9b5]">
                Your Sales “{salesMapping.cost}” column represents:
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onChangeSalesCostMode('unit')}
                  className={`min-h-[44px] rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                    salesCostMode === 'unit'
                      ? 'bg-[#16a34a] text-white'
                      : 'border border-[#2d323a] bg-[#1b1e23] text-[#a1a9b5] hover:text-[#f4f6f8]'
                  }`}
                >
                  Unit cost (multiplied by Qty)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSalesCostMode('line')}
                  className={`min-h-[44px] rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                    salesCostMode === 'line'
                      ? 'bg-[#16a34a] text-white'
                      : 'border border-[#2d323a] bg-[#1b1e23] text-[#a1a9b5] hover:text-[#f4f6f8]'
                  }`}
                >
                  Total line cost
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Stock mapping */}
      {stockSheet ? (
        <section className="mb-6 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#f4f6f8]">
              3. Stock columns ({stockSheet.sheetName})
            </h2>
            <p className="text-xs text-[#a1a9b5]">
              Header detected at row {stockSheet.headerRowIndex} · {stockSheet.headers.length} columns
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MappingField
              id="map-stock-product"
              label="Product"
              required
              value={stockMapping.product}
              options={stockSheet.headers}
              sheet={stockSheet}
              onChange={(v) => onChangeStockMapping({ ...stockMapping, product: v })}
            />
            <MappingField
              id="map-stock-qty"
              label="Stock on hand"
              required
              value={stockMapping.stockOnHand}
              options={stockSheet.headers}
              sheet={stockSheet}
              onChange={(v) => onChangeStockMapping({ ...stockMapping, stockOnHand: v })}
            />
            <MappingField
              id="map-stock-category"
              label="Category"
              value={stockMapping.category}
              options={stockSheet.headers}
              sheet={stockSheet}
              onChange={(v) => onChangeStockMapping({ ...stockMapping, category: v })}
            />
            <MappingField
              id="map-stock-cost"
              label="Cost (unit)"
              value={stockMapping.cost}
              options={stockSheet.headers}
              sheet={stockSheet}
              onChange={(v) => onChangeStockMapping({ ...stockMapping, cost: v })}
            />
          </div>
        </section>
      ) : (
        <section className="mb-6 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4 text-sm text-[#a1a9b5]">
          No stock sheet selected. The brief will still compute all sales metrics, and will clearly
          note that stock levels and slow movers cannot be calculated.
        </section>
      )}

      {/* Footer action */}
      <div className="flex flex-col items-stretch justify-between gap-3 border-t border-[#2d323a] pt-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 text-xs text-[#a1a9b5]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#4ade80]" aria-hidden="true" />
          <span>Processed 100% locally in your browser</span>
        </div>

        <button
          type="button"
          disabled={!canProceed}
          onClick={onConfirm}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#16a34a] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#15803d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ade80] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Generate daily brief</span>
        </button>
      </div>
    </div>
  );
};
