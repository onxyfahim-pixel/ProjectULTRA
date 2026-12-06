import { guardLargePdfExport, guardLargeExcelExport } from '@/lib/utils/large-export-guard';
import { OrderStatusReportRecord } from './order-status-report-types';
import { escapeCsvCell, triggerReportFileDownload } from './production-report-shared';
import {
  loadPdfHeaderSettings,
  getModuleExportConfig,
  renderPdfHeaderHtml,
  renderPdfFooterSignaturesHtml,
  PdfSignatureMode,
} from '@/lib/pdf/pdf-header-store';

export interface OrderStatusExportOptions {
  signatureMode?: PdfSignatureMode;
}

function computeOrderExportTotals(records: OrderStatusReportRecord[]) {
  const orderQty = records.reduce((s, r) => s + (r.orderQty || 0), 0);
  const orderValue = records.reduce((s, r) => s + (r.orderValue || 0), 0);
  const cuttingActual = records.reduce((s, r) => s + (r.cuttingActual || 0), 0);
  const sewingComplete = records.reduce((s, r) => s + (r.sewingComplete || 0), 0);
  const finishingQty = records.reduce((s, r) => s + (r.finishingQty || 0), 0);
  const packedQty = records.reduce((s, r) => s + (r.packedQty || 0), 0);
  const inspectedQty = records.reduce((s, r) => s + (r.inspectedQty || 0), 0);
  const shippedQty = records.reduce((s, r) => s + (r.shippedQty || 0), 0);
  const balanceToShip = records.reduce((s, r) => s + (r.balanceToShip || 0), 0);
  const avgProgress =
    records.length > 0
      ? (records.reduce((s, r) => s + (r.progressPercent || 0), 0) / records.length).toFixed(1)
      : '0.0';

  return {
    orderQty,
    orderValue,
    cuttingActual,
    sewingComplete,
    finishingQty,
    packedQty,
    inspectedQty,
    shippedQty,
    balanceToShip,
    avgProgress,
  };
}

/**
 * Download CSV representation of the Order Status Report
 */
export function exportOrderStatusCsv(
  records: OrderStatusReportRecord[],
  filenamePrefix = 'order-status-report'
): void {
  const headers = [
    'PO Number',
    'Buyer',
    'Brand',
    'Style #',
    'Style Description',
    'Season',
    'Factory Unit',
    'Merchandiser',
    'Order Qty',
    'FOB ($)',
    'Order Value ($)',
    'Cut Start',
    'Ship Date',
    'Stage',
    'Delivery Health',
    'Progress %',
    'Cut Actual',
    'Sewing Complete',
    'Finishing',
    'Packed',
    'Inspected',
    'Shipped',
    'Balance To Ship',
    'BOM Ready %',
    'Terms',
  ];

  const rows = records.map((r) => [
    escapeCsvCell(r.poNumber),
    escapeCsvCell(r.buyer),
    escapeCsvCell(r.brand),
    escapeCsvCell(r.styleNumber),
    escapeCsvCell(r.styleDescription),
    escapeCsvCell(r.season),
    escapeCsvCell(r.factoryUnit),
    escapeCsvCell(r.merchandiser),
    escapeCsvCell(r.orderQty),
    escapeCsvCell(r.fobPrice.toFixed(2)),
    escapeCsvCell(r.orderValue.toFixed(2)),
    escapeCsvCell(r.cuttingStartDate),
    escapeCsvCell(r.shipDate),
    escapeCsvCell(r.stageStatus),
    escapeCsvCell(r.deliveryHealth),
    escapeCsvCell(`${r.progressPercent}%`),
    escapeCsvCell(r.cuttingActual),
    escapeCsvCell(r.sewingComplete),
    escapeCsvCell(r.finishingQty),
    escapeCsvCell(r.packedQty),
    escapeCsvCell(r.inspectedQty),
    escapeCsvCell(r.shippedQty),
    escapeCsvCell(r.balanceToShip),
    escapeCsvCell(`${r.bomProgressPercent}%`),
    escapeCsvCell(r.shippingTerms),
  ]);

  const tot = computeOrderExportTotals(records);
  const totalRow = [
    escapeCsvCell('TOTAL'),
    escapeCsvCell(`${records.length} Orders`),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell(tot.orderQty),
    escapeCsvCell('-'),
    escapeCsvCell(tot.orderValue.toFixed(2)),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell('-'),
    escapeCsvCell(`${tot.avgProgress}%`),
    escapeCsvCell(tot.cuttingActual),
    escapeCsvCell(tot.sewingComplete),
    escapeCsvCell(tot.finishingQty),
    escapeCsvCell(tot.packedQty),
    escapeCsvCell(tot.inspectedQty),
    escapeCsvCell(tot.shippedQty),
    escapeCsvCell(tot.balanceToShip),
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

function buildOrderTableRowsHtml(records: OrderStatusReportRecord[], compact = false): string {
  const pad = compact ? '4px 3px' : '6px';
  const fontSize = compact ? '7.5px' : '11px';
  return records
    .map((r, i) => {
      const healthColor =
        r.deliveryHealth === 'OVERDUE'
          ? '#dc2626'
          : r.deliveryHealth === 'DUE_SOON'
            ? '#d97706'
            : r.deliveryHealth === 'SHIPPED'
              ? '#059669'
              : '#0284c7';
      return `
        <tr style="background-color:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="text-align:center;padding:${pad};font-size:${fontSize};">${i + 1}</td>
          <td style="padding:${pad};font-size:${fontSize};font-weight:bold;">${r.poNumber}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.buyer}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.styleNumber}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.season}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.factoryUnit}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};font-weight:bold;">${r.orderQty.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">$${r.fobPrice.toFixed(2)}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">$${r.orderValue.toLocaleString()}</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.shipDate || '-'}</td>
          <td style="padding:${pad};font-size:${fontSize};font-weight:bold;color:${healthColor};">${r.stageStatus}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};font-weight:bold;">${r.progressPercent}%</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">${r.cuttingActual.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">${r.sewingComplete.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">${r.finishingQty.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">${r.packedQty.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};color:#059669;">${r.shippedQty.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};font-weight:bold;color:#ea580c;">${r.balanceToShip.toLocaleString()}</td>
          <td style="text-align:right;padding:${pad};font-size:${fontSize};">${r.bomProgressPercent}%</td>
          <td style="padding:${pad};font-size:${fontSize};">${r.merchandiser}</td>
        </tr>
      `;
    })
    .join('');
}

/**
 * Export styled Microsoft Excel (.xls) spreadsheet for Order Status Report
 */
export function exportOrderStatusExcel(
  records: OrderStatusReportRecord[],
  filenamePrefix = 'order-status-report'
): void {
  if (guardLargeExcelExport(records, 'Reports', 'reports')) return;
  const tot = computeOrderExportTotals(records);
  const dateStr = new Date().toISOString().split('T')[0];

  const excelHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
        <style>
          body { font-family: 'Segoe UI', Calibri, Arial, sans-serif; font-size: 11px; }
          .header-box { background: #064e3b; color: #ffffff; padding: 14px; margin-bottom: 12px; }
          .title { font-size: 18px; font-weight: bold; }
          .subtitle { font-size: 12px; color: #a7f3d0; }
          table { border-collapse: collapse; width: 100%; margin-top: 10px; }
          th { background-color: #1e293b; color: #ffffff; font-weight: bold; text-align: center; padding: 8px 6px; border: 1px solid #475569; }
          .total-row td { background-color: #d1fae5; font-weight: bold; border-top: 2px solid #065f46; border-bottom: 2px solid #065f46; padding: 8px 6px; }
        </style>
      </head>
      <body>
        <div class="header-box">
          <div class="title">PROJECT ULTRA ERP - BUYER ORDER STATUS &amp; WIP TRACKING REPORT</div>
          <div class="subtitle">Live Buyer Order Master, WIP Stage Progress &amp; Shipment Balance &bull; Exported Date: ${dateStr}</div>
        </div>
        <table border="1">
          <thead>
            <tr>
              <th>#</th><th>PO #</th><th>Buyer</th><th>Style #</th><th>Season</th><th>Unit</th>
              <th>Order Qty</th><th>FOB</th><th>Value ($)</th><th>Ship Date</th><th>Stage</th><th>Progress</th>
              <th>Cut</th><th>Sewing</th><th>Finishing</th><th>Packed</th><th>Shipped</th><th>Balance</th><th>BOM%</th><th>Merchandiser</th>
            </tr>
          </thead>
          <tbody>
            ${buildOrderTableRowsHtml(records, false)}
            <tr class="total-row">
              <td colspan="6" style="text-align:center;">GRAND TOTAL (${records.length} ORDERS)</td>
              <td style="text-align:right;">${tot.orderQty.toLocaleString()}</td>
              <td>-</td>
              <td style="text-align:right;">$${tot.orderValue.toLocaleString()}</td>
              <td>-</td>
              <td>-</td>
              <td style="text-align:right;">${tot.avgProgress}%</td>
              <td style="text-align:right;">${tot.cuttingActual.toLocaleString()}</td>
              <td style="text-align:right;">${tot.sewingComplete.toLocaleString()}</td>
              <td style="text-align:right;">${tot.finishingQty.toLocaleString()}</td>
              <td style="text-align:right;">${tot.packedQty.toLocaleString()}</td>
              <td style="text-align:right;color:#059669;">${tot.shippedQty.toLocaleString()}</td>
              <td style="text-align:right;color:#ea580c;">${tot.balanceToShip.toLocaleString()}</td>
              <td>-</td>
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
export function printOrderStatusReportPdf(
  records: OrderStatusReportRecord[],
  options?: OrderStatusExportOptions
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

    const tot = computeOrderExportTotals(records);
    const headerHtml = renderPdfHeaderHtml(
      pdfSettings,
      'Order Status & Execution Report (Buyer Orders)',
      config.fullDocCode,
      `Live Buyer Order WIP Stages, BOM & Shipment Tracker (${records.length} Orders) &bull; Exported ${dateStr}`,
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
          <title>Order Status Report - ${dateStr}</title>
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
            .total-row td { background: #d1fae5; font-weight: bold; padding: 5px 3px; border-top: 2px solid #065f46; font-size: 8px; }
            .footer-note { margin-top: 18px; padding-top: 6px; border-top: 1px solid #cbd5e1; font-size: 7px; color: #64748b; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          ${headerHtml}
          <div class="kpi-row">
            <div class="kpi-card"><div class="kpi-label">Total Order Qty</div><div class="kpi-val">${tot.orderQty.toLocaleString()} pcs</div></div>
            <div class="kpi-card"><div class="kpi-label">Total FOB Value</div><div class="kpi-val">$${tot.orderValue.toLocaleString()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Sewing Output</div><div class="kpi-val" style="color:#0284c7;">${tot.sewingComplete.toLocaleString()} pcs</div></div>
            <div class="kpi-card"><div class="kpi-label">Packed Qty</div><div class="kpi-val">${tot.packedQty.toLocaleString()} pcs</div></div>
            <div class="kpi-card"><div class="kpi-label">Shipped / Balance</div><div class="kpi-val" style="color:#059669;">${tot.shippedQty.toLocaleString()} / ${tot.balanceToShip.toLocaleString()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Avg Progress</div><div class="kpi-val">${tot.avgProgress}%</div></div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th><th>PO #</th><th>Buyer</th><th>Style #</th><th>Season</th><th>Unit</th>
                <th>Order Qty</th><th>FOB</th><th>Value</th><th>Ship Date</th><th>Stage</th><th>Prog%</th>
                <th>Cut</th><th>Sewing</th><th>Finish</th><th>Packed</th><th>Shipped</th><th>Balance</th><th>BOM%</th><th>Merch.</th>
              </tr>
            </thead>
            <tbody>
              ${buildOrderTableRowsHtml(records, true)}
              <tr class="total-row">
                <td colspan="6" style="text-align:center;">GRAND TOTAL (${records.length} ORDERS)</td>
                <td style="text-align:right;">${tot.orderQty.toLocaleString()}</td>
                <td>-</td>
                <td style="text-align:right;">$${tot.orderValue.toLocaleString()}</td>
                <td>-</td>
                <td>-</td>
                <td style="text-align:right;">${tot.avgProgress}%</td>
                <td style="text-align:right;">${tot.cuttingActual.toLocaleString()}</td>
                <td style="text-align:right;">${tot.sewingComplete.toLocaleString()}</td>
                <td style="text-align:right;">${tot.finishingQty.toLocaleString()}</td>
                <td style="text-align:right;">${tot.packedQty.toLocaleString()}</td>
                <td style="text-align:right;color:#059669;">${tot.shippedQty.toLocaleString()}</td>
                <td style="text-align:right;color:#ea580c;">${tot.balanceToShip.toLocaleString()}</td>
                <td>-</td>
                <td>-</td>
              </tr>
            </tbody>
          </table>
          ${signaturesHtml}
          <div class="footer-note">
            <span>Project ULTRA ERP &bull; Buyer Order &amp; WIP Execution System</span>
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
    console.error('Failed to print Order Status Report PDF:', err);
  }
}
