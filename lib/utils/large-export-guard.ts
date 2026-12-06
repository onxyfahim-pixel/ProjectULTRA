function dispatchToast(
  message: string,
  type: 'info' | 'success' | 'warning' | 'error' = 'info',
  title?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent('erp-global-toast', {
        detail: { message, type, title, durationMs: 6000 },
      })
    );
  } catch {
    // ignore outside browser
  }
}

/**
 * Maximum records rendered into a single browser HTML Print/PDF window.
 * Above this threshold Chrome Print Preview can freeze or run out of memory
 * trying to paginate 400+ pages of DOM nodes on the main thread.
 */
export const MAX_SAFE_PDF_ROWS = 500;

/**
 * Maximum records rendered into a styled HTML-table `.xls` workbook.
 * Above this threshold HTML-wrapped `.xls` files exceed 15-35 MB and slow down
 * Microsoft Excel; we automatically switch to instant UTF-8 BOM CSV (supports 1,048,576 rows).
 */
export const MAX_SAFE_HTML_EXCEL_ROWS = 2000;

const SKIP_KEYS = new Set([
  'avatarUrl',
  'fileData',
  'imageUrl',
  'photoUrl',
  'signature',
  'inspectorSignature',
  'representativeSignature',
  'poSheetPhotos',
  'sampleCartonPhotos',
  'compliancePhotos',
  'measurementSheetPhotos',
  'photos',
  'images',
  'attachments',
  'evidencePhotos',
]);

function formatHeaderLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function serializeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  let str = '';
  if (typeof val === 'string') {
    // Never dump raw inline base64 images/PDFs into CSV cells
    if (val.startsWith('data:') && val.length > 200) {
      str = '[Embedded File]';
    } else {
      str = val;
    }
  } else if (typeof val === 'number' || typeof val === 'boolean') {
    str = String(val);
  } else if (Array.isArray(val)) {
    if (val.length === 0) {
      str = '';
    } else if (typeof val[0] === 'string' || typeof val[0] === 'number') {
      str = val.join('; ');
    } else {
      str = `${val.length} item(s)`;
    }
  } else if (typeof val === 'object') {
    const obj = val as Record<string, any>;
    str = obj.name || obj.title || obj.label || obj.poNumber || obj.code || obj.id || '';
  }

  const cleaned = str.replace(/\r?\n/g, ' ').trim();
  if (cleaned.includes(',') || cleaned.includes('"') || cleaned.includes('\n')) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

/**
 * Pure RFC-4180 CSV builder with UTF-8 BOM (opens cleanly in Microsoft Excel with English & Bengali text).
 * Handles 10,000 - 100,000+ rows in milliseconds with minimal memory overhead.
 */
export function buildFastCsvContent(
  records: Record<string, any>[],
  customColumns?: Array<{ header: string; getValue: (row: any) => unknown }>
): string {
  if (!Array.isArray(records) || records.length === 0) {
    return '\uFEFF';
  }

  const columns: Array<{ header: string; getValue: (row: any) => unknown }> =
    customColumns && customColumns.length > 0
      ? customColumns
      : (() => {
          // Sample up to first 25 records to discover all clean scalar fields
          const keySet = new Set<string>();
          const sampleLimit = Math.min(records.length, 25);
          for (let i = 0; i < sampleLimit; i++) {
            const row = records[i];
            if (!row || typeof row !== 'object') continue;
            for (const key of Object.keys(row)) {
              if (SKIP_KEYS.has(key) || key.startsWith('_')) continue;
              const v = row[key];
              if (typeof v === 'string' && v.startsWith('data:') && v.length > 200) continue;
              keySet.add(key);
            }
          }
          return Array.from(keySet).map((key) => ({
            header: formatHeaderLabel(key),
            getValue: (row: any) => row?.[key],
          }));
        })();

  const lines: string[] = new Array(records.length + 1);
  lines[0] = columns.map((c) => serializeCsvCell(c.header)).join(',');

  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    const cells = new Array(columns.length);
    for (let j = 0; j < columns.length; j++) {
      cells[j] = serializeCsvCell(columns[j].getValue(row));
    }
    lines[i + 1] = cells.join(',');
  }

  return '\uFEFF' + lines.join('\r\n');
}

/**
 * Instantly downloads any dataset (10,000 - 100,000+ records) as an Excel-compatible UTF-8 BOM CSV file.
 */
export function exportRecordsToFastCsv(
  records: Record<string, any>[],
  filePrefix: string = 'ERP_Export',
  customColumns?: Array<{ header: string; getValue: (row: any) => unknown }>
): void {
  if (typeof window === 'undefined' || !Array.isArray(records) || records.length === 0) return;

  const csvContent = buildFastCsvContent(records, customColumns);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safePrefix = filePrefix.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const dateStamp = new Date().toISOString().split('T')[0];

  const link = document.createElement('a');
  link.href = url;
  link.download = `${safePrefix}_${records.length}_rows_${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Guardrail for all multi-record Global PDF Print exports.
 * - <= 500 rows: returns full array untouched for normal PDF export.
 * - > 500 rows (e.g. 10,000+): automatically downloads ALL records as an instant Fast CSV
 *   so zero data is lost, warns the user, and returns the first 500 rows for safe PDF rendering.
 */
export function guardLargePdfExport<T extends Record<string, any>>(
  records: T[],
  moduleLabel: string,
  filePrefix?: string
): T[] {
  if (!Array.isArray(records) || records.length <= MAX_SAFE_PDF_ROWS) {
    return records;
  }

  const cleanPrefix = filePrefix || moduleLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  exportRecordsToFastCsv(records, `${cleanPrefix}_Full_Export`);

  dispatchToast(
    `${records.length.toLocaleString()} ${moduleLabel} records detected. Downloaded ALL ${records.length.toLocaleString()} rows as Fast CSV (.csv) and rendering the latest ${MAX_SAFE_PDF_ROWS} rows in PDF to prevent browser freeze.`,
    'warning',
    'Large Dataset Export Guard'
  );

  return records.slice(0, MAX_SAFE_PDF_ROWS);
}

/**
 * Guardrail for all multi-record Global Excel (.xls HTML workbook) exports.
 * - <= 2,000 rows: returns false (caller proceeds with styled .xls export).
 * - > 2,000 rows (e.g. 10,000+): downloads ALL records as an instant UTF-8 BOM CSV
 *   (opens natively in Microsoft Excel with zero warnings) and returns true so caller exits early.
 */
export function guardLargeExcelExport<T extends Record<string, any>>(
  records: T[],
  moduleLabel: string,
  filePrefix?: string
): boolean {
  if (!Array.isArray(records) || records.length <= MAX_SAFE_HTML_EXCEL_ROWS) {
    return false;
  }

  const cleanPrefix = filePrefix || moduleLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  exportRecordsToFastCsv(records, `${cleanPrefix}_Excel_Fast`);

  dispatchToast(
    `Exported all ${records.length.toLocaleString()} ${moduleLabel} records as Fast Excel CSV (.csv) for instant opening without lag.`,
    'success',
    'Fast Large-Dataset Export'
  );

  return true;
}
