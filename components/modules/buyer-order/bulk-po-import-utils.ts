'use client';

import * as XLSX from 'xlsx';
import {
  BuyerOrder,
  BuyerProfile,
  OrderColorSizeBreakdown,
  OrderSizeRatio,
  ProductionStageDetail,
} from '@/lib/types/modules';
import { getDefaultSectionTargets } from '@/lib/utils/section-target-utils';
import {
  computeWIPRecordForPO,
  syncWIPToStages,
  calculateWIPPipelineMetrics,
} from '@/lib/db/wip-record-store';
import { generateDefaultBreakdown } from './order-breakdown-utils';

export type BulkPoFieldKey =
  | 'orderNumber'
  | 'buyerName'
  | 'styleNumber'
  | 'styleDescription'
  | 'brand'
  | 'season'
  | 'orderQuantity'
  | 'fobPrice'
  | 'currency'
  | 'shipDate'
  | 'cuttingStartDate'
  | 'status'
  | 'qualityStandard'
  | 'merchandiserName'
  | 'factoryUnit'
  | 'smv'
  | 'colorName'
  | 'destination';

export interface BulkPoFieldDefinition {
  key: BulkPoFieldKey;
  label: string;
  required?: boolean;
  aliases: string[];
  example: string;
}

export const BULK_PO_FIELDS: BulkPoFieldDefinition[] = [
  {
    key: 'orderNumber',
    label: 'PO Number',
    required: true,
    aliases: ['po', 'po#', 'po no', 'po number', 'order no', 'order number', 'order#', 'purchase order', 'ordernumber', 'ponumber'],
    example: 'PO-ZARA-2027-101',
  },
  {
    key: 'buyerName',
    label: 'Buyer Name',
    required: true,
    aliases: ['buyer', 'buyer name', 'customer', 'customer name', 'client', 'account', 'buyername'],
    example: 'Inditex / Zara',
  },
  {
    key: 'styleNumber',
    label: 'Style Number',
    required: true,
    aliases: ['style', 'style#', 'style no', 'style number', 'style code', 'article', 'article no', 'ref', 'stylenumber'],
    example: 'STY-ZR-TSH-101',
  },
  {
    key: 'styleDescription',
    label: 'Style Description',
    aliases: ['description', 'style description', 'garment', 'product', 'item', 'item name', 'style name', 'styledescription'],
    example: 'Mens 180 GSM Combed Cotton Crewneck Tee',
  },
  {
    key: 'orderQuantity',
    label: 'Order Qty (pcs)',
    required: true,
    aliases: ['qty', 'quantity', 'order qty', 'order quantity', 'total qty', 'total pcs', 'pcs', 'units', 'orderquantity'],
    example: '12000',
  },
  {
    key: 'fobPrice',
    label: 'FOB Price',
    aliases: ['fob', 'fob price', 'unit price', 'price', 'rate', 'fob usd', 'fobprice', 'cm/fob'],
    example: '5.45',
  },
  {
    key: 'shipDate',
    label: 'Ship / Ex-Factory Date',
    required: true,
    aliases: ['ship date', 'shipment date', 'ex-factory', 'ex factory', 'ex-fty', 'crd', 'delivery date', 'etd', 'shipdate', 'handoff'],
    example: '2027-07-15',
  },
  {
    key: 'cuttingStartDate',
    label: 'Cutting Start Date (PCD)',
    aliases: ['cut date', 'cutting date', 'cutting start', 'cutting start date', 'pcd', 'cuttingstartdate'],
    example: '2027-05-20',
  },
  {
    key: 'brand',
    label: 'Brand / Division',
    aliases: ['brand', 'division', 'brand division', 'label', 'sub-brand'],
    example: 'Zara Man',
  },
  {
    key: 'season',
    label: 'Season',
    aliases: ['season', 'collection', 'drop', 'delivery season'],
    example: 'Spring/Summer 2027',
  },
  {
    key: 'colorName',
    label: 'Color / Colorway',
    aliases: ['color', 'colour', 'colorway', 'shade', 'color name', 'colorname'],
    example: 'Navy Blue',
  },
  {
    key: 'status',
    label: 'Status',
    aliases: ['status', 'stage', 'order status', 'wip stage'],
    example: 'PLANNED',
  },
  {
    key: 'currency',
    label: 'Currency',
    aliases: ['currency', 'curr'],
    example: 'USD',
  },
  {
    key: 'qualityStandard',
    label: 'AQL / Quality Standard',
    aliases: ['aql', 'quality standard', 'inspection standard', 'standard', 'qualitystandard'],
    example: 'ISO 2859-1 AQL 2.5',
  },
  {
    key: 'merchandiserName',
    label: 'Merchandiser',
    aliases: ['merchandiser', 'merchant', 'merchandiser name', 'owner', 'coordinator', 'merchandisername'],
    example: 'Nadia Islam',
  },
  {
    key: 'factoryUnit',
    label: 'Factory Unit',
    aliases: ['unit', 'factory', 'factory unit', 'plant', 'factoryunit'],
    example: 'Unit 01 - Main Sewing',
  },
  {
    key: 'smv',
    label: 'SMV (min)',
    aliases: ['smv', 'sam', 'std min', 'standard minute'],
    example: '14.5',
  },
  {
    key: 'destination',
    label: 'Destination Port / Market',
    aliases: ['destination', 'dest', 'port', 'destination port', 'market', 'country'],
    example: 'Barcelona, Spain (EU)',
  },
];

const SIZE_COLUMN_PATTERN = /^(xxs|xs|s|m|l|xl|xxl|2xl|3xl|4xl|5xl|os|one[\s_-]?size|size[\s_-]?(xxs|xs|s|m|l|xl|2xl|3xl|\d{2})|\d{2})$/i;

export interface RawSpreadsheetSheet {
  name: string;
  headers: string[];
  rows: string[][];
}

export interface ParsedBulkPoRow {
  rowIndex: number; // 1-based row number for display
  orderNumber: string;
  buyerName: string;
  styleNumber: string;
  styleDescription: string;
  brand: string;
  season: string;
  orderQuantity: number;
  fobPrice: number;
  currency: string;
  shipDate: string;
  cuttingStartDate: string;
  status: BuyerOrder['status'];
  qualityStandard: string;
  merchandiserName: string;
  factoryUnit: string;
  smv: number;
  colorName: string;
  destination: string;
  sizeQuantities: OrderSizeRatio[];
  validationStatus: 'VALID' | 'DUPLICATE' | 'ERROR';
  isDuplicateInErp: boolean;
  isDuplicateInBatch: boolean;
  errors: string[];
  warnings: string[];
  included: boolean;
}

export function normalizeHeaderName(h: string): string {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

export function isSizeHeader(header: string): boolean {
  const clean = String(header || '').trim();
  if (!clean) return false;
  return SIZE_COLUMN_PATTERN.test(clean);
}

export function normalizeSizeLabel(header: string): string {
  return String(header || '')
    .trim()
    .replace(/^size[\s_-]*/i, '')
    .toUpperCase();
}

export function autoMapColumns(headers: string[]): Record<BulkPoFieldKey, number | null> {
  const mapping: Record<BulkPoFieldKey, number | null> = {
    orderNumber: null,
    buyerName: null,
    styleNumber: null,
    styleDescription: null,
    brand: null,
    season: null,
    orderQuantity: null,
    fobPrice: null,
    currency: null,
    shipDate: null,
    cuttingStartDate: null,
    status: null,
    qualityStandard: null,
    merchandiserName: null,
    factoryUnit: null,
    smv: null,
    colorName: null,
    destination: null,
  };

  const usedIndices = new Set<number>();
  const normalizedHeaders = headers.map(normalizeHeaderName);

  // Pass 1: exact alias matches
  for (const field of BULK_PO_FIELDS) {
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if (usedIndices.has(i)) continue;
      const nh = normalizedHeaders[i];
      if (!nh) continue;
      if (field.aliases.includes(nh) || nh === field.label.toLowerCase()) {
        mapping[field.key] = i;
        usedIndices.add(i);
        break;
      }
    }
  }

  // Pass 2: substring / partial matches for remaining unmapped fields
  for (const field of BULK_PO_FIELDS) {
    if (mapping[field.key] !== null) continue;
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if (usedIndices.has(i)) continue;
      const nh = normalizedHeaders[i];
      if (!nh || isSizeHeader(headers[i])) continue;
      if (field.aliases.some((alias) => alias.length >= 3 && nh.includes(alias))) {
        mapping[field.key] = i;
        usedIndices.add(i);
        break;
      }
    }
  }

  return mapping;
}

export function parseNumberSafe(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[$€£¥,\s]/g, '')
    .replace(/(pcs|pc|units|usd|eur|gbp)$/i, '');
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function normalizeDateString(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';

  // Date object (from xlsx cellDates: true)
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Excel serial number (e.g. 46520)
  if (typeof raw === 'number' && raw > 25000 && raw < 75000) {
    const utcDays = Math.floor(raw - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!isNaN(dt.getTime())) {
      return dt.toISOString().slice(0, 10);
    }
  }

  const str = String(raw).trim();
  if (!str) return '';

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(str)) {
    const [y, m, d] = str.split('-');
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
  const slashMatch = str.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (slashMatch) {
    const p1 = Number(slashMatch[1]);
    const p2 = Number(slashMatch[2]);
    let year = Number(slashMatch[3]);
    if (year < 100) year += 2000;
    // Prefer DD/MM/YYYY when p1 > 12, otherwise standard Month/Day if p2 > 12, else DD/MM (garments/BD/EU standard)
    let month = p2;
    let day = p1;
    if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Fallback native Date parse (handles "15-Jun-2027", "Jun 15, 2027", ISO timestamps)
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 2000 && parsed.getFullYear() <= 2100) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return '';
}

function subtractDaysIso(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (isNaN(dt.getTime())) return isoDate;
  dt.setUTCDate(dt.getUTCDate() - days);
  return dt.toISOString().slice(0, 10);
}

export function normalizeOrderStatus(raw: string): BuyerOrder['status'] {
  const clean = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  if (clean === 'CUTTING' || clean.includes('CUT')) return 'CUTTING';
  if (clean === 'SEWING' || clean.includes('SEW') || clean.includes('LINE')) return 'SEWING';
  if (clean === 'PACKING' || clean.includes('PACK') || clean.includes('FINISH')) return 'PACKING';
  if (clean === 'READY_AUDIT' || clean.includes('READY') || clean.includes('INSPECT')) return 'READY_AUDIT';
  if (clean === 'FINAL_AUDIT_PASS' || clean.includes('PASS')) return 'FINAL_AUDIT_PASS';
  if (clean === 'SHIPPED' || clean.includes('SHIP')) return 'SHIPPED';
  return 'PLANNED';
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

/**
 * Parse raw pasted text from Excel / Google Sheets (TSV) or CSV.
 */
export function parsePastedSpreadsheetText(rawText: string): RawSpreadsheetSheet {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return { name: 'Pasted Data', headers: [], rows: [] };
  }

  // Detect delimiter: tabs (Excel/Google Sheets copy-paste) vs commas (CSV) vs semicolons
  const firstLine = lines[0];
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delimiter =
    tabCount >= 1
      ? '\t'
      : semiCount > commaCount
        ? ';'
        : ',';

  const parsedLines = lines.map((l) => parseDelimitedLine(l, delimiter));
  const maxCols = parsedLines.reduce((m, r) => Math.max(m, r.length), 0);
  const normalizedLines = parsedLines.map((r) => {
    const padded = [...r];
    while (padded.length < maxCols) padded.push('');
    return padded;
  });

  // Check if row 0 looks like a header row (contains known aliases or non-numeric words)
  const firstRow = normalizedLines[0];
  const mappedFirst = autoMapColumns(firstRow);
  const matchedHeadersCount = Object.values(mappedFirst).filter((v) => v !== null).length;

  if (matchedHeadersCount >= 2 || normalizedLines.length === 1) {
    return {
      name: 'Pasted Data',
      headers: firstRow.map((h, idx) => h || `Column ${idx + 1}`),
      rows: normalizedLines.slice(1).filter((r) => r.some((cell) => cell.trim() !== '')),
    };
  }

  // Headerless paste: assign standard column order headers automatically
  const defaultOrderHeaders = [
    'PO Number',
    'Buyer Name',
    'Style Number',
    'Style Description',
    'Order Qty',
    'FOB Price',
    'Ship Date',
    'Season',
    'Color',
    'Brand',
    'Merchandiser',
    'Status',
  ];
  const syntheticHeaders = Array.from({ length: maxCols }, (_, idx) =>
    defaultOrderHeaders[idx] || `Column ${idx + 1}`
  );

  return {
    name: 'Pasted Data',
    headers: syntheticHeaders,
    rows: normalizedLines.filter((r) => r.some((cell) => cell.trim() !== '')),
  };
}

/**
 * Parse an uploaded Excel (.xlsx, .xls, .ods) or CSV file completely client-side (100% offline).
 */
export async function parseExcelOrCsvFile(file: File): Promise<RawSpreadsheetSheet[]> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    const text = await file.text();
    const sheet = parsePastedSpreadsheetText(text);
    return [{ ...sheet, name: file.name }];
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheets: RawSpreadsheetSheet[] = [];

  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    if (!ws) continue;
    const rawMatrix = XLSX.utils.sheet_to_json<any[]>(ws, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    if (!rawMatrix || rawMatrix.length === 0) continue;

    // Find the best header row within the first 5 rows (handles buyer sheets with title banners on row 1-2!)
    let headerRowIdx = 0;
    let bestScore = -1;
    for (let r = 0; r < Math.min(5, rawMatrix.length); r++) {
      const candidate = (rawMatrix[r] || []).map((cell) => String(cell ?? '').trim());
      const nonEmpty = candidate.filter(Boolean).length;
      if (nonEmpty < 2) continue;
      const mapped = autoMapColumns(candidate);
      const score = Object.values(mapped).filter((v) => v !== null).length;
      if (score > bestScore) {
        bestScore = score;
        headerRowIdx = r;
      }
    }

    const rawHeaders = (rawMatrix[headerRowIdx] || []).map((cell, idx) =>
      String(cell ?? '').trim() || `Column ${idx + 1}`
    );
    const colCount = rawHeaders.length;

    const dataRows: string[][] = [];
    for (let r = headerRowIdx + 1; r < rawMatrix.length; r++) {
      const rowArr = rawMatrix[r] || [];
      const stringRow = Array.from({ length: colCount }, (_, cIdx) => {
        const val = rowArr[cIdx];
        if (val instanceof Date && !isNaN(val.getTime())) {
          return normalizeDateString(val);
        }
        return String(val ?? '').trim();
      });
      if (stringRow.some((cell) => cell !== '')) {
        dataRows.push(stringRow);
      }
    }

    if (rawHeaders.length > 0 && dataRows.length > 0) {
      sheets.push({
        name: sheetName,
        headers: rawHeaders,
        rows: dataRows,
      });
    }
  }

  return sheets;
}

/**
 * Convert raw rows + column mapping into validated Bulk PO preview rows.
 */
export function buildValidatedBulkRows(
  headers: string[],
  rows: string[][],
  mapping: Record<BulkPoFieldKey, number | null>,
  existingOrders: BuyerOrder[],
  buyers: BuyerProfile[],
  defaultMerchandiser: string
): ParsedBulkPoRow[] {
  const existingPoSet = new Set(
    existingOrders.map((o) => (o.orderNumber || '').trim().toLowerCase())
  );
  const seenBatchPoSet = new Set<string>();

  // Detect any unmapped size columns (XS, S, M, L, XL, 2XL, etc.)
  const mappedIndexSet = new Set(
    Object.values(mapping).filter((v): v is number => v !== null)
  );
  const sizeCols = headers
    .map((h, idx) => ({ idx, label: normalizeSizeLabel(h), isSize: isSizeHeader(h) }))
    .filter((c) => c.isSize && !mappedIndexSet.has(c.idx));

  const getCell = (row: string[], field: BulkPoFieldKey): string => {
    const idx = mapping[field];
    if (idx === null || idx === undefined || idx < 0 || idx >= row.length) return '';
    return String(row[idx] ?? '').trim();
  };

  return rows.map((row, rIdx) => {
    const orderNumber = getCell(row, 'orderNumber');
    const buyerNameRaw = getCell(row, 'buyerName');
    const matchedBuyer = buyers.find(
      (b) =>
        b.name.toLowerCase() === buyerNameRaw.toLowerCase() ||
        b.code.toLowerCase() === buyerNameRaw.toLowerCase() ||
        (buyerNameRaw.length >= 3 && b.name.toLowerCase().includes(buyerNameRaw.toLowerCase()))
    );
    const buyerName = matchedBuyer ? matchedBuyer.name : buyerNameRaw;

    const styleNumber = getCell(row, 'styleNumber');
    const styleDescription =
      getCell(row, 'styleDescription') ||
      (styleNumber ? `Garment Style ${styleNumber}` : '');
    const brand =
      getCell(row, 'brand') ||
      matchedBuyer?.brandDivision ||
      buyerName ||
      'Main Line';
    const season = getCell(row, 'season') || 'Spring/Summer 2027';

    // Extract size breakdown if present
    const sizeQuantities: OrderSizeRatio[] = [];
    let sizeSum = 0;
    for (const sc of sizeCols) {
      const q = Math.max(0, Math.round(parseNumberSafe(row[sc.idx])));
      if (q > 0) {
        sizeQuantities.push({ size: sc.label, quantity: q });
        sizeSum += q;
      }
    }

    const explicitQty = Math.max(0, Math.round(parseNumberSafe(getCell(row, 'orderQuantity'))));
    const orderQuantity = explicitQty > 0 ? explicitQty : sizeSum;
    const fobPrice = Math.max(0, Number(parseNumberSafe(getCell(row, 'fobPrice')).toFixed(2)));
    const currency = (getCell(row, 'currency') || 'USD').toUpperCase();

    const rawShip = getCell(row, 'shipDate');
    const shipDate = normalizeDateString(rawShip);
    const rawCut = getCell(row, 'cuttingStartDate');
    const cuttingStartDate =
      normalizeDateString(rawCut) || (shipDate ? subtractDaysIso(shipDate, 45) : '');

    const status = normalizeOrderStatus(getCell(row, 'status'));
    const qualityStandard =
      getCell(row, 'qualityStandard') ||
      matchedBuyer?.aqlStandard ||
      'ISO 2859-1 AQL 2.5';
    const merchandiserName =
      getCell(row, 'merchandiserName') ||
      matchedBuyer?.merchandiserName ||
      defaultMerchandiser ||
      'Authorized Merchandiser';
    const factoryUnit = getCell(row, 'factoryUnit') || 'Unit 01 - Main Sewing';
    const smv = Math.max(0, parseNumberSafe(getCell(row, 'smv'))) || 15;
    const colorName = getCell(row, 'colorName') || 'Assorted / Standard';
    const destination = getCell(row, 'destination') || matchedBuyer?.country || '';

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!orderNumber) errors.push('Missing PO Number');
    if (!buyerName) errors.push('Missing Buyer Name');
    if (!styleNumber) errors.push('Missing Style Number');
    if (!orderQuantity || orderQuantity <= 0) errors.push('Order Qty must be > 0');
    if (!shipDate) errors.push(rawShip ? `Invalid Ship Date ("${rawShip}")` : 'Missing Ship Date');

    if (fobPrice <= 0) warnings.push('FOB Price is $0.00');
    if (buyerName && !matchedBuyer) warnings.push('New buyer profile will be auto-registered');

    const poKey = orderNumber.toLowerCase();
    const isDuplicateInErp = Boolean(poKey && existingPoSet.has(poKey));
    const isDuplicateInBatch = Boolean(poKey && seenBatchPoSet.has(poKey));
    if (poKey) seenBatchPoSet.add(poKey);

    if (isDuplicateInBatch) {
      errors.push('Duplicate PO# inside this file');
    }

    let validationStatus: 'VALID' | 'DUPLICATE' | 'ERROR' = 'VALID';
    if (errors.length > 0) {
      validationStatus = 'ERROR';
    } else if (isDuplicateInErp) {
      validationStatus = 'DUPLICATE';
      warnings.push('PO# already exists in ERP');
    }

    return {
      rowIndex: rIdx + 1,
      orderNumber,
      buyerName,
      styleNumber,
      styleDescription,
      brand,
      season,
      orderQuantity,
      fobPrice,
      currency,
      shipDate,
      cuttingStartDate,
      status,
      qualityStandard,
      merchandiserName,
      factoryUnit,
      smv,
      colorName,
      destination,
      sizeQuantities,
      validationStatus,
      isDuplicateInErp,
      isDuplicateInBatch,
      errors,
      warnings,
      included: validationStatus !== 'ERROR',
    };
  });
}

/**
 * Re-validate a single row after inline user edit in the preview table.
 */
export function revalidateBulkRows(
  rows: ParsedBulkPoRow[],
  existingOrders: BuyerOrder[],
  buyers: BuyerProfile[]
): ParsedBulkPoRow[] {
  const existingPoSet = new Set(
    existingOrders.map((o) => (o.orderNumber || '').trim().toLowerCase())
  );
  const seenBatchPoSet = new Set<string>();

  return rows.map((r) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    const poClean = r.orderNumber.trim();
    const buyerClean = r.buyerName.trim();
    const styleClean = r.styleNumber.trim();
    const shipClean = normalizeDateString(r.shipDate);

    if (!poClean) errors.push('Missing PO Number');
    if (!buyerClean) errors.push('Missing Buyer Name');
    if (!styleClean) errors.push('Missing Style Number');
    if (!r.orderQuantity || r.orderQuantity <= 0) errors.push('Order Qty must be > 0');
    if (!shipClean) errors.push('Invalid or missing Ship Date (YYYY-MM-DD)');

    if (r.fobPrice <= 0) warnings.push('FOB Price is $0.00');
    const matchedBuyer = buyers.find(
      (b) => b.name.toLowerCase() === buyerClean.toLowerCase()
    );
    if (buyerClean && !matchedBuyer) {
      warnings.push('New buyer profile will be auto-registered');
    }

    const poKey = poClean.toLowerCase();
    const isDuplicateInErp = Boolean(poKey && existingPoSet.has(poKey));
    const isDuplicateInBatch = Boolean(poKey && seenBatchPoSet.has(poKey));
    if (poKey) seenBatchPoSet.add(poKey);

    if (isDuplicateInBatch) {
      errors.push('Duplicate PO# inside this batch');
    }

    let validationStatus: 'VALID' | 'DUPLICATE' | 'ERROR' = 'VALID';
    if (errors.length > 0) {
      validationStatus = 'ERROR';
    } else if (isDuplicateInErp) {
      validationStatus = 'DUPLICATE';
      warnings.push('PO# already exists in ERP');
    }

    return {
      ...r,
      orderNumber: poClean,
      buyerName: buyerClean,
      styleNumber: styleClean,
      shipDate: shipClean || r.shipDate,
      cuttingStartDate:
        normalizeDateString(r.cuttingStartDate) ||
        (shipClean ? subtractDaysIso(shipClean, 45) : r.cuttingStartDate),
      validationStatus,
      isDuplicateInErp,
      isDuplicateInBatch,
      errors,
      warnings,
      included: validationStatus === 'ERROR' ? false : r.included,
    };
  });
}

const DEFAULT_STAGES: ProductionStageDetail[] = [
  { stage: 'PLANNED', status: 'COMPLETED', notes: 'Bulk PO imported & confirmed' },
  { stage: 'CUTTING', status: 'PENDING' },
  { stage: 'SEWING', status: 'PENDING' },
  { stage: 'PACKING', status: 'PENDING' },
  { stage: 'READY_AUDIT', status: 'PENDING' },
  { stage: 'FINAL_AUDIT_PASS', status: 'PENDING' },
  { stage: 'SHIPPED', status: 'PENDING' },
];

/**
 * Convert a validated ParsedBulkPoRow into a full ERP BuyerOrder with 9-stage WIP & size breakdown.
 */
export function convertBulkRowToBuyerOrder(
  row: ParsedBulkPoRow,
  buyers: BuyerProfile[],
  createdByName: string,
  indexOffset: number
): BuyerOrder {
  const matchedBuyer = buyers.find(
    (b) => b.name.toLowerCase() === row.buyerName.trim().toLowerCase()
  );

  const nowIso = new Date().toISOString();
  const id = `ord-bulk-${Date.now()}-${indexOffset}-${Math.random().toString(36).slice(2, 6)}`;

  const colorSizeBreakdown: OrderColorSizeBreakdown[] =
    row.sizeQuantities.length > 0
      ? [
          {
            id: `csb-${id}`,
            colorName: row.colorName || 'Standard',
            sizeBreakdown: row.sizeQuantities,
            totalQuantity: row.sizeQuantities.reduce((s, item) => s + item.quantity, 0),
            unitFobPrice: row.fobPrice || undefined,
          },
        ]
      : generateDefaultBreakdown(row.orderQuantity, row.colorName || '');

  const sectionTargets = getDefaultSectionTargets();
  const hourlyTarget = sectionTargets.sewing?.hourlyTarget || 150;
  const dailyTarget = hourlyTarget * 8;

  const baseOrder: BuyerOrder = {
    id,
    orderNumber: row.orderNumber.trim(),
    buyerName: row.buyerName.trim(),
    brand: row.brand || matchedBuyer?.brandDivision || row.buyerName.trim(),
    styleNumber: row.styleNumber.trim(),
    styleDescription: row.styleDescription || `Style ${row.styleNumber.trim()}`,
    season: row.season || 'Spring/Summer 2027',
    orderQuantity: row.orderQuantity,
    fobPrice: row.fobPrice,
    currency: row.currency || 'USD',
    shipDate: row.shipDate,
    cuttingStartDate: row.cuttingStartDate || subtractDaysIso(row.shipDate, 45),
    status: row.status || 'PLANNED',
    qualityStandard: row.qualityStandard || matchedBuyer?.aqlStandard || 'ISO 2859-1 AQL 2.5',
    merchandiserName: row.merchandiserName || matchedBuyer?.merchandiserName || createdByName,
    merchandiserEmail: matchedBuyer?.merchandiserEmail || '',
    merchandiserPhone: matchedBuyer?.merchandiserPhone || '',
    factoryUnit: row.factoryUnit || 'Unit 01 - Main Sewing',
    smv: row.smv || 15,
    hourlyTarget,
    dailyTarget,
    productionTarget: dailyTarget,
    sectionTargets,
    colorSizeBreakdown,
    logistics: {
      shipmentMode: 'OCEAN_FCL',
      forwarder: 'Standard Sea/Air Freight',
      portOfLoading: 'Chattogram Port, BD',
      portOfDischarge: row.destination || matchedBuyer?.country || 'Destination Port',
      bookingNumber: 'TBD',
      blAwbNumber: 'TBD',
      vesselFlightName: 'TBD',
      etdDate: row.shipDate,
      etaDate: row.shipDate,
      customsStatus: 'PENDING_DOCS',
      shippingTerms: 'FOB',
    },
    bomItems: [],
    createdBy: createdByName,
    createdAt: nowIso,
    lastUpdatedBy: createdByName,
    lastUpdatedAt: nowIso,
  };

  const initialStages = DEFAULT_STAGES.map((s) => ({ ...s }));
  const wipRecord = computeWIPRecordForPO(
    baseOrder.orderNumber,
    row.orderQuantity,
    null,
    initialStages,
    baseOrder.status,
    baseOrder.styleNumber
  );
  const stages = syncWIPToStages(wipRecord, initialStages, row.orderQuantity);
  const metrics = calculateWIPPipelineMetrics(wipRecord, row.orderQuantity);

  return {
    ...baseOrder,
    wipRecord: {
      ...wipRecord,
      sectionTargets,
    },
    productionTracking: {
      currentStage: baseOrder.status,
      overallProgressPercent: metrics.overallProgressPercent,
      stages,
    },
  };
}

/**
 * Download an official multi-sheet Excel (.xlsx) Bulk PO Upload template.
 */
export function downloadBulkPoExcelTemplate(buyers: BuyerProfile[] = []): void {
  const sampleBuyer1 = buyers[0]?.name || 'Inditex / Zara';
  const sampleBuyer2 = buyers[1]?.name || 'H&M Group';

  const templateRows = [
    [
      'PO Number',
      'Buyer Name',
      'Style Number',
      'Style Description',
      'Brand',
      'Season',
      'Order Qty',
      'FOB Price',
      'Currency',
      'Ship Date',
      'Cutting Start Date',
      'Color',
      'S',
      'M',
      'L',
      'XL',
      'Status',
      'Merchandiser',
      'Destination',
      'SMV',
    ],
    [
      'PO-BULK-2027-001',
      sampleBuyer1,
      'STY-ZR-TEE-101',
      'Mens 180 GSM Organic Cotton Crewneck Tee',
      'Zara Man',
      'Spring/Summer 2027',
      10000,
      4.85,
      'USD',
      '2027-07-15',
      '2027-05-25',
      'Navy Blue',
      2000,
      3500,
      3000,
      1500,
      'PLANNED',
      'Nadia Islam',
      'Barcelona, Spain',
      11.5,
    ],
    [
      'PO-BULK-2027-002',
      sampleBuyer2,
      'STY-HM-POLO-204',
      'Womens Pique Knit Polo Shirt 210 GSM',
      'H&M Basics',
      'Spring/Summer 2027',
      15000,
      6.2,
      'USD',
      '2027-08-01',
      '2027-06-10',
      'Optic White',
      3000,
      5000,
      4500,
      2500,
      'PLANNED',
      'Farhan Ahmed',
      'Hamburg, Germany',
      16.2,
    ],
  ];

  const instructionsRows = [
    ['Garments QMS ERP — Bulk PO Import Template Guide'],
    [''],
    ['Required Columns', 'PO Number, Buyer Name, Style Number, Order Qty (or Size columns S/M/L/XL), Ship Date'],
    ['Date Format', 'YYYY-MM-DD (e.g. 2027-07-15) or standard Excel dates (DD/MM/YYYY also supported)'],
    ['Valid Statuses', 'PLANNED, CUTTING, SEWING, PACKING, READY_AUDIT, FINAL_AUDIT_PASS, SHIPPED'],
    ['Size Columns (Optional)', 'Add any columns named XS, S, M, L, XL, 2XL, 3XL — auto-builds Size Breakdown & sums Order Qty if blank'],
    [''],
    ['Registered Buyers in Your ERP:'],
    ...(buyers.length > 0
      ? buyers.map((b) => [b.name, b.brandDivision, b.aqlStandard, b.merchandiserName || ''])
      : [['Inditex / Zara', 'Zara Man & Woman', 'ISO 2859-1 AQL 2.5', '']]),
  ];

  const wb = XLSX.utils.book_new();
  const wsMain = XLSX.utils.aoa_to_sheet(templateRows);
  wsMain['!cols'] = [
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 36 },
    { wch: 16 },
    { wch: 20 },
    { wch: 12 },
    { wch: 11 },
    { wch: 10 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 14 },
    { wch: 18 },
    { wch: 20 },
    { wch: 8 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMain, 'PO_Bulk_Upload');

  const wsGuide = XLSX.utils.aoa_to_sheet(instructionsRows);
  wsGuide['!cols'] = [{ wch: 28 }, { wch: 68 }, { wch: 24 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Guide_and_Buyers');

  XLSX.writeFile(wb, `ERP_Bulk_PO_Template_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * Download lightweight UTF-8 BOM CSV template.
 */
export function downloadBulkPoCsvTemplate(buyers: BuyerProfile[] = []): void {
  const sampleBuyer = buyers[0]?.name || 'Inditex / Zara';
  const csv = [
    'PO Number,Buyer Name,Style Number,Style Description,Brand,Season,Order Qty,FOB Price,Currency,Ship Date,Cutting Start Date,Color,S,M,L,XL,Status,Merchandiser,Destination,SMV',
    `PO-BULK-2027-001,"${sampleBuyer}",STY-ZR-TEE-101,"Mens 180 GSM Organic Cotton Crewneck Tee","Zara Man","Spring/Summer 2027",10000,4.85,USD,2027-07-15,2027-05-25,"Navy Blue",2000,3500,3000,1500,PLANNED,"Nadia Islam","Barcelona, Spain",11.5`,
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ERP_Bulk_PO_Template_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
