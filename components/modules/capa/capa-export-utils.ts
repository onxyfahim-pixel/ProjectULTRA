import { guardLargePdfExport, guardLargeExcelExport } from '@/lib/utils/large-export-guard';
import { CapaItem } from '@/lib/types/modules';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';
import { loadPdfHeaderSettings, renderPdfHeaderHtml, getModuleExportConfig } from '@/lib/pdf/pdf-header-store';

/**
 * Normalized evidence photo item for CAPA PDF & Excel exports
 */
export interface CapaPhotoEvidenceItem {
  id: string;
  url: string;
  caption: string;
  timestamp: string;
  type: 'ROOT_CAUSE' | 'BEFORE' | 'AFTER' | 'COMPLETION' | string;
  sourceSection?: string;
}

/**
 * Extract all photographic evidence attached to a CAPA item
 * Across: issues[].evidenceImage, rcaEvidenceImages, completionEvidenceImages, and generic photos
 */
export function getAllCapaPhotos(capa: CapaItem): CapaPhotoEvidenceItem[] {
  const photos: CapaPhotoEvidenceItem[] = [];
  const seenUrls = new Set<string>();

  // 1. Issue-level evidence photos
  if (Array.isArray(capa.issues)) {
    capa.issues.forEach((iss, idx) => {
      const imgUrl = iss?.evidenceImage?.trim();
      if (imgUrl && !seenUrls.has(imgUrl)) {
        seenUrls.add(imgUrl);
        photos.push({
          id: `iss-photo-${iss.id || idx}`,
          url: imgUrl,
          caption: iss.evidenceCaption?.trim() || `Issue #${idx + 1}: ${iss.issueTitle}`,
          timestamp: iss.targetDate || capa.dateRaised || 'Recorded',
          type: 'ROOT_CAUSE',
          sourceSection: `Issue #${idx + 1} (${iss.category || 'Quality Finding'})`,
        });
      }
    });
  }

  // 2. D4 Root Cause / Investigation Evidence Images
  if (Array.isArray(capa.rcaEvidenceImages)) {
    capa.rcaEvidenceImages.forEach((img, idx) => {
      const imgUrl = img?.url?.trim();
      if (imgUrl && !seenUrls.has(imgUrl)) {
        seenUrls.add(imgUrl);
        photos.push({
          id: img.id || `rca-img-${idx}`,
          url: imgUrl,
          caption: img.caption?.trim() || 'Root Cause & Investigation Evidence',
          timestamp: img.timestamp || capa.dateRaised || '',
          type: img.type || 'ROOT_CAUSE',
          sourceSection: 'D4 Root Cause Investigation',
        });
      }
    });
  }

  // 3. D8 Completion / Verification Evidence Images
  if (Array.isArray(capa.completionEvidenceImages)) {
    capa.completionEvidenceImages.forEach((img, idx) => {
      const imgUrl = img?.url?.trim();
      if (imgUrl && !seenUrls.has(imgUrl)) {
        seenUrls.add(imgUrl);
        photos.push({
          id: img.id || `comp-img-${idx}`,
          url: imgUrl,
          caption: img.caption?.trim() || 'Corrective Action Verification & Implementation',
          timestamp: img.timestamp || capa.actualCompletionDate || capa.verificationDate || '',
          type: img.type || 'COMPLETION',
          sourceSection: 'D8 Effectiveness & Verification',
        });
      }
    });
  }

  // 4. Any generic or legacy photos / evidenceImages
  const anyCapa = capa as any;
  if (Array.isArray(anyCapa.photos)) {
    anyCapa.photos.forEach((p: any, idx: number) => {
      const imgUrl = (typeof p === 'string' ? p : p?.url)?.trim();
      if (imgUrl && !seenUrls.has(imgUrl)) {
        seenUrls.add(imgUrl);
        photos.push({
          id: p?.id || `gen-photo-${idx}`,
          url: imgUrl,
          caption: (typeof p === 'object' && p?.caption ? p.caption : `Evidence Photo #${idx + 1}`).trim(),
          timestamp: (typeof p === 'object' && p?.timestamp ? p.timestamp : '') || '',
          type: (typeof p === 'object' && p?.type ? p.type : 'BEFORE'),
          sourceSection: 'Attached Audit Evidence',
        });
      }
    });
  }

  if (Array.isArray(anyCapa.evidenceImages)) {
    anyCapa.evidenceImages.forEach((p: any, idx: number) => {
      const imgUrl = (typeof p === 'string' ? p : p?.url)?.trim();
      if (imgUrl && !seenUrls.has(imgUrl)) {
        seenUrls.add(imgUrl);
        photos.push({
          id: p?.id || `ev-photo-${idx}`,
          url: imgUrl,
          caption: (typeof p === 'object' && p?.caption ? p.caption : `Evidence Photo #${idx + 1}`).trim(),
          timestamp: (typeof p === 'object' && p?.timestamp ? p.timestamp : '') || '',
          type: (typeof p === 'object' && p?.type ? p.type : 'BEFORE'),
          sourceSection: 'Attached Audit Evidence',
        });
      }
    });
  }

  return photos;
}

/**
 * Compute summary KPIs for CAPA module
 */
export function computeCapaKpis(capas: CapaItem[]) {
  const total = capas.length;
  const closed = capas.filter((c) => c.status === 'CLOSED').length;
  const inProgress = capas.filter((c) => c.status === 'IN_PROGRESS').length;
  const verificationPending = capas.filter((c) => c.status === 'VERIFICATION_PENDING').length;
  const open = capas.filter((c) => c.status === 'OPEN').length;
  const critical = capas.filter((c) => c.severity === 'CRITICAL').length;
  const major = capas.filter((c) => c.severity === 'MAJOR').length;
  const minor = capas.filter((c) => c.severity === 'MINOR').length;
  const closedRate = total > 0 ? Math.round((closed / total) * 100) : 0;
  const effectivenessVerifiedCount = capas.filter((c) => c.effectivenessVerified).length;
  const departmentsCount = new Set(capas.map((c) => c.department).filter(Boolean)).size;
  const withPhotosCount = capas.filter((c) => getAllCapaPhotos(c).length > 0).length;

  return {
    total,
    closed,
    inProgress,
    verificationPending,
    open,
    critical,
    major,
    minor,
    closedRate,
    effectivenessVerifiedCount,
    departmentsCount,
    withPhotosCount,
  };
}

/**
 * Helper to download CSV
 */
export function downloadCapaCsv(
  fileName: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  try {
    const csvContent = [
      headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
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
 * Export official printable / PDF CAPA master register
 */
export function exportCapaSummaryPdf(
  capas: CapaItem[],
  scopeLabel: string = 'All Active CAPA Records'
): void {
  capas = guardLargePdfExport(capas, 'Capa', 'capa');
  try {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      erpToast('Please allow popups to generate the printable PDF report.', 'warning', 'Popups Blocked');
      return;
    }

    const pdfSettings = loadPdfHeaderSettings();
    const exportConfig = getModuleExportConfig(pdfSettings, 'capa', 'register');
    const docCode = exportConfig.fullDocCode;
    const kpis = computeCapaKpis(capas);

    const dynamicHeaderHtml = renderPdfHeaderHtml(
      pdfSettings,
      exportConfig.title,
      docCode,
      new Date().toISOString().split('T')[0],
      exportConfig.department
    );

    const rowsHtml = capas
      .map((c, idx) => {
        const photos = getAllCapaPhotos(c);
        const photoCellHtml =
          photos.length > 0
            ? `
            <div style="display:flex; align-items:center; gap:5px;">
              <img src="${photos[0].url}" alt="Evidence" style="width:24px; height:24px; object-fit:cover; border-radius:3px; border:1px solid #cbd5e1; flex-shrink:0;" onerror="this.style.display='none'" />
              <span style="font-size:8.5px; font-weight:700; color:#0369a1; background:#e0f2fe; border:1px solid #bae6fd; padding:1px 5px; border-radius:3px; white-space:nowrap;">
                ${photos.length} photo${photos.length > 1 ? 's' : ''}
              </span>
            </div>`
            : `<span style="color:#94a3b8; font-size:9px;">None</span>`;

        return `
        <tr style="background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="font-family:monospace; font-weight:700; color:#1e3a8a;">${c.capaNumber}</td>
          <td style="font-weight:600; color:#0f172a;">${c.issueTitle}</td>
          <td><span style="display:inline-block; padding:1px 6px; font-size:9px; font-weight:600; border-radius:4px; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;">${c.source.replace(/_/g, ' ')}</span></td>
          <td style="color:#475569;">${c.department || 'QA General'}</td>
          <td>
            <span style="display:inline-block; padding:1px 6px; font-size:9px; font-weight:700; border-radius:4px; ${
              c.severity === 'CRITICAL'
                ? 'background:#fef2f2; color:#b91c1c; border:1px solid #fecaca;'
                : c.severity === 'MAJOR'
                ? 'background:#fffbeb; color:#b45309; border:1px solid #fde68a;'
                : 'background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;'
            }">
              ${c.severity || 'MAJOR'}
            </span>
          </td>
          <td style="color:#334155; font-size:9.5px;">${c.responsiblePerson}</td>
          <td style="color:#64748b; font-family:monospace; font-size:9px;">${c.targetCompletionDate}</td>
          <td style="color:#475569; font-size:9px; max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${c.rootCause || '-'}</td>
          <td>${photoCellHtml}</td>
          <td>
            <span style="display:inline-block; padding:1px 6px; font-size:9px; font-weight:700; border-radius:4px; ${
              c.status === 'CLOSED'
                ? 'background:#ecfdf5; color:#047857; border:1px solid #a7f3d0;'
                : c.status === 'VERIFICATION_PENDING'
                ? 'background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;'
                : c.status === 'IN_PROGRESS'
                ? 'background:#fffbeb; color:#b45309; border:1px solid #fde68a;'
                : 'background:#fef2f2; color:#b91c1c; border:1px solid #fecaca;'
            }">
              ${c.status.replace(/_/g, ' ')}
            </span>
          </td>
        </tr>`;
      })
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>CAPA Master Register - ${docCode}</title>
          <meta charset="utf-8" />
          <style>
            @page { size: A4 landscape; margin: 10mm; }
            * { box-sizing: border-box; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
              color: #0f172a; margin: 0; padding: 14px; font-size: 11px; background: #fff;
            }
            .print-btn-bar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 12px; }
            .print-btn { background: #1e3a8a; color: #fff; border: none; padding: 6px 14px; font-weight: 600; border-radius: 6px; cursor: pointer; font-size: 11px; }
            .print-btn:hover { background: #1d4ed8; }
            .kpi-strip { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin: 12px 0 16px 0; }
            .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; text-align: center; }
            .kpi-lbl { font-size: 9px; text-transform: uppercase; font-weight: 700; color: #64748b; }
            .kpi-val { font-size: 17px; font-weight: 800; color: #0f172a; margin-top: 2px; }
            .data-table { width: 100%; border-collapse: collapse; font-size: 10px; margin-top: 10px; }
            .data-table th { background: #1e293b; color: #fff; padding: 6px 8px; text-align: left; border: 1px solid #0f172a; font-weight: 700; font-size: 9.5px; }
            .data-table td { padding: 5px 8px; border: 1px solid #e2e8f0; vertical-align: middle; }
            .sign-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-top: 26px; border-top: 1px solid #cbd5e1; padding-top: 14px; page-break-inside: avoid; }
            .sign-col { text-align: center; }
            .sign-line { border-bottom: 1.5px solid #475569; height: 26px; margin-bottom: 4px; }
            .sign-role { font-size: 9px; font-weight: 700; text-transform: uppercase; color: #334155; }
            .sign-dept { font-size: 8px; color: #64748b; }
            @media print { .print-btn-bar { display: none !important; } body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="print-btn-bar">
            <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
            <button class="print-btn" style="background:#64748b;" onclick="window.close()">Close Window</button>
          </div>
          ${dynamicHeaderHtml}
          <div style="background:#eff6ff; border:1px solid #bfdbfe; padding:6px 12px; border-radius:6px; font-size:10px; font-weight:600; color:#1e40af; margin-bottom:10px;">
            Export Scope: ${scopeLabel} • Record Count: ${capas.length} Files • ${kpis.withPhotosCount} Files with Photographic Evidence Attached • Generated: ${new Date().toLocaleString()}
          </div>
          <div class="kpi-strip">
            <div class="kpi-card"><div class="kpi-lbl">Total CAPA Files</div><div class="kpi-val">${kpis.total}</div></div>
            <div class="kpi-card" style="background:#f0fdf4; border-color:#bbf7d0;"><div class="kpi-lbl" style="color:#166534;">Closed &amp; Verified</div><div class="kpi-val" style="color:#166534;">${kpis.closed}</div></div>
            <div class="kpi-card" style="background:#fffbeb; border-color:#fde68a;"><div class="kpi-lbl" style="color:#854d0e;">In Progress</div><div class="kpi-val" style="color:#854d0e;">${kpis.inProgress}</div></div>
            <div class="kpi-card" style="background:#fef2f2; border-color:#fecaca;"><div class="kpi-lbl" style="color:#991b1b;">Critical Priority</div><div class="kpi-val" style="color:#991b1b;">${kpis.critical}</div></div>
            <div class="kpi-card"><div class="kpi-lbl">Resolution Rate</div><div class="kpi-val">${kpis.closedRate}%</div></div>
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:10%;">CAPA Ref</th>
                <th style="width:22%;">Issue Title</th>
                <th style="width:11%;">Trigger Source</th>
                <th style="width:10%;">Department</th>
                <th style="width:7%;">Severity</th>
                <th style="width:10%;">Lead</th>
                <th style="width:8%;">Target Date</th>
                <th style="width:12%;">Root Cause</th>
                <th style="width:10%;">Attached Photos</th>
                <th style="width:10%;">8D Status</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
          <div class="sign-strip">
            <div class="sign-col"><div class="sign-line"></div><div class="sign-role">CAPA Coordinator</div><div class="sign-dept">Quality Assurance DGM</div></div>
            <div class="sign-col"><div class="sign-line"></div><div class="sign-role">Responsible Lead</div><div class="sign-dept">Department In-Charge</div></div>
            <div class="sign-col"><div class="sign-line"></div><div class="sign-role">Quality Head (QMS)</div><div class="sign-dept">Quality Assurance Head</div></div>
            <div class="sign-col"><div class="sign-line"></div><div class="sign-role">General Manager</div><div class="sign-dept">Factory Operations</div></div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } catch (err) {
    console.error('Failed to export CAPA register PDF:', err);
  }
}

/**
 * Export CAPA master register as styled Excel workbook (.xls)
 */
export function exportCapaSummaryExcel(
  capas: CapaItem[],
  scopeLabel: string = 'All Active CAPA Records'
): void {
  if (guardLargeExcelExport(capas, 'Capa', 'capa')) return;
  try {
    const pdfSettings = loadPdfHeaderSettings();
    const kpis = computeCapaKpis(capas);
    const companyName = pdfSettings.companyName || 'Valiant Garments Manufacturing Ltd.';

    const rowsHtml = capas
      .map((c, idx) => {
        const photos = getAllCapaPhotos(c);
        return `
        <tr>
          <td style="font-weight:bold; color:#1e3a8a; border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.capaNumber}</td>
          <td style="font-weight:600; border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.issueTitle}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.source}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.department || 'QA'}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:bold; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.severity || 'MAJOR'}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.responsiblePerson}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.targetCompletionDate}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.rootCause || '-'}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${photos.length > 0 ? `${photos.length} Photo(s)` : 'None'}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:bold; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.status}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${c.effectivenessVerified ? 'YES' : 'NO'}</td>
        </tr>`;
      })
      .join('');

    const excelTemplate = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
          <style>
            body { font-family: Calibri, Arial, sans-serif; font-size: 10pt; color: #0f172a; }
            table { border-collapse: collapse; }
          </style>
        </head>
        <body>
          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr><td colspan="11" style="font-size:16pt; font-weight:bold; color:#1e3a8a; padding:8px 0;">${companyName}</td></tr>
            <tr><td colspan="11" style="font-size:12pt; font-weight:bold; color:#0f172a;">CAPA 8D Corrective &amp; Preventive Action Master Register</td></tr>
            <tr><td colspan="11" style="font-size:9pt; color:#64748b; padding-bottom:8px;">Scope: ${scopeLabel} | Total: ${capas.length} Files | ${kpis.withPhotosCount} With Attached Photos | Generated: ${new Date().toLocaleString()}</td></tr>
          </table>
          <table style="width:100%; border-collapse:collapse; margin-bottom:15px;">
            <tr>
              <td colspan="2" style="background:#eff6ff; border:1px solid #93c5fd; padding:8px; text-align:center;"><div style="font-size:9pt; color:#1e40af;">Total CAPA</div><div style="font-size:14pt; font-weight:bold; color:#1e3a8a;">${kpis.total}</div></td>
              <td colspan="2" style="background:#ecfdf5; border:1px solid #86efac; padding:8px; text-align:center;"><div style="font-size:9pt; color:#065f46;">Closed &amp; Verified</div><div style="font-size:14pt; font-weight:bold; color:#047857;">${kpis.closed}</div></td>
              <td colspan="2" style="background:#fffbeb; border:1px solid #fde68a; padding:8px; text-align:center;"><div style="font-size:9pt; color:#92400e;">In Progress</div><div style="font-size:14pt; font-weight:bold; color:#b45309;">${kpis.inProgress}</div></td>
              <td colspan="2" style="background:#fef2f2; border:1px solid #fca5a5; padding:8px; text-align:center;"><div style="font-size:9pt; color:#991b1b;">Critical</div><div style="font-size:14pt; font-weight:bold; color:#dc2626;">${kpis.critical}</div></td>
              <td colspan="3" style="background:#f8fafc; border:1px solid #cbd5e1; padding:8px; text-align:center;"><div style="font-size:9pt; color:#334155;">Resolution Rate</div><div style="font-size:14pt; font-weight:bold; color:#1e293b;">${kpis.closedRate}%</div></td>
            </tr>
          </table>
          <table style="width:100%; border-collapse:collapse;">
            <thead>
              <tr style="background:#1e293b; color:#ffffff;">
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">CAPA Ref</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Issue Title</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Source</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Department</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Severity</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Responsible Lead</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Target Date</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Root Cause</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Evidence Photos</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Status</th>
                <th style="padding:6px 8px; border:1px solid #0f172a; text-align:left;">Verified</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </body>
      </html>
    `;

    const blob = new Blob([excelTemplate], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `capa_master_register_${new Date().toISOString().split('T')[0]}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    console.error('Failed to export CAPA register Excel:', err);
  }
}

/**
 * Export single CAPA 8D resolution report as official printable / PDF
 * Now includes all attached photographic evidence:
 * - Inline RCA / investigation photos in D4
 * - Inline completion / verification photos in D8
 * - Comprehensive photographic evidence gallery annex before sign-offs
 */
export function exportSingleCapaPdf(capa: CapaItem): void {
  try {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      erpToast('Please allow popups to generate the printable report.', 'warning', 'Popups Blocked');
      return;
    }

    const pdfSettings = loadPdfHeaderSettings();
    const exportConfig = getModuleExportConfig(pdfSettings, 'capa', 'single', capa.capaNumber);
    const docCode = exportConfig.fullDocCode;

    // Collect all attached evidence photos
    const allPhotos = getAllCapaPhotos(capa);
    const rcaPhotos = allPhotos.filter(
      (p) =>
        p.type === 'ROOT_CAUSE' ||
        p.type === 'BEFORE' ||
        p.sourceSection?.includes('D4') ||
        p.sourceSection?.includes('Issue')
    );
    const completionPhotos = allPhotos.filter(
      (p) =>
        p.type === 'AFTER' ||
        p.type === 'COMPLETION' ||
        p.sourceSection?.includes('D8')
    );

    const dynamicHeaderHtml = renderPdfHeaderHtml(
      pdfSettings,
      `${exportConfig.title}: ${capa.capaNumber}`,
      docCode,
      capa.dateRaised || new Date().toISOString().split('T')[0],
      `${exportConfig.department} • ISO 9001:2026 Clause 10.2`
    );

    // Build normalized issues list for the detailed issue table
    const issueItems = (Array.isArray(capa.issues) && capa.issues.length > 0)
      ? capa.issues.map((iss, idx) => ({
          index: idx + 1,
          title: iss.issueTitle || `Non-Conformance Finding #${idx + 1}`,
          category: iss.category || 'Quality Finding',
          severity: iss.severity || capa.severity || 'MAJOR',
          description: iss.description?.trim() || '',
          correctiveAction: iss.correctiveAction?.trim() || '',
          preventiveAction: iss.preventiveAction?.trim() || '',
          owner: iss.responsiblePerson?.trim() || capa.responsiblePerson || 'QA In-Charge',
          targetDate: iss.targetDate?.trim() || capa.targetCompletionDate || 'Recorded',
          status: iss.status || capa.status || 'OPEN',
          evidenceImage: iss.evidenceImage?.trim() || undefined,
          evidenceCaption: iss.evidenceCaption?.trim() || `Issue #${idx + 1} Photographic Evidence`,
        }))
      : [
          {
            index: 1,
            title: capa.issueTitle || 'Non-Conformance Issue',
            category: capa.department || 'Quality Assurance',
            severity: capa.severity || 'MAJOR',
            description: capa.problemDescription || capa.problemStatement || '',
            correctiveAction: capa.correctiveAction || '',
            preventiveAction: capa.preventiveAction || '',
            owner: capa.responsiblePerson || 'QA Lead',
            targetDate: capa.targetCompletionDate || 'Recorded',
            status: capa.status || 'OPEN',
            evidenceImage: allPhotos[0]?.url || undefined,
            evidenceCaption: allPhotos[0]?.caption || 'Primary Non-Conformance Photographic Evidence',
          },
        ];

    const issuesTableHtml = `
      <div class="step-box" style="border-left:4px solid #2563eb; background:#ffffff; page-break-inside:auto; margin-bottom:12px;">
        <div class="step-title" style="color:#1d4ed8;">
          <span style="display:flex; align-items:center; gap:6px;">
            <span>📋 Detailed Registered Issues &amp; Corrective Action Register (${issueItems.length} ${issueItems.length === 1 ? 'Issue' : 'Issues'})</span>
          </span>
          <span style="font-size:9px; font-weight:700; background:#eff6ff; color:#1d4ed8; padding:2px 8px; border-radius:4px; border:1px solid #bfdbfe;">
            Visual Non-Conformance &amp; Resolution Table
          </span>
        </div>
        <p style="font-size:9.5px; color:#475569; margin:2px 0 8px 0;">
          Audit-verified register of non-conformances with photographic evidence thumbnails, immediate corrective actions, and systemic preventive measures.
        </p>
        <table class="issues-table">
          <thead>
            <tr>
              <th style="width:4%; text-align:center;">#</th>
              <th style="width:16%; text-align:center;">Evidence Photo</th>
              <th style="width:18%;">Issue Title &amp; Category</th>
              <th style="width:20%;">Defect Description</th>
              <th style="width:17%;">Immediate Corrective Action (D5)</th>
              <th style="width:15%;">Permanent Preventive Action (D7)</th>
              <th style="width:10%; text-align:center;">Lead &amp; Status</th>
            </tr>
          </thead>
          <tbody>
            ${issueItems
              .map((item) => {
                const imgThumb = item.evidenceImage
                  ? `
                  <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px;">
                    <div style="width:82px; height:82px; border-radius:4px; overflow:hidden; border:1.5px solid #94a3b8; background:#0f172a; display:flex; align-items:center; justify-content:center;">
                      <img src="${item.evidenceImage}" alt="${item.evidenceCaption}" style="width:100%; height:100%; object-fit:cover; display:block;" onerror="this.onerror=null; this.parentElement.innerHTML='<span style=\\'color:#cbd5e1;font-size:8px;padding:4px;text-align:center;\\'>[Image Preview]</span>';" />
                    </div>
                    <span style="font-size:8px; font-weight:600; color:#475569; text-align:center; max-width:85px; line-height:1.2; word-break:break-word;">
                      ${item.evidenceCaption}
                    </span>
                  </div>`
                  : `
                  <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:60px; color:#94a3b8; font-size:8.5px; font-style:italic;">
                    <span>No image attached</span>
                  </div>`;

                const severityStyle =
                  item.severity === 'CRITICAL'
                    ? 'background:#fef2f2; color:#b91c1c; border:1px solid #fecaca;'
                    : item.severity === 'MAJOR'
                    ? 'background:#fffbeb; color:#b45309; border:1px solid #fde68a;'
                    : 'background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;';

                const statusStyle =
                  item.status === 'CLOSED' || item.status === 'RESOLVED'
                    ? 'background:#ecfdf5; color:#047857; border:1px solid #a7f3d0;'
                    : item.status === 'IN_PROGRESS'
                    ? 'background:#fffbeb; color:#b45309; border:1px solid #fde68a;'
                    : 'background:#fef2f2; color:#b91c1c; border:1px solid #fecaca;';

                return `
                <tr style="background:${item.index % 2 === 0 ? '#f8fafc' : '#ffffff'};">
                  <td style="text-align:center; font-weight:700; font-family:monospace; color:#1e3a8a; vertical-align:middle;">
                    #${item.index}
                  </td>
                  <td style="text-align:center; padding:6px; vertical-align:middle; background:#fafafa;">
                    ${imgThumb}
                  </td>
                  <td style="vertical-align:top;">
                    <div style="font-weight:700; color:#0f172a; font-size:10px; margin-bottom:3px;">${item.title}</div>
                    <div style="display:flex; flex-wrap:wrap; gap:3px;">
                      <span style="font-size:8px; font-weight:700; padding:1px 4px; border-radius:3px; ${severityStyle}">
                        ${item.severity}
                      </span>
                      <span style="font-size:8px; font-weight:600; padding:1px 4px; border-radius:3px; background:#f1f5f9; color:#475569; border:1px solid #e2e8f0;">
                        ${item.category}
                      </span>
                    </div>
                  </td>
                  <td style="vertical-align:top; color:#334155; line-height:1.4;">
                    ${item.description || '<span style="color:#94a3b8; font-style:italic;">No description recorded.</span>'}
                  </td>
                  <td style="vertical-align:top; color:#065f46; background:#f0fdf4/30; line-height:1.4;">
                    <div style="font-weight:700; font-size:8px; text-transform:uppercase; color:#047857; margin-bottom:2px;">Immediate Action:</div>
                    ${item.correctiveAction || '<span style="color:#94a3b8; font-style:italic;">Containment active.</span>'}
                  </td>
                  <td style="vertical-align:top; color:#4338ca; background:#eef2ff/30; line-height:1.4;">
                    <div style="font-weight:700; font-size:8px; text-transform:uppercase; color:#3730a3; margin-bottom:2px;">Preventive Action:</div>
                    ${item.preventiveAction || '<span style="color:#94a3b8; font-style:italic;">Standardized procedure.</span>'}
                  </td>
                  <td style="vertical-align:top; text-align:center;">
                    <div style="font-weight:700; color:#0f172a; font-size:9px; margin-bottom:2px;">${item.owner}</div>
                    <div style="font-size:8px; color:#64748b; font-family:monospace; margin-bottom:4px;">${item.targetDate}</div>
                    <span style="display:inline-block; font-size:8px; font-weight:700; padding:1px 5px; border-radius:3px; ${statusStyle}">
                      ${item.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`;

    // Inline D4 RCA Photos HTML
    const d4InlinePhotosHtml =
      rcaPhotos.length > 0
        ? `
      <div class="inline-photo-strip">
        <div style="font-size:9.5px; font-weight:700; color:#1d4ed8; width:100%; margin-bottom:2px;">
          📷 Root Cause &amp; Investigation Evidence Photos (${rcaPhotos.length}):
        </div>
        ${rcaPhotos
          .map(
            (p) => `
          <div class="inline-photo-chip">
            <img src="${p.url}" alt="${p.caption}" class="inline-thumb" onerror="this.style.display='none'" />
            <div style="font-size:9px; line-height:1.25; overflow:hidden;">
              <div style="font-weight:700; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:210px;">${p.caption}</div>
              <div style="color:#64748b; font-size:8px;">${p.timestamp || 'Recorded during audit'}</div>
            </div>
          </div>`
          )
          .join('')}
      </div>`
        : '';

    // Inline D8 Completion Photos HTML
    const d8InlinePhotosHtml =
      completionPhotos.length > 0
        ? `
      <div class="inline-photo-strip">
        <div style="font-size:9.5px; font-weight:700; color:#065f46; width:100%; margin-bottom:2px;">
          📷 Corrective Action Verification &amp; Implementation Photos (${completionPhotos.length}):
        </div>
        ${completionPhotos
          .map(
            (p) => `
          <div class="inline-photo-chip">
            <img src="${p.url}" alt="${p.caption}" class="inline-thumb" onerror="this.style.display='none'" />
            <div style="font-size:9px; line-height:1.25; overflow:hidden;">
              <div style="font-weight:700; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:210px;">${p.caption}</div>
              <div style="color:#64748b; font-size:8px;">${p.timestamp || 'Verified on floor'}</div>
            </div>
          </div>`
          )
          .join('')}
      </div>`
        : '';

    // Dedicated Photographic Evidence Gallery Annex HTML
    const photoGalleryHtml =
      allPhotos.length > 0
        ? `
      <!-- Photographic Audit Evidence Annex -->
      <div class="step-box" style="border-left:4px solid #0284c7; background:#f0f9ff; margin-top:12px; page-break-inside:avoid;">
        <div class="step-title" style="color:#0369a1;">
          <span style="display:flex; align-items:center; gap:6px;">
            <span>📷 Photographic Audit Evidence &amp; Corrective Action Validation (${allPhotos.length} Attached)</span>
          </span>
          <span style="font-size:9px; font-weight:700; background:#e0f2fe; color:#0369a1; padding:2px 8px; border-radius:4px; border:1px solid #bae6fd;">
            ISO 9001:2026 Clause 10.2 Annex
          </span>
        </div>
        <p style="font-size:9.5px; color:#475569; margin:2px 0 10px 0;">
          Digital photographic verification captured during root-cause investigation, defect containment, and post-implementation floor audits.
        </p>
        <div class="photo-gallery">
          ${allPhotos
            .map((p, idx) => {
              const typeLabel =
                p.type === 'ROOT_CAUSE'
                  ? 'Root Cause / Investigation'
                  : p.type === 'BEFORE'
                  ? 'Before / Non-Conformance'
                  : p.type === 'AFTER'
                  ? 'After / Corrective Installation'
                  : p.type === 'COMPLETION'
                  ? 'Completion / Verified'
                  : p.type;

              const badgeStyle =
                p.type === 'AFTER' || p.type === 'COMPLETION'
                  ? 'background:#ecfdf5; color:#047857; border:1px solid #a7f3d0;'
                  : p.type === 'ROOT_CAUSE'
                  ? 'background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;'
                  : 'background:#fffbeb; color:#b45309; border:1px solid #fde68a;';

              return `
              <div class="photo-card">
                <div class="photo-img-wrap">
                  <img src="${p.url}" alt="${p.caption}" class="photo-img" onerror="this.onerror=null; this.parentElement.innerHTML='<div style=\\'display:flex;align-items:center;justify-content:center;height:100%;color:#94a3b8;font-size:10px;text-align:center;padding:10px;\\'>[Photo Preview Unavailable]</div>';" />
                </div>
                <div class="photo-meta">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
                    <span class="photo-badge" style="${badgeStyle}">${typeLabel}</span>
                    <span style="font-size:8.5px; color:#64748b; font-family:monospace;">#${idx + 1}</span>
                  </div>
                  <div style="font-weight:700; color:#0f172a; line-height:1.35; margin-bottom:4px;">${p.caption}</div>
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:8px; color:#64748b; border-top:1px dashed #cbd5e1; padding-top:4px; margin-top:auto;">
                    <span>${p.sourceSection || 'CAPA Audit Evidence'}</span>
                    <span>${p.timestamp || 'Recorded'}</span>
                  </div>
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </div>`
        : `
      <div class="step-box" style="border-left:4px solid #94a3b8; background:#f8fafc; margin-top:10px; page-break-inside:avoid;">
        <div class="step-title" style="color:#475569;">
          <span>📷 Photographic Audit Evidence</span>
          <span style="font-size:9px; font-weight:600; color:#64748b;">0 Photos Attached</span>
        </div>
        <div style="font-size:9.5px; color:#64748b; font-style:italic; line-height:1.4;">
          No physical photo files were attached to this digital CAPA record. Verification was conducted through physical inspection logs and on-floor supervisor check-sheets.
        </div>
      </div>`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${capa.capaNumber} - CAPA 8D Report</title>
          <meta charset="utf-8" />
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            * { box-sizing: border-box; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
              color: #0f172a; margin: 0; padding: 14px; font-size: 11px; background: #fff;
            }
            .print-btn-bar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 12px; }
            .print-btn { background: #1e3a8a; color: #fff; border: none; padding: 6px 14px; font-weight: 600; border-radius: 6px; cursor: pointer; font-size: 11px; }
            .print-btn:hover { background: #1d4ed8; }
            .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; margin: 12px 0; }
            .meta-item { font-size: 10px; }
            .meta-lbl { font-weight: 600; color: #475569; }
            .meta-val { font-weight: 700; color: #0f172a; margin-left: 4px; }
            .badge { display: inline-block; padding: 1px 6px; font-size: 9px; font-weight: 700; border-radius: 4px; }
            .step-box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 10px; }
            .step-title { font-size: 11px; font-weight: 700; margin-bottom: 4px; display: flex; justify-content: space-between; align-items: center; }
            .box-card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; }
            .box-title { font-size: 10px; font-weight: 700; text-transform: uppercase; margin-bottom: 4px; }
            .issues-table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 9.5px; }
            .issues-table th { background: #1e293b; color: #ffffff; padding: 6px 6px; border: 1px solid #0f172a; font-weight: 700; font-size: 9px; }
            .issues-table td { padding: 6px 8px; border: 1px solid #cbd5e1; }
            .inline-photo-strip { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; padding-top: 6px; border-top: 1px dashed #cbd5e1; }
            .inline-photo-chip { display: flex; align-items: center; gap: 6px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 4px; padding: 3px 6px; max-width: 280px; }
            .inline-thumb { width: 38px; height: 38px; border-radius: 3px; object-fit: cover; border: 1px solid #94a3b8; flex-shrink: 0; }
            .photo-gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px; margin-top: 8px; }
            .photo-card { border: 1px solid #cbd5e1; border-radius: 6px; background: #ffffff; overflow: hidden; page-break-inside: avoid; break-inside: avoid; box-shadow: 0 1px 2px rgba(0,0,0,0.04); display: flex; flex-direction: column; }
            .photo-img-wrap { width: 100%; height: 140px; background: #0f172a; display: flex; align-items: center; justify-content: center; overflow: hidden; }
            .photo-img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .photo-meta { padding: 8px; font-size: 9px; background: #f8fafc; border-top: 1px solid #e2e8f0; display: flex; flex-direction: column; flex: 1; }
            .photo-badge { display: inline-block; padding: 1px 5px; font-size: 8px; font-weight: 700; border-radius: 3px; text-transform: uppercase; }
            .sign-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-top: 24px; border-top: 1px solid #cbd5e1; padding-top: 14px; page-break-inside: avoid; }
            .sign-col { text-align: center; }
            .sign-line { border-bottom: 1.5px solid #475569; height: 26px; margin-bottom: 4px; }
            .sign-role { font-size: 9px; font-weight: 700; text-transform: uppercase; color: #334155; }
            .sign-dept { font-size: 8px; color: #64748b; }
            @media print {
              .print-btn-bar { display: none !important; }
              body { padding: 0; }
              .issues-table tr { page-break-inside: avoid; break-inside: avoid; }
              .photo-card { page-break-inside: avoid; break-inside: avoid; }
              .step-box { page-break-inside: avoid; break-inside: avoid; }
              .sign-strip { page-break-inside: avoid; break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          <div class="print-btn-bar">
            <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
            <button class="print-btn" style="background:#64748b;" onclick="window.close()">Close Window</button>
          </div>
          ${dynamicHeaderHtml}

          <div class="meta-grid">
            <div class="meta-item"><span class="meta-lbl">CAPA Ref:</span><span class="meta-val font-mono">${capa.capaNumber}</span></div>
            <div class="meta-item"><span class="meta-lbl">Date Raised:</span><span class="meta-val">${capa.dateRaised || 'N/A'}</span></div>
            <div class="meta-item"><span class="meta-lbl">Trigger Source:</span><span class="meta-val">${capa.source.replace(/_/g, ' ')}</span></div>
            <div class="meta-item"><span class="meta-lbl">Department:</span><span class="meta-val">${capa.department || 'QA'}</span></div>
            <div class="meta-item"><span class="meta-lbl">Severity:</span><span class="badge ${capa.severity === 'CRITICAL' ? 'style="background:#fef2f2; color:#b91c1c;"' : 'style="background:#eff6ff; color:#1d4ed8;"'}">${capa.severity || 'MAJOR'}</span></div>
            <div class="meta-item"><span class="meta-lbl">Responsible Lead:</span><span class="meta-val">${capa.responsiblePerson}</span></div>
            <div class="meta-item"><span class="meta-lbl">Target Date:</span><span class="meta-val">${capa.targetCompletionDate}</span></div>
            <div class="meta-item"><span class="meta-lbl">Evidence Photos:</span><span class="badge ${allPhotos.length > 0 ? 'style="background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd;"' : 'style="background:#f1f5f9; color:#64748b;"'}">${allPhotos.length} Attached</span></div>
          </div>

          <!-- D1 & D2: Problem Statement -->
          <div class="step-box" style="border-left:4px solid #ef4444; background:#fef2f2;">
            <div class="step-title" style="color:#b91c1c;">
              <span>D1-D2. Problem Definition &amp; Non-Conformance Statement</span>
              <span style="font-size:9.5px; font-weight:600;">Raised By: ${capa.raisedBy || 'QMS Lead'}</span>
            </div>
            <div style="font-weight:700; font-size:11.5px; color:#0f172a; margin-bottom:4px;">${capa.issueTitle}</div>
            <div style="color:#475569; line-height:1.5;">${capa.problemDescription || capa.problemStatement || 'No extended statement provided.'}</div>
          </div>

          <!-- D3: Containment Action -->
          <div class="step-box" style="border-left:4px solid #f59e0b; background:#fffbeb;">
            <div class="step-title" style="color:#b45309;">
              <span>D3. Immediate Containment Action (Stop-the-Bleeding)</span>
              <span style="font-size:9.5px; font-weight:600;">Date: ${capa.containmentDate || 'Immediate'}</span>
            </div>
            <div style="color:#475569; line-height:1.5;">${capa.containmentAction || 'No containment recorded.'}</div>
          </div>

          <!-- Detailed Issues Register with Evidence Photos in Table -->
          ${issuesTableHtml}

          <!-- D4: Root Cause Analysis -->
          <div class="step-box" style="border-left:4px solid #3b82f6; background:#eff6ff;">
            <div class="step-title" style="color:#1d4ed8;">
              <span>D4. Root Cause Analysis (Verified Primary Cause)</span>
            </div>
            <div style="font-weight:700; color:#0f172a; margin-bottom:4px; font-size:11px;">Core Finding: ${capa.rootCause || 'Root cause investigation completed.'}</div>
            ${capa.rcaSupportingEvidence ? `
            <div style="font-size:9.5px; color:#1e3a8a; margin-bottom:6px; background:#e0f2fe; border:1px solid #bae6fd; padding:5px 8px; border-radius:4px;">
              <strong>Supporting Evidence &amp; Observations:</strong> ${capa.rcaSupportingEvidence}
            </div>` : ''}
            ${d4InlinePhotosHtml}
          </div>

          <!-- D5 & D6: Permanent Corrective Action -->
          <div class="step-box" style="border-left:4px solid #10b981; background:#f0fdf4;">
            <div class="step-title" style="color:#047857;">
              <span>D5-D6. Permanent Corrective Action (PCA Implementation)</span>
            </div>
            <div style="color:#475569; line-height:1.5;">${capa.correctiveAction || 'Corrective action plan underway.'}</div>
          </div>

          <!-- D7: Preventive Action & Standardization -->
          <div class="step-box" style="border-left:4px solid #8b5cf6; background:#faf5ff;">
            <div class="step-title" style="color:#6d28d9;">
              <span>D7. Preventive Action &amp; Systemic Standardization</span>
            </div>
            <div style="color:#475569; line-height:1.5; margin-bottom:6px;">${capa.preventiveAction || 'Preventive measures documented in SOP.'}</div>
            <div style="display:flex; gap:16px; font-size:10px; color:#475569; border-top:1px dashed #d8b4fe; padding-top:4px;">
              <span>SOP Update: <strong>${capa.sopUpdateRequired ? 'YES (' + (capa.sopReference || 'Standard SOP') + ')' : 'NO'}</strong></span>
              <span>Operator Training: <strong>${capa.trainingRequired ? 'YES (' + (capa.trainingDetails || 'Re-training completed') + ')' : 'NO'}</strong></span>
            </div>
          </div>

          <!-- D8: Verification of Effectiveness -->
          <div class="step-box" style="border-left:4px solid #059669; background:#ecfdf5;">
            <div class="step-title" style="color:#065f46;">
              <span>D8. Verification of Effectiveness &amp; Team Recognition</span>
              <span style="font-size:9.5px; font-weight:700;">Status: ${capa.effectivenessRating || (capa.effectivenessVerified ? 'EFFECTIVE' : 'PENDING')}</span>
            </div>
            <div style="color:#475569; line-height:1.5;">
              ${capa.verificationNotes || (capa.effectivenessVerified ? 'Corrective actions verified on floor with zero reoccurrence across subsequent production batches.' : 'Post-implementation verification pending.')}
            </div>
            <div style="font-size:9.5px; color:#64748b; margin-top:4px;">
              Verified By: <strong>${capa.verifiedBy || 'Quality Assurance Lead'}</strong> &bull; Verification Date: <strong>${capa.verificationDate || capa.actualCompletionDate || 'Pending'}</strong>
            </div>
            ${d8InlinePhotosHtml}
          </div>

          <!-- D4/D8 Photographic Evidence Annex -->
          ${photoGalleryHtml}

          <div class="sign-strip">
            <div class="sign-col"><div class="sign-line"></div><div class="sign-role">Investigation Lead</div><div class="sign-dept">${capa.responsiblePerson}</div></div>
            <div class="sign-col"><div class="sign-line"></div><div class="sign-role">Floor / Production Head</div><div class="sign-dept">${capa.department || 'Operations'}</div></div>
            <div class="sign-col"><div class="sign-line"></div><div class="sign-role">Quality Assurance Manager</div><div class="sign-dept">Quality Compliance</div></div>
            <div class="sign-col"><div class="sign-line"></div><div class="sign-role">Factory General Manager</div><div class="sign-dept">Operations &amp; Executive</div></div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } catch (err) {
    console.error('Failed to export single CAPA PDF:', err);
  }
}

/**
 * Export single CAPA 8D report to styled Excel workbook (.xls)
 * Includes full photographic evidence listing with captions & URLs
 */
export function exportSingleCapaExcel(capa: CapaItem): void {
  try {
    const pdfSettings = loadPdfHeaderSettings();
    const companyName = pdfSettings.companyName || 'Valiant Garments Manufacturing Ltd.';
    const allPhotos = getAllCapaPhotos(capa);

    const photosExcelRowsHtml =
      allPhotos.length > 0
        ? allPhotos
            .map(
              (p, idx) => `
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:bold; color:#1e3a8a;">#${idx + 1} (${p.type})</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${p.sourceSection || 'Audit Evidence'}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:600;">${p.caption}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${p.timestamp || '-'}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-family:monospace; font-size:8.5pt;"><a href="${p.url}" target="_blank" style="color:#1d4ed8; text-decoration:underline;">${p.url}</a></td>
          </tr>`
            )
            .join('')
        : `<tr><td colspan="5" style="border:1px solid #cbd5e1; padding:6px 8px; font-style:italic; color:#64748b;">No photographic evidence files attached to this record.</td></tr>`;

    const excelIssues = (Array.isArray(capa.issues) && capa.issues.length > 0)
      ? capa.issues.map((iss, idx) => ({
          idx: idx + 1,
          title: iss.issueTitle || `Issue #${idx + 1}`,
          category: iss.category || 'Quality Finding',
          severity: iss.severity || capa.severity || 'MAJOR',
          desc: iss.description?.trim() || '',
          corrective: iss.correctiveAction?.trim() || '',
          preventive: iss.preventiveAction?.trim() || '',
          owner: iss.responsiblePerson?.trim() || capa.responsiblePerson || '',
          targetDate: iss.targetDate?.trim() || capa.targetCompletionDate || '',
          status: iss.status || capa.status || 'OPEN',
          evidenceImage: iss.evidenceImage?.trim() || '',
          evidenceCaption: iss.evidenceCaption?.trim() || `Issue #${idx + 1} Evidence`,
        }))
      : [
          {
            idx: 1,
            title: capa.issueTitle,
            category: capa.department || 'Quality Assurance',
            severity: capa.severity || 'MAJOR',
            desc: capa.problemDescription || capa.problemStatement || '',
            corrective: capa.correctiveAction || '',
            preventive: capa.preventiveAction || '',
            owner: capa.responsiblePerson || '',
            targetDate: capa.targetCompletionDate || '',
            status: capa.status || 'OPEN',
            evidenceImage: allPhotos[0]?.url || '',
            evidenceCaption: allPhotos[0]?.caption || 'Primary Evidence Photo',
          },
        ];

    const excelIssuesTableHtml = `
      <table style="width:100%; border-collapse:collapse; margin-bottom:14px;">
        <tr style="background:#1d4ed8; color:#ffffff;">
          <th colspan="10" style="padding:7px 10px; text-align:left; font-size:11pt; font-weight:bold;">
            Detailed Registered Issues &amp; Corrective Action Register (${excelIssues.length} Non-Conformance Items)
          </th>
        </tr>
        <tr style="background:#f1f5f9; font-weight:bold; font-size:9pt;">
          <th style="border:1px solid #cbd5e1; padding:6px; width:4%;">#</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:16%;">Evidence Image &amp; Link</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:16%;">Issue Title</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:8%;">Category</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:8%;">Severity</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:18%;">Problem Description</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:13%;">Corrective Action (D5)</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:13%;">Preventive Action (D7)</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:8%;">Owner &amp; Date</th>
          <th style="border:1px solid #cbd5e1; padding:6px; width:6%;">Status</th>
        </tr>
        ${excelIssues.map((item, idx) => `
        <tr style="background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}; font-size:9pt;">
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center; font-weight:bold; color:#1e3a8a;">#${item.idx}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">
            ${item.evidenceImage ? `
              <img src="${item.evidenceImage}" width="65" height="65" style="border-radius:4px; border:1px solid #cbd5e1; display:block; margin:0 auto;" /><br/>
              <a href="${item.evidenceImage}" target="_blank" style="color:#1d4ed8; font-size:8pt; text-decoration:underline;">View Image</a><br/>
              <span style="font-size:7.5pt; color:#64748b;">${item.evidenceCaption}</span>
            ` : '<span style="color:#94a3b8; font-style:italic;">No Image</span>'}
          </td>
          <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold; color:#0f172a;">${item.title}</td>
          <td style="border:1px solid #cbd5e1; padding:6px;">${item.category}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold; color:${item.severity === 'CRITICAL' ? '#b91c1c' : '#1d4ed8'};">${item.severity}</td>
          <td style="border:1px solid #cbd5e1; padding:6px;">${item.desc || '-'}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; color:#065f46; background:#f0fdf4;">${item.corrective || '-'}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; color:#4338ca; background:#eef2ff;">${item.preventive || '-'}</td>
          <td style="border:1px solid #cbd5e1; padding:6px;"><b>${item.owner}</b><br/><span style="font-size:8pt; color:#64748b;">${item.targetDate}</span></td>
          <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold; text-align:center;">${item.status}</td>
        </tr>`).join('')}
      </table>
    `;

    const excelTemplate = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
          <style>
            body { font-family: Calibri, Arial, sans-serif; font-size: 10pt; color: #0f172a; }
            table { border-collapse: collapse; }
          </style>
        </head>
        <body>
          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr><td colspan="5" style="font-size:16pt; font-weight:bold; color:#1e3a8a; padding:8px 0;">${companyName}</td></tr>
            <tr><td colspan="5" style="font-size:13pt; font-weight:bold; color:#0f172a;">8D CAPA Resolution Record: ${capa.capaNumber}</td></tr>
            <tr><td colspan="5" style="font-size:9pt; color:#64748b; padding-bottom:8px;">ISO 9001:2026 Clause 10.2 | Attached Photos: ${allPhotos.length} | Generated: ${new Date().toLocaleString()}</td></tr>
          </table>

          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr style="background:#f1f5f9;">
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold; width:20%;">CAPA Ref:</td>
              <td style="border:1px solid #cbd5e1; padding:6px; width:30%; font-family:monospace; font-weight:bold; color:#1e3a8a;">${capa.capaNumber}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold; width:20%;">Date Raised:</td>
              <td colspan="2" style="border:1px solid #cbd5e1; padding:6px; width:30%;">${capa.dateRaised || 'N/A'}</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">Trigger Source:</td>
              <td style="border:1px solid #cbd5e1; padding:6px;">${capa.source}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">Department:</td>
              <td colspan="2" style="border:1px solid #cbd5e1; padding:6px;">${capa.department || 'QA'}</td>
            </tr>
            <tr style="background:#f1f5f9;">
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">Severity:</td>
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold; color:${capa.severity === 'CRITICAL' ? '#b91c1c' : '#1d4ed8'};">${capa.severity || 'MAJOR'}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">8D Status:</td>
              <td colspan="2" style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">${capa.status}</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">Responsible Lead:</td>
              <td style="border:1px solid #cbd5e1; padding:6px;">${capa.responsiblePerson}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">Target Completion:</td>
              <td colspan="2" style="border:1px solid #cbd5e1; padding:6px;">${capa.targetCompletionDate}</td>
            </tr>
          </table>

          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr style="background:#1e293b; color:#fff;"><th colspan="5" style="padding:6px; text-align:left;">D1-D2. Problem Definition &amp; Non-Conformance</th></tr>
            <tr><td colspan="5" style="border:1px solid #cbd5e1; padding:8px; font-weight:bold; background:#f8fafc;">${capa.issueTitle}</td></tr>
            <tr><td colspan="5" style="border:1px solid #cbd5e1; padding:8px;">${capa.problemDescription || capa.problemStatement || '-'}</td></tr>
          </table>

          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr style="background:#1e293b; color:#fff;"><th colspan="5" style="padding:6px; text-align:left;">D3. Containment Action</th></tr>
            <tr><td colspan="5" style="border:1px solid #cbd5e1; padding:8px;">${capa.containmentAction || '-'}</td></tr>
          </table>

          <!-- Detailed Registered Issues Table with Evidence Photos -->
          ${excelIssuesTableHtml}

          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr style="background:#1e293b; color:#fff;"><th colspan="5" style="padding:6px; text-align:left;">D4. Root Cause Analysis</th></tr>
            <tr><td colspan="5" style="border:1px solid #cbd5e1; padding:8px; font-weight:bold; background:#f8fafc;">Core Cause: ${capa.rootCause}</td></tr>
            ${capa.rcaSupportingEvidence ? `<tr><td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold; width:20%;">Supporting Evidence:</td><td colspan="4" style="border:1px solid #cbd5e1; padding:6px;">${capa.rcaSupportingEvidence}</td></tr>` : ''}
          </table>

          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr style="background:#1e293b; color:#fff;"><th colspan="5" style="padding:6px; text-align:left;">D5-D6. Permanent Corrective Action</th></tr>
            <tr><td colspan="5" style="border:1px solid #cbd5e1; padding:8px;">${capa.correctiveAction || '-'}</td></tr>
          </table>

          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr style="background:#1e293b; color:#fff;"><th colspan="5" style="padding:6px; text-align:left;">D7. Preventive Action &amp; Standardization</th></tr>
            <tr><td colspan="5" style="border:1px solid #cbd5e1; padding:8px;">${capa.preventiveAction || '-'}</td></tr>
          </table>

          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <tr style="background:#1e293b; color:#fff;"><th colspan="5" style="padding:6px; text-align:left;">D8. Verification of Effectiveness</th></tr>
            <tr><td colspan="5" style="border:1px solid #cbd5e1; padding:8px;">${capa.verificationNotes || (capa.effectivenessVerified ? 'Effectiveness verified with zero defects across subsequent lots.' : 'Pending')}</td></tr>
            <tr style="background:#f1f5f9;">
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">Verified By:</td>
              <td style="border:1px solid #cbd5e1; padding:6px;">${capa.verifiedBy || 'QA Team'}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">Verification Date:</td>
              <td colspan="2" style="border:1px solid #cbd5e1; padding:6px;">${capa.verificationDate || capa.actualCompletionDate || 'Pending'}</td>
            </tr>
          </table>

          <!-- Attached Photographic Evidence Section -->
          <table style="width:100%; border-collapse:collapse;">
            <tr style="background:#0284c7; color:#fff;"><th colspan="5" style="padding:6px; text-align:left;">Photographic Audit Evidence &amp; Attached Files (${allPhotos.length} Attached)</th></tr>
            <tr style="background:#f1f5f9; font-weight:bold;">
              <td style="border:1px solid #cbd5e1; padding:5px 8px; width:18%;">Photo Tag</td>
              <td style="border:1px solid #cbd5e1; padding:5px 8px; width:22%;">Audit Stage</td>
              <td style="border:1px solid #cbd5e1; padding:5px 8px; width:25%;">Evidence Caption</td>
              <td style="border:1px solid #cbd5e1; padding:5px 8px; width:15%;">Timestamp</td>
              <td style="border:1px solid #cbd5e1; padding:5px 8px; width:20%;">Evidence File URL</td>
            </tr>
            ${photosExcelRowsHtml}
          </table>
        </body>
      </html>
    `;

    const blob = new Blob([excelTemplate], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${capa.capaNumber}_8D_Resolution_Report.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    console.error('Failed to export single CAPA Excel:', err);
  }
}
