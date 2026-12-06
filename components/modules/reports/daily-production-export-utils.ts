import { guardLargePdfExport, guardLargeExcelExport } from '@/lib/utils/large-export-guard';
import { DailyProductionReportRecord } from './daily-production-report-types';
import {
  loadPdfHeaderSettings,
  getModuleExportConfig,
  renderPdfHeaderHtml,
  renderPdfFooterSignaturesHtml,
  PdfSignatureMode,
} from '@/lib/pdf/pdf-header-store';

export interface DailyProductionExportOptions {
  signatureMode?: PdfSignatureMode;
  scopeLabel?: string;
}

/**
 * Download CSV representation of the Daily Production Report
 */
export function exportDailyProductionCsv(
  records: DailyProductionReportRecord[],
  filenamePrefix = 'daily-production-report'
): void {
  const headers = [
    'Date',
    'Unit',
    'Section',
    'Line',
    'Buyer',
    'Style',
    'Total Manpower',
    'Working Hour',
    'Target',
    'Production',
    'Short/Excess',
    'Achieve%',
    '1st Hour',
    '2nd Hour',
    '3rd Hour',
    '4th Hour',
    '5th Hour',
    '6th Hour',
    '7th Hour',
    '8th Hour',
    '9th Hour',
    '10th Hour',
    '11th Hour',
    '12th Hour',
    '13th Hour',
    '14th Hour',
    '15th Hour',
    'Quality Status',
    'QC Inspector',
    'Supervisor',
  ];

  const escapeCsv = (val: any): string => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = records.map((r) => [
    escapeCsv(r.date),
    escapeCsv(r.unit),
    escapeCsv(r.section),
    escapeCsv(r.line),
    escapeCsv(r.buyer),
    escapeCsv(r.style),
    escapeCsv(r.totalManpower),
    escapeCsv(r.workingHour),
    escapeCsv(r.target),
    escapeCsv(r.production),
    escapeCsv(r.shortExcess),
    escapeCsv(`${r.achievePercent}%`),
    escapeCsv(r.hour1),
    escapeCsv(r.hour2),
    escapeCsv(r.hour3),
    escapeCsv(r.hour4),
    escapeCsv(r.hour5),
    escapeCsv(r.hour6),
    escapeCsv(r.hour7),
    escapeCsv(r.hour8),
    escapeCsv(r.hour9),
    escapeCsv(r.hour10),
    escapeCsv(r.hour11),
    escapeCsv(r.hour12),
    escapeCsv(r.hour13),
    escapeCsv(r.hour14),
    escapeCsv(r.hour15),
    escapeCsv(r.qualityStatus || 'PASSED'),
    escapeCsv(r.qualityInspector || '-'),
    escapeCsv(r.supervisorName || '-'),
  ]);

  // Grand Totals row
  const totManpower = records.reduce((s, r) => s + (r.totalManpower || 0), 0);
  const totTarget = records.reduce((s, r) => s + (r.target || 0), 0);
  const totProduction = records.reduce((s, r) => s + (r.production || 0), 0);
  const totVariance = totProduction - totTarget;
  const avgAchieve = totTarget > 0 ? ((totProduction / totTarget) * 100).toFixed(1) : '0.0';

  const totH1 = records.reduce((s, r) => s + (r.hour1 || 0), 0);
  const totH2 = records.reduce((s, r) => s + (r.hour2 || 0), 0);
  const totH3 = records.reduce((s, r) => s + (r.hour3 || 0), 0);
  const totH4 = records.reduce((s, r) => s + (r.hour4 || 0), 0);
  const totH5 = records.reduce((s, r) => s + (r.hour5 || 0), 0);
  const totH6 = records.reduce((s, r) => s + (r.hour6 || 0), 0);
  const totH7 = records.reduce((s, r) => s + (r.hour7 || 0), 0);
  const totH8 = records.reduce((s, r) => s + (r.hour8 || 0), 0);
  const totH9 = records.reduce((s, r) => s + (r.hour9 || 0), 0);
  const totH10 = records.reduce((s, r) => s + (r.hour10 || 0), 0);
  const totH11 = records.reduce((s, r) => s + (r.hour11 || 0), 0);
  const totH12 = records.reduce((s, r) => s + (r.hour12 || 0), 0);
  const totH13 = records.reduce((s, r) => s + (r.hour13 || 0), 0);
  const totH14 = records.reduce((s, r) => s + (r.hour14 || 0), 0);
  const totH15 = records.reduce((s, r) => s + (r.hour15 || 0), 0);

  const totalRow = [
    escapeCsv('TOTAL'),
    escapeCsv('-'),
    escapeCsv('-'),
    escapeCsv(`${records.length} Lines`),
    escapeCsv('-'),
    escapeCsv('-'),
    escapeCsv(totManpower),
    escapeCsv('-'),
    escapeCsv(totTarget),
    escapeCsv(totProduction),
    escapeCsv(totVariance >= 0 ? `+${totVariance}` : totVariance),
    escapeCsv(`${avgAchieve}%`),
    escapeCsv(totH1),
    escapeCsv(totH2),
    escapeCsv(totH3),
    escapeCsv(totH4),
    escapeCsv(totH5),
    escapeCsv(totH6),
    escapeCsv(totH7),
    escapeCsv(totH8),
    escapeCsv(totH9),
    escapeCsv(totH10),
    escapeCsv(totH11),
    escapeCsv(totH12),
    escapeCsv(totH13),
    escapeCsv(totH14),
    escapeCsv(totH15),
    escapeCsv('-'),
    escapeCsv('-'),
    escapeCsv('-'),
  ];

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(',')), totalRow.join(',')].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Download rich formatted Excel workbook (.xls)
 */
export function exportDailyProductionExcel(
  records: DailyProductionReportRecord[],
  filenamePrefix = 'daily-production-report'
): void {
  if (guardLargeExcelExport(records, 'Reports', 'reports')) return;
  const dateStr = new Date().toISOString().split('T')[0];
  const totManpower = records.reduce((s, r) => s + (r.totalManpower || 0), 0);
  const totTarget = records.reduce((s, r) => s + (r.target || 0), 0);
  const totProduction = records.reduce((s, r) => s + (r.production || 0), 0);
  const totVariance = totProduction - totTarget;
  const avgAchieve = totTarget > 0 ? ((totProduction / totTarget) * 100).toFixed(1) : '0.0';

  const totH1 = records.reduce((s, r) => s + (r.hour1 || 0), 0);
  const totH2 = records.reduce((s, r) => s + (r.hour2 || 0), 0);
  const totH3 = records.reduce((s, r) => s + (r.hour3 || 0), 0);
  const totH4 = records.reduce((s, r) => s + (r.hour4 || 0), 0);
  const totH5 = records.reduce((s, r) => s + (r.hour5 || 0), 0);
  const totH6 = records.reduce((s, r) => s + (r.hour6 || 0), 0);
  const totH7 = records.reduce((s, r) => s + (r.hour7 || 0), 0);
  const totH8 = records.reduce((s, r) => s + (r.hour8 || 0), 0);
  const totH9 = records.reduce((s, r) => s + (r.hour9 || 0), 0);
  const totH10 = records.reduce((s, r) => s + (r.hour10 || 0), 0);
  const totH11 = records.reduce((s, r) => s + (r.hour11 || 0), 0);
  const totH12 = records.reduce((s, r) => s + (r.hour12 || 0), 0);
  const totH13 = records.reduce((s, r) => s + (r.hour13 || 0), 0);
  const totH14 = records.reduce((s, r) => s + (r.hour14 || 0), 0);
  const totH15 = records.reduce((s, r) => s + (r.hour15 || 0), 0);

  const tableRowsHtml = records
    .map((r, idx) => {
      const isShort = r.shortExcess < 0;
      const shortExcessColor = isShort ? '#dc2626' : '#16a34a';
      const achieveColor = r.achievePercent >= 100 ? '#15803d' : r.achievePercent >= 90 ? '#2563eb' : '#b45309';

      return `
        <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="text-align: center; font-weight: bold; padding: 6px 8px; border: 1px solid #cbd5e1;">${idx + 1}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">${r.unit}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">${r.section}</td>
          <td style="padding: 6px 8px; font-weight: bold; border: 1px solid #cbd5e1; color: #1e293b;">${r.line}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">${r.buyer}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">${r.style}</td>
          <td style="text-align: right; padding: 6px 8px; border: 1px solid #cbd5e1;">${r.totalManpower}</td>
          <td style="text-align: center; padding: 6px 8px; border: 1px solid #cbd5e1;">${r.workingHour}h</td>
          <td style="text-align: right; font-weight: bold; padding: 6px 8px; border: 1px solid #cbd5e1; color: #0f172a;">${r.target.toLocaleString()}</td>
          <td style="text-align: right; font-weight: bold; padding: 6px 8px; border: 1px solid #cbd5e1; color: #0284c7;">${r.production.toLocaleString()}</td>
          <td style="text-align: right; font-weight: bold; padding: 6px 8px; border: 1px solid #cbd5e1; color: ${shortExcessColor};">
            ${r.shortExcess >= 0 ? `+${r.shortExcess.toLocaleString()}` : r.shortExcess.toLocaleString()}
          </td>
          <td style="text-align: right; font-weight: bold; padding: 6px 8px; border: 1px solid #cbd5e1; color: ${achieveColor};">
            ${r.achievePercent}%
          </td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1;">${r.hour1 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1;">${r.hour2 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1;">${r.hour3 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1;">${r.hour4 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1;">${r.hour5 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1;">${r.hour6 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1;">${r.hour7 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1;">${r.hour8 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1; color: #64748b;">${r.hour9 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1; color: #64748b;">${r.hour10 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1; color: #64748b;">${r.hour11 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1; color: #64748b;">${r.hour12 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1; color: #64748b;">${r.hour13 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1; color: #64748b;">${r.hour14 || 0}</td>
          <td style="text-align: right; padding: 6px 6px; border: 1px solid #cbd5e1; color: #64748b;">${r.hour15 || 0}</td>
        </tr>
      `;
    })
    .join('');

  const excelHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
        <style>
          body { font-family: 'Segoe UI', Calibri, Arial, sans-serif; font-size: 11px; }
          .header-box { background: #0f172a; color: #ffffff; padding: 14px; margin-bottom: 12px; }
          .title { font-size: 18px; font-weight: bold; color: #ffffff; }
          .subtitle { font-size: 12px; color: #94a3b8; }
          table { border-collapse: collapse; width: 100%; margin-top: 10px; }
          th { background-color: #1e293b; color: #ffffff; font-weight: bold; text-align: center; padding: 8px 6px; border: 1px solid #475569; }
          .sub-th { background-color: #334155; color: #f8fafc; font-size: 10px; }
          .total-row td { background-color: #e2e8f0; font-weight: bold; border-top: 2px solid #0f172a; border-bottom: 2px solid #0f172a; padding: 8px 6px; }
        </style>
      </head>
      <body>
        <div class="header-box">
          <div class="title">PROJECT ULTRA ERP - DAILY PRODUCTION REPORT</div>
          <div class="subtitle">Live Hourly Floor Production & Quality Audit Sync &bull; Exported Date: ${dateStr}</div>
        </div>

        <table border="1">
          <thead>
            <tr>
              <th>#</th>
              <th>Unit</th>
              <th>Section</th>
              <th>Line</th>
              <th>Buyer</th>
              <th>Style</th>
              <th>Total Manpower</th>
              <th>Working Hour</th>
              <th>Target</th>
              <th>Production</th>
              <th>Short / Excess</th>
              <th>Achieve%</th>
              <th>1st Hour</th>
              <th>2nd Hour</th>
              <th>3rd Hour</th>
              <th>4th Hour</th>
              <th>5th Hour</th>
              <th>6th Hour</th>
              <th>7th Hour</th>
              <th>8th Hour</th>
              <th>9th Hour</th>
              <th>10th Hour</th>
              <th>11th Hour</th>
              <th>12th Hour</th>
              <th>13th Hour</th>
              <th>14th Hour</th>
              <th>15th Hour</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
            <tr class="total-row">
              <td colspan="6" style="text-align: center;">GRAND TOTAL (${records.length} LINES)</td>
              <td style="text-align: right;">${totManpower}</td>
              <td style="text-align: center;">-</td>
              <td style="text-align: right; color: #0f172a;">${totTarget.toLocaleString()}</td>
              <td style="text-align: right; color: #0284c7;">${totProduction.toLocaleString()}</td>
              <td style="text-align: right; color: ${totVariance >= 0 ? '#16a34a' : '#dc2626'};">
                ${totVariance >= 0 ? `+${totVariance.toLocaleString()}` : totVariance.toLocaleString()}
              </td>
              <td style="text-align: right;">${avgAchieve}%</td>
              <td style="text-align: right;">${totH1}</td>
              <td style="text-align: right;">${totH2}</td>
              <td style="text-align: right;">${totH3}</td>
              <td style="text-align: right;">${totH4}</td>
              <td style="text-align: right;">${totH5}</td>
              <td style="text-align: right;">${totH6}</td>
              <td style="text-align: right;">${totH7}</td>
              <td style="text-align: right;">${totH8}</td>
              <td style="text-align: right;">${totH9}</td>
              <td style="text-align: right;">${totH10}</td>
              <td style="text-align: right;">${totH11}</td>
              <td style="text-align: right;">${totH12}</td>
              <td style="text-align: right;">${totH13}</td>
              <td style="text-align: right;">${totH14}</td>
              <td style="text-align: right;">${totH15}</td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  `;

  const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${dateStr}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Open high-resolution printable PDF report synchronized with Settings -> PDF Export Settings
 */
export function printDailyProductionReportPdf(
  records: DailyProductionReportRecord[],
  options?: DailyProductionExportOptions
): void {
  records = guardLargePdfExport(records, 'Reports', 'reports');
  try {
    const pdfSettings = loadPdfHeaderSettings();
    const config = getModuleExportConfig(pdfSettings, 'report_analysis', 'register');
    const dateStr = new Date().toISOString().split('T')[0];

    const totManpower = records.reduce((s, r) => s + (r.totalManpower || 0), 0);
    const totTarget = records.reduce((s, r) => s + (r.target || 0), 0);
    const totProduction = records.reduce((s, r) => s + (r.production || 0), 0);
    const totVariance = totProduction - totTarget;
    const avgAchieve = totTarget > 0 ? ((totProduction / totTarget) * 100).toFixed(1) : '0.0';

    const totH1 = records.reduce((s, r) => s + (r.hour1 || 0), 0);
    const totH2 = records.reduce((s, r) => s + (r.hour2 || 0), 0);
    const totH3 = records.reduce((s, r) => s + (r.hour3 || 0), 0);
    const totH4 = records.reduce((s, r) => s + (r.hour4 || 0), 0);
    const totH5 = records.reduce((s, r) => s + (r.hour5 || 0), 0);
    const totH6 = records.reduce((s, r) => s + (r.hour6 || 0), 0);
    const totH7 = records.reduce((s, r) => s + (r.hour7 || 0), 0);
    const totH8 = records.reduce((s, r) => s + (r.hour8 || 0), 0);
    const totH9 = records.reduce((s, r) => s + (r.hour9 || 0), 0);
    const totH10 = records.reduce((s, r) => s + (r.hour10 || 0), 0);
    const totH11 = records.reduce((s, r) => s + (r.hour11 || 0), 0);
    const totH12 = records.reduce((s, r) => s + (r.hour12 || 0), 0);
    const totH13 = records.reduce((s, r) => s + (r.hour13 || 0), 0);
    const totH14 = records.reduce((s, r) => s + (r.hour14 || 0), 0);
    const totH15 = records.reduce((s, r) => s + (r.hour15 || 0), 0);

    const tableRowsHtml = records
      .map(
        (r, idx) => `
        <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}; font-size: 8px;">
          <td style="text-align: center; font-weight: bold; border: 1px solid #cbd5e1; padding: 4px;">${idx + 1}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px;">${r.unit}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px;">${r.section}</td>
          <td style="font-weight: bold; border: 1px solid #cbd5e1; padding: 4px;">${r.line}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px;">${r.buyer}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px;">${r.style}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 4px;">${r.totalManpower}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1; padding: 4px;">${r.workingHour}h</td>
          <td style="text-align: right; font-weight: bold; border: 1px solid #cbd5e1; padding: 4px;">${r.target.toLocaleString()}</td>
          <td style="text-align: right; font-weight: bold; border: 1px solid #cbd5e1; padding: 4px; color: #0284c7;">${r.production.toLocaleString()}</td>
          <td style="text-align: right; font-weight: bold; border: 1px solid #cbd5e1; padding: 4px; color: ${r.shortExcess >= 0 ? '#16a34a' : '#dc2626'
          };">
            ${r.shortExcess >= 0 ? `+${r.shortExcess}` : r.shortExcess}
          </td>
          <td style="text-align: right; font-weight: bold; border: 1px solid #cbd5e1; padding: 4px;">${r.achievePercent}%</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px;">${r.hour1}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px;">${r.hour2}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px;">${r.hour3}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px;">${r.hour4}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px;">${r.hour5}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px;">${r.hour6}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px;">${r.hour7}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px;">${r.hour8}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px; color: #64748b;">${r.hour9}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px; color: #64748b;">${r.hour10}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px; color: #64748b;">${r.hour11}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px; color: #64748b;">${r.hour12}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px; color: #64748b;">${r.hour13}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px; color: #64748b;">${r.hour14}</td>
          <td style="text-align: right; border: 1px solid #cbd5e1; padding: 3px; color: #64748b;">${r.hour15}</td>
        </tr>
      `
      )
      .join('');

    // Generate dynamic Header and Signatures from PDF Header Settings
    const headerHtml = renderPdfHeaderHtml(
      pdfSettings,
      config.title,
      config.fullDocCode,
      dateStr,
      config.department
    );

    const signaturesHtml = renderPdfFooterSignaturesHtml(pdfSettings, {
      moduleKey: 'report_analysis',
      signatureMode: options?.signatureMode,
      dateStr,
    });

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${config.title} - ${dateStr}</title>
          <style>
            @page { size: landscape; margin: 8mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; color: #0f172a; font-size: 8px; }
            .kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-bottom: 8px; }
            .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 6px 8px; }
            .kpi-label { font-size: 7px; font-weight: bold; text-transform: uppercase; color: #64748b; }
            .kpi-val { font-size: 12px; font-weight: bold; color: #0f172a; margin-top: 2px; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
            th { background: #1e293b; color: #ffffff; padding: 5px 3px; font-size: 7.5px; border: 1px solid #334155; text-align: center; font-weight: 700; }
            .total-row td { background: #e2e8f0; font-weight: bold; padding: 5px 3px; border-top: 2px solid #0f172a; font-size: 8px; }
            .footer-note { margin-top: 18px; padding-top: 6px; border-top: 1px solid #cbd5e1; font-size: 7px; color: #64748b; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          ${headerHtml}

          <div class="kpi-row">
            <div class="kpi-card">
              <div class="kpi-label">Total Target</div>
              <div class="kpi-val">${totTarget.toLocaleString()} pcs</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Total Production</div>
              <div class="kpi-val" style="color: #0284c7;">${totProduction.toLocaleString()} pcs</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Short / Excess Variance</div>
              <div class="kpi-val" style="color: ${totVariance >= 0 ? '#16a34a' : '#dc2626'};">
                ${totVariance >= 0 ? `+${totVariance.toLocaleString()}` : totVariance.toLocaleString()} pcs
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Shift Achieve%</div>
              <div class="kpi-val">${avgAchieve}%</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Active Manpower</div>
              <div class="kpi-val">${totManpower.toLocaleString()} Operators</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Floor Lines Synced</div>
              <div class="kpi-val">${records.length} Lines</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Unit</th>
                <th>Section</th>
                <th>Line</th>
                <th>Buyer</th>
                <th>Style</th>
                <th>Total Manpower</th>
                <th>Working Hour</th>
                <th>Target</th>
                <th>Production</th>
                <th>Short / Excess</th>
                <th>Achieve%</th>
                <th>1st Hour</th>
                <th>2nd Hour</th>
                <th>3rd Hour</th>
                <th>4th Hour</th>
                <th>5th Hour</th>
                <th>6th Hour</th>
                <th>7th Hour</th>
                <th>8th Hour</th>
                <th>9th Hour</th>
                <th>10th Hour</th>
                <th>11th Hour</th>
                <th>12th Hour</th>
                <th>13th Hour</th>
                <th>14th Hour</th>
                <th>15th Hour</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
              <tr class="total-row">
                <td colspan="6" style="text-align: center;">GRAND TOTAL (${records.length} LINES)</td>
                <td style="text-align: right;">${totManpower}</td>
                <td style="text-align: center;">-</td>
                <td style="text-align: right;">${totTarget.toLocaleString()}</td>
                <td style="text-align: right; color: #0284c7;">${totProduction.toLocaleString()}</td>
                <td style="text-align: right; color: ${totVariance >= 0 ? '#16a34a' : '#dc2626'};">
                  ${totVariance >= 0 ? `+${totVariance.toLocaleString()}` : totVariance.toLocaleString()}
                </td>
                <td style="text-align: right;">${avgAchieve}%</td>
                <td style="text-align: right;">${totH1}</td>
                <td style="text-align: right;">${totH2}</td>
                <td style="text-align: right;">${totH3}</td>
                <td style="text-align: right;">${totH4}</td>
                <td style="text-align: right;">${totH5}</td>
                <td style="text-align: right;">${totH6}</td>
                <td style="text-align: right;">${totH7}</td>
                <td style="text-align: right;">${totH8}</td>
                <td style="text-align: right;">${totH9}</td>
                <td style="text-align: right;">${totH10}</td>
                <td style="text-align: right;">${totH11}</td>
                <td style="text-align: right;">${totH12}</td>
                <td style="text-align: right;">${totH13}</td>
                <td style="text-align: right;">${totH14}</td>
                <td style="text-align: right;">${totH15}</td>
              </tr>
            </tbody>
          </table>

          ${signaturesHtml}

          <div class="footer-note">
            <span>Project ULTRA ERP &bull; Daily Production &amp; Floor Quality System</span>
            <span>Doc Code: ${config.fullDocCode} &bull; Generated on ${dateStr}</span>
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.onload = () => {
        printWindow.focus();
        printWindow.print();
      };
    }
  } catch (err) {
    console.error('Failed to print Daily Production Report PDF:', err);
  }
}
