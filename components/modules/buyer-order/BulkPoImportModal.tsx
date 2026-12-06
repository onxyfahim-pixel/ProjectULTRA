'use client';

import React, { useState, useMemo, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  ClipboardPaste,
  Download,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Trash2,
  ArrowLeft,
  SlidersHorizontal,
  Sparkles,
  Loader2,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';
import { BuyerOrder, BuyerProfile } from '@/lib/types/modules';
import {
  BULK_PO_FIELDS,
  BulkPoFieldKey,
  ParsedBulkPoRow,
  RawSpreadsheetSheet,
  autoMapColumns,
  buildValidatedBulkRows,
  convertBulkRowToBuyerOrder,
  downloadBulkPoCsvTemplate,
  downloadBulkPoExcelTemplate,
  isSizeHeader,
  normalizeSizeLabel,
  parseExcelOrCsvFile,
  parsePastedSpreadsheetText,
  revalidateBulkRows,
} from './bulk-po-import-utils';

interface BulkPoImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingOrders: BuyerOrder[];
  buyers: BuyerProfile[];
  currentUserName: string;
  onBulkImportComplete: (
    importedOrders: BuyerOrder[],
    duplicateMode: 'skip' | 'update'
  ) => Promise<void> | void;
  showToast: (msg: string) => void;
}

const SAMPLE_PASTE_TEXT = `PO Number\tBuyer Name\tStyle Number\tStyle Description\tOrder Qty\tFOB Price\tShip Date\tSeason\tColor\tS\tM\tL\tXL
PO-BULK-2027-101\tInditex / Zara\tSTY-ZR-TEE-101\tMens 180 GSM Organic Cotton Crewneck Tee\t10000\t4.85\t2027-07-15\tSpring/Summer 2027\tNavy Blue\t2000\t3500\t3000\t1500
PO-BULK-2027-102\tInditex / Zara\tSTY-ZR-TEE-101\tMens 180 GSM Organic Cotton Crewneck Tee\t8000\t4.85\t2027-07-25\tSpring/Summer 2027\tOptic White\t1600\t2800\t2400\t1200
PO-BULK-2027-103\tH&M Group\tSTY-HM-POLO-204\tWomens Pique Knit Polo Shirt 210 GSM\t12000\t6.20\t2027-08-05\tSpring/Summer 2027\tSage Green\t2400\t4200\t3600\t1800`;

export function BulkPoImportModal({
  isOpen,
  onClose,
  existingOrders,
  buyers,
  currentUserName,
  onBulkImportComplete,
  showToast,
}: BulkPoImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<'source' | 'review'>('source');
  const [sourceTab, setSourceTab] = useState<'upload' | 'paste'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  // Uploaded / Pasted raw sheet state
  const [sourceLabel, setSourceLabel] = useState('');
  const [sheets, setSheets] = useState<RawSpreadsheetSheet[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [pasteText, setPasteText] = useState('');

  // Column mapping & validated preview rows
  const [columnMapping, setColumnMapping] = useState<Record<BulkPoFieldKey, number | null>>(() =>
    autoMapColumns([])
  );
  const [showMappingPanel, setShowMappingPanel] = useState(false);
  const [previewRows, setPreviewRows] = useState<ParsedBulkPoRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');
  const [rowFilter, setRowFilter] = useState<'ALL' | 'VALID' | 'DUPLICATE' | 'ERROR'>('ALL');

  const activeSheet = sheets[activeSheetIdx] || null;

  const detectedSizeLabels = useMemo(() => {
    if (!activeSheet) return [];
    const mappedSet = new Set(
      Object.values(columnMapping).filter((v): v is number => v !== null)
    );
    return activeSheet.headers
      .map((h, idx) => ({ idx, h }))
      .filter(({ idx, h }) => !mappedSet.has(idx) && isSizeHeader(h))
      .map(({ h }) => normalizeSizeLabel(h));
  }, [activeSheet, columnMapping]);

  const missingRequiredMappings = useMemo(() => {
    const requiredKeys: BulkPoFieldKey[] = [
      'orderNumber',
      'buyerName',
      'styleNumber',
      'shipDate',
    ];
    const missing = requiredKeys.filter((k) => columnMapping[k] === null);
    if (columnMapping.orderQuantity === null && detectedSizeLabels.length === 0) {
      missing.push('orderQuantity');
    }
    return missing;
  }, [columnMapping, detectedSizeLabels]);

  const stats = useMemo(() => {
    let valid = 0;
    let duplicate = 0;
    let error = 0;
    let readyToImport = 0;
    let totalUnits = 0;
    let totalValue = 0;

    for (const r of previewRows) {
      if (r.validationStatus === 'VALID') valid++;
      else if (r.validationStatus === 'DUPLICATE') duplicate++;
      else error++;

      const willImport =
        r.included &&
        r.validationStatus !== 'ERROR' &&
        (r.validationStatus !== 'DUPLICATE' || duplicateMode === 'update');

      if (willImport) {
        readyToImport++;
        totalUnits += r.orderQuantity;
        totalValue += r.orderQuantity * r.fobPrice;
      }
    }
    return { total: previewRows.length, valid, duplicate, error, readyToImport, totalUnits, totalValue };
  }, [previewRows, duplicateMode]);

  const filteredPreviewRows = useMemo(() => {
    if (rowFilter === 'ALL') return previewRows;
    return previewRows.filter((r) => r.validationStatus === rowFilter);
  }, [previewRows, rowFilter]);

  if (!isOpen) return null;

  const loadSheetIntoReview = (
    loadedSheets: RawSpreadsheetSheet[],
    sheetIdx: number,
    label: string
  ) => {
    const target = loadedSheets[sheetIdx];
    if (!target || target.rows.length === 0) {
      setParseError('No data rows found in the selected sheet. Make sure there is at least 1 PO row.');
      return;
    }

    const mapped = autoMapColumns(target.headers);
    const mappedSet = new Set(Object.values(mapped).filter((v): v is number => v !== null));
    const hasSizeCols = target.headers.some((h, i) => !mappedSet.has(i) && isSizeHeader(h));
    const hasMissingCore =
      mapped.orderNumber === null ||
      mapped.buyerName === null ||
      mapped.styleNumber === null ||
      mapped.shipDate === null ||
      (mapped.orderQuantity === null && !hasSizeCols);

    const validated = buildValidatedBulkRows(
      target.headers,
      target.rows,
      mapped,
      existingOrders,
      buyers,
      currentUserName
    );

    setSheets(loadedSheets);
    setActiveSheetIdx(sheetIdx);
    setSourceLabel(label);
    setColumnMapping(mapped);
    setShowMappingPanel(hasMissingCore);
    setPreviewRows(validated);
    setRowFilter('ALL');
    setParseError(null);
    setStep('review');
  };

  const handleFileSelected = async (file: File) => {
    setParseError(null);
    setIsParsing(true);
    try {
      const parsedSheets = await parseExcelOrCsvFile(file);
      if (parsedSheets.length === 0) {
        setParseError('The file appears to be empty or has no readable rows.');
        return;
      }
      loadSheetIntoReview(parsedSheets, 0, file.name);
    } catch (err: any) {
      setParseError(err?.message || 'Failed to read spreadsheet file. Try saving as .xlsx or .csv.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleParsePasted = () => {
    setParseError(null);
    if (!pasteText.trim()) {
      setParseError('Paste rows copied from Excel, Google Sheets, or CSV first.');
      return;
    }
    const sheet = parsePastedSpreadsheetText(pasteText);
    if (sheet.rows.length === 0) {
      setParseError('Could not detect any PO rows. Paste at least one header row and one data row (or multiple PO rows).');
      return;
    }
    loadSheetIntoReview([sheet], 0, 'Clipboard Paste');
  };

  const handleChangeSheet = (newIdx: number) => {
    if (!sheets[newIdx]) return;
    loadSheetIntoReview(sheets, newIdx, sourceLabel);
  };

  const handleMappingChange = (field: BulkPoFieldKey, colIndex: number | null) => {
    if (!activeSheet) return;
    const nextMapping = { ...columnMapping, [field]: colIndex };
    setColumnMapping(nextMapping);
    const rebuilt = buildValidatedBulkRows(
      activeSheet.headers,
      activeSheet.rows,
      nextMapping,
      existingOrders,
      buyers,
      currentUserName
    );
    setPreviewRows(rebuilt);
  };

  const handleInlineEdit = (
    rowIndex: number,
    field: keyof ParsedBulkPoRow,
    value: string | number | boolean
  ) => {
    setPreviewRows((prev) => {
      const next = prev.map((r) =>
        r.rowIndex === rowIndex ? { ...r, [field]: value } : r
      );
      return revalidateBulkRows(next, existingOrders, buyers);
    });
  };

  const handleRemoveRow = (rowIndex: number) => {
    setPreviewRows((prev) =>
      revalidateBulkRows(
        prev.filter((r) => r.rowIndex !== rowIndex),
        existingOrders,
        buyers
      )
    );
  };

  const handleExecuteImport = async () => {
    const rowsToImport = previewRows.filter(
      (r) =>
        r.included &&
        r.validationStatus !== 'ERROR' &&
        (r.validationStatus !== 'DUPLICATE' || duplicateMode === 'update')
    );

    if (rowsToImport.length === 0) {
      showToast('No valid PO rows selected to import.');
      return;
    }

    setIsImporting(true);
    try {
      const builtOrders = rowsToImport.map((r, idx) =>
        convertBulkRowToBuyerOrder(r, buyers, currentUserName, idx)
      );
      await onBulkImportComplete(builtOrders, duplicateMode);
      onClose();
    } catch (err: any) {
      setParseError(err?.message || 'Failed to save imported POs. Please try again.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleResetToSource = () => {
    setStep('source');
    setParseError(null);
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Bulk Import Purchase Orders"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isImporting) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-6xl max-h-[92vh] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Bulk Import Purchase Orders (Excel / CSV / Copy-Paste)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                {step === 'source'
                  ? 'Upload a buyer PO sheet or paste multiple rows directly from Excel / Google Sheets'
                  : `Reviewing ${previewRows.length} rows from ${sourceLabel} — auto-creates 9-Stage WIP & Size Breakdown`}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {parseError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{parseError}</span>
            </div>
          )}

          {/* STEP 1: CHOOSE SOURCE (UPLOAD EXCEL/CSV OR PASTE) */}
          {step === 'source' && (
            <div className="space-y-4">
              {/* Source Switcher Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setSourceTab('upload');
                      setParseError(null);
                    }}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      sourceTab === 'upload'
                        ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Excel / CSV File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceTab('paste');
                      setParseError(null);
                    }}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      sourceTab === 'paste'
                        ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Copy &amp; Paste from Excel</span>
                  </button>
                </div>

                {/* Template Downloads */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => downloadBulkPoExcelTemplate(buyers)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Excel Template (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBulkPoCsvTemplate(buyers)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV Template</span>
                  </button>
                </div>
              </div>

              {sourceTab === 'upload' ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleFileSelected(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer ${
                    isDragging
                      ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-slate-300 dark:border-slate-700 hover:border-blue-400 bg-slate-50/50 dark:bg-slate-800/30'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv,.tsv,.ods"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileSelected(file);
                      e.target.value = '';
                    }}
                  />
                  {isParsing ? (
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        Reading workbook &amp; auto-mapping columns...
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3 max-w-md mx-auto">
                      <div className="w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <Upload className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          Drop your Buyer PO Excel / CSV file here, or click to browse
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Supports <span className="font-semibold">.xlsx, .xls, .csv, .tsv</span> up to 2,000 POs per batch. Even custom buyer Excel headers are auto-mapped!
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-xs">
                        Select Spreadsheet File
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Select rows in <span className="font-semibold">Excel or Google Sheets</span> → press{' '}
                      <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-[10px] font-mono">
                        Ctrl+C
                      </kbd>{' '}
                      → click below and press{' '}
                      <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-[10px] font-mono">
                        Ctrl+V
                      </kbd>
                    </p>
                    <button
                      type="button"
                      onClick={() => setPasteText(SAMPLE_PASTE_TEXT)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Load Sample 3 POs</span>
                    </button>
                  </div>

                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    rows={9}
                    placeholder={`PO Number\tBuyer Name\tStyle Number\tStyle Description\tOrder Qty\tFOB Price\tShip Date\nPO-ZARA-2027-101\tInditex / Zara\tSTY-ZR-TEE-101\tMens Cotton Tee\t10000\t4.85\t2027-07-15`}
                    className="w-full p-3.5 text-xs font-mono text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500 resize-y"
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleParsePasted}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      <ClipboardPaste className="w-4 h-4" />
                      <span>Parse &amp; Preview Rows</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Helpful Garments ERP Capabilities Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Auto Size Breakdown</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Include optional <span className="font-mono">XS, S, M, L, XL, 2XL</span> columns — automatically builds color/size ratios &amp; totals.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    <span>9-Stage WIP Ready</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Every imported PO initializes live WIP tracking, Buyer profile link, and Cutting Start date (PCD).
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    <span>Duplicate PO Guard</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Flags existing PO numbers before saving — choose to skip duplicates or update them safely.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: COLUMN MAPPING + INLINE EDITABLE VALIDATION TABLE */}
          {step === 'review' && (
            <div className="space-y-4">
              {/* Top Bar: Back + Sheet Selector + Column Mapper Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleResetToSource}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Change File / Paste</span>
                  </button>

                  {sheets.length > 1 && (
                    <select
                      value={activeSheetIdx}
                      onChange={(e) => handleChangeSheet(Number(e.target.value))}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      {sheets.map((s, idx) => (
                        <option key={s.name} value={idx}>
                          Sheet: {s.name} ({s.rows.length} rows)
                        </option>
                      ))}
                    </select>
                  )}

                  {detectedSizeLabels.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold">
                      Sizes detected: {detectedSizeLabels.join(', ')}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowMappingPanel((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    missingRequiredMappings.length > 0
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>
                    Column Mapping
                    {missingRequiredMappings.length > 0
                      ? ` (${missingRequiredMappings.length} needed)`
                      : ''}
                  </span>
                  {showMappingPanel ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* Collapsible Smart Column Mapping Grid */}
              {showMappingPanel && activeSheet && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Map Your Spreadsheet Columns to ERP Fields
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Fields marked * are required
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {BULK_PO_FIELDS.map((field) => {
                      const val = columnMapping[field.key];
                      const isMissingReq =
                        field.required &&
                        val === null &&
                        !(field.key === 'orderQuantity' && detectedSizeLabels.length > 0);
                      return (
                        <div key={field.key} className="space-y-1">
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            {field.label}
                            {field.required && <span className="text-rose-500 ml-0.5">*</span>}
                          </label>
                          <select
                            value={val === null ? '' : String(val)}
                            onChange={(e) =>
                              handleMappingChange(
                                field.key,
                                e.target.value === '' ? null : Number(e.target.value)
                              )
                            }
                            className={`w-full px-2 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-900 ${
                              isMissingReq
                                ? 'border-amber-400 ring-1 ring-amber-300 text-amber-900 dark:text-amber-200'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <option value="">— Not Mapped —</option>
                            {activeSheet.headers.map((h, idx) => (
                              <option key={`${idx}-${h}`} value={idx}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Validation KPI Strip + Duplicate Policy */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'ALL', label: `All (${stats.total})`, cls: 'bg-white text-slate-700 border-slate-200' },
                    { id: 'VALID', label: `Ready (${stats.valid})`, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
                    { id: 'DUPLICATE', label: `Duplicates (${stats.duplicate})`, cls: 'bg-amber-50 text-amber-800 border-amber-200' },
                    { id: 'ERROR', label: `Errors (${stats.error})`, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setRowFilter(pill.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        rowFilter === pill.id
                          ? 'ring-2 ring-blue-500 ' + pill.cls
                          : pill.cls + ' opacity-80 hover:opacity-100'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {stats.duplicate > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-amber-800 dark:text-amber-300">
                      Existing PO# Policy:
                    </span>
                    <div className="inline-flex bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setDuplicateMode('skip')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                          duplicateMode === 'skip'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Skip Duplicates
                      </button>
                      <button
                        type="button"
                        onClick={() => setDuplicateMode('update')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                          duplicateMode === 'update'
                            ? 'bg-amber-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Update Existing
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Editable Preview Table */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[38vh]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0 z-10 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-2.5 py-2 w-8 text-center">Use</th>
                        <th className="px-2.5 py-2 w-24">Status</th>
                        <th className="px-2.5 py-2 min-w-[140px]">PO Number *</th>
                        <th className="px-2.5 py-2 min-w-[140px]">Buyer *</th>
                        <th className="px-2.5 py-2 min-w-[130px]">Style # *</th>
                        <th className="px-2.5 py-2 min-w-[170px]">Description</th>
                        <th className="px-2.5 py-2 w-24">Qty *</th>
                        <th className="px-2.5 py-2 w-22">FOB ($)</th>
                        <th className="px-2.5 py-2 w-32">Ship Date *</th>
                        <th className="px-2.5 py-2 min-w-[110px]">Color</th>
                        <th className="px-2 py-2 w-9 text-center">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredPreviewRows.map((row) => {
                        const rowBg =
                          row.validationStatus === 'ERROR'
                            ? 'bg-rose-50/40 dark:bg-rose-950/20'
                            : row.validationStatus === 'DUPLICATE'
                              ? 'bg-amber-50/40 dark:bg-amber-950/20'
                              : 'bg-white dark:bg-slate-900';

                        return (
                          <tr key={row.rowIndex} className={rowBg}>
                            <td className="px-2.5 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={row.included && row.validationStatus !== 'ERROR'}
                                disabled={row.validationStatus === 'ERROR'}
                                onChange={(e) =>
                                  handleInlineEdit(row.rowIndex, 'included', e.target.checked)
                                }
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                              />
                            </td>
                            <td className="px-2.5 py-2 align-top">
                              {row.validationStatus === 'VALID' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Ready
                                </span>
                              ) : row.validationStatus === 'DUPLICATE' ? (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold"
                                  title={row.warnings.join('; ')}
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  {duplicateMode === 'update' ? 'Update' : 'Skip Dup'}
                                </span>
                              ) : (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                                    <AlertCircle className="w-3 h-3" />
                                    Fix Row
                                  </span>
                                  <p className="text-[10px] text-rose-600 leading-tight max-w-[115px]">
                                    {row.errors[0]}
                                  </p>
                                </div>
                              )}
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="text"
                                value={row.orderNumber}
                                onChange={(e) =>
                                  handleInlineEdit(row.rowIndex, 'orderNumber', e.target.value)
                                }
                                className={`w-full px-2 py-1 rounded border text-xs font-mono ${
                                  !row.orderNumber || row.isDuplicateInBatch
                                    ? 'border-rose-400 bg-rose-50/70'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                                }`}
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="text"
                                value={row.buyerName}
                                onChange={(e) =>
                                  handleInlineEdit(row.rowIndex, 'buyerName', e.target.value)
                                }
                                className={`w-full px-2 py-1 rounded border text-xs ${
                                  !row.buyerName
                                    ? 'border-rose-400 bg-rose-50/70'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                                }`}
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="text"
                                value={row.styleNumber}
                                onChange={(e) =>
                                  handleInlineEdit(row.rowIndex, 'styleNumber', e.target.value)
                                }
                                className={`w-full px-2 py-1 rounded border text-xs font-mono ${
                                  !row.styleNumber
                                    ? 'border-rose-400 bg-rose-50/70'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                                }`}
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="text"
                                value={row.styleDescription}
                                onChange={(e) =>
                                  handleInlineEdit(row.rowIndex, 'styleDescription', e.target.value)
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="number"
                                min={0}
                                value={row.orderQuantity || ''}
                                onChange={(e) =>
                                  handleInlineEdit(
                                    row.rowIndex,
                                    'orderQuantity',
                                    Math.max(0, Math.round(Number(e.target.value) || 0))
                                  )
                                }
                                className={`w-full px-2 py-1 rounded border text-xs font-mono ${
                                  !row.orderQuantity || row.orderQuantity <= 0
                                    ? 'border-rose-400 bg-rose-50/70'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                                }`}
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                value={row.fobPrice || ''}
                                onChange={(e) =>
                                  handleInlineEdit(
                                    row.rowIndex,
                                    'fobPrice',
                                    Math.max(0, Number(e.target.value) || 0)
                                  )
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="date"
                                value={/^\d{4}-\d{2}-\d{2}$/.test(row.shipDate) ? row.shipDate : ''}
                                onChange={(e) =>
                                  handleInlineEdit(row.rowIndex, 'shipDate', e.target.value)
                                }
                                className={`w-full px-2 py-1 rounded border text-xs font-mono ${
                                  !/^\d{4}-\d{2}-\d{2}$/.test(row.shipDate)
                                    ? 'border-rose-400 bg-rose-50/70'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                                }`}
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="text"
                                value={row.colorName}
                                onChange={(e) =>
                                  handleInlineEdit(row.rowIndex, 'colorName', e.target.value)
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(row.rowIndex)}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Remove row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {step === 'review' ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong className="text-slate-900 dark:text-white">{stats.readyToImport}</strong> POs ready
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  <strong className="text-slate-900 dark:text-white">
                    {stats.totalUnits.toLocaleString()}
                  </strong>{' '}
                  total pcs
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    ${Math.round(stats.totalValue).toLocaleString()}
                  </strong>{' '}
                  FOB value
                </span>
              </div>
            ) : (
              <span>100% offline parsing — Excel &amp; CSV files never leave your Host PC.</span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isImporting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>

            {step === 'review' && (
              <button
                type="button"
                disabled={isImporting || stats.readyToImport === 0}
                onClick={handleExecuteImport}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Importing {stats.readyToImport} POs...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>
                      Import {stats.readyToImport}{' '}
                      {stats.readyToImport === 1 ? 'Purchase Order' : 'Purchase Orders'}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
