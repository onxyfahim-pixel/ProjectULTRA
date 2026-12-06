import { guardLargePdfExport, guardLargeExcelExport } from '@/lib/utils/large-export-guard';
import { RiskFmeaItem, RiskSectionItem, RiskSectionType } from '@/lib/types/modules';
import { erpToast } from '@/components/ui/ErpFeedbackProvider';
import {
  loadPdfHeaderSettings,
  renderPdfHeaderHtml,
  renderPdfFooterSignaturesHtml,
  PdfSignatureMode,
  getModuleExportConfig,
} from '@/lib/pdf/pdf-header-store';
import {
  getRiskLevel,
  SEVERITY_RUBRIC,
  OCCURRENCE_RUBRIC,
  DETECTION_RUBRIC,
  computeRpn,
  getRiskLevelBadge,
} from './riskAssessmentData';
import { RISK_SECTIONS, computeSectionRiskStats } from './riskAssessmentSections';

/**
 * Options for single risk assessment PDF export
 */
export interface SingleRiskPdfExportOptions {
  signatureMode?: PdfSignatureMode;
  includeVisualEvidence?: boolean;
  includeSectionRisks?: boolean;
  includeRubricDetails?: boolean;
  includeCftTeam?: boolean;
}

/**
 * Options for single risk assessment Excel export
 */
export interface SingleRiskExcelExportOptions {
  includeSectionRisks?: boolean;
  includeRubricDetails?: boolean;
  includeSignatures?: boolean;
}

/**
 * Compute summary KPIs for Risk Assessment / FMEA module
 */
export function computeRiskAssessmentKpis(records: RiskFmeaItem[]) {
  const total = records.length;

  let critical = 0;
  let high = 0;
  let medium = 0;
  let low = 0;
  let totalRpn = 0;

  records.forEach((r) => {
    const rpn = r.rpn || (r.severity || 1) * (r.occurrence || 1) * (r.detection || 1);
    totalRpn += rpn;
    const level = r.riskLevel || getRiskLevel(rpn, r.severity || 1);
    if (level === 'CRITICAL') critical++;
    else if (level === 'HIGH') high++;
    else if (level === 'MEDIUM') medium++;
    else low++;
  });

  const avgRpn = total > 0 ? Math.round(totalRpn / total) : 0;
  const mitigatedOrApproved = records.filter(
    (r) => r.status === 'APPROVED' || r.status === 'MITIGATED' || r.status === 'CLOSED'
  ).length;
  const inProgress = records.filter((r) => r.status === 'IN_PROGRESS' || !r.status || r.status === 'DRAFT').length;
  const uniqueStylesCount = new Set(records.map((r) => r.styleNumber).filter(Boolean)).size;

  return {
    total,
    critical,
    high,
    medium,
    low,
    avgRpn,
    mitigatedOrApproved,
    inProgress,
    uniqueStylesCount,
  };
}

/**
 * Download Risk Assessment CSV
 */
export function downloadRiskCsv(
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
 * Generate comprehensive CSV headers and rows for a single Risk Assessment record
 * (including primary assessment row + all detailed section-by-section risk items)
 */
export function buildSingleRiskCsvData(record: RiskFmeaItem): { headers: string[]; rows: (string | number)[][] } {
  const headers = [
    'Record Type',
    'FMEA Code',
    'Assessment Type',
    'Assessment Date',
    'Style Number',
    'Style Description',
    'Buyer / Brand',
    'Purchase Order (PO)',
    'Season',
    'Order Quantity (pcs)',
    'Department',
    'Section Category',
    'Process Step / Component',
    'Potential Failure Mode',
    'Potential Failure Effect',
    'Root Causes / Mechanisms',
    'Current Controls / Prevention',
    'Severity (S)',
    'Severity Rating Label',
    'Occurrence (O)',
    'Occurrence Rating Label',
    'Detection (D)',
    'Detection Rating Label',
    'RPN Score',
    'Risk Priority Level',
    'Mitigation Action Protocol',
    'Responsible Lead',
    'Target Date',
    'Status',
    'Lead Assessor',
    'CFT Team Members',
    'Notes / Remarks',
  ];

  const primaryRpn = record.rpn || (record.severity || 1) * (record.occurrence || 1) * (record.detection || 1);
  const primaryLevel = record.riskLevel || getRiskLevel(primaryRpn, record.severity || 1);
  const cftTeamString = Array.isArray(record.assessorTeam) ? record.assessorTeam.join('; ') : '';

  const primaryRow: (string | number)[] = [
    'PRIMARY_ASSESSMENT',
    record.fmeaCode,
    record.assessmentType || 'PROCESS',
    record.assessmentDate || '',
    record.styleNumber || '',
    record.styleDescription || record.title || '',
    record.buyer || '',
    record.orderNumber || '',
    record.season || '',
    record.orderQuantity || '',
    record.department || '',
    record.primarySection ? (RISK_SECTIONS[record.primarySection]?.label || record.primarySection) : 'General Process',
    record.processStep,
    record.potentialFailureMode,
    record.potentialEffect,
    record.potentialCauses || '',
    record.currentControls || '',
    record.severity,
    SEVERITY_RUBRIC[record.severity]?.label || '',
    record.occurrence,
    OCCURRENCE_RUBRIC[record.occurrence]?.label || '',
    record.detection,
    DETECTION_RUBRIC[record.detection]?.label || '',
    primaryRpn,
    primaryLevel,
    record.mitigationAction,
    record.responsibleLead,
    record.targetDate || '',
    record.status || 'IN_PROGRESS',
    record.assessorName || '',
    cftTeamString,
    record.notes || '',
  ];

  const rows: (string | number)[][] = [primaryRow];

  // Include each section risk as a row
  if (Array.isArray(record.sectionRisks) && record.sectionRisks.length > 0) {
    record.sectionRisks.forEach((secItem) => {
      const secRpn = secItem.rpn || computeRpn(secItem.severity, secItem.occurrence, secItem.detection);
      const secLevel = secItem.riskLevel || getRiskLevel(secRpn, secItem.severity);
      const secMeta = RISK_SECTIONS[secItem.section] || RISK_SECTIONS.OTHER;

      rows.push([
        'SECTION_RISK_ITEM',
        record.fmeaCode,
        record.assessmentType || 'PROCESS',
        record.assessmentDate || '',
        record.styleNumber || '',
        record.styleDescription || '',
        record.buyer || '',
        record.orderNumber || '',
        record.season || '',
        record.orderQuantity || '',
        record.department || '',
        secMeta.label,
        secItem.processStep,
        secItem.potentialFailureMode,
        secItem.potentialEffect || '',
        secItem.potentialCauses || '',
        secItem.currentControls || '',
        secItem.severity,
        SEVERITY_RUBRIC[secItem.severity]?.label || '',
        secItem.occurrence,
        OCCURRENCE_RUBRIC[secItem.occurrence]?.label || '',
        secItem.detection,
        DETECTION_RUBRIC[secItem.detection]?.label || '',
        secRpn,
        secLevel,
        secItem.mitigationAction,
        secItem.responsibleLead || record.responsibleLead,
        secItem.targetDate || record.targetDate || '',
        secItem.status || 'MITIGATED',
        record.assessorName || '',
        cftTeamString,
        secItem.notes || '',
      ]);
    });
  }

  return { headers, rows };
}

/**
 * Export printable PDF Risk Assessment / FMEA Master Register
 */
export function exportRiskSummaryPdf(
  records: RiskFmeaItem[],
  scopeLabel: string = 'All Risk Assessments',
  options?: {
    signatureMode?: PdfSignatureMode;
  }
): void {
  records = guardLargePdfExport(records, 'Risk Assessment', 'risk_assessment');
  try {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      erpToast('Please allow popups to generate the printable PDF report.', 'warning', 'Popups Blocked');
      return;
    }

    const pdfSettings = loadPdfHeaderSettings();
    const config = getModuleExportConfig(pdfSettings, 'risk_assessment', 'register');
    const kpis = computeRiskAssessmentKpis(records);

    const dynamicHeaderHtml = renderPdfHeaderHtml(
      pdfSettings,
      config.title,
      config.fullDocCode,
      new Date().toISOString().split('T')[0],
      config.department
    );

    const docCode = config.fullDocCode;

    const rowsHtml = records
      .map((r, idx) => {
        const rpn = r.rpn || (r.severity || 1) * (r.occurrence || 1) * (r.detection || 1);
        const level = r.riskLevel || getRiskLevel(rpn, r.severity || 1);
        const sectionCount = Array.isArray(r.sectionRisks) ? r.sectionRisks.length : 0;

        return `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
          <td style="padding: 7px 8px; text-align: center; color: #64748b; font-weight: 600;">${idx + 1}</td>
          <td style="padding: 7px 8px; font-weight: 700; color: #1e3a8a; font-family: monospace;">
            ${r.fmeaCode}
            <div style="font-size: 9px; color: #64748b; font-weight: normal;">${r.assessmentType || 'PROCESS'}</div>
          </td>
          <td style="padding: 7px 8px; font-weight: 600; color: #0f172a;">
            <div>${r.styleNumber || 'Standard'}</div>
            ${r.styleDescription ? `<div style="font-size: 9px; color: #475569; font-weight: normal; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${r.styleDescription}</div>` : ''}
            <div style="font-size: 9px; color: #64748b;">
              ${r.buyer || 'Global'}${r.orderNumber ? ` • PO: ${r.orderNumber}` : ''}
              ${r.orderQuantity ? ` • ${r.orderQuantity.toLocaleString()} pcs` : ''}
            </div>
          </td>
          <td style="padding: 7px 8px; font-weight: 600; color: #334155;">
            <div>${r.processStep}</div>
            <div style="font-size: 9px; color: #b91c1c; font-weight: normal;">${r.potentialFailureMode}</div>
            ${sectionCount > 0 ? `<div style="font-size: 9px; color: #4338ca; font-weight: 700; margin-top: 2px;">+${sectionCount} Section Risk Points</div>` : ''}
          </td>
          <td style="padding: 7px 8px; text-align: center; font-family: monospace; font-size: 10px; color: #475569;">
            ${r.severity} · ${r.occurrence} · ${r.detection}
          </td>
          <td style="padding: 7px 8px; text-align: center; font-family: monospace; font-weight: 800; font-size: 11px; ${
            rpn >= 125
              ? 'color: #be123c;'
              : rpn >= 80
              ? 'color: #c2410c;'
              : rpn >= 40
              ? 'color: #b45309;'
              : 'color: #15803d;'
          }">
            ${rpn}
          </td>
          <td style="padding: 7px 8px; text-align: center;">
            <span style="display: inline-block; padding: 2px 7px; border-radius: 9999px; font-size: 9px; font-weight: 800; ${
              level === 'CRITICAL'
                ? 'background: #ffe4e6; color: #be123c; border: 1px solid #fecdd3;'
                : level === 'HIGH'
                ? 'background: #ffedd5; color: #c2410c; border: 1px solid #fed7aa;'
                : level === 'MEDIUM'
                ? 'background: #fef3c7; color: #b45309; border: 1px solid #fde68a;'
                : 'background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0;'
            }">
              ${level}
            </span>
          </td>
          <td style="padding: 7px 8px; font-size: 10px; color: #334155;">
            <div style="font-weight: 600;">${r.mitigationAction}</div>
            <div style="font-size: 9px; color: #64748b;">Lead: ${r.responsibleLead || 'QA Lead'}${r.targetDate ? ` • Due: ${r.targetDate}` : ''}</div>
          </td>
          <td style="padding: 7px 8px; text-align: center;">
            <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: 700; ${
              r.status === 'APPROVED' || r.status === 'MITIGATED' || r.status === 'CLOSED'
                ? 'background: #f0fdf4; color: #15803d;'
                : 'background: #eff6ff; color: #1d4ed8;'
            }">
              ${r.status || 'IN_PROGRESS'}
            </span>
          </td>
        </tr>
      `;
      })
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Risk Assessment Register - ${docCode}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 10mm 10mm;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            margin: 0;
            padding: 14px;
            color: #0f172a;
            background: #fff;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .kpi-strip {
            display: grid;
            grid-template-columns: repeat(6, 1fr);
            gap: 10px;
            margin: 14px 0 16px 0;
          }
          .kpi-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 8px 12px;
            text-align: center;
          }
          .kpi-val {
            font-size: 18px;
            font-weight: 800;
            color: #0f172a;
          }
          .kpi-lbl {
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
            color: #64748b;
            letter-spacing: 0.5px;
            margin-top: 2px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 24px;
          }
          th {
            background: #f1f5f9;
            color: #334155;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            padding: 8px;
            border-bottom: 2px solid #cbd5e1;
            text-align: left;
          }
        </style>
      </head>
      <body>
        ${dynamicHeaderHtml}

        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px; font-size: 11px; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">
          <div><strong>Filter / Scope:</strong> ${scopeLabel}</div>
          <div><strong>Generated:</strong> ${new Date().toLocaleString()} • Authorized FMEA Quality Document</div>
        </div>

        <div class="kpi-strip">
          <div class="kpi-card">
            <div class="kpi-val" style="color: #1e3a8a;">${kpis.total}</div>
            <div class="kpi-lbl">Total Assessments</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-val" style="color: #be123c;">${kpis.critical}</div>
            <div class="kpi-lbl">Critical Risks</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-val" style="color: #c2410c;">${kpis.high}</div>
            <div class="kpi-lbl">High Risks</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-val" style="color: #b45309;">${kpis.medium}</div>
            <div class="kpi-lbl">Medium Risks</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-val" style="color: #0f172a;">${kpis.avgRpn}</div>
            <div class="kpi-lbl">Average RPN</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-val" style="color: #15803d;">${kpis.mitigatedOrApproved}</div>
            <div class="kpi-lbl">Mitigated / Closed</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 25px; text-align: center;">#</th>
              <th style="width: 90px;">FMEA Code</th>
              <th>Style, PO &amp; Buyer</th>
              <th>Process Step &amp; Failure Mode</th>
              <th style="width: 70px; text-align: center;">S · O · D</th>
              <th style="width: 50px; text-align: center;">RPN</th>
              <th style="width: 70px; text-align: center;">Level</th>
              <th>Mitigation Action &amp; Lead</th>
              <th style="width: 80px; text-align: center;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        ${renderPdfFooterSignaturesHtml(pdfSettings, {
          signatureMode: options?.signatureMode,
          slot1Override: {
            title: 'Cross-Functional Risk Team Lead',
            designation: 'Technical Risk Assessment (IE/QA/Cutting/Sewing)',
          },
          slot2Override: {
            title: 'Technical Services & Production Manager',
            designation: 'Operational Controls & Action Approval',
          },
          slot3Override: {
            title: 'Head of Quality Assurance',
            designation: 'Pre-Production Meeting & Buyer Sign-off',
          },
        })}

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } catch (err) {
    console.error('Failed to export Risk Assessment PDF:', err);
  }
}

/**
 * Export styled Excel (.xls) summary of Risk Assessment register with rich columns
 */
export function exportRiskSummaryExcel(
  records: RiskFmeaItem[],
  fileName: string = 'Risk_Assessment_FMEA_Register'
): void {
  if (guardLargeExcelExport(records, 'Risk Assessment', 'risk_assessment')) return;
  try {
    const pdfSettings = loadPdfHeaderSettings();
    const docCode = `${pdfSettings.docCodePrefix || 'VAL'}-${pdfSettings.recordDocCodes?.riskRegister || 'RSK-REG'}`;
    const kpis = computeRiskAssessmentKpis(records);

    const rowsHtml = records
      .map((r, idx) => {
        const rpn = r.rpn || (r.severity || 1) * (r.occurrence || 1) * (r.detection || 1);
        const level = r.riskLevel || getRiskLevel(rpn, r.severity || 1);
        const sectionCount = Array.isArray(r.sectionRisks) ? r.sectionRisks.length : 0;
        const cft = Array.isArray(r.assessorTeam) ? r.assessorTeam.join('; ') : '';

        return `
        <tr>
          <td style="text-align: center; border: 1px solid #cbd5e1;">${idx + 1}</td>
          <td style="font-weight: bold; border: 1px solid #cbd5e1; font-family: monospace;">${r.fmeaCode}</td>
          <td style="border: 1px solid #cbd5e1;">${r.assessmentType || 'PROCESS'}</td>
          <td style="border: 1px solid #cbd5e1; text-align: center;">${r.assessmentDate || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1; font-weight: bold;">${r.styleNumber || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1;">${r.styleDescription || r.title || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1;">${r.buyer || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1; font-family: monospace;">${r.orderNumber || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1;">${r.season || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1; text-align: right;">${r.orderQuantity ? r.orderQuantity.toLocaleString() : 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1;">${r.department || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1;">${r.processStep}</td>
          <td style="border: 1px solid #cbd5e1; color: #be123c;">${r.potentialFailureMode}</td>
          <td style="border: 1px solid #cbd5e1;">${r.potentialEffect}</td>
          <td style="border: 1px solid #cbd5e1;">${r.potentialCauses || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1;">${r.currentControls || 'N/A'}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1;">${r.severity}</td>
          <td style="border: 1px solid #cbd5e1; font-size: 10px;">${SEVERITY_RUBRIC[r.severity]?.label || ''}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1;">${r.occurrence}</td>
          <td style="border: 1px solid #cbd5e1; font-size: 10px;">${OCCURRENCE_RUBRIC[r.occurrence]?.label || ''}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1;">${r.detection}</td>
          <td style="border: 1px solid #cbd5e1; font-size: 10px;">${DETECTION_RUBRIC[r.detection]?.label || ''}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1; font-weight: bold; font-family: monospace;">${rpn}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1; font-weight: bold; ${
            level === 'CRITICAL'
              ? 'background-color: #ffe4e6; color: #be123c;'
              : level === 'HIGH'
              ? 'background-color: #ffedd5; color: #c2410c;'
              : level === 'MEDIUM'
              ? 'background-color: #fef3c7; color: #b45309;'
              : 'background-color: #dcfce7; color: #15803d;'
          }">
            ${level}
          </td>
          <td style="border: 1px solid #cbd5e1;">${r.mitigationAction}</td>
          <td style="border: 1px solid #cbd5e1;">${r.responsibleLead}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1;">${r.targetDate || 'N/A'}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1; font-weight: bold;">${r.status || 'IN_PROGRESS'}</td>
          <td style="text-align: center; border: 1px solid #cbd5e1;">${sectionCount}</td>
          <td style="border: 1px solid #cbd5e1;">${r.assessorName || 'Central QA'}</td>
          <td style="border: 1px solid #cbd5e1; font-size: 10px;">${cft || 'N/A'}</td>
          <td style="border: 1px solid #cbd5e1; font-size: 10px;">${r.notes || ''}</td>
        </tr>
      `;
      })
      .join('');

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>Risk FMEA Register</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayGridlines/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
        <meta http-equiv="content-type" content="text/plain; charset=UTF-8"/>
      </head>
      <body>
        <table style="border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; font-size: 11px;">
          <tr>
            <td colspan="32" style="font-size: 16px; font-weight: bold; color: #1e3a8a; padding: 10px 0;">
              ${pdfSettings.companyName || 'Valiant Garments Manufacturing Ltd.'} - RISK ASSESSMENT & FMEA REGISTER
            </td>
          </tr>
          <tr>
            <td colspan="32" style="font-size: 11px; color: #475569; padding-bottom: 10px;">
              Doc Code: ${docCode} | Exported: ${new Date().toLocaleString()} | Failure Mode & Effects Analysis (AIAG / VDA Standard)
            </td>
          </tr>
          <tr>
            <td colspan="5" style="background-color: #f1f5f9; font-weight: bold; border: 1px solid #cbd5e1;">Total Risks: ${kpis.total}</td>
            <td colspan="5" style="background-color: #ffe4e6; font-weight: bold; border: 1px solid #cbd5e1; color: #be123c;">Critical: ${kpis.critical}</td>
            <td colspan="5" style="background-color: #ffedd5; font-weight: bold; border: 1px solid #cbd5e1; color: #c2410c;">High: ${kpis.high}</td>
            <td colspan="5" style="background-color: #fef3c7; font-weight: bold; border: 1px solid #cbd5e1; color: #b45309;">Medium: ${kpis.medium}</td>
            <td colspan="6" style="background-color: #f1f5f9; font-weight: bold; border: 1px solid #cbd5e1;">Avg RPN: ${kpis.avgRpn}</td>
            <td colspan="6" style="background-color: #dcfce7; font-weight: bold; border: 1px solid #cbd5e1; color: #15803d;">Mitigated: ${kpis.mitigatedOrApproved}</td>
          </tr>
          <tr><td colspan="32"></td></tr>
          <tr style="background-color: #1e3a8a; color: white; font-weight: bold; text-align: left;">
            <th style="border: 1px solid #0f172a; padding: 6px;">#</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">FMEA Code</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Type</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Date</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Style No</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Style Description</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Buyer / Brand</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Order No (PO)</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Season</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Order Qty (pcs)</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Department</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Process Step / Operation</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Potential Failure Mode</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Potential Effect</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Root Causes</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Current Controls</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Severity (S)</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Severity Description</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Occurrence (O)</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Occurrence Description</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Detection (D)</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Detection Description</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">RPN</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Risk Level</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Mitigation Action</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Responsible Lead</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Target Date</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Status</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Section Risks Count</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Lead Assessor</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">CFT Evaluation Team</th>
            <th style="border: 1px solid #0f172a; padding: 6px;">Notes</th>
          </tr>
          ${rowsHtml}
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName}_${new Date().toISOString().split('T')[0]}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (err) {
    console.error('Failed to export Risk Assessment Excel:', err);
  }
}

/**
 * Export official Single FMEA Risk Assessment Technical Dossier (PDF)
 * Enriched with full Product, PO, CFT Team, Visual Photos, Rubrics, and Multi-Section Risk Breakdown
 */
export function exportSingleRiskPdf(
  record: RiskFmeaItem,
  options?: SingleRiskPdfExportOptions
): void {
  try {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      erpToast('Please allow popups to generate the printable FMEA report.', 'warning', 'Popups Blocked');
      return;
    }

    const pdfSettings = loadPdfHeaderSettings();
    const config = getModuleExportConfig(pdfSettings, 'risk_assessment', 'single', record.fmeaCode);

    const dynamicHeaderHtml = renderPdfHeaderHtml(
      pdfSettings,
      config.title,
      config.fullDocCode,
      new Date().toISOString().split('T')[0],
      config.department
    );

    const docCode = config.fullDocCode;

    const rpn = record.rpn || (record.severity || 1) * (record.occurrence || 1) * (record.detection || 1);
    const level = record.riskLevel || getRiskLevel(rpn, record.severity || 1);

    const isCritical = level === 'CRITICAL';
    const isHigh = level === 'HIGH';

    const includeSectionRisks = options?.includeSectionRisks !== false;
    const includeVisualEvidence = options?.includeVisualEvidence !== false;
    const includeRubricDetails = options?.includeRubricDetails !== false;
    const includeCftTeam = options?.includeCftTeam !== false;

    const hasSectionRisks =
      includeSectionRisks &&
      Array.isArray(record.sectionRisks) &&
      record.sectionRisks.length > 0;

    const sectionStats = hasSectionRisks ? computeSectionRiskStats(record.sectionRisks!) : null;

    // Cross Functional Team Members
    const cftHtml =
      includeCftTeam && Array.isArray(record.assessorTeam) && record.assessorTeam.length > 0
        ? `
        <div style="margin-top: 10px; padding: 8px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 11px;">
          <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #475569; margin-bottom: 4px;">
            Cross-Functional Evaluation Team (CFT):
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px;">
            ${record.assessorTeam
              .map(
                (member) => `
              <span style="display: inline-block; padding: 2px 8px; background: #e2e8f0; color: #1e293b; border-radius: 6px; font-size: 10px; font-weight: 600;">
                👤 ${member}
              </span>
            `
              )
              .join('')}
          </div>
        </div>
      `
        : '';

    // Visual Evidence Photos (Product & Workstation Setup)
    const hasImages =
      includeVisualEvidence &&
      (Boolean(record.productImage) || Boolean(record.processImage));

    const visualEvidenceHtml = hasImages
      ? `
        <div style="margin-top: 14px; page-break-inside: avoid;">
          <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #1e3a8a; border-bottom: 2px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 8px;">
            Visual Reference Evidence (Product Spec &amp; Workstation Jig)
          </div>
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
            ${
              record.productImage
                ? `
              <div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; background: #f8fafc; text-align: center;">
                <div style="font-size: 10px; font-weight: 700; color: #1e3a8a; margin-bottom: 6px;">Garment Spec / Defect Reference</div>
                <img src="${record.productImage}" alt="Product Spec" style="max-height: 160px; max-width: 100%; object-fit: contain; border-radius: 6px; border: 1px solid #e2e8f0;" />
                <div style="font-size: 9px; color: #64748b; margin-top: 4px;">Style: ${record.styleNumber || 'Standard'}</div>
              </div>
            `
                : `
              <div style="border: 1px dashed #cbd5e1; border-radius: 8px; padding: 20px; background: #f8fafc; text-align: center; color: #94a3b8; font-size: 11px;">
                No Product Spec Photo Attached
              </div>
            `
            }
            ${
              record.processImage
                ? `
              <div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; background: #f8fafc; text-align: center;">
                <div style="font-size: 10px; font-weight: 700; color: #0284c7; margin-bottom: 6px;">Machine Setup / Workstation Tooling</div>
                <img src="${record.processImage}" alt="Process Jig" style="max-height: 160px; max-width: 100%; object-fit: contain; border-radius: 6px; border: 1px solid #e2e8f0;" />
                <div style="font-size: 9px; color: #64748b; margin-top: 4px;">Operation: ${record.processStep}</div>
              </div>
            `
                : `
              <div style="border: 1px dashed #cbd5e1; border-radius: 8px; padding: 20px; background: #f8fafc; text-align: center; color: #94a3b8; font-size: 11px;">
                No Workstation Setup Photo Attached
              </div>
            `
            }
          </div>
        </div>
      `
      : '';

    // Section-by-Section Risks Detailed Breakdown
    const sectionsHtml = hasSectionRisks
      ? `
        <div style="margin-top: 18px; page-break-inside: avoid;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 8px;">
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #1e3a8a;">
              Detailed Section-by-Section Risk Register (${record.sectionRisks!.length} Evaluated Points)
            </div>
            ${
              sectionStats
                ? `
              <div style="font-size: 10px; font-weight: 700; color: #475569;">
                Max Section RPN: <span style="font-family: monospace; color: #be123c;">${sectionStats.maxRpn}</span> • 
                Critical: <span style="color: #be123c;">${sectionStats.criticalCount}</span> • 
                High: <span style="color: #c2410c;">${sectionStats.highCount}</span>
              </div>
            `
                : ''
            }
          </div>

          <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 12px;">
            <thead>
              <tr style="background: #f1f5f9; color: #334155;">
                <th style="border: 1px solid #cbd5e1; padding: 6px; text-align: left; width: 85px;">Section</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px; text-align: left;">Operation &amp; Failure Mode</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px; text-align: left;">Potential Effect &amp; Root Causes</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px; text-align: center; width: 55px;">S·O·D</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px; text-align: center; width: 45px;">RPN</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px; text-align: left;">Prescribed Action Protocol</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px; text-align: center; width: 65px;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${record.sectionRisks!
                .map((s, sIdx) => {
                  const sRpn = s.rpn || computeRpn(s.severity, s.occurrence, s.detection);
                  const sLevel = s.riskLevel || getRiskLevel(sRpn, s.severity);
                  const secMeta = RISK_SECTIONS[s.section] || RISK_SECTIONS.OTHER;

                  return `
                <tr style="border-bottom: 1px solid #e2e8f0; page-break-inside: avoid; ${sIdx % 2 === 1 ? 'background-color: #fafbfc;' : ''}">
                  <td style="border: 1px solid #cbd5e1; padding: 6px; vertical-align: top;">
                    <span style="display: inline-block; padding: 2px 5px; border-radius: 4px; font-weight: 700; font-size: 9px; text-transform: uppercase; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd;">
                      ${secMeta.label}
                    </span>
                  </td>
                  <td style="border: 1px solid #cbd5e1; padding: 6px; vertical-align: top;">
                    <div style="font-weight: 700; color: #0f172a;">${s.processStep}</div>
                    <div style="color: #be123c; font-weight: 600; margin-top: 2px;">${s.potentialFailureMode}</div>
                  </td>
                  <td style="border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; color: #334155;">
                    ${s.potentialEffect ? `<div><strong>Effect:</strong> ${s.potentialEffect}</div>` : ''}
                    ${s.potentialCauses ? `<div style="font-size: 9px; color: #64748b; margin-top: 2px;"><strong>Causes:</strong> ${s.potentialCauses}</div>` : ''}
                    ${s.currentControls ? `<div style="font-size: 9px; color: #475569; margin-top: 1px;"><strong>Controls:</strong> ${s.currentControls}</div>` : ''}
                  </td>
                  <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center; font-family: monospace; font-size: 10px; vertical-align: middle;">
                    ${s.severity}·${s.occurrence}·${s.detection}
                  </td>
                  <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center; font-weight: 800; font-family: monospace; vertical-align: middle; ${
                    sRpn >= 125
                      ? 'color: #be123c;'
                      : sRpn >= 80
                      ? 'color: #c2410c;'
                      : sRpn >= 40
                      ? 'color: #b45309;'
                      : 'color: #15803d;'
                  }">
                    ${sRpn}
                    <div style="font-size: 8px; font-weight: 700;">${sLevel}</div>
                  </td>
                  <td style="border: 1px solid #cbd5e1; padding: 6px; vertical-align: top;">
                    <div style="color: #0f172a; font-weight: 600;">${s.mitigationAction}</div>
                    <div style="font-size: 9px; color: #64748b; margin-top: 2px;">
                      Lead: <strong>${s.responsibleLead || record.responsibleLead}</strong>
                      ${s.targetDate ? ` • Due: ${s.targetDate}` : ''}
                    </div>
                  </td>
                  <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center; vertical-align: middle;">
                    <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: 700; ${
                      s.status === 'APPROVED' || s.status === 'MITIGATED' || s.status === 'CLOSED'
                        ? 'background: #f0fdf4; color: #15803d;'
                        : 'background: #eff6ff; color: #1d4ed8;'
                    }">
                      ${s.status || 'MITIGATED'}
                    </span>
                  </td>
                </tr>
              `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `
      : '';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Risk Assessment FMEA - ${record.fmeaCode}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 10mm 12mm;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            margin: 0;
            padding: 12px;
            color: #0f172a;
            background: #fff;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .hero-box {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: ${isCritical ? '#fff1f2' : isHigh ? '#fff7ed' : '#f0fdf4'};
            border: 2px solid ${isCritical ? '#fca5a5' : isHigh ? '#fed7aa' : '#bbf7d0'};
            border-radius: 12px;
            padding: 14px 18px;
            margin: 14px 0;
          }
          .level-badge {
            font-size: 15px;
            font-weight: 800;
            padding: 4px 16px;
            border-radius: 9999px;
            letter-spacing: 0.5px;
            ${
              isCritical
                ? 'background: #be123c; color: white;'
                : isHigh
                ? 'background: #c2410c; color: white;'
                : level === 'MEDIUM'
                ? 'background: #d97706; color: white;'
                : 'background: #15803d; color: white;'
            }
          }
          .section-title {
            font-size: 11px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #1e3a8a;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 4px;
            margin: 14px 0 8px 0;
          }
          .data-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 6px 16px;
            font-size: 11px;
          }
          .data-item {
            display: flex;
            justify-content: space-between;
            padding: 3px 0;
            border-bottom: 1px dotted #e2e8f0;
          }
          .data-label {
            color: #64748b;
            font-weight: 600;
          }
          .data-value {
            font-weight: 700;
            color: #0f172a;
            text-align: right;
          }
          .rpn-card {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 10px;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            padding: 10px;
            text-align: center;
            margin: 8px 0;
          }
          .rpn-num {
            font-size: 18px;
            font-weight: 800;
            font-family: monospace;
          }
          .rpn-lbl {
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
            color: #64748b;
            margin-top: 2px;
          }
          .rpn-desc {
            font-size: 9px;
            color: #475569;
            margin-top: 2px;
            line-height: 1.2;
          }
        </style>
      </head>
      <body>
        ${dynamicHeaderHtml}

        <div class="hero-box">
          <div>
            <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px;">
              Pre-Production Failure Mode &amp; Effects Analysis (FMEA)
            </div>
            <div style="font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 2px; font-family: monospace;">
              ${record.fmeaCode}
            </div>
            <div style="font-size: 11px; color: #475569; margin-top: 3px;">
              Style: <strong>${record.styleNumber || 'Standard'}</strong> • Buyer: <strong>${record.buyer || 'Global'}</strong> • Process: <strong>${record.processStep}</strong>
            </div>
          </div>
          <div style="text-align: right;">
            <div class="level-badge">${level} RISK</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 4px; font-weight: 700;">
              Total RPN: <span style="font-size: 16px; font-family: monospace; ${isCritical ? 'color: #be123c;' : isHigh ? 'color: #c2410c;' : 'color: #15803d;'}">${rpn}</span>
            </div>
          </div>
        </div>

        <div class="section-title">1. Product, Buyer &amp; Order Profile</div>
        <div class="data-grid">
          <div class="data-item">
            <span class="data-label">FMEA Document Reference:</span>
            <span class="data-value" style="font-family: monospace;">${record.fmeaCode}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Assessment Type:</span>
            <span class="data-value">${record.assessmentType || 'PROCESS RISK'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Style / Article Number:</span>
            <span class="data-value">${record.styleNumber || 'Bulk Production'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Style Description:</span>
            <span class="data-value">${record.styleDescription || record.title || 'Standard Garment'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Target Buyer / Brand:</span>
            <span class="data-value">${record.buyer || 'All Buyers'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Purchase Order (PO):</span>
            <span class="data-value" style="font-family: monospace;">${record.orderNumber || 'Standard'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Season:</span>
            <span class="data-value">${record.season || 'N/A'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Order Quantity:</span>
            <span class="data-value">${record.orderQuantity ? `${record.orderQuantity.toLocaleString()} pcs` : 'N/A'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Department / Manufacturing Floor:</span>
            <span class="data-value">${record.department || 'Production Assembly'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Assessment Date:</span>
            <span class="data-value">${record.assessmentDate || 'Pre-Production Stage'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Lead Risk Assessor:</span>
            <span class="data-value">${record.assessorName || 'Lead Quality Engineer'}</span>
          </div>
          <div class="data-item">
            <span class="data-label">Assessment Status:</span>
            <span class="data-value" style="color: #15803d;">${record.status || 'IN_PROGRESS'}</span>
          </div>
        </div>

        ${cftHtml}

        <div class="section-title">2. Failure Mode, Effects &amp; Current Controls</div>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; font-size: 11px; line-height: 1.5; margin-bottom: 10px;">
          <div style="margin-bottom: 5px;">
            <strong style="color: #1e3a8a;">Process Step / Operation:</strong> ${record.processStep}
          </div>
          <div style="margin-bottom: 5px;">
            <strong style="color: #be123c;">Potential Failure Mode:</strong> ${record.potentialFailureMode}
          </div>
          <div style="margin-bottom: 5px;">
            <strong style="color: #475569;">Potential Failure Effect:</strong> ${record.potentialEffect}
          </div>
          ${record.potentialCauses ? `<div style="margin-bottom: 5px;"><strong style="color: #475569;">Root Causes / Mechanism:</strong> ${record.potentialCauses}</div>` : ''}
          ${record.currentControls ? `<div><strong style="color: #475569;">Existing Prevention &amp; Detection Controls:</strong> ${record.currentControls}</div>` : ''}
        </div>

        <div class="section-title">3. Risk Priority Number (RPN) Evaluation Matrix</div>
        <div class="rpn-card">
          <div>
            <div class="rpn-num" style="color: #be123c;">${record.severity} / 10</div>
            <div class="rpn-lbl">Severity (S)</div>
            ${includeRubricDetails ? `<div class="rpn-desc">${SEVERITY_RUBRIC[record.severity]?.label || ''}</div>` : ''}
          </div>
          <div>
            <div class="rpn-num" style="color: #c2410c;">${record.occurrence} / 10</div>
            <div class="rpn-lbl">Occurrence (O)</div>
            ${includeRubricDetails ? `<div class="rpn-desc">${OCCURRENCE_RUBRIC[record.occurrence]?.label || ''}</div>` : ''}
          </div>
          <div>
            <div class="rpn-num" style="color: #d97706;">${record.detection} / 10</div>
            <div class="rpn-lbl">Detection (D)</div>
            ${includeRubricDetails ? `<div class="rpn-desc">${DETECTION_RUBRIC[record.detection]?.label || ''}</div>` : ''}
          </div>
          <div>
            <div class="rpn-num" style="${isCritical ? 'color: #be123c;' : isHigh ? 'color: #c2410c;' : 'color: #15803d;'}">${rpn}</div>
            <div class="rpn-lbl">Final RPN Score</div>
            <div class="rpn-desc" style="font-weight: 700; color: ${isCritical ? '#be123c;' : isHigh ? '#c2410c;' : '#15803d;'}">${level} BAND</div>
          </div>
        </div>

        <div class="section-title">4. Prescribed Engineering Mitigation Protocol</div>
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 10px 12px; font-size: 11px; line-height: 1.5;">
          <div style="font-weight: 700; color: #1e3a8a; margin-bottom: 4px;">Mandatory Quality &amp; Engineering Action Protocol:</div>
          <div style="color: #1e293b; margin-bottom: 8px;">${record.mitigationAction}</div>
          <div style="display: flex; justify-content: space-between; border-top: 1px solid #dbeafe; padding-top: 6px; font-size: 10px; color: #475569;">
            <div><strong>Responsible Lead:</strong> ${record.responsibleLead}</div>
            <div><strong>Target Date:</strong> ${record.targetDate || 'Prior to Bulk Cutting'}</div>
            <div><strong>Status:</strong> <span style="font-weight: bold; color: #15803d;">${record.status || 'IN_PROGRESS'}</span></div>
          </div>
          ${record.notes ? `<div style="font-size: 10px; color: #64748b; margin-top: 4px; font-style: italic;"><strong>Follow-up Notes:</strong> ${record.notes}</div>` : ''}
        </div>

        ${visualEvidenceHtml}

        ${sectionsHtml}

        ${renderPdfFooterSignaturesHtml(pdfSettings, {
          signatureMode: options?.signatureMode,
          slot1Override: {
            title: `Risk Assessor: ${record.assessorName || 'Technical QA Lead'}`,
            name: record.assessorName,
          },
          slot2Override: {
            title: 'Technical Services & Production Manager',
            designation: 'Manufacturing Risk Controls Sign-off',
          },
          slot3Override: {
            title: 'Head of Quality Assurance',
            designation: 'Pre-Production Verification & Release',
          },
        })}

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } catch (err) {
    console.error('Failed to export Single Risk Assessment PDF:', err);
  }
}

/**
 * Export single risk assessment as a comprehensive Excel workbook (.xls)
 * Includes executive KPIs, full order context, primary FMEA analysis,
 * rubric definitions, complete section-by-section breakdown register, and sign-offs.
 */
export function exportSingleRiskExcel(
  record: RiskFmeaItem,
  options?: SingleRiskExcelExportOptions
): void {
  try {
    const pdfSettings = loadPdfHeaderSettings();
    const docCode = `${pdfSettings.docCodePrefix || 'VAL'}-${pdfSettings.recordDocCodes?.riskReport || 'RSK-FMEA'}`;
    const rpn = record.rpn || (record.severity || 1) * (record.occurrence || 1) * (record.detection || 1);
    const level = record.riskLevel || getRiskLevel(rpn, record.severity || 1);

    const includeSectionRisks = options?.includeSectionRisks !== false;
    const hasSectionRisks =
      includeSectionRisks &&
      Array.isArray(record.sectionRisks) &&
      record.sectionRisks.length > 0;

    const sectionStats = hasSectionRisks ? computeSectionRiskStats(record.sectionRisks!) : null;
    const cftTeamString = Array.isArray(record.assessorTeam) ? record.assessorTeam.join(', ') : 'N/A';

    // Section risks HTML table rows
    const sectionRowsHtml = hasSectionRisks
      ? record.sectionRisks!
          .map((s, idx) => {
            const sRpn = s.rpn || computeRpn(s.severity, s.occurrence, s.detection);
            const sLevel = s.riskLevel || getRiskLevel(sRpn, s.severity);
            const secMeta = RISK_SECTIONS[s.section] || RISK_SECTIONS.OTHER;

            return `
            <tr>
              <td style="text-align: center; border: 1px solid #cbd5e1;">${idx + 1}</td>
              <td style="border: 1px solid #cbd5e1; font-weight: bold; background-color: #f8fafc;">${secMeta.label}</td>
              <td style="border: 1px solid #cbd5e1; font-weight: bold;">${s.processStep}</td>
              <td style="border: 1px solid #cbd5e1; color: #be123c; font-weight: bold;">${s.potentialFailureMode}</td>
              <td style="border: 1px solid #cbd5e1;">${s.potentialEffect || 'N/A'}</td>
              <td style="border: 1px solid #cbd5e1;">${s.potentialCauses || 'N/A'}</td>
              <td style="border: 1px solid #cbd5e1;">${s.currentControls || 'N/A'}</td>
              <td style="text-align: center; border: 1px solid #cbd5e1;">${s.severity}</td>
              <td style="text-align: center; border: 1px solid #cbd5e1;">${s.occurrence}</td>
              <td style="text-align: center; border: 1px solid #cbd5e1;">${s.detection}</td>
              <td style="text-align: center; border: 1px solid #cbd5e1; font-weight: bold; font-family: monospace;">${sRpn}</td>
              <td style="text-align: center; border: 1px solid #cbd5e1; font-weight: bold; ${
                sLevel === 'CRITICAL'
                  ? 'background-color: #ffe4e6; color: #be123c;'
                  : sLevel === 'HIGH'
                  ? 'background-color: #ffedd5; color: #c2410c;'
                  : sLevel === 'MEDIUM'
                  ? 'background-color: #fef3c7; color: #b45309;'
                  : 'background-color: #dcfce7; color: #15803d;'
              }">
                ${sLevel}
              </td>
              <td style="border: 1px solid #cbd5e1;">${s.mitigationAction}</td>
              <td style="border: 1px solid #cbd5e1;">${s.responsibleLead || record.responsibleLead}</td>
              <td style="text-align: center; border: 1px solid #cbd5e1;">${s.targetDate || record.targetDate || 'N/A'}</td>
              <td style="text-align: center; border: 1px solid #cbd5e1; font-weight: bold;">${s.status || 'MITIGATED'}</td>
              <td style="border: 1px solid #cbd5e1; font-size: 10px;">${s.notes || ''}</td>
            </tr>
          `;
          })
          .join('')
      : '';

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>FMEA Technical Dossier</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayGridlines/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
        <meta http-equiv="content-type" content="text/plain; charset=UTF-8"/>
      </head>
      <body>
        <table style="border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; font-size: 11px;">
          <!-- HEADER -->
          <tr>
            <td colspan="6" style="font-size: 16px; font-weight: bold; color: #1e3a8a; padding: 10px 0;">
              ${pdfSettings.companyName || 'Valiant Garments Manufacturing Ltd.'} - COMPREHENSIVE FMEA RISK DOSSIER
            </td>
          </tr>
          <tr>
            <td colspan="6" style="font-size: 11px; color: #475569; padding-bottom: 12px;">
              Doc Code: ${docCode} | FMEA Ref: ${record.fmeaCode} | Date: ${record.assessmentDate || new Date().toLocaleDateString()} | ISO 9001:2026 & AIAG / VDA Standard
            </td>
          </tr>

          <!-- SUMMARY KPI RIBBON -->
          <tr style="background-color: #f1f5f9; font-weight: bold;">
            <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center;">Total RPN: ${rpn}</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center; color: ${level === 'CRITICAL' ? '#be123c' : level === 'HIGH' ? '#c2410c' : '#15803d'};">
              Risk Level: ${level}
            </td>
            <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center;">Severity: ${record.severity}/10</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center;">Occurrence: ${record.occurrence}/10</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center;">Detection: ${record.detection}/10</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center; color: #15803d;">Status: ${record.status || 'IN_PROGRESS'}</td>
          </tr>
          <tr><td colspan="6"></td></tr>

          <!-- SECTION 1: PRODUCT & ORDER IDENTIFICATION -->
          <tr style="background-color: #1e3a8a; color: white; font-weight: bold;">
            <td colspan="6" style="border: 1px solid #0f172a; padding: 6px;">1. PRODUCT, BUYER &amp; ORDER SPECIFICATION</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; width: 16%; background-color: #f8fafc;">FMEA Code:</td>
            <td style="border: 1px solid #cbd5e1; font-family: monospace; width: 24%; font-weight: bold;">${record.fmeaCode}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; width: 16%; background-color: #f8fafc;">Assessment Type:</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold; width: 24%;">${record.assessmentType || 'PROCESS RISK'}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; width: 10%; background-color: #f8fafc;">Status:</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold; color: #15803d; width: 10%;">${record.status || 'IN_PROGRESS'}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Style Number:</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold;">${record.styleNumber || 'Standard'}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Style Description:</td>
            <td colspan="3" style="border: 1px solid #cbd5e1;">${record.styleDescription || record.title || 'N/A'}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Buyer / Brand:</td>
            <td style="border: 1px solid #cbd5e1;">${record.buyer || 'Standard'}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Purchase Order (PO):</td>
            <td style="border: 1px solid #cbd5e1; font-family: monospace;">${record.orderNumber || 'N/A'}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Season:</td>
            <td style="border: 1px solid #cbd5e1;">${record.season || 'N/A'}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Order Quantity:</td>
            <td style="border: 1px solid #cbd5e1;">${record.orderQuantity ? `${record.orderQuantity.toLocaleString()} pcs` : 'N/A'}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Department / Line:</td>
            <td style="border: 1px solid #cbd5e1;">${record.department || 'Production Assembly'}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Date:</td>
            <td style="border: 1px solid #cbd5e1;">${record.assessmentDate || 'N/A'}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Lead Assessor:</td>
            <td style="border: 1px solid #cbd5e1;">${record.assessorName || 'Central QA Lead'}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">CFT Team Members:</td>
            <td colspan="3" style="border: 1px solid #cbd5e1;">${cftTeamString}</td>
          </tr>
          <tr><td colspan="6"></td></tr>

          <!-- SECTION 2: PRIMARY FAILURE MODE & EFFECTS -->
          <tr style="background-color: #1e3a8a; color: white; font-weight: bold;">
            <td colspan="6" style="border: 1px solid #0f172a; padding: 6px;">2. PRIMARY FAILURE MODE, EFFECTS &amp; CONTROLS</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Process Step / Operation:</td>
            <td colspan="5" style="border: 1px solid #cbd5e1; font-weight: bold;">${record.processStep}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Potential Failure Mode:</td>
            <td colspan="5" style="border: 1px solid #cbd5e1; color: #be123c; font-weight: bold;">${record.potentialFailureMode}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Potential Failure Effect:</td>
            <td colspan="5" style="border: 1px solid #cbd5e1;">${record.potentialEffect}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Root Causes / Mechanism:</td>
            <td colspan="5" style="border: 1px solid #cbd5e1;">${record.potentialCauses || 'N/A'}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Current Prevention Controls:</td>
            <td colspan="5" style="border: 1px solid #cbd5e1;">${record.currentControls || 'N/A'}</td>
          </tr>
          <tr><td colspan="6"></td></tr>

          <!-- SECTION 3: RPN EVALUATION MATRIX -->
          <tr style="background-color: #1e3a8a; color: white; font-weight: bold;">
            <td colspan="6" style="border: 1px solid #0f172a; padding: 6px;">3. RISK PRIORITY NUMBER (RPN) EVALUATION</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Severity (S):</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold;">${record.severity} / 10 (${SEVERITY_RUBRIC[record.severity]?.label || 'Score'})</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Occurrence (O):</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold;">${record.occurrence} / 10 (${OCCURRENCE_RUBRIC[record.occurrence]?.label || 'Score'})</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Detection (D):</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold;">${record.detection} / 10 (${DETECTION_RUBRIC[record.detection]?.label || 'Score'})</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Final RPN Score:</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold; font-size: 13px; font-family: monospace;">${rpn}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Risk Level:</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold; ${
              level === 'CRITICAL'
                ? 'background-color: #ffe4e6; color: #be123c;'
                : level === 'HIGH'
                ? 'background-color: #ffedd5; color: #c2410c;'
                : level === 'MEDIUM'
                ? 'background-color: #fef3c7; color: #b45309;'
                : 'background-color: #dcfce7; color: #15803d;'
            }">
              ${level}
            </td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Poka-Yoke Mandate:</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold;">${rpn >= 80 ? 'Mandatory Poka-Yoke Lockbox' : 'Standard In-Line Control'}</td>
          </tr>
          <tr><td colspan="6"></td></tr>

          <!-- SECTION 4: ACTION PROTOCOL -->
          <tr style="background-color: #1e3a8a; color: white; font-weight: bold;">
            <td colspan="6" style="border: 1px solid #0f172a; padding: 6px;">4. PRESCRIBED ENGINEERING ACTION PROTOCOL</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Action Protocol:</td>
            <td colspan="5" style="border: 1px solid #cbd5e1; font-weight: bold; color: #1e3a8a;">${record.mitigationAction}</td>
          </tr>
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Responsible Lead:</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold;">${record.responsibleLead}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Target Date:</td>
            <td style="border: 1px solid #cbd5e1;">${record.targetDate || 'Prior to Bulk Cutting'}</td>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Verification Status:</td>
            <td style="border: 1px solid #cbd5e1; font-weight: bold; color: #15803d;">${record.status || 'IN_PROGRESS'}</td>
          </tr>
          ${record.notes ? `
          <tr>
            <td style="font-weight: bold; border: 1px solid #cbd5e1; background-color: #f8fafc;">Remarks / Notes:</td>
            <td colspan="5" style="border: 1px solid #cbd5e1;">${record.notes}</td>
          </tr>` : ''}
        </table>

        ${
          hasSectionRisks
            ? `
          <br/>
          <table style="border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; font-size: 11px;">
            <tr style="background-color: #0369a1; color: white; font-weight: bold;">
              <td colspan="17" style="border: 1px solid #075985; padding: 7px;">
                5. DETAILED SECTION-BY-SECTION RISK BREAKDOWN (${record.sectionRisks!.length} EVALUATED POINTS)
              </td>
            </tr>
            <tr style="background-color: #f1f5f9; font-weight: bold; text-align: left;">
              <th style="border: 1px solid #cbd5e1; padding: 5px;">#</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Section Category</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Operation / Step</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Potential Failure Mode</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Potential Effect</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Root Causes</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Current Controls</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: center;">S</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: center;">O</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: center;">D</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: center;">RPN</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: center;">Level</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Prescribed Mitigation Protocol</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Responsible Lead</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: center;">Target Date</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: center;">Status</th>
              <th style="border: 1px solid #cbd5e1; padding: 5px;">Notes</th>
            </tr>
            ${sectionRowsHtml}
          </table>
        `
            : ''
        }
      </body>
      </html>
    `;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FMEA_${record.fmeaCode}_${record.styleNumber || 'Record'}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (err) {
    console.error('Failed to export Single Risk Assessment Excel:', err);
  }
}
