import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Lock, Upload } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';

interface UploadPanelProps {
  businessNameInput: string;
  onChangeBusinessNameInput: (name: string) => void;
  onFilesSelected: (files: File[]) => void;
  onLoadSample: () => void;
  onDownloadSample: () => void;
  isParsing: boolean;
  errorMessage: string | null;
}

export const UploadPanel: React.FC<UploadPanelProps> = ({
  businessNameInput,
  onChangeBusinessNameInput,
  onFilesSelected,
  onLoadSample,
  onDownloadSample,
  isParsing,
  errorMessage,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      onFilesSelected(files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      onFilesSelected(files);
    }
    e.target.value = '';
  };

  const preparedBy = APP_CONFIG.PREPARED_BY.trim();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#a1a9b5]">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm bg-[#16a34a]"
            aria-hidden="true"
          />
          <span>{APP_CONFIG.PRODUCT_NAME}</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#f4f6f8] sm:text-4xl [text-wrap:balance]">
          {APP_CONFIG.PRODUCT_NAME}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#a1a9b5] sm:text-base">
          Turn daily Excel sales and stock sheets into a clear, verified executive summary. Every
          figure is computed directly from your spreadsheet rows with zero guesswork.
        </p>
      </div>

      {/* Privacy assurance */}
      <div className="mb-6 flex items-start gap-3 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#4ade80]" aria-hidden="true" />
        <p className="text-sm text-[#f4f6f8]">
          Your data stays on this device.{' '}
          <span className="text-[#a1a9b5]">
            Spreadsheets are read locally in your browser. Nothing is uploaded to any server or sent
            to any AI model.
          </span>
        </p>
      </div>

      {/* Optional session-only business name */}
      <div className="mb-6 rounded-lg border border-[#2d323a] bg-[#1b1e23] p-4">
        <label htmlFor="upload-business-name" className="block text-sm font-medium text-[#f4f6f8]">
          Business name <span className="text-xs font-normal text-[#76808f]">(optional)</span>
        </label>
        <input
          id="upload-business-name"
          type="text"
          value={businessNameInput}
          onChange={(e) => onChangeBusinessNameInput(e.target.value)}
          placeholder={APP_CONFIG.BUSINESS_NAME}
          className="mt-2 min-h-[44px] w-full rounded-md border border-[#2d323a] bg-[#141619] px-3 text-sm text-[#f4f6f8] placeholder:text-[#76808f] focus:border-[#4ade80] focus:outline-none"
        />
      </div>

      {/* Drag & drop area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-lg border border-dashed p-6 text-center transition-colors sm:p-10 ${
          isDragging
            ? 'border-[#16a34a] bg-[#1b241f]'
            : 'border-[#2d323a] bg-[#1b1e23]'
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#2d323a] bg-[#22262c]">
          <FileSpreadsheet className="h-6 w-6 text-[#f4f6f8]" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-[#f4f6f8]">
          Upload your Excel or CSV files
        </h2>
        <p className="mt-1.5 text-sm text-[#a1a9b5]">
          Drop one workbook with Sales and Stock sheets, or select two separate files (.xlsx, .xls,
          .csv).
        </p>

        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          multiple
          onChange={handleFileChange}
          className="sr-only"
          id="spreadsheet-file-input"
        />

        <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={isParsing}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#16a34a] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#15803d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ade80] disabled:opacity-50 whitespace-nowrap"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isParsing ? 'Reading file...' : 'Choose Excel or CSV file'}</span>
          </button>

          <button
            type="button"
            disabled={isParsing}
            onClick={onLoadSample}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#2d323a] bg-[#22262c] px-5 py-2.5 text-sm font-medium text-[#f4f6f8] transition-colors hover:bg-[#2a2f37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ade80] disabled:opacity-50 whitespace-nowrap"
          >
            <span>Try with sample data</span>
          </button>
        </div>

        <div className="mt-4">
          <button
            type="button"
            onClick={onDownloadSample}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#a1a9b5] underline underline-offset-4 transition-colors hover:text-[#f4f6f8]"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Download sample Excel file (.xlsx)</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-900/70 bg-[#26181a] p-4 text-sm text-red-200"
        >
          {errorMessage}
        </div>
      )}

      {/* What the brief covers */}
      <div className="mt-8 border-t border-[#2d323a] pt-6">
        <h3 className="text-sm font-semibold text-[#f4f6f8]">What this brief checks for you</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 text-sm text-[#a1a9b5] sm:grid-cols-2">
          <p>· Daily sales, units, and 7-day trend comparisons</p>
          <p>· Top sellers, best category, channel and payment mix</p>
          <p>· Low stock, out-of-stock, and 30-day slow movers</p>
          <p>· Unpaid sales, duplicate rows, missing prices, and self-checks</p>
        </div>
      </div>

      {preparedBy && (
        <footer className="mt-8 border-t border-[#2d323a] pt-4 text-xs text-[#76808f]">
          {preparedBy}
        </footer>
      )}
    </div>
  );
};
