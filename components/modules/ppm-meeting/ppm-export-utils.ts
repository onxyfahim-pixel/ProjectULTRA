import { guardLargePdfExport, guardLargeExcelExport } from '@/lib/utils/large-export-guard';
import { PpmMeetingItem, PpmStatus } from '@/lib/types/modules';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';
import {
  loadPdfHeaderSettings,
  renderPdfHeaderHtml,
  getModuleExportConfig,
  renderPdfFooterSignaturesHtml,
} from '@/lib/pdf/pdf-header-store';
import { computePpmStats } from '@/lib/db/ppm-meetings-data';
import { collectPoNumbersFromPpm } from '@/lib/utils/order-lifecycle-utils';

/**
 * Download CSV helper
 */
export function downloadPpmCsv(
  fileName: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  try {
    const csvContent = [
      headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...rows.map((row) =>
        row
          .map((cell) => {
            const val = cell !== null && cell !== undefined ? String(cell) : '';
            return `"${val.replace(/"/g, '""')}"`;
          })
          .join(',')
      ),
    ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName.endsWith('.csv') ? fileName : `${fileName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (err) {
    console.error('Failed to download CSV:', err);
  }
}

/**
 * Export Excel/HTML Spreadsheet
 */
export function exportPpmSummaryExcel(
  meetings: PpmMeetingItem[],
  scopeLabel: string = 'All PPM Records'
): void {
  if (guardLargeExcelExport(meetings, 'Ppm Meeting', 'ppm_meeting')) return;
  const stats = computePpmStats(meetings);
  const rows = meetings
    .map((m, idx) => {
      const pos = collectPoNumbersFromPpm(m);
      const poDisplay = pos.length > 0 ? pos.join(', ') : m.poNumber;
      return `
    <tr>
      <td>${idx + 1}</td>
      <td>${m.meetingCode}</td>
      <td>${m.buyerName}</td>
      <td>${m.styleNumber}</td>
      <td>${poDisplay}${pos.length > 1 ? ` (${pos.length} POs)` : ''}</td>
      <td>${m.productName}</td>
      <td>${m.orderQuantity}</td>
      <td>${m.plannedProductionStartDate}</td>
      <td>${m.meetingDate}</td>
      <td>${m.status}</td>
      <td>${m.riskLevel || 'MEDIUM'}</td>
      <td>${(m.actionItems || []).length}</td>
      <td>${(m.checklist || []).filter((c) => c.status === 'APPROVED' || c.status === 'VERIFIED').length} / ${(m.checklist || []).length}</td>
      <td>${m.chairperson}</td>
    </tr>
  `;
    })
    .join('');

  const tableHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8"/>
        <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>PPM Register</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
        <style>
          th { background-color: #1e3a8a; color: #ffffff; font-weight: bold; }
          td { border: 0.5pt solid #cbd5e1; }
        </style>
      </head>
      <body>
        <h2>VALIANT GARMENTS QMS - PRE-PRODUCTION MEETING (PPM) MASTER REGISTER</h2>
        <p>Scope: ${scopeLabel} | Total Records: ${meetings.length} | Generated: ${new Date().toLocaleString()}</p>
        <p>Passed: ${stats.passedMeetings} | Pending Actions: ${stats.pendingActionsMeetings} | Overdue Actions: ${stats.overdueActions} | Checklist Compliance: ${stats.checklistComplianceRate}%</p>
        <table border="1">
          <thead>
            <tr>
              <th>#</th>
              <th>PPM Code</th>
              <th>Buyer</th>
              <th>Style No</th>
              <th>PO Number</th>
              <th>Product Description</th>
              <th>Order Qty</th>
              <th>Planned Start</th>
              <th>Meeting Date</th>
              <th>Status</th>
              <th>Risk Level</th>
              <th>Actions Count</th>
              <th>Checklist Score</th>
              <th>Chairperson</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `PPM_Meetings_Register_${new Date().toISOString().split('T')[0]}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Export Global PPM Meeting Master Register PDF (Landscape)
 */
export function exportPpmRegisterPdf(
  meetings: PpmMeetingItem[],
  scopeLabel: string = 'All PPM Records'
): void {
  meetings = guardLargePdfExport(meetings, 'Ppm Meeting', 'ppm_meeting');
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    erpToast('Please allow pop-ups to generate PDF exports.', 'warning', 'Popups Blocked');
    return;
  }

  const stats = computePpmStats(meetings);
  const pdfSettings = loadPdfHeaderSettings();
  const config = getModuleExportConfig(pdfSettings, 'ppm_meeting', 'register');
  const dynamicHeaderHtml = renderPdfHeaderHtml(
    pdfSettings,
    config.title || 'PRE-PRODUCTION MEETING (PPM) MASTER REGISTER',
    config.fullDocCode || 'PPM-REG',
    new Date().toISOString().split('T')[0],
    config.department || 'Quality Assurance & Technical Pre-Production'
  );

  const getStatusColor = (status: PpmStatus) => {
    switch (status) {
      case 'PASSED':
        return '#15803d';
      case 'CONDITIONAL_PASS':
        return '#0284c7';
      case 'ACTIONS_PENDING':
        return '#b45309';
      case 'REJECTED':
        return '#be123c';
      case 'SCHEDULED':
        return '#475569';
      default:
        return '#64748b';
    }
  };

  const getStatusBg = (status: PpmStatus) => {
    switch (status) {
      case 'PASSED':
        return '#dcfce7';
      case 'CONDITIONAL_PASS':
        return '#e0f2fe';
      case 'ACTIONS_PENDING':
        return '#fef3c7';
      case 'REJECTED':
        return '#ffe4e6';
      case 'SCHEDULED':
        return '#f1f5f9';
      default:
        return '#f8fafc';
    }
  };

  const rowsHtml = meetings
    .map((m, index) => {
      const checklistDone = (m.checklist || []).filter(
        (c) => c.status === 'APPROVED' || c.status === 'VERIFIED'
      ).length;
      const checklistTotal = (m.checklist || []).length;
      const actionsTotal = (m.actionItems || []).length;
      const actionsClosed = (m.actionItems || []).filter((a) => a.status === 'COMPLETED').length;
      const pos = collectPoNumbersFromPpm(m);
      const poDisplay = pos.length > 0 ? pos.join(', ') : m.poNumber;

      return `
        <tr>
          <td style="text-align: center; font-weight: bold;">${index + 1}</td>
          <td style="font-family: monospace; font-weight: bold; color: #1e3a8a;">${m.meetingCode}</td>
          <td style="font-weight: 600;">${m.buyerName}</td>
          <td style="font-family: monospace; font-weight: 700;">${m.styleNumber}</td>
          <td style="font-family: monospace;">
            ${poDisplay}
            ${pos.length > 1 ? `<div style="font-size: 6.5pt; font-weight: 700; color: #4338ca;">Combined (${pos.length} POs)</div>` : ''}
          </td>
          <td>${m.productName}</td>
          <td style="text-align: right; font-weight: bold;">${(m.orderQuantity || 0).toLocaleString()}</td>
          <td style="text-align: center; font-family: monospace;">${m.plannedProductionStartDate}</td>
          <td style="text-align: center;">${m.meetingDate}</td>
          <td style="text-align: center;">
            <span style="display: inline-block; padding: 2px 7px; border-radius: 10px; font-size: 7.5pt; font-weight: bold; background: ${getStatusBg(
              m.status
            )}; color: ${getStatusColor(m.status)};">
              ${m.status.replace(/_/g, ' ')}
            </span>
          </td>
          <td style="text-align: center; font-weight: 600;">${checklistDone}/${checklistTotal}</td>
          <td style="text-align: center;">
            <span style="font-weight: 700; color: ${actionsClosed === actionsTotal ? '#15803d' : '#b45309'};">
              ${actionsClosed}/${actionsTotal}
            </span>
          </td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>PPM Master Register - ${new Date().toISOString().slice(0, 10)}</title>
        <meta charset="utf-8" />
        <style>
          @page { size: landscape; margin: 10mm; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 14px;
            font-size: 8.5pt;
            line-height: 1.35;
          }
          .kpi-grid {
            display: grid;
            grid-template-columns: repeat(6, 1fr);
            gap: 10px;
            margin: 12px 0 14px 0;
          }
          .kpi-card {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 8px 10px;
            text-align: center;
          }
          .kpi-title {
            font-size: 7pt;
            text-transform: uppercase;
            font-weight: 700;
            color: #64748b;
          }
          .kpi-value {
            font-size: 13pt;
            font-weight: 800;
            color: #1e3a8a;
            margin-top: 2px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            font-size: 8pt;
          }
          th {
            background-color: #0f172a;
            color: #ffffff;
            font-weight: 700;
            text-align: left;
            padding: 6px 7px;
            border: 1px solid #0f172a;
            font-size: 7.5pt;
            text-transform: uppercase;
          }
          td {
            padding: 5px 7px;
            border: 1px solid #cbd5e1;
            vertical-align: middle;
          }
          tr:nth-child(even) { background-color: #f8fafc; }
          .footer-strip {
            margin-top: 18px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 7.5pt;
            color: #64748b;
            border-top: 1px solid #e2e8f0;
            padding-top: 8px;
          }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="margin-bottom: 12px; display: flex; gap: 8px;">
          <button onclick="window.print()" style="padding: 7px 16px; background: #2563eb; color: white; border: none; border-radius: 6px; font-weight: bold; cursor: pointer;">Print / Save as PDF</button>
          <button onclick="window.close()" style="padding: 7px 16px; background: #64748b; color: white; border: none; border-radius: 6px; cursor: pointer;">Close Window</button>
        </div>

        ${dynamicHeaderHtml}

        <div style="margin: 10px 0; font-size: 8pt; color: #475569; display: flex; justify-content: space-between;">
          <span><strong>Report Scope:</strong> ${scopeLabel}</span>
          <span><strong>Total PPM Sessions:</strong> ${meetings.length} Records</span>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-title">Total Meetings</div>
            <div class="kpi-value">${stats.totalMeetings}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Passed Full Bulk</div>
            <div class="kpi-value" style="color: #15803d;">${stats.passedMeetings}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Actions Pending</div>
            <div class="kpi-value" style="color: #b45309;">${stats.pendingActionsMeetings}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Checklist Compliance</div>
            <div class="kpi-value">${stats.checklistComplianceRate}%</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Action Resolution</div>
            <div class="kpi-value">${stats.actionResolutionRate}%</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Overdue Action Alerts</div>
            <div class="kpi-value" style="color: #be123c;">${stats.overdueActions}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 28px; text-align: center;">#</th>
              <th>PPM Code</th>
              <th>Buyer</th>
              <th>Style No</th>
              <th>PO Number</th>
              <th>Product Description</th>
              <th style="text-align: right;">Order Qty</th>
              <th style="text-align: center;">Planned Start</th>
              <th style="text-align: center;">PPM Date</th>
              <th style="text-align: center;">Status</th>
              <th style="text-align: center;">Checklist</th>
              <th style="text-align: center;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="footer-strip">
          <span>VALIANT GARMENTS QMS ERP • Pre-Production Meeting Management Register</span>
          <span>Certified ISO 9001:2026 Pre-Production Quality Gate</span>
          <span>Page 1 of 1</span>
        </div>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

/**
 * Export Comprehensive Single PPM Quality Assurance Dossier PDF (Portrait)
 */
export function exportPpmSinglePdf(
  meeting: PpmMeetingItem,
  options: {
    includePhotos?: boolean;
    includeSignatures?: boolean;
    includeChecklist?: boolean;
  } = { includePhotos: true, includeSignatures: true, includeChecklist: true }
): void {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    erpToast('Please allow pop-ups to generate PDF exports.', 'warning', 'Popups Blocked');
    return;
  }

  const pdfSettings = loadPdfHeaderSettings();
  const config = getModuleExportConfig(pdfSettings, 'ppm_meeting', 'single');
  const dynamicHeaderHtml = renderPdfHeaderHtml(
    pdfSettings,
    `PRE-PRODUCTION MEETING (PPM) DOSSIER — ${meeting.styleNumber}`,
    `${meeting.meetingCode}`,
    meeting.meetingDate,
    config.department || 'Quality Assurance & Technical Pre-Production'
  );

  const signaturesHtml = renderPdfFooterSignaturesHtml(
    pdfSettings,
    { moduleKey: 'ppm_meeting', dateStr: meeting.meetingDate }
  );

  const linkedPos = collectPoNumbersFromPpm(meeting);
  const poDisplay = linkedPos.length > 0 ? linkedPos.join(', ') : meeting.poNumber;
  const combinedOrdersList = meeting.combinedOrders || [];
  const combinedOrdersTableHtml =
    combinedOrdersList.length > 1
      ? `
      <h3>Combined Purchase Orders Covered in This PPM (${combinedOrdersList.length} POs)</h3>
      <table>
        <thead>
          <tr>
            <th style="width: 24px; text-align: center;">#</th>
            <th>PO Number</th>
            <th>Buyer</th>
            <th>Style #</th>
            <th>Product Description</th>
            <th style="text-align: right;">Order Qty</th>
            <th style="text-align: center;">Planned Start</th>
            <th style="text-align: center;">Ship Date</th>
          </tr>
        </thead>
        <tbody>
          ${combinedOrdersList
            .map(
              (co, idx) => `
            <tr>
              <td style="text-align: center; font-weight: bold;">${idx + 1}</td>
              <td style="font-family: monospace; font-weight: 700; color: #3730a3;">${co.poNumber}</td>
              <td>${co.buyerName || meeting.buyerName}</td>
              <td style="font-family: monospace;">${co.styleNumber || meeting.styleNumber}</td>
              <td>${co.productName || '-'}</td>
              <td style="text-align: right; font-family: monospace; font-weight: 700;">${(co.orderQuantity || 0).toLocaleString()} pcs</td>
              <td style="text-align: center; font-family: monospace;">${co.plannedProductionStartDate || meeting.plannedProductionStartDate || '-'}</td>
              <td style="text-align: center; font-family: monospace;">${co.shipDate || '-'}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `
      : '';

  // Attendees HTML
  const attendeesHtml = (meeting.attendance || [])
    .map(
      (a, i) => `
      <tr>
        <td style="text-align: center; font-weight: bold;">${i + 1}</td>
        <td style="font-weight: 600;">${a.name}</td>
        <td>${a.department}</td>
        <td>${a.designation}</td>
        <td style="text-align: center;">
          <span style="font-weight: bold; color: ${a.status === 'PRESENT' ? '#15803d' : '#be123c'};">
            ${a.status}
          </span>
        </td>
        <td style="text-align: center; font-family: monospace; font-size: 7.5pt; color: #1e3a8a;">
          ${a.signedOff ? '✓ SIGNED' : 'PENDING'}
        </td>
        <td style="font-size: 7.5pt; color: #475569;">${a.remarks || '-'}</td>
      </tr>
    `
    )
    .join('');

  // Checklist categorized HTML
  const checklistHtml = (meeting.checklist || [])
    .map(
      (c, i) => `
      <tr>
        <td style="text-align: center; font-weight: bold;">${i + 1}</td>
        <td style="font-size: 7.5pt; color: #475569; text-transform: uppercase; font-weight: 700;">${c.categoryTitle}</td>
        <td style="font-weight: 700; color: #0f172a;">${c.itemTitle}</td>
        <td style="text-align: center;">
          <span style="
            display: inline-block; padding: 2px 7px; border-radius: 8px; font-size: 7pt; font-weight: 800;
            background: ${c.status === 'APPROVED' ? '#dcfce7' : c.status === 'VERIFIED' ? '#e0f2fe' : c.status === 'REJECTED' ? '#ffe4e6' : '#fef3c7'};
            color: ${c.status === 'APPROVED' ? '#15803d' : c.status === 'VERIFIED' ? '#0369a1' : c.status === 'REJECTED' ? '#be123c' : '#b45309'};
          ">
            ${c.status}
          </span>
        </td>
        <td style="font-size: 7.5pt;">${c.verifiedBy || '-'}</td>
        <td style="font-size: 7.5pt;">${c.observations || '-'}</td>
        <td style="font-size: 7.5pt; color: #1e3a8a;">${c.buyerComments || '-'}</td>
      </tr>
    `
    )
    .join('');

  // Action Items HTML
  const actionsHtml = (meeting.actionItems || [])
    .map(
      (act, i) => `
      <tr>
        <td style="text-align: center; font-weight: bold;">${i + 1}</td>
        <td style="font-weight: 600;">${act.discussionPoint}</td>
        <td style="font-weight: 700; color: #1e3a8a;">${act.decision}</td>
        <td>${act.responsiblePerson} <span style="font-size: 7pt; color: #64748b;">(${act.department})</span></td>
        <td style="text-align: center; font-family: monospace; font-weight: bold;">${act.deadline}</td>
        <td style="text-align: center;">
          <span style="
            display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 7pt; font-weight: 800;
            background: ${act.priority === 'CRITICAL' ? '#fee2e2' : act.priority === 'HIGH' ? '#ffedd5' : '#f1f5f9'};
            color: ${act.priority === 'CRITICAL' ? '#b91c1c' : act.priority === 'HIGH' ? '#c2410c' : '#475569'};
          ">
            ${act.priority}
          </span>
        </td>
        <td style="text-align: center;">
          <span style="
            display: inline-block; padding: 2px 7px; border-radius: 8px; font-size: 7pt; font-weight: 800;
            background: ${act.status === 'COMPLETED' ? '#dcfce7' : act.status === 'OVERDUE' ? '#ffe4e6' : '#fef3c7'};
            color: ${act.status === 'COMPLETED' ? '#15803d' : act.status === 'OVERDUE' ? '#be123c' : '#b45309'};
          ">
            ${act.status}
          </span>
        </td>
        <td style="font-size: 7.5pt; color: #475569;">${act.supportingEvidence || '-'}</td>
      </tr>
    `
    )
    .join('');

  // Photos HTML
  const photosHtml =
    options.includePhotos && (meeting.photos || []).length > 0
      ? `
      <div style="margin-top: 18px; page-break-inside: avoid;">
        <h3 style="font-size: 9.5pt; text-transform: uppercase; font-weight: 800; color: #1e3a8a; border-bottom: 1.5pt solid #cbd5e1; padding-bottom: 4px; margin-bottom: 10px;">
          5. Meeting Photo Attachments & Technical Mockups (${meeting.photos.length} Attached)
        </h3>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
          ${meeting.photos
            .map(
              (p) => `
            <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px; background: #f8fafc; text-align: center;">
              <img src="${p.url}" alt="${p.title}" style="max-height: 120px; max-width: 100%; object-fit: cover; border-radius: 4px; margin-bottom: 4px;" onerror="this.style.display='none'"/>
              <div style="font-weight: 700; font-size: 7.5pt; color: #0f172a;">${p.title}</div>
              <div style="font-size: 7pt; color: #64748b; margin-top: 2px;">${p.caption}</div>
              <span style="display: inline-block; font-size: 6.5pt; font-weight: bold; padding: 1px 5px; background: #e2e8f0; border-radius: 4px; margin-top: 3px;">
                ${p.category.replace(/_/g, ' ')}
              </span>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
      : '';

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>PPM Dossier - ${meeting.meetingCode} (${meeting.styleNumber})</title>
        <meta charset="utf-8" />
        <style>
          @page { size: portrait; margin: 10mm; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 14px;
            font-size: 8.5pt;
            line-height: 1.35;
          }
          .spec-box {
            background-color: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 10px;
            margin: 10px 0 14px 0;
            display: grid;
            grid-template-columns: 2fr 1fr;
            gap: 12px;
          }
          .spec-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 6px 14px;
            font-size: 8pt;
          }
          .spec-item { display: flex; flex-direction: column; }
          .spec-label { font-size: 7pt; text-transform: uppercase; font-weight: bold; color: #64748b; }
          .spec-value { font-weight: 700; color: #0f172a; }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
            margin-bottom: 14px;
            font-size: 8pt;
          }
          th {
            background-color: #0f172a;
            color: #ffffff;
            font-weight: 700;
            text-align: left;
            padding: 5px 6px;
            border: 1px solid #0f172a;
            font-size: 7.5pt;
            text-transform: uppercase;
          }
          td {
            padding: 4px 6px;
            border: 1px solid #cbd5e1;
            vertical-align: top;
          }
          tr:nth-child(even) { background-color: #f8fafc; }
          h3 {
            font-size: 9pt;
            text-transform: uppercase;
            font-weight: 800;
            color: #1e3a8a;
            border-bottom: 1.5pt solid #cbd5e1;
            padding-bottom: 4px;
            margin: 14px 0 6px 0;
          }
          .summary-card {
            background: #eff6ff;
            border: 1px solid #bfdbfe;
            border-radius: 6px;
            padding: 8px 12px;
            margin: 10px 0;
            font-size: 8pt;
          }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="margin-bottom: 12px; display: flex; gap: 8px;">
          <button onclick="window.print()" style="padding: 7px 16px; background: #2563eb; color: white; border: none; border-radius: 6px; font-weight: bold; cursor: pointer;">Print / Save as PDF</button>
          <button onclick="window.close()" style="padding: 7px 16px; background: #64748b; color: white; border: none; border-radius: 6px; cursor: pointer;">Close Window</button>
        </div>

        ${dynamicHeaderHtml}

        <!-- Order & Meeting Specs Card -->
        <div class="spec-box">
          <div class="spec-grid">
            <div class="spec-item">
              <span class="spec-label">Buyer Name & Brand</span>
              <span class="spec-value">${meeting.buyerName} ${meeting.brand ? `• ${meeting.brand}` : ''}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Style Number & Description</span>
              <span class="spec-value" style="color: #1e3a8a;">${meeting.styleNumber} — ${meeting.productName}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">${linkedPos.length > 1 ? `Combined PO Numbers (${linkedPos.length} POs)` : 'PO / Order Number'}</span>
              <span class="spec-value" style="font-family: monospace;">${poDisplay}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Order Quantity & FOB</span>
              <span class="spec-value">${(meeting.orderQuantity || 0).toLocaleString()} pcs ${meeting.fobPrice ? `@ $${meeting.fobPrice.toFixed(2)}` : ''}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Planned Production Start Date</span>
              <span class="spec-value" style="color: #0284c7;">${meeting.plannedProductionStartDate}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Ex-Factory Ship Date</span>
              <span class="spec-value">${meeting.shipDate || '-'}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Quality Standard & Tolerance</span>
              <span class="spec-value">${meeting.qualityStandard}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Meeting Date, Venue & Chair</span>
              <span class="spec-value">${meeting.meetingDate} (${meeting.meetingTime}) • ${meeting.venue} • ${meeting.chairperson}</span>
            </div>
          </div>
          <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; border-left: 1px solid #cbd5e1; padding-left: 10px;">
            <div style="font-size: 7.5pt; font-weight: bold; text-transform: uppercase; color: #64748b; margin-bottom: 4px;">PPM Gate Status</div>
            <div style="padding: 6px 14px; border-radius: 12px; font-weight: 800; font-size: 10pt; text-align: center; background: ${
              meeting.status === 'PASSED' ? '#dcfce7' : meeting.status === 'CONDITIONAL_PASS' ? '#e0f2fe' : '#fef3c7'
            }; color: ${
              meeting.status === 'PASSED' ? '#15803d' : meeting.status === 'CONDITIONAL_PASS' ? '#0369a1' : '#b45309'
            };">
              ${meeting.status.replace(/_/g, ' ')}
            </div>
            <div style="font-size: 7pt; color: #64748b; margin-top: 4px;">Risk Level: <strong>${meeting.riskLevel || 'MEDIUM'}</strong></div>
          </div>
        </div>

        ${combinedOrdersTableHtml}

        ${
          meeting.summaryDecision
            ? `
          <div class="summary-card">
            <strong style="color: #1e3a8a;">Executive Committee Decision:</strong> ${meeting.summaryDecision}
          </div>
        `
            : ''
        }

        <!-- 1. Attendance Roster -->
        <h3>1. Multi-Department Attendance Roster (${(meeting.attendance || []).length} Officials)</h3>
        <table>
          <thead>
            <tr>
              <th style="width: 24px; text-align: center;">#</th>
              <th>Full Name</th>
              <th>Department</th>
              <th>Designation</th>
              <th style="text-align: center;">Status</th>
              <th style="text-align: center;">Sign-off</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${attendeesHtml}
          </tbody>
        </table>

        <!-- 2. Pre-Production 11 Checklist Categories -->
        ${
          options.includeChecklist
            ? `
          <h3>2. Pre-Production Technical Checklist (11 Essential Categories)</h3>
          <table>
            <thead>
              <tr>
                <th style="width: 24px; text-align: center;">#</th>
                <th style="width: 110px;">Category</th>
                <th>Checklist Item</th>
                <th style="width: 75px; text-align: center;">Status</th>
                <th style="width: 100px;">Verified By</th>
                <th>Observations / Specifics</th>
                <th>Buyer Comments</th>
              </tr>
            </thead>
            <tbody>
              ${checklistHtml}
            </tbody>
          </table>
        `
            : ''
        }

        <!-- 3. Discussion Points, Decisions & Action Tracking -->
        <h3>3. Meeting Minutes & Action Tracking (${(meeting.actionItems || []).length} Actions)</h3>
        <table>
          <thead>
            <tr>
              <th style="width: 24px; text-align: center;">#</th>
              <th>Discussion Point / Issue</th>
              <th>Agreed Decision & Preventive Action</th>
              <th>Responsible</th>
              <th style="text-align: center;">Deadline</th>
              <th style="text-align: center;">Priority</th>
              <th style="text-align: center;">Status</th>
              <th>Supporting Evidence</th>
            </tr>
          </thead>
          <tbody>
            ${actionsHtml}
          </tbody>
        </table>

        ${photosHtml}

        <!-- 4. Multi-Stakeholder Official Signatures Block -->
        ${
          options.includeSignatures
            ? `
          <div style="margin-top: 18px; page-break-inside: avoid;">
            <h3>4. Pre-Production Endorsement & Sign-off Block</h3>
            ${signaturesHtml}
          </div>
        `
            : ''
        }
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
