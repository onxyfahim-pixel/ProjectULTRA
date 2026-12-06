import { guardLargePdfExport, guardLargeExcelExport } from '@/lib/utils/large-export-guard';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';
import {
  MachineMasterRecord,
  PreventiveMaintenanceRecord,
  BreakdownRepairRecord,
  MaintenanceKpiSummary,
} from '@/lib/types/machine-maintenance';
import {
  loadPdfHeaderSettings,
  renderPdfHeaderHtml,
  renderPdfFooterSignaturesHtml,
  PdfSignatureMode,
} from '@/lib/pdf/pdf-header-store';

/**
 * Escape CSV field to handle quotes, commas, and newlines
 */
function escapeCsv(val: any): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// -------------------------------------------------------------
// 1. MACHINE MASTER EXPORT UTILITIES
// -------------------------------------------------------------

export function exportMachineMasterCsv(
  machines: MachineMasterRecord[],
  filenamePrefix = 'machine-master-database'
): void {
  const headers = [
    'Machine ID',
    'Machine Name',
    'Machine Type',
    'Brand',
    'Model',
    'Serial Number',
    'Quantity (Units)',
    'Unit',
    'Floor',
    'Section',
    'Line',
    'Purchase Date',
    'Supplier',
    'Warranty Expiry',
    'Warranty Status',
    'Current Condition',
    'Purchase Price (USD)',
    'Total Value (USD)',
    'Power Rating',
    'Air Pressure',
    'Oil Type',
    'Assigned Operator',
    'Status',
    'Notes',
  ];

  const rows = machines.map((m) => {
    const qty = m.quantity || 1;
    const price = m.purchasePriceUSD || 0;
    return [
      escapeCsv(m.machineId),
      escapeCsv(m.machineName),
      escapeCsv(m.machineType),
      escapeCsv(m.brand),
      escapeCsv(m.model),
      escapeCsv(m.serialNumber),
      escapeCsv(qty),
      escapeCsv(m.unit),
      escapeCsv(m.floor),
      escapeCsv(m.section),
      escapeCsv(m.line),
      escapeCsv(m.purchaseDate),
      escapeCsv(m.supplier),
      escapeCsv(m.warrantyExpiryDate),
      escapeCsv(m.warrantyStatus),
      escapeCsv(m.currentCondition),
      escapeCsv(price),
      escapeCsv(price * qty),
      escapeCsv(m.powerRating || '-'),
      escapeCsv(m.airPressureRequired || '-'),
      escapeCsv(m.oilType || '-'),
      escapeCsv(m.assignedOperator || '-'),
      escapeCsv(m.status),
      escapeCsv(m.notes || ''),
    ];
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const dateStr = new Date().toISOString().split('T')[0];
  triggerDownload(csvContent, `${filenamePrefix}-${dateStr}.csv`, 'text/csv;charset=utf-8;');
}

export function exportMachineMasterExcel(
  machines: MachineMasterRecord[],
  filenamePrefix = 'machine-master-database'
): void {
  if (guardLargeExcelExport(machines, 'Machine Maintenance', 'machine_maintenance')) return;
  const totalFleetUnits = machines.reduce((sum, m) => sum + (m.quantity || 1), 0);
  const totalValuation = machines.reduce((sum, m) => sum + (m.purchasePriceUSD || 0) * (m.quantity || 1), 0);

  const tableRows = machines
    .map(
      (m, idx) => {
        const qty = m.quantity || 1;
        const price = m.purchasePriceUSD || 0;
        return `
    <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
      <td style="padding: 6px; border: 1px solid #cbd5e1; font-weight: bold; color: #1e293b;">${m.machineId}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.machineName}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.machineType}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.brand}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.model}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.serialNumber}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; color: #0284c7;">${qty}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.unit}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.floor}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.section}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1; font-weight: bold;">${m.line}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.purchaseDate}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.supplier}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1;">${m.warrantyExpiryDate}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; color: ${
        m.currentCondition === 'OPERATIONAL'
          ? '#15803d'
          : m.currentCondition === 'BREAKDOWN'
          ? '#b91c1c'
          : '#b45309'
      };">${m.currentCondition}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">$${price.toLocaleString()}</td>
      <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">$${(price * qty).toLocaleString()}</td>
    </tr>
  `;
      }
    )
    .join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Machine Master</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
        <meta http-equiv="content-type" content="text/plain; charset=UTF-8"/>
      </head>
      <body>
        <h2 style="font-family: Arial, sans-serif; color: #0f172a;">VALIANT APPAREL GROUP - MACHINE MASTER ASSET REGISTRY</h2>
        <p style="font-family: Arial, sans-serif; font-size: 11px; color: #64748b;">
          Export Generated: ${new Date().toLocaleString()} | Total Entries: ${machines.length} | Total Physical Units: ${totalFleetUnits} | Total Valuation: $${totalValuation.toLocaleString()}
        </p>
        <table style="border-collapse: collapse; font-family: Arial, sans-serif; font-size: 11px; width: 100%;">
          <thead>
            <tr style="background-color: #0284c7; color: #ffffff; text-align: left; font-weight: bold;">
              <th style="padding: 8px; border: 1px solid #0369a1;">Machine ID</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Machine Name</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Type</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Brand</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Model</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Serial No</th>
              <th style="padding: 8px; border: 1px solid #0369a1; text-align: center;">Qty (Units)</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Unit</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Floor</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Section</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Line</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Purchase Date</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Supplier</th>
              <th style="padding: 8px; border: 1px solid #0369a1;">Warranty Expiry</th>
              <th style="padding: 8px; border: 1px solid #0369a1; text-align: center;">Condition</th>
              <th style="padding: 8px; border: 1px solid #0369a1; text-align: right;">Unit Price (USD)</th>
              <th style="padding: 8px; border: 1px solid #0369a1; text-align: right;">Total Value (USD)</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const dateStr = new Date().toISOString().split('T')[0];
  triggerDownload(html, `${filenamePrefix}-${dateStr}.xls`, 'application/vnd.ms-excel;charset=utf-8;');
}

export function printMachineMasterReport(
  machines: MachineMasterRecord[],
  title = 'Factory Machine Master Asset Registry'
): void {
  machines = guardLargePdfExport(machines, 'Machine Maintenance', 'machine_master');
  const headerSettings = loadPdfHeaderSettings();
  const headerHtml = renderPdfHeaderHtml(
    headerSettings,
    title,
    'VAL-ENG-MC-001',
    new Date().toLocaleDateString('en-GB'),
    'Maintenance & Engineering Division'
  );

  const footerHtml = renderPdfFooterSignaturesHtml(headerSettings, {
    signatureMode: (headerSettings.signatureSettings?.mode as PdfSignatureMode) || 'triple',
  });

  const totalPhysicalUnits = machines.reduce((sum, m) => sum + (m.quantity || 1), 0);
  const operationalUnits = machines
    .filter((m) => m.currentCondition === 'OPERATIONAL')
    .reduce((sum, m) => sum + (m.quantity || 1), 0);
  const nonOperationalUnits = totalPhysicalUnits - operationalUnits;
  const totalValuation = machines.reduce(
    (sum, m) => sum + (m.purchasePriceUSD || 0) * (m.quantity || 1),
    0
  );

  const rowsHtml = machines
    .map(
      (m, idx) => {
        const qty = m.quantity || 1;
        return `
    <tr style="border-bottom: 1px solid #e2e8f0; font-size: 10px; background-color: ${
      idx % 2 === 0 ? '#ffffff' : '#f8fafc'
    };">
      <td style="padding: 5px 6px; font-weight: 700; color: #0f172a; font-family: monospace;">${m.machineId}</td>
      <td style="padding: 5px 6px; font-weight: 600;">${m.machineName}</td>
      <td style="padding: 5px 6px;">${m.brand} / ${m.model}</td>
      <td style="padding: 5px 6px; font-family: monospace;">${m.serialNumber}</td>
      <td style="padding: 5px 6px; text-align: center; font-weight: 800; color: #0284c7; font-family: monospace;">${qty}</td>
      <td style="padding: 5px 6px;">${m.unit} • ${m.floor}</td>
      <td style="padding: 5px 6px;">${m.section} • <strong>${m.line}</strong></td>
      <td style="padding: 5px 6px;">${m.purchaseDate}</td>
      <td style="padding: 5px 6px; text-align: center;">
        <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: 800; ${
          m.currentCondition === 'OPERATIONAL'
            ? 'background: #dcfce7; color: #166534;'
            : m.currentCondition === 'BREAKDOWN'
            ? 'background: #fee2e2; color: #991b1b;'
            : 'background: #fef3c7; color: #92400e;'
        }">
          ${m.currentCondition}
        </span>
      </td>
      <td style="padding: 5px 6px; font-size: 9px; color: #475569;">${m.assignedOperator || '-'}</td>
    </tr>
  `;
      }
    )
    .join('');

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    erpToast('Please allow pop-ups to open the PDF print document.', 'warning', 'Popups Blocked');
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title} - ISO Registry PDF</title>
        <style>
          @page { size: landscape; margin: 10mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 0; padding: 12px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th { background-color: #f1f5f9; padding: 6px; text-align: left; font-size: 10px; font-weight: 800; border-bottom: 2px solid #cbd5e1; }
          .summary-strip {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 8px;
            margin: 12px 0;
          }
          .kpi-box {
            padding: 8px 10px;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            background: #f8fafc;
          }
          .kpi-title { font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; }
          .kpi-value { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        ${headerHtml}
        
        <div class="summary-strip">
          <div class="kpi-box">
            <div class="kpi-title">Total Fleet Assets &amp; Physical Units</div>
            <div class="kpi-value">${machines.length} entries &bull; <span style="color: #0284c7;">${totalPhysicalUnits} units</span></div>
          </div>
          <div class="kpi-box">
            <div class="kpi-title">Operational Units</div>
            <div class="kpi-value" style="color: #166534;">${operationalUnits} units (${totalPhysicalUnits > 0 ? Math.round((operationalUnits / totalPhysicalUnits) * 100) : 100}%)</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-title">Maintenance / Breakdown</div>
            <div class="kpi-value" style="color: #b91c1c;">${nonOperationalUnits} units</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-title">Total Equipment Valuation</div>
            <div class="kpi-value">$${totalValuation.toLocaleString()} USD</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Machine ID</th>
              <th>Machine Description</th>
              <th>Brand &amp; Model</th>
              <th>Serial Number</th>
              <th style="text-align: center;">Qty</th>
              <th>Unit &amp; Floor</th>
              <th>Section &amp; Line</th>
              <th>Purchase Date</th>
              <th style="text-align: center;">Condition</th>
              <th>Operator</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        
        <div style="margin-top: 30px;">
          ${footerHtml}
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}

export function printSingleMachineIdentitySheet(machine: MachineMasterRecord): void {
  const headerSettings = loadPdfHeaderSettings();
  const headerHtml = renderPdfHeaderHtml(
    headerSettings,
    `MACHINE IDENTITY & COMPLIANCE PASSPORT: ${machine.machineId}`,
    `VAL-MC-TAG-${machine.machineId}`,
    new Date().toLocaleDateString('en-GB'),
    'Maintenance & Engineering Division'
  );

  const footerHtml = renderPdfFooterSignaturesHtml(headerSettings, {
    signatureMode: (headerSettings.signatureSettings?.mode as PdfSignatureMode) || 'dual',
  });

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Machine Passport - ${machine.machineId}</title>
        <style>
          @page { size: portrait; margin: 15mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 0; padding: 12px; }
          .tag-card { border: 2px solid #0284c7; border-radius: 12px; padding: 16px; margin: 15px 0; background: #f8fafc; }
          .field-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; font-size: 12px; }
          .field-box { background: white; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0; }
          .field-label { font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700; }
          .field-val { font-size: 13px; font-weight: 800; color: #0f172a; margin-top: 3px; }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        ${headerHtml}
        <div class="tag-card">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 12px;">
            <div>
              <span style="font-size: 11px; background: #0284c7; color: white; padding: 3px 8px; border-radius: 4px; font-weight: 800;">OFFICIAL ASSET PASSPORT</span>
              <h2 style="margin: 6px 0 0; font-size: 22px; font-weight: 900; color: #0f172a;">${machine.machineId}</h2>
              <p style="margin: 2px 0 0; font-size: 13px; color: #475569;">${machine.machineName}</p>
            </div>
            <div style="text-align: right;">
              <span style="display: inline-block; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 800; ${
                machine.currentCondition === 'OPERATIONAL'
                  ? 'background: #dcfce7; color: #166534; border: 1px solid #86efac;'
                  : 'background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5;'
              }">
                STATUS: ${machine.currentCondition}
              </span>
            </div>
          </div>

          <div class="field-grid">
            <div class="field-box">
              <div class="field-label">Brand & Model</div>
              <div class="field-val">${machine.brand} • ${machine.model}</div>
            </div>
            <div class="field-box">
              <div class="field-label">Machine Type</div>
              <div class="field-val">${machine.machineType}</div>
            </div>
            <div class="field-box">
              <div class="field-label">Serial Number</div>
              <div class="field-val" style="font-family: monospace;">${machine.serialNumber}</div>
            </div>
            <div class="field-box">
              <div class="field-label">Floor Location</div>
              <div class="field-val">${machine.unit} / ${machine.floor} / ${machine.section} - <strong>${machine.line}</strong></div>
            </div>
            <div class="field-box">
              <div class="field-label">Purchase Date & Supplier</div>
              <div class="field-val">${machine.purchaseDate} (${machine.supplier})</div>
            </div>
            <div class="field-box">
              <div class="field-label">Warranty Expiration</div>
              <div class="field-val">${machine.warrantyExpiryDate} [${machine.warrantyStatus}]</div>
            </div>
            <div class="field-box">
              <div class="field-label">Power & Air Spec</div>
              <div class="field-val">${machine.powerRating || '220V Single Phase'} • Air: ${machine.airPressureRequired || '0.5 MPa'}</div>
            </div>
            <div class="field-box">
              <div class="field-label">Lubrication Standard</div>
              <div class="field-val">${machine.oilType || 'Defrix ISO VG 10'}</div>
            </div>
          </div>

          <div style="margin-top: 12px; padding: 10px; background: white; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 11px;">
            <span class="field-label">Assigned Operator & Notes:</span>
            <div style="margin-top: 4px; color: #334155;"><strong>Operator:</strong> ${machine.assignedOperator || 'Floor Pool'} | <strong>Technical Notes:</strong> ${machine.notes || 'Standard manufacturing operations.'}</div>
          </div>
        </div>
        <div style="margin-top: 40px;">
          ${footerHtml}
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}

// -------------------------------------------------------------
// 2. PREVENTIVE MAINTENANCE EXPORT UTILITIES
// -------------------------------------------------------------

export function exportPreventiveMaintenanceCsv(
  records: PreventiveMaintenanceRecord[],
  filenamePrefix = 'preventive-maintenance-schedules'
): void {
  const headers = [
    'PM Code',
    'Machine ID',
    'Machine Name',
    'Machine Type',
    'Unit',
    'Floor',
    'Section',
    'Line',
    'Frequency',
    'Due Date',
    'Completion Date',
    'Assigned Technician',
    'Status',
    'Overall Result',
    'Verified By',
    'Verification Date',
    'Next Scheduled Date',
    'Notes',
  ];

  const rows = records.map((r) => [
    escapeCsv(r.pmCode),
    escapeCsv(r.machineId),
    escapeCsv(r.machineName),
    escapeCsv(r.machineType),
    escapeCsv(r.location.unit),
    escapeCsv(r.location.floor),
    escapeCsv(r.location.section),
    escapeCsv(r.location.line),
    escapeCsv(r.frequency),
    escapeCsv(r.dueDate),
    escapeCsv(r.completionDate || '-'),
    escapeCsv(r.assignedTechnician),
    escapeCsv(r.status),
    escapeCsv(r.overallResult),
    escapeCsv(r.verifiedBy || '-'),
    escapeCsv(r.verificationDate || '-'),
    escapeCsv(r.nextScheduledDate || '-'),
    escapeCsv(r.notes || ''),
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n');
  const dateStr = new Date().toISOString().split('T')[0];
  triggerDownload(csvContent, `${filenamePrefix}-${dateStr}.csv`, 'text/csv;charset=utf-8;');
}

export function printPreventiveMaintenanceChecklist(record: PreventiveMaintenanceRecord): void {
  const headerSettings = loadPdfHeaderSettings();
  const headerHtml = renderPdfHeaderHtml(
    headerSettings,
    `PREVENTIVE MAINTENANCE (PM) 11-POINT INSPECTION CHECKLIST: ${record.pmCode}`,
    `VAL-SOP-PM-${record.pmCode}`,
    record.completionDate || record.dueDate,
    'Maintenance & Engineering Division'
  );

  const footerHtml = renderPdfFooterSignaturesHtml(headerSettings, {
    signatureMode: (headerSettings.signatureSettings?.mode as PdfSignatureMode) || 'triple',
  });

  const checkingPointRows = (record.checkingPoints || [])
    .map(
      (cp) => `
    <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
      <td style="padding: 8px 6px; font-weight: 700; text-align: center; color: #475569;">#${cp.id}</td>
      <td style="padding: 8px 6px;">
        <strong style="color: #0f172a;">${cp.name}</strong>
        <div style="font-size: 9.5px; color: #64748b; margin-top: 2px;">${cp.standardCriteria}</div>
      </td>
      <td style="padding: 8px 6px; text-align: center;">
        <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: 800; ${
          cp.status === 'PASS'
            ? 'background: #dcfce7; color: #166534;'
            : cp.status === 'ADJUSTED'
            ? 'background: #fef3c7; color: #92400e;'
            : cp.status === 'FAIL'
            ? 'background: #fee2e2; color: #991b1b;'
            : 'background: #f1f5f9; color: #64748b;'
        }">
          ${cp.status}
        </span>
      </td>
      <td style="padding: 8px 6px; font-size: 10px; color: #334155;">${cp.remarks || cp.actionTaken || '-'}</td>
    </tr>
  `
    )
    .join('');

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>PM Checklist - ${record.pmCode}</title>
        <style>
          @page { size: portrait; margin: 12mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 0; padding: 12px; }
          .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; margin: 12px 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; font-size: 11px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th { background-color: #0284c7; color: white; padding: 7px; text-align: left; font-size: 10px; font-weight: 800; }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        ${headerHtml}
        
        <div class="meta-box">
          <div>
            <div style="font-size: 9px; color: #64748b; font-weight: 700;">MACHINE ID & NAME</div>
            <div style="font-weight: 800; font-size: 13px; color: #0284c7;">${record.machineId}</div>
            <div style="color: #475569;">${record.machineName}</div>
          </div>
          <div>
            <div style="font-size: 9px; color: #64748b; font-weight: 700;">FLOOR LOCATION</div>
            <div style="font-weight: 700;">${record.location.unit} • ${record.location.floor}</div>
            <div style="color: #475569;">${record.location.section} - <strong>${record.location.line}</strong></div>
          </div>
          <div>
            <div style="font-size: 9px; color: #64748b; font-weight: 700;">FREQUENCY & TECHNICIAN</div>
            <div style="font-weight: 700;">${record.frequency} SCHEDULE [Due: ${record.dueDate}]</div>
            <div style="color: #475569;">Assigned: <strong>${record.assignedTechnician}</strong></div>
          </div>
        </div>

        <div style="margin: 10px 0 6px; display: flex; justify-content: space-between; font-size: 11px;">
          <span><strong>Inspection Scope:</strong> Standard 11 Critical Machine Points</span>
          <span><strong>Overall Evaluation:</strong> <strong style="color: ${
            record.overallResult === 'PASS' ? '#166534' : '#b45309'
          }">${record.overallResult}</strong></span>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 40px; text-align: center;">Point</th>
              <th>Checking Parameter & Standard Quality Criteria</th>
              <th style="width: 80px; text-align: center;">Result</th>
              <th style="width: 180px;">Remarks / Adjustment Made</th>
            </tr>
          </thead>
          <tbody>
            ${checkingPointRows}
          </tbody>
        </table>

        <div style="margin-top: 14px; padding: 10px; border-radius: 6px; background: #f1f5f9; font-size: 11px;">
          <strong>Technician Remarks:</strong> ${record.notes || 'All preventive checkpoints systematically verified in line with ISO 9001:2026 maintenance standards.'}
          ${record.verifiedBy ? `<div style="margin-top: 4px; color: #166534;">Verified and Certified by: <strong>${record.verifiedBy}</strong> on ${record.verificationDate}</div>` : ''}
        </div>

        <div style="margin-top: 40px;">
          ${footerHtml}
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}

// -------------------------------------------------------------
// 3. BREAKDOWN & REPAIR EXPORT UTILITIES
// -------------------------------------------------------------

export function exportBreakdownLogCsv(
  records: BreakdownRepairRecord[],
  filenamePrefix = 'breakdown-and-repair-log'
): void {
  const headers = [
    'Breakdown Ticket',
    'Machine ID',
    'Machine Name',
    'Unit',
    'Floor',
    'Section',
    'Line',
    'Fault Category',
    'Priority',
    'Fault Description',
    'Reported By',
    'Downtime Start',
    'Downtime End',
    'Downtime (Minutes)',
    'Assigned Mechanic',
    'Root Cause',
    'Repair Action',
    'Spare Parts Cost (USD)',
    'Labor Cost (USD)',
    'Total Cost (USD)',
    'Status',
    'Verified By',
  ];

  const rows = records.map((r) => [
    escapeCsv(r.breakdownTicket),
    escapeCsv(r.machineId),
    escapeCsv(r.machineName),
    escapeCsv(r.location.unit),
    escapeCsv(r.location.floor),
    escapeCsv(r.location.section),
    escapeCsv(r.location.line),
    escapeCsv(r.faultCategory),
    escapeCsv(r.priority),
    escapeCsv(r.faultDescription),
    escapeCsv(r.reportedBy),
    escapeCsv(r.downtimeStart),
    escapeCsv(r.downtimeEnd || '-'),
    escapeCsv(r.downtimeMinutes || 0),
    escapeCsv(r.assignedMechanic),
    escapeCsv(r.rootCause || '-'),
    escapeCsv(r.repairAction || '-'),
    escapeCsv(r.sparePartsCostUSD || 0),
    escapeCsv(r.laborCostUSD || 0),
    escapeCsv(r.totalCostUSD || 0),
    escapeCsv(r.repairStatus),
    escapeCsv(r.verifiedBy || '-'),
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n');
  const dateStr = new Date().toISOString().split('T')[0];
  triggerDownload(csvContent, `${filenamePrefix}-${dateStr}.csv`, 'text/csv;charset=utf-8;');
}

export function printBreakdownWorkOrder(record: BreakdownRepairRecord): void {
  const headerSettings = loadPdfHeaderSettings();
  const headerHtml = renderPdfHeaderHtml(
    headerSettings,
    `MAINTENANCE WORK ORDER & REPAIR CERTIFICATE: ${record.breakdownTicket}`,
    `VAL-WO-${record.breakdownTicket}`,
    record.reportedTime.split('T')[0],
    'Maintenance & Engineering Division'
  );

  const footerHtml = renderPdfFooterSignaturesHtml(headerSettings, {
    signatureMode: (headerSettings.signatureSettings?.mode as PdfSignatureMode) || 'triple',
  });

  const partsRows = (record.sparePartsUsed || []).length
    ? record.sparePartsUsed
        .map(
          (sp, idx) => `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 6px; text-align: center;">${idx + 1}</td>
        <td style="padding: 6px; font-weight: 700;">${sp.partName}</td>
        <td style="padding: 6px; font-family: monospace;">${sp.partNumber}</td>
        <td style="padding: 6px; text-align: center;">${sp.quantity}</td>
        <td style="padding: 6px; text-align: right;">$${sp.unitCostUSD.toFixed(2)}</td>
        <td style="padding: 6px; text-align: right; font-weight: 700;">$${sp.totalCostUSD.toFixed(2)}</td>
      </tr>
    `
        )
        .join('')
    : `<tr><td colspan="6" style="padding: 10px; text-align: center; color: #64748b; font-size: 11px;">No spare parts consumed for this repair work order.</td></tr>`;

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Work Order - ${record.breakdownTicket}</title>
        <style>
          @page { size: portrait; margin: 12mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 0; padding: 12px; }
          .header-banner { background: #fef2f2; border: 1.5px solid #f87171; border-radius: 8px; padding: 10px 14px; margin: 10px 0; display: flex; justify-content: space-between; align-items: center; }
          .section-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin: 10px 0; font-size: 11px; }
          .section-title { font-size: 11px; font-weight: 900; text-transform: uppercase; color: #0369a1; margin-bottom: 8px; letter-spacing: 0.5px; }
          table { width: 100%; border-collapse: collapse; margin-top: 6px; }
          th { background-color: #f1f5f9; padding: 6px; text-align: left; font-size: 10px; font-weight: 800; border-bottom: 1.5px solid #cbd5e1; }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        ${headerHtml}

        <div class="header-banner">
          <div>
            <span style="font-size: 9px; font-weight: 800; color: #991b1b; background: #fee2e2; padding: 2px 6px; border-radius: 4px;">BREAKDOWN TICKET</span>
            <div style="font-size: 18px; font-weight: 900; color: #b91c1c; margin-top: 2px;">${record.breakdownTicket}</div>
            <div style="font-size: 11px; color: #475569;">Priority: <strong>${record.priority}</strong> • Category: <strong>${record.faultCategory}</strong></div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 12px; font-weight: 800; color: #0f172a;">Total Downtime: ${record.downtimeMinutes ? `${record.downtimeMinutes} Minutes (${(record.downtimeMinutes / 60).toFixed(1)} hrs)` : 'Active'}</div>
            <div style="font-size: 10px; color: #64748b;">Status: <strong>${record.repairStatus}</strong></div>
          </div>
        </div>

        <div class="section-box">
          <div class="section-title">1. Machine Identification & Floor Location</div>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
            <div><strong>Machine ID:</strong> <span style="color: #0284c7;">${record.machineId}</span></div>
            <div><strong>Machine Name:</strong> ${record.machineName}</div>
            <div><strong>Machine Type:</strong> ${record.machineType}</div>
            <div><strong>Unit / Floor:</strong> ${record.location.unit} • ${record.location.floor}</div>
            <div><strong>Section / Line:</strong> ${record.location.section} • <strong>${record.location.line}</strong></div>
            <div><strong>Reported By:</strong> ${record.reportedBy}</div>
          </div>
        </div>

        <div class="section-box">
          <div class="section-title">2. Fault Description & Diagnostic Root Cause</div>
          <div style="margin-bottom: 8px;">
            <span style="color: #64748b; font-weight: 700;">Fault Description:</span>
            <div style="margin-top: 2px; padding: 6px; background: #f8fafc; border-radius: 4px; border: 1px solid #e2e8f0;">${record.faultDescription}</div>
          </div>
          <div>
            <span style="color: #64748b; font-weight: 700;">Root Cause Analysis (RCA):</span>
            <div style="margin-top: 2px; padding: 6px; background: #f8fafc; border-radius: 4px; border: 1px solid #e2e8f0;">${record.rootCause || 'Root cause under investigation.'}</div>
          </div>
        </div>

        <div class="section-box">
          <div class="section-title">3. Corrective Action Taken & Assigned Specialist</div>
          <div style="margin-bottom: 6px;">
            <span style="color: #64748b; font-weight: 700;">Assigned Mechanic:</span> <strong>${record.assignedMechanic}</strong> ${record.mechanicPhone ? `(${record.mechanicPhone})` : ''}
          </div>
          <div>
            <span style="color: #64748b; font-weight: 700;">Action Performed:</span>
            <div style="margin-top: 2px; padding: 6px; background: #f8fafc; border-radius: 4px; border: 1px solid #e2e8f0;">${record.repairAction || 'Repair in progress on production floor.'}</div>
          </div>
        </div>

        <div class="section-box">
          <div class="section-title">4. Consumed Spare Parts & Maintenance Cost Summary</div>
          <table>
            <thead>
              <tr>
                <th style="width: 30px; text-align: center;">#</th>
                <th>Part Description</th>
                <th>Part Number</th>
                <th style="width: 60px; text-align: center;">Qty</th>
                <th style="width: 80px; text-align: right;">Unit Cost</th>
                <th style="width: 80px; text-align: right;">Total (USD)</th>
              </tr>
            </thead>
            <tbody>
              ${partsRows}
            </tbody>
          </table>
          <div style="display: flex; justify-content: flex-end; margin-top: 10px; font-size: 11px;">
            <div style="width: 250px; background: #f8fafc; padding: 8px; border-radius: 6px; border: 1px solid #e2e8f0;">
              <div style="display: flex; justify-content: space-between;"><span>Spare Parts Total:</span> <strong>$${(record.sparePartsCostUSD || 0).toFixed(2)}</strong></div>
              <div style="display: flex; justify-content: space-between; margin-top: 3px;"><span>Labor Cost:</span> <strong>$${(record.laborCostUSD || 0).toFixed(2)}</strong></div>
              <div style="display: flex; justify-content: space-between; margin-top: 5px; padding-top: 4px; border-top: 1.5px solid #cbd5e1; font-weight: 900; color: #0284c7;">
                <span>Total Work Order Cost:</span> <span>$${(record.totalCostUSD || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        ${
          record.verifiedBy
            ? `
          <div style="padding: 8px 12px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; font-size: 11px; margin-top: 10px;">
            <strong style="color: #065f46;">Quality Verification & Sign-off:</strong> Verified and approved by <strong>${record.verifiedBy}</strong> on ${record.verificationTimestamp || 'Date recorded'}.
            ${record.verificationNotes ? `<div style="margin-top: 2px; color: #047857;">"${record.verificationNotes}"</div>` : ''}
          </div>
        `
            : ''
        }

        <div style="margin-top: 30px;">
          ${footerHtml}
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
