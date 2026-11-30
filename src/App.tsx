import { useMemo, useState } from 'react';
import { BriefDashboard } from './components/BriefDashboard';
import { ColumnMappingPanel } from './components/ColumnMappingPanel';
import { UploadPanel } from './components/UploadPanel';
import {
  createSampleSheets,
  SAMPLE_SALES_HEADERS,
  SAMPLE_SALES_ROWS,
  SAMPLE_STOCK_HEADERS,
  SAMPLE_STOCK_ROWS,
} from './data/sampleData';
import {
  ParsedSheet,
  SalesColumnMapping,
  SalesCostMode,
  StockColumnMapping,
} from './types/brief';
import { calculateDailyBrief } from './utils/calculator';
import {
  exportWorkbookDownload,
  guessSalesMapping,
  guessSheetRoles,
  guessStockMapping,
  parseSpreadsheetFile,
} from './utils/excelParser';

type AppStep = 'upload' | 'mapping' | 'brief';

const EMPTY_SALES_MAP: SalesColumnMapping = {
  date: '',
  time: '',
  receiptNo: '',
  product: '',
  category: '',
  quantity: '',
  amount: '',
  paymentStatus: '',
  channel: '',
  paymentMethod: '',
  cost: '',
};

const EMPTY_STOCK_MAP: StockColumnMapping = {
  product: '',
  category: '',
  stockOnHand: '',
  cost: '',
};

function inferSalesCostMode(costHeader: string): SalesCostMode {
  const lower = costHeader.toLowerCase();
  if (lower.includes('total') || lower.includes('line') || lower.includes('cogs')) {
    return 'line';
  }
  return 'unit';
}

export default function App() {
  const [step, setStep] = useState<AppStep>('upload');
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [salesSheetId, setSalesSheetId] = useState<string>('');
  const [stockSheetId, setStockSheetId] = useState<string>('');
  const [salesMapping, setSalesMapping] = useState<SalesColumnMapping>(EMPTY_SALES_MAP);
  const [stockMapping, setStockMapping] = useState<StockColumnMapping>(EMPTY_STOCK_MAP);
  const [salesCostMode, setSalesCostMode] = useState<SalesCostMode>('unit');

  const [isSampleData, setIsSampleData] = useState<boolean>(false);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Session-only in-memory business name (blank defaults to APP_CONFIG.BUSINESS_NAME or SAMPLE_BUSINESS_NAME)
  const [businessName, setBusinessName] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(3);
  const [excludeConfirmedDuplicates, setExcludeConfirmedDuplicates] = useState<boolean>(true);
  const [acceptedMerges, setAcceptedMerges] = useState<Record<string, string>>({});
  const [rejectedMerges, setRejectedMerges] = useState<string[]>([]);

  const applySheetsAndAutoGuess = (nextSheets: ParsedSheet[], targetStep: AppStep) => {
    const { salesSheetId: guessedSalesId, stockSheetId: guessedStockId } =
      guessSheetRoles(nextSheets);
    const sSheet = nextSheets.find((s) => s.id === guessedSalesId);
    const stSheet = nextSheets.find((s) => s.id === guessedStockId);

    const guessedSalesMap = sSheet ? guessSalesMapping(sSheet.headers) : EMPTY_SALES_MAP;
    const guessedStockMap = stSheet ? guessStockMapping(stSheet.headers) : EMPTY_STOCK_MAP;

    setSheets(nextSheets);
    setSalesSheetId(guessedSalesId);
    setStockSheetId(guessedStockId);
    setSalesMapping(guessedSalesMap);
    setStockMapping(guessedStockMap);
    setSalesCostMode(inferSalesCostMode(guessedSalesMap.cost));
    setSelectedDate('');
    setExcludeConfirmedDuplicates(true);
    setAcceptedMerges({});
    setRejectedMerges([]);
    setStep(targetStep);
  };

  const handleFilesSelected = async (files: File[], append = false) => {
    setUploadError(null);
    setIsParsing(true);
    try {
      const parsedLists = await Promise.all(files.map((f) => parseSpreadsheetFile(f)));
      const newSheets = parsedLists.flat();

      if (newSheets.length === 0) {
        setUploadError(
          'No readable table rows were found in the selected file(s). Please check that the file is a valid .xlsx, .xls, or .csv.'
        );
        return;
      }

      setIsSampleData(false);
      if (append && !isSampleData) {
        const merged = [
          ...sheets.filter((existing) => !newSheets.some((n) => n.id === existing.id)),
          ...newSheets,
        ];
        applySheetsAndAutoGuess(merged, 'mapping');
      } else {
        applySheetsAndAutoGuess(newSheets, 'mapping');
      }
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `Could not read spreadsheet: ${err.message}`
          : 'Could not read spreadsheet file.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSample = () => {
    setUploadError(null);
    setIsSampleData(true);
    const sampleSheets = createSampleSheets();
    applySheetsAndAutoGuess(sampleSheets, 'brief');
  };

  const handleDownloadSample = () => {
    exportWorkbookDownload(
      SAMPLE_SALES_ROWS,
      SAMPLE_SALES_HEADERS,
      SAMPLE_STOCK_ROWS,
      SAMPLE_STOCK_HEADERS,
      'sample_sales_and_stock.xlsx'
    );
  };

  const handleChangeSalesSheet = (nextId: string) => {
    setSalesSheetId(nextId);
    if (stockSheetId === nextId) {
      setStockSheetId('');
      setStockMapping(EMPTY_STOCK_MAP);
    }
    const sSheet = sheets.find((s) => s.id === nextId);
    if (sSheet) {
      const guessed = guessSalesMapping(sSheet.headers);
      setSalesMapping(guessed);
      setSalesCostMode(inferSalesCostMode(guessed.cost));
    }
  };

  const handleChangeStockSheet = (nextId: string) => {
    setStockSheetId(nextId);
    const stSheet = sheets.find((s) => s.id === nextId);
    if (stSheet) {
      setStockMapping(guessStockMapping(stSheet.headers));
    } else {
      setStockMapping(EMPTY_STOCK_MAP);
    }
  };

  const handleAcceptMerge = (salesKey: string, stockKey: string) => {
    setAcceptedMerges((prev) => ({ ...prev, [salesKey]: stockKey }));
    setRejectedMerges((prev) => prev.filter((k) => k !== salesKey));
  };

  const handleRejectMerge = (salesKey: string) => {
    setRejectedMerges((prev) => (prev.includes(salesKey) ? prev : [...prev, salesKey]));
  };

  const handleUndoMerge = (salesKey: string) => {
    setAcceptedMerges((prev) => {
      const next = { ...prev };
      delete next[salesKey];
      return next;
    });
  };

  const salesSheet = useMemo(
    () => sheets.find((s) => s.id === salesSheetId) || null,
    [sheets, salesSheetId]
  );

  const stockSheet = useMemo(
    () => sheets.find((s) => s.id === stockSheetId) || null,
    [sheets, stockSheetId]
  );

  const brief = useMemo(() => {
    if (step !== 'brief' || !salesSheet) return null;
    return calculateDailyBrief({
      salesSheet,
      stockSheet,
      salesMapping,
      stockMapping,
      salesCostMode,
      selectedDate: selectedDate || undefined,
      lowStockThreshold,
      excludeConfirmedDuplicates,
      acceptedMerges,
      rejectedMerges,
    });
  }, [
    step,
    salesSheet,
    stockSheet,
    salesMapping,
    stockMapping,
    salesCostMode,
    selectedDate,
    lowStockThreshold,
    excludeConfirmedDuplicates,
    acceptedMerges,
    rejectedMerges,
  ]);

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#141619] text-[#f4f6f8]">
      {step === 'upload' && (
        <UploadPanel
          businessNameInput={businessName}
          onChangeBusinessNameInput={setBusinessName}
          onFilesSelected={(files) => handleFilesSelected(files, false)}
          onLoadSample={handleLoadSample}
          onDownloadSample={handleDownloadSample}
          isParsing={isParsing}
          errorMessage={uploadError}
        />
      )}

      {step === 'mapping' && (
        <ColumnMappingPanel
          sheets={sheets}
          salesSheetId={salesSheetId}
          stockSheetId={stockSheetId}
          salesMapping={salesMapping}
          stockMapping={stockMapping}
          salesCostMode={salesCostMode}
          isSampleData={isSampleData}
          onChangeSalesSheet={handleChangeSalesSheet}
          onChangeStockSheet={handleChangeStockSheet}
          onChangeSalesMapping={(next) => {
            if (next.cost !== salesMapping.cost && next.cost) {
              setSalesCostMode(inferSalesCostMode(next.cost));
            }
            setSalesMapping(next);
          }}
          onChangeStockMapping={setStockMapping}
          onChangeSalesCostMode={setSalesCostMode}
          onAddMoreFiles={(files) => handleFilesSelected(files, true)}
          onCancel={() => setStep('upload')}
          onConfirm={() => {
            setSelectedDate('');
            setStep('brief');
          }}
        />
      )}

      {step === 'brief' && brief && salesSheet && (
        <BriefDashboard
          brief={brief}
          businessName={businessName}
          onChangeBusinessName={setBusinessName}
          isSampleData={isSampleData}
          lowStockThreshold={lowStockThreshold}
          onChangeLowStockThreshold={setLowStockThreshold}
          onChangeSelectedDate={setSelectedDate}
          excludeConfirmedDuplicates={excludeConfirmedDuplicates}
          onToggleExcludeDuplicates={() =>
            setExcludeConfirmedDuplicates((prev) => !prev)
          }
          onAcceptMerge={handleAcceptMerge}
          onRejectMerge={handleRejectMerge}
          onUndoMerge={handleUndoMerge}
          onEditMapping={() => setStep('mapping')}
          onUploadNew={() => setStep('upload')}
          onDownloadSample={handleDownloadSample}
          salesFileName={`${salesSheet.fileName} (${salesSheet.sheetName})`}
          stockFileName={
            stockSheet ? `${stockSheet.fileName} (${stockSheet.sheetName})` : null
          }
          salesCostMode={salesCostMode}
        />
      )}
    </main>
  );
}
