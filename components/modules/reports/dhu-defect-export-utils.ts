import { guardLargePdfExport, guardLargeExcelExport } from '@/lib/utils/large-export-guard';
import { DhuDefectReportRecord } from './dhu-defect-report-types';
import {
  REPORT_HOUR_KEYS,
  escapeCsvCell,
  triggerReportFileDownload,
} from './production-report-shared';
import {
  loadPdfHeaderSettings,
  getModuleExportConfig,
  renderPdfHeaderHtml,
  renderPdfFooterSignaturesHtml,
  PdfSignatureMode,
} from '@/lib/pdf/pdf-header-store';

export interface DhuDefectExportOptions {
  signatureMode?: PdfSignatureMode;
}

function computeDhuExportTotals(records: DhuDefectReportRecord[]) {
  const checkedQty = records.reduce((s, r) => s + (r.checkedQty || 0), 0);
  const passedQty = records.reduce((s, r) => s + (r.passedQty || 0), 0);
  const totalDefects = records.reduce((s, r) => s + (r.totalDefects || 0), 0);
  const repairedQty = records.reduce((s, r) => s + (r.repairedQty || 0), 0);
  const unrecoveredDefects = records.reduce((s, r) => s + (r.unrecoveredDefects || 0), 0);
  const rejectQty = records.reduce((s, r) => s + (r.rejectQty || 0), 0);
  const dhuRate =
    checkedQty > 0 && totalDefects > 0
      ? ((totalDefects / checkedQty) * 100).toFixed(2)
      : records.length > 0
        ? (records.reduce((s, r) => s + (r.dhuRate || 0), 0) / records.length).toFixed(2)
        : '0.00';
  const rftRate =
    checkedQty > 0
      ? (Math.max(0, (checkedQty - totalDefects - rejectQty) / checkedQty) * 100).toFixed(1)
      : records.length > 0
        ? (records.reduce((s, r) => s + (r.rftRate || 0), 0) / records.length).toFixed(1)
        : '100.0';
  const hours = REPORT_HOUR_KEYS.map((k) => records.reduce((s, r) => s + (r[k] || 0), 0));

  return {
    checkedQty,
    passedQty,
    totalDefects,
    repairedQty,
    unrecoveredDefects,
    rejectQty,
    dhuRate,
    rftRate,
    hours,
  };
}

/**
 * Download CSV representation of the DHU & Defect Status Report
 */
export function exportDhuDefectCsv(
  records: DhuDefectReportRecord[],
  filenamePrefix = 'dhu-defect-status-report'
): void {
  const headers = [
    'Date',
    'PO Number',
    'Unit',
    'Section',
    'Line',
    'Buyer',
    'Style',
    'Checked Qty',
    'Passed Qty',
    'Total Defects',
    'DHU %',
    'RFT %',
    'Repaired Qty',
    'Pending Rework',
    'Reject Qty',
    'DHU Status',
    'Top Defect Reasons',
    '1st Hr',
    '2nd Hr',
    '3rd Hr',
    '4th Hr',
    '5th Hr',
    '6th Hr',
    '7th Hr',
    '8th Hr',
    '9th Hr',
    '10th Hr',
    '11th Hr',
    '12th Hr',
    '13th Hr',
    '14th Hr',
    '15th Hr',
    'QC Review',
    'QC Inspector',
    'Supervisor',
  ];

  const rows = records.map((r) => [
    escapeCsvCell(r.date),
    escapeCsvCell(r.poNumber),
    escapeCsvCell(r.unit),
    escapeCsvCell(r.section),
    escapeCsvCell(r.line),
    escapeCsvCell(r.buyer),
    escapeCsvCell(r.style),
    escapeCsvCell(r.checkedQty),
    escapeCsvCell(r.passedQty),
    escapeCsvCell(r.totalDefects),
    escapeCsvCell(`${r.dhuRate}%`),
    escapeCsvCell(`${r.rftRate}%`),
    escapeCsvCell(r.repairedQty),
    escapeCsvCell(r.unrecoveredDefects),
    escapeCsvCell(r.rejectQty),
    escapeCsvCell(r.dhuStatus),
    escapeCsvCell(r.topDefectReason),
    ...REPORT_HOUR_KEYS.map((k) => escapeCsvCell(r[k])),
    escapeCsvCell(r.reviewStatus),
    escapeCsvCell(r.qualityInspector),
    escapeCsvCell(r.supervisorName),
  ]);

  const tot = computeDhuExportTotals(records);
  const totalRow = [
    escapeCsvCell('TOTAL'),
    escapeCsvCell(`${records.length} Records`),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell(tot.checkedQty),
    escapeCsvCell(tot.passedQty),
    escapeCsvCell(tot.totalDefects),
    escapeCsvCell(`${tot.dhuRate}%`),
    escapeCsvCell(`${tot.rftRate}%`),
    escapeCsvCell(tot.repairedQty),
    escapeCsvCell(tot.unrecoveredDefects),
    escapeCsvCell(tot.rejectQty),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    ...tot.hours.map((v) => escapeCsvCell(v)),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
  ];

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.join(',')),
    totalRow.join(','),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const dateStr = new Date().toISOString().split('T')[0];
  triggerReportFileDownload(blob, `${filenamePrefix}_${dateStr}.csv`);
}

function buildDhuTableRowsHtml(records: DhuDefectReportRecord[], compact = false): string {
  const pad = compact ? '4px 3px' : '6px';
  const fontSize = compact ? '7.5px' : '11px';
  return records
    .map((r, i) => {
      const sevColor =
        r.dhuStatus === 'CRITICAL'
          ? '#dc2626'
          : r.dhuStatus === 'WARNING'
            ? '#d97706'
            : r.dhuStatus === 'EXCELLENT'
              ? '#059669'
              : '#0284c7';
      const hourCells = REPORT_HOUR_KEYS.map(
        (k) => `<td style="text-align:right;padding:${pad};font-size:${fontSize};">${r[k] || '-'}</td>`
      ).join('');
      return `
        <tr style="background-color:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="text-align:center;padding:${pad};font-size:${fontSize};">${i + 1}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.date}</td>
          <td style="padding:${pad};font-size:${fontSize};font-weight:bold;">${r.poNumber}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.unit}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.section}</td>
          <td style="padding:${pad};font-size:${fontSize};font-weight:bold;">${r.line}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.buyer}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.style}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">${r.checkedQty.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};font-weight:bold;color:#ea580c;">${r.totalDefects.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};font-weight:bold;color:${sevColor};">${r.dhuRate}%</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};color:#059669;">${r.rftRate}%</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};color:#059669;">${r.repairedQty.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">${r.unrecoveredDefects.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};color:#dc2626;">${r.rejectQty.toLocaleString()}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.topDefectReason}</td>
          ${hourCells}
          <td style="padding:${pad};font-size:${fontSize};">${r.qualityInspector}</td>
        </tr>
      `;
    })
    .join('');
}

/**
 * Export styled Microsoft Excel (.xls) spreadsheet for DHU & Defect Status
 */
export function exportDhuDefectExcel(
  records: DhuDefectReportRecord[],
  filenamePrefix = 'dhu-defect-status-report'
): void {
  if (guardLargeExcelExport(records, 'Reports', 'reports')) return;
  const tot = computeDhuExportTotals(records);
  const dateStr = new Date().toISOString().split('T')[0];

  const excelHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
        <style>
          body { font-family: 'Segoe UI', Calibri, Arial, sans-serif; font-size: 11px; }
          .header-box { background: #7c2d12; color: #ffffff; padding: 14px; margin-bottom: 12px; }
          .title { font-size: 18px; font-weight: bold; }
          .subtitle { font-size: 12px; color: #fed7aa; }
          table { border-collapse: collapse; width: 100%; margin-top: 10px; }
          th { background-color: #1e293b; color: #ffffff; font-weight: bold; text-align: center; padding: 8px 6px; border: 1px solid #475569; }
          .total-row td { background-color: #ffedd5; font-weight: bold; border-top: 2px solid #9a3412; border-bottom: 2px solid #9a3412; padding: 8px 6px; }
        </style>
      </head>
      <body>
        <div class="header-box">
          <div class="title">PROJECT ULTRA ERP - DHU &amp; DEFECT STATUS REPORT</div>
          <div class="subtitle">Live Production &amp; Quality Synced Defect Ledger &bull; Exported Date: ${dateStr}</div>
        </div>
        <table border="1">
          <thead>
            <tr>
              <th>#</th><th>Date</th><th>PO #</th><th>Unit</th><th>Section</th><th>Line</th><th>Buyer</th><th>Style</th>
              <th>Checked</th><th>Defects</th><th>DHU %</th><th>RFT %</th><th>Repaired</th><th>Pending Rework</th><th>Reject Qty</th><th>Top Defects</th>
              <th>1st Hr</th><th>2nd Hr</th><th>3rd Hr</th><th>4th Hr</th><th>5th Hr</th><th>6th Hr</th><th>7th Hr</th><th>8th Hr</th>
              <th>9th Hr</th><th>10th Hr</th><th>11th Hr</th><th>12th Hr</th><th>13th Hr</th><th>14th Hr</th><th>15th Hr</th>
              <th>QC Inspector</th>
            </tr>
          </thead>
          <tbody>
            ${buildDhuTableRowsHtml(records, false)}
            <tr class="total-row">
              <td colspan="8" style="text-align:center;">GRAND TOTAL (${records.length} RECORDS)</td>
              <td style="text-align:right;">${tot.checkedQty.toLocaleString()}</td>
              <td style="text-align:right;color:#ea580c;">${tot.totalDefects.toLocaleString()}</td>
              <td style="text-align:right;color:#ea580c;">${tot.dhuRate}%</td>
              <td style="text-align:right;color:#059669;">${tot.rftRate}%</td>
              <td style="text-align:right;color:#059669;">${tot.repairedQty.toLocaleString()}</td>
              <td style="text-align:right;">${tot.unrecoveredDefects.toLocaleString()}</td>
              <td style="text-align:right;color:#dc2626;">${tot.rejectQty.toLocaleString()}</td>
              <td>-</td>
              ${tot.hours.map((v) => `<td style="text-align:right;">${v}</td>`).join('')}
              <td>-</td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  `;

  const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  triggerReportFileDownload(blob, `${filenamePrefix}_${dateStr}.xls`);
}

/**
 * Generate clean formatted printable PDF with global ERP PDF Header Settings
 */
export function printDhuDefectReportPdf(
  records: DhuDefectReportRecord[],
  options?: DhuDefectExportOptions
): void {
  records = guardLargePdfExport(records, 'Reports', 'reports');
  try {
    const pdfSettings = loadPdfHeaderSettings();
    const config = getModuleExportConfig(pdfSettings, 'report_analysis', 'register');
    const dateStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });

    const tot = computeDhuExportTotals(records);
    const headerHtml = renderPdfHeaderHtml(
      pdfSettings,
      'DHU & Defect Status Report (Production & Quality)',
      config.fullDocCode,
      `Live Synced Floor DHU, RFT & Hourly Defect Breakdown (${records.length} Records) &bull; Exported ${dateStr}`,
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
          <title>DHU & Defect Status Report - ${dateStr}</title>
          <style>
            @page { size: landscape; margin: 8mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; color: #0f172a; font-size: 8px; }
            .kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-bottom: 8px; }
            .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 6px 8px; }
            .kpi-label { font-size: 7px; font-weight: bold; text-transform: uppercase; color: #64748b; }
            .kpi-val { font-size: 12px; font-weight: bold; color: #0f172a; margin-top: 2px; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
            th { background: #1e293b; color: #ffffff; padding: 5px 3px; font-size: 7px; border: 1px solid #334155; text-align: center; font-weight: 700; }
            td { border: 1px solid #cbd5e1; }
            .total-row td { background: #ffedd5; font-weight: bold; padding: 5px 3px; border-top: 2px solid #9a3412; font-size: 8px; }
            .footer-note { margin-top: 18px; padding-top: 6px; border-top: 1px solid #cbd5e1; font-size: 7px; color: #64748b; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          ${headerHtml}
          <div class="kpi-row">
            <div class="kpi-card"><div class="kpi-label">Total Checked</div><div class="kpi-val">${tot.checkedQty.toLocaleString()} pcs</div></div>
            <div class="kpi-card"><div class="kpi-label">Total Defects</div><div class="kpi-val" style="color:#ea580c;">${tot.totalDefects.toLocaleString()} pcs</div></div>
            <div class="kpi-card"><div class="kpi-label">Overall DHU %</div><div class="kpi-val" style="color:#ea580c;">${tot.dhuRate}%</div></div>
            <div class="kpi-card"><div class="kpi-label">Avg RFT %</div><div class="kpi-val" style="color:#059669;">${tot.rftRate}%</div></div>
            <div class="kpi-card"><div class="kpi-label">Repaired / Pending</div><div class="kpi-val">${tot.repairedQty.toLocaleString()} / ${tot.unrecoveredDefects.toLocaleString()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Scrap Rejects</div><div class="kpi-val" style="color:#dc2626;">${tot.rejectQty.toLocaleString()} pcs</div></div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th><th>Date</th><th>PO #</th><th>Unit</th><th>Section</th><th>Line</th><th>Buyer</th><th>Style</th>
                <th>Checked</th><th>Defects</th><th>DHU%</th><th>RFT%</th><th>Repaired</th><th>Pending</th><th>Reject</th><th>Top Defects</th>
                <th>H1</th><th>H2</th><th>H3</th><th>H4</th><th>H5</th><th>H6</th><th>H7</th><th>H8</th>
                <th>H9</th><th>H10</th><th>H11</th><th>H12</th><th>H13</th><th>H14</th><th>H15</th>
                <th>Inspector</th>
              </tr>
            </thead>
            <tbody>
              ${buildDhuTableRowsHtml(records, true)}
              <tr class="total-row">
                <td colspan="8" style="text-align:center;">GRAND TOTAL (${records.length} RECORDS)</td>
                <td style="text-align:right;">${tot.checkedQty.toLocaleString()}</td>
                <td style="text-align:right;color:#ea580c;">${tot.totalDefects.toLocaleString()}</td>
                <td style="text-align:right;color:#ea580c;">${tot.dhuRate}%</td>
                <td style="text-align:right;color:#059669;">${tot.rftRate}%</td>
                <td style="text-align:right;color:#059669;">${tot.repairedQty.toLocaleString()}</td>
                <td style="text-align:right;">${tot.unrecoveredDefects.toLocaleString()}</td>
                <td style="text-align:right;color:#dc2626;">${tot.rejectQty.toLocaleString()}</td>
                <td>-</td>
                ${tot.hours.map((v) => `<td style="text-align:right;">${v}</td>`).join('')}
                <td>-</td>
              </tr>
            </tbody>
          </table>
          ${signaturesHtml}
          <div class="footer-note">
            <span>Project ULTRA ERP &bull; DHU &amp; Defect Analysis System</span>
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
    console.error('Failed to print DHU & Defect Status Report PDF:', err);
  }
}
