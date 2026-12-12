export interface PdfHeaderSettings {
  // Sync Flag
  autoSyncWithGeneral: boolean;

  // Company Identity (Auto-synced from General Settings with override capability)
  companyName: string;
  companySubtitle: string;
  logoUrl: string;
  logoPosition: 'left' | 'center' | 'right' | 'top';
  logoWidth: number; // in pixels (e.g. 130)
  showLogo: boolean;

  // Header Element Alignment & Positioning (Customizable by user)
  companyPosition?: 'left' | 'center' | 'right';
  docCodePosition?: 'right' | 'left' | 'center' | 'below_title';
  docTitlePosition?: 'right' | 'left' | 'center';

  // Address & Contacts (Auto-synced from General Settings with override capability)
  factoryAddress: string;
  phone: string;
  email: string;
  website: string;
  taxRegistrationNumber: string; // e.g. BIN / TIN / Reg No

  // Header Design & Layout Presets
  layoutStyle:
    | 'modern_split'
    | 'classic_bordered'
    | 'executive_centered'
    | 'ribbon_accent'
    | 'compact_clean'
    | 'swiss_minimal'
    | 'iso_control_grid'
    | 'editorial_letterhead'
    | 'left_accent_stripe'
    | 'buyer_dossier_clean'
    | 'monochrome_ink_saver';
  accentColor: string; // Primary brand accent hex color
  secondaryColor: string; // Secondary border / line color
  headerBgColor: 'white' | 'tint' | 'dark' | 'gradient';
  headerDensity: 'compact' | 'standard' | 'spacious';
  fontFamily: 'inter' | 'roboto' | 'helvetica' | 'times';
  headerBorderBottom: 'solid' | 'double' | 'gradient' | 'none';

  // Badges & Compliance Details on the Header
  showIsoCertification: boolean;
  isoStandardBadge: string;
  showDocumentMetadata: boolean;
  docCodePrefix: string;
  defaultOrientation?: 'portrait' | 'landscape';
  recordDocCodes?: Record<string, string>;
  moduleWiseConfigs?: Record<string, ModuleCustomHeaderConfig>;
  moduleWiseSignatures?: Record<string, PdfSignatureSettings>;
  showQrVerificationCode: boolean;
  qrCodeText: string;
  showConfidentialNotice: boolean;
  confidentialNoticeText: string;

  // Signatures & Endorsement Block
  signatureSettings?: PdfSignatureSettings;

  // Module Scope (Applies to all ERP modules)
  appliedModules: string[];
  lastUpdatedAt?: string;
}

export type PdfSignatureMode = 'single' | 'dual' | 'triple' | 'quad' | 'penta' | 'hexa' | 'none';

export interface SignatureSlotConfig {
  title: string;        // e.g. "PREPARED & INSPECTED BY"
  designation: string;  // e.g. "Lead Quality Auditor / Merchandiser"
  department?: string;  // e.g. "Quality Assurance & Operations"
  name?: string;        // e.g. "Md. Rafiqul Islam" (or empty for line)
  enabled?: boolean;    // optional toggle per slot
}

export interface PdfSignatureSettings {
  enabled: boolean;          // Overall default toggle: true | false (makes it optional)
  mode: PdfSignatureMode;    // 'single' | 'dual' | 'triple' | 'quad' | 'penta' | 'hexa' | 'none'
  count?: number;            // 1 to 6
  style: 'classic_line' | 'bordered_card' | 'modern_minimal';
  showDate: boolean;         // Show Date line underneath
  slot1: SignatureSlotConfig; // Slot 1: Initiator / Prepared / Issued By
  slot2: SignatureSlotConfig; // Slot 2: Checked / Reviewed / Verified By
  slot3: SignatureSlotConfig; // Slot 3: Technical & IE Verification
  slot4?: SignatureSlotConfig; // Slot 4: Quality Assurance Head
  slot5?: SignatureSlotConfig; // Slot 5: Operations & Factory Review
  slot6?: SignatureSlotConfig; // Slot 6: Authorized & Approved By
  useModuleCustom?: boolean;  // True if this module overrides global
}

export const DEFAULT_PDF_SIGNATURE_SETTINGS: PdfSignatureSettings = {
  enabled: true,
  mode: 'dual',
  count: 2,
  style: 'classic_line',
  showDate: true,
  slot1: {
    title: 'PREPARED & INSPECTED BY',
    designation: 'Lead Quality Auditor / Line QC',
    department: 'Quality Assurance & Operations',
    name: '',
  },
  slot2: {
    title: 'CHECKED & REVIEWED BY',
    designation: 'Production Supervisor / Section In-Charge',
    department: 'Garment Manufacturing & Floor Control',
    name: '',
  },
  slot3: {
    title: 'TECHNICAL & IE VERIFICATION',
    designation: 'Industrial Engineering & Work Study Lead',
    department: 'Industrial Engineering Division',
    name: '',
  },
  slot4: {
    title: 'QUALITY ASSURANCE HEAD',
    designation: 'Quality Assurance Manager / QMS Lead',
    department: 'Executive Quality Assurance Directorate',
    name: '',
  },
  slot5: {
    title: 'OPERATIONS & FACTORY REVIEW',
    designation: 'AGM Operations / Factory Manager',
    department: 'Plant Operations & Manufacturing Directorate',
    name: '',
  },
  slot6: {
    title: 'AUTHORIZED & APPROVED BY',
    designation: 'General Manager / Executive Director',
    department: 'Executive Factory Directorate',
    name: '',
  },
};

export interface ModuleCustomHeaderConfig {
  registerTitle?: string;
  registerDocCode?: string;
  singleTitle?: string;
  singleDocCode?: string;
  signatureSettings?: PdfSignatureSettings;
}

export interface ModuleHeaderDefinition {
  key: string;
  name: string;
  category: string;
  department: string;
  defaultRegisterTitle: string;
  defaultRegisterDocCode: string;
  defaultSingleTitle: string;
  defaultSingleDocCode: string;
}

export const DEFAULT_MODULE_HEADER_CONFIGS: ModuleHeaderDefinition[] = [
  {
    key: 'production',
    name: 'Production Operations',
    category: 'Manufacturing & Operations',
    department: 'Garment Manufacturing & Floor Production Control',
    defaultRegisterTitle: 'PRODUCTION & FLOOR OPERATIONS MASTER REGISTER',
    defaultRegisterDocCode: 'PRD-REG',
    defaultSingleTitle: 'DAILY PRODUCTION BATCH & LINE INSPECTION DOSSIER',
    defaultSingleDocCode: 'PRD-SPEC',
  },
  {
    key: 'production_quality',
    name: 'Production Quality Pareto & Efficiency',
    category: 'Manufacturing & Operations',
    department: 'Garment Manufacturing & Floor Production Control',
    defaultRegisterTitle: 'QUALITY DEFECT PARETO (80/20) & EFFICIENCY PERFORMANCE DOSSIER',
    defaultRegisterDocCode: 'PRD-PAR',
    defaultSingleTitle: 'LINE DEFECT PARETO ROOT-CAUSE & CAPA INVESTIGATION REPORT',
    defaultSingleDocCode: 'PAR-SPEC',
  },
  {
    key: 'buyer_order',
    name: 'Buyer & Purchase Orders',
    category: 'Manufacturing & Operations',
    department: 'Buyer & Merchandising Division',
    defaultRegisterTitle: 'BUYER ORDERS & PRODUCTION SUMMARY REGISTER',
    defaultRegisterDocCode: 'PO-REG',
    defaultSingleTitle: 'PURCHASE ORDER & TECH PACK SPECIFICATION DOSSIER',
    defaultSingleDocCode: 'PO-SPEC',
  },
  {
    key: 'inventory',
    name: 'Warehouse & Inventory',
    category: 'Supply Chain & Inventory',
    department: 'Supply Chain & Warehouse Logistics',
    defaultRegisterTitle: 'WAREHOUSE INVENTORY & RAW MATERIAL REGISTER',
    defaultRegisterDocCode: 'INV-REG',
    defaultSingleTitle: 'MATERIAL GOODS RECEIVED NOTE (GRN) DOSSIER',
    defaultSingleDocCode: 'GRN-REC',
  },
  {
    key: 'inspections',
    name: 'Quality Inspections (AQL)',
    category: 'Quality Management',
    department: 'Quality Assurance & Quality Control',
    defaultRegisterTitle: 'QUALITY INSPECTION & AQL AUDIT MASTER REGISTER',
    defaultRegisterDocCode: 'QC-INSP',
    defaultSingleTitle: 'FINAL QUALITY AUDIT & AQL 2.5 INSPECTION REPORT',
    defaultSingleDocCode: 'QC-SPEC',
  },
  {
    key: 'ppm_meeting',
    name: 'Pre-Production Meeting (PPM)',
    category: 'Quality Management',
    department: 'Quality Assurance & Technical Pre-Production',
    defaultRegisterTitle: 'PRE-PRODUCTION MEETING (PPM) MASTER REGISTER',
    defaultRegisterDocCode: 'PPM-REG',
    defaultSingleTitle: 'PRE-PRODUCTION MEETING QUALITY ASSURANCE DOSSIER',
    defaultSingleDocCode: 'PPM-SPEC',
  },
  {
    key: 'incoming_qc',
    name: 'Incoming Raw Material QC',
    category: 'Quality Management',
    department: 'Incoming Raw Material Laboratory',
    defaultRegisterTitle: 'FABRIC & ACCESSORIES INWARD QC MASTER REGISTER',
    defaultRegisterDocCode: 'IQC-REG',
    defaultSingleTitle: 'RAW MATERIAL 4-POINT INWARD TEST CERTIFICATE',
    defaultSingleDocCode: 'IQC-CERT',
  },
  {
    key: 'testing',
    name: 'Laboratory Testing',
    category: 'Quality Management',
    department: 'Physical & Chemical Textile Testing Laboratory',
    defaultRegisterTitle: 'LABORATORY TESTING & CERTIFICATION REGISTER',
    defaultRegisterDocCode: 'LAB-REG',
    defaultSingleTitle: 'FABRIC & GARMENT TECHNICAL TEST REPORT',
    defaultSingleDocCode: 'LAB-TEST',
  },
  {
    key: 'defects_library',
    name: 'Defect Classification Library',
    category: 'Quality Management',
    department: 'Quality Engineering & Defect Prevention',
    defaultRegisterTitle: 'GARMENT DEFECT CATALOG & CLASSIFICATION REGISTER',
    defaultRegisterDocCode: 'DEF-CAT',
    defaultSingleTitle: 'DEFECT TECHNICAL CLASSIFICATION SPECIFICATION',
    defaultSingleDocCode: 'DEF-SPEC',
  },
  {
    key: 'quality_manual',
    name: 'Quality Manual (ISO 9001)',
    category: 'Quality Management',
    department: 'Executive Quality Assurance & ISO Governance',
    defaultRegisterTitle: 'ISO 9001:2026 QUALITY MANUAL MASTER REGISTER',
    defaultRegisterDocCode: 'QM-REG',
    defaultSingleTitle: 'QUALITY MANUAL SECTION & POLICY SPECIFICATION',
    defaultSingleDocCode: 'QM-MANUAL',
  },
  {
    key: 'quality_goals',
    name: 'Annual Quality Objectives',
    category: 'Quality Management',
    department: 'Strategic Planning & Quality Steering Committee',
    defaultRegisterTitle: 'ANNUAL QUALITY OBJECTIVES & KPI TARGETS REGISTER',
    defaultRegisterDocCode: 'QG-REG',
    defaultSingleTitle: 'QUALITY GOAL KPI TARGET CHARTER & TRACKING DOSSIER',
    defaultSingleDocCode: 'QG-SPEC',
  },
  {
    key: 'capa',
    name: 'CAPA Corrective Actions',
    category: 'Audits & Compliance',
    department: 'Compliance & Technical Auditing',
    defaultRegisterTitle: 'CORRECTIVE & PREVENTIVE ACTIONS (CAPA) REGISTER',
    defaultRegisterDocCode: 'CAPA-REG',
    defaultSingleTitle: 'CAPA 8D CORRECTIVE & PREVENTIVE ACTION REPORT',
    defaultSingleDocCode: 'CAPA-ACT',
  },
  {
    key: 'audit',
    name: 'Quality & Compliance Audits',
    category: 'Audits & Compliance',
    department: 'Internal Audit & Compliance Assurance',
    defaultRegisterTitle: 'QUALITY & SOCIAL COMPLIANCE AUDIT REGISTER',
    defaultRegisterDocCode: 'AUD-REG',
    defaultSingleTitle: 'INTERNAL & BUYER AUDIT ASSESSMENT DOSSIER',
    defaultSingleDocCode: 'AUD-INT',
  },
  {
    key: 'root_cause',
    name: 'Root Cause Analysis (RCA)',
    category: 'Audits & Compliance',
    department: 'Continuous Improvement & Quality Assurance',
    defaultRegisterTitle: 'ROOT CAUSE ANALYSIS (RCA) INVESTIGATION REGISTER',
    defaultRegisterDocCode: 'RCA-REG',
    defaultSingleTitle: 'RCA 5-WHY & ISHIKAWA INVESTIGATION DOSSIER',
    defaultSingleDocCode: 'RCA-8D',
  },
  {
    key: 'risk_assessment',
    name: 'Risk Assessment & FMEA',
    category: 'Audits & Compliance',
    department: 'Risk Management & Operational Governance',
    defaultRegisterTitle: 'OPERATIONAL RISK ASSESSMENT & FMEA REGISTER',
    defaultRegisterDocCode: 'RSK-REG',
    defaultSingleTitle: 'RISK ASSESSMENT & FAILURE MODE (FMEA) DOSSIER',
    defaultSingleDocCode: 'RSK-FMEA',
  },
  {
    key: 'customer_complaint',
    name: 'Customer Complaints',
    category: 'Audits & Compliance',
    department: 'Customer Satisfaction & Quality Assurance',
    defaultRegisterTitle: 'CUSTOMER & BUYER COMPLAINT MASTER REGISTER',
    defaultRegisterDocCode: 'CLM-REG',
    defaultSingleTitle: '8D CUSTOMER COMPLAINT INVESTIGATION DOSSIER',
    defaultSingleDocCode: 'CLM-8D',
  },
  {
    key: 'certificate',
    name: 'Certifications & Accreditations',
    category: 'Audits & Compliance',
    department: 'Regulatory Compliance & Certification',
    defaultRegisterTitle: 'FACTORY ACCREDITATION & CERTIFICATES MASTER REGISTER',
    defaultRegisterDocCode: 'CERT-REG',
    defaultSingleTitle: 'FACTORY ACCREDITATION & CERTIFICATE DOSSIER',
    defaultSingleDocCode: 'CERT-SPEC',
  },
  {
    key: 'sub_supplier',
    name: 'Sub-Supplier & Mills',
    category: 'Supply Chain & Inventory',
    department: 'Supply Chain Quality & Vendor Assurance',
    defaultRegisterTitle: 'SUB-SUPPLIER & FABRIC MILL AUDIT REGISTER',
    defaultRegisterDocCode: 'SUP-REG',
    defaultSingleTitle: 'SUB-SUPPLIER QUALIFICATION & AUDIT DOSSIER',
    defaultSingleDocCode: 'SUP-AUD',
  },
  {
    key: 'traceability',
    name: 'Traceability & Passports',
    category: 'Supply Chain & Inventory',
    department: 'Digital Traceability & Chain of Custody',
    defaultRegisterTitle: 'SUPPLY CHAIN & LOT TRACEABILITY MASTER REGISTER',
    defaultRegisterDocCode: 'TRC-REG',
    defaultSingleTitle: 'PRODUCT TRACEABILITY CHAIN & AUDIT TRAIL DOSSIER',
    defaultSingleDocCode: 'TRC-AUD',
  },
  {
    key: 'calibration',
    name: 'Calibration & Metrology',
    category: 'Standards & Engineering',
    department: 'Metrology & Equipment Maintenance Section',
    defaultRegisterTitle: 'EQUIPMENT CALIBRATION & METROLOGY MASTER REGISTER',
    defaultRegisterDocCode: 'CAL-REG',
    defaultSingleTitle: 'EQUIPMENT CALIBRATION & VERIFICATION CERTIFICATE',
    defaultSingleDocCode: 'CAL-CERT',
  },
  {
    key: 'procedure',
    name: 'Standard Procedures',
    category: 'Standards & Engineering',
    department: 'Process Engineering & Quality Management',
    defaultRegisterTitle: 'STANDARD OPERATING PROCEDURES (SOP) MASTER REGISTER',
    defaultRegisterDocCode: 'PRC-REG',
    defaultSingleTitle: 'PROCEDURE SPECIFICATION & PROCESS FLOW DOSSIER',
    defaultSingleDocCode: 'PRC-SPEC',
  },
  {
    key: 'process_flow',
    name: 'Process Flow Maps',
    category: 'Standards & Engineering',
    department: 'Industrial Engineering & Process Control',
    defaultRegisterTitle: 'GARMENT MANUFACTURING PROCESS FLOW REGISTER',
    defaultRegisterDocCode: 'PFC-REG',
    defaultSingleTitle: 'PROCESS FLOW CHART & QUALITY GATE DOSSIER',
    defaultSingleDocCode: 'PFC-MAP',
  },
  {
    key: 'sop_management',
    name: 'SOP Protocols Library',
    category: 'Standards & Engineering',
    department: 'Technical Standards & Process Engineering',
    defaultRegisterTitle: 'STANDARD OPERATING PROCEDURES LIBRARY REGISTER',
    defaultRegisterDocCode: 'SOP-REG',
    defaultSingleTitle: 'STANDARD OPERATING PROCEDURE SPECIFICATION DOSSIER',
    defaultSingleDocCode: 'SOP-MANUAL',
  },
  {
    key: 'document_control',
    name: 'Document Control Register',
    category: 'Standards & Engineering',
    department: 'Document Control & Information Management',
    defaultRegisterTitle: 'CONTROLLED DOCUMENTS MASTER REGISTER',
    defaultRegisterDocCode: 'DOC-REG',
    defaultSingleTitle: 'CONTROLLED DOCUMENT ARCHIVE & SPECIFICATION DOSSIER',
    defaultSingleDocCode: 'DOC-SPEC',
  },
  {
    key: 'training',
    name: 'Training & Skill Matrix',
    category: 'Organization & Workforce',
    department: 'Human Resources & Technical Training Institute',
    defaultRegisterTitle: 'SKILLS MATRIX & QUALITY TRAINING REGISTER',
    defaultRegisterDocCode: 'TRN-MAT',
    defaultSingleTitle: 'TECHNICAL TRAINING PROGRAM & CURRICULUM DOSSIER',
    defaultSingleDocCode: 'TRN-CURR',
  },
  {
    key: 'training_calendar',
    name: 'Training Annual Master Calendar & Matrix',
    category: 'Organization & Workforce',
    department: 'Factory Quality Training & HR Development',
    defaultRegisterTitle: 'ANNUAL MASTER TRAINING SCHEDULE & SECTION MATRIX',
    defaultRegisterDocCode: 'TRN-CAL',
    defaultSingleTitle: 'MONTHLY VISUAL TRAINING CALENDAR & DATE MARKINGS',
    defaultSingleDocCode: 'TRN-MON',
  },
  {
    key: 'training_exam',
    name: 'Technical Examination Papers & Question Banks',
    category: 'Organization & Workforce',
    department: 'Technical Training & Competency Assessment',
    defaultRegisterTitle: 'TECHNICAL EXAMINATION PAPERS & QUESTION BANK REGISTER',
    defaultRegisterDocCode: 'TRN-EXAM',
    defaultSingleTitle: 'TECHNICAL COMPETENCY EXAMINATION QUESTION PAPER',
    defaultSingleDocCode: 'EXAM-SPEC',
  },
  {
    key: 'training_evaluation',
    name: 'Trainee Competency Evaluation Records',
    category: 'Organization & Workforce',
    department: 'Technical Training & Skill Certification',
    defaultRegisterTitle: 'TRAINEE COMPETENCY EVALUATION & CERTIFICATION REGISTER',
    defaultRegisterDocCode: 'TRN-EVAL',
    defaultSingleTitle: 'PRACTICAL & THEORETICAL EVALUATION DOSSIER',
    defaultSingleDocCode: 'EVAL-SPEC',
  },
  {
    key: 'job_description',
    name: 'Job Descriptions',
    category: 'Organization & Workforce',
    department: 'Human Resources & Organizational Development',
    defaultRegisterTitle: 'FACTORY JOB DESCRIPTIONS & HIERARCHY REGISTER',
    defaultRegisterDocCode: 'JD-REG',
    defaultSingleTitle: 'EMPLOYMENT POSITION & JOB DESCRIPTION SPECIFICATION',
    defaultSingleDocCode: 'JD-SPEC',
  },
  {
    key: 'organogram',
    name: 'Organogram & Hierarchy',
    category: 'Organization & Workforce',
    department: 'Human Capital & Operational Hierarchy Board',
    defaultRegisterTitle: 'CORPORATE & FACTORY ORGANIZATIONAL STRUCTURE REGISTER',
    defaultRegisterDocCode: 'ORG-REG',
    defaultSingleTitle: 'DEPARTMENT ORGANOGRAM & REPORTING STRUCTURE DOSSIER',
    defaultSingleDocCode: 'ORG-CHART',
  },
  {
    key: 'communication',
    name: 'Communication Portal',
    category: 'Organization & Workforce',
    department: 'Internal Factory Communications & HR Affairs',
    defaultRegisterTitle: 'FACTORY NOTICES & OPERATIONAL DIRECTIVES REGISTER',
    defaultRegisterDocCode: 'COM-REG',
    defaultSingleTitle: 'OFFICIAL FACTORY NOTICE & DIRECTIVE BULLETIN',
    defaultSingleDocCode: 'COM-NOT',
  },
  {
    key: 'meeting_minutes',
    name: 'Management Review Meetings',
    category: 'Organization & Workforce',
    department: 'Corporate Governance & Executive Administration',
    defaultRegisterTitle: 'MANAGEMENT REVIEW MEETING MINUTES REGISTER',
    defaultRegisterDocCode: 'MOM-REG',
    defaultSingleTitle: 'MANAGEMENT REVIEW MEETING RESOLUTIONS DOSSIER',
    defaultSingleDocCode: 'MOM-SPEC',
  },
  {
    key: 'events',
    name: 'Factory Events & Audits',
    category: 'Organization & Workforce',
    department: 'Factory Operations & Compliance Scheduling',
    defaultRegisterTitle: 'FACTORY AUDITS & REGULATORY EVENTS REGISTER',
    defaultRegisterDocCode: 'EVT-REG',
    defaultSingleTitle: 'COMPLIANCE EVENT & AUDIT SCHEDULE DOSSIER',
    defaultSingleDocCode: 'EVT-SPEC',
  },
  {
    key: 'report_analysis',
    name: 'Daily Production Report',
    category: 'Executive & Reporting',
    department: 'Garment Manufacturing & Floor Operations',
    defaultRegisterTitle: 'DAILY PRODUCTION REPORT & HOURLY FLOOR AUDIT REGISTER',
    defaultRegisterDocCode: 'DPR-REG',
    defaultSingleTitle: 'DAILY LINE PRODUCTION & QUALITY AUDIT DOSSIER',
    defaultSingleDocCode: 'DPR-SPEC',
  },
  {
    key: 'kpi_management',
    name: 'KPI Management',
    category: 'Executive & Reporting',
    department: 'Performance Management & Strategic Steering',
    defaultRegisterTitle: 'PLANT PERFORMANCE & OPERATIONAL KPI MASTER REGISTER',
    defaultRegisterDocCode: 'KPI-REG',
    defaultSingleTitle: 'KEY PERFORMANCE INDICATOR (KPI) SPECIFICATION DOSSIER',
    defaultSingleDocCode: 'KPI-SPEC',
  },
];

export const DEFAULT_PDF_HEADER_SETTINGS: PdfHeaderSettings = {
  autoSyncWithGeneral: true,
  moduleWiseConfigs: {},
  moduleWiseSignatures: {},

  companyName: 'Valiant Garments Manufacturing Ltd.',
  companySubtitle: 'Precision Quality, Production & Global Compliance Suite',
  logoUrl: 'https://images.unsplash.com/photo-1542744094-3a31f272c490?w=160&h=160&fit=crop&q=80',
  logoPosition: 'left',
  logoWidth: 125,
  showLogo: true,
  companyPosition: 'left',
  docCodePosition: 'right',
  docTitlePosition: 'right',

  factoryAddress: 'Complex 14, Gazipur Industrial Area, Dhaka Division, Bangladesh',
  phone: '+880 2 9845120',
  email: 'qms.operations@valiantgarments.com',
  website: 'https://valiantgarments.com',
  taxRegistrationNumber: 'BIN-00291048201 / BGMEA-7721',

  layoutStyle: 'modern_split',
  accentColor: '#1e3a8a',
  secondaryColor: '#3b82f6',
  headerBgColor: 'white',
  headerDensity: 'standard',
  fontFamily: 'inter',
  headerBorderBottom: 'solid',

  showIsoCertification: true,
  isoStandardBadge: 'ISO 9001:2026 • WRAP • OEKO-TEX Standard 100 Certified',
  showDocumentMetadata: true,
  docCodePrefix: 'VAL-QMS',
  defaultOrientation: 'landscape',
  recordDocCodes: {
    buyerOrderSummary: 'PO-REG',
    buyerOrderSingle: 'PO-SPEC',
    inspectionReport: 'QC-INSP',
    capaRecord: 'CAPA-ACT',
    capaRegister: 'CAPA-REG',
    auditReport: 'AUD-INT',
    inventoryGrn: 'GRN-REC',
    testReport: 'LAB-TEST',
    testingRegister: 'LAB-REG',
    planningRegister: 'VAL-IE-REG',
    planningOrderPlan: 'PO-PLAN',
    operationBulletin: 'VAL-OB',
    reportsRegister: 'VAL-RPT-REG',
    reportSingle: 'VAL-RPT-SPEC',
    incomingQcRegister: 'IQC-REG',
    incomingQcCertificate: 'IQC-CERT',
    complaintRegister: 'CLM-REG',
    complaintInvestigation: 'CLM-8D',
    supplierRegister: 'SUP-REG',
    supplierAudit: 'SUP-AUD',
    riskRegister: 'RSK-REG',
    riskReport: 'RSK-FMEA',
    calibrationRegister: 'CAL-REG',
    calibrationCertificate: 'CAL-CERT',
    defectCatalog: 'DEF-CAT',
    defectSpecSheet: 'DEF-SPEC',
    trainingMatrix: 'TRN-MAT',
    trainingCurriculum: 'TRN-CURR',
    docControlRegister: 'DOC-REG',
    controlledDocumentDossier: 'DOC-SPEC',
    rcaRegister: 'RCA-REG',
    rcaDossier: 'RCA-8D',
    meetingMinutesRegister: 'MOM-REG',
    meetingMinutesDossier: 'MOM-SPEC',
    factoryEventsRegister: 'EVT-REG',
    factoryEventDossier: 'EVT-SPEC',
    sopRegister: 'SOP-REG',
    sopManual: 'SOP-MANUAL',
    jobDescriptionRegister: 'JD-REG',
    jobDescriptionDossier: 'JD-SPEC',
    qualityManualRegister: 'QM-REG',
    qualityManualDossier: 'QM-MANUAL',
    traceabilityRegister: 'TRC-REG',
    traceabilityDossier: 'TRC-AUD',
    certificateRegister: 'CERT-REG',
    certificateDossier: 'CERT-SPEC',
    organogramRegister: 'ORG-REG',
    organogramChart: 'ORG-CHART',
    procedureRegister: 'PRC-REG',
    procedureDossier: 'PRC-SPEC',
    processFlowRegister: 'PFC-REG',
    processFlowDossier: 'PFC-MAP',
    communicationRegister: 'COM-REG',
    communicationDossier: 'COM-NOT',
  },
  showQrVerificationCode: true,
  qrCodeText: 'https://valiantgarments.com/verify-qms-doc',
  showConfidentialNotice: true,
  confidentialNoticeText: 'STRICTLY CONFIDENTIAL • FOR INTERNAL AUDIT & BUYER VERIFICATION ONLY',

  appliedModules: [
    'buyer_order',
    'report_analysis',
    'inspections',
    'inventory',
    'production',
    'capa',
    'audit',
    'testing',
    'sub_supplier',
    'risk_assessment',
    'calibration',
    'defects_library',
    'training',
    'document_control',
    'root_cause',
    'meeting_minutes',
    'events',
    'sop_management',
    'job_description',
    'quality_manual',
    'traceability',
    'certificate',
    'organogram',
    'procedure',
    'process_flow',
    'communication',
  ],
  signatureSettings: DEFAULT_PDF_SIGNATURE_SETTINGS,
  lastUpdatedAt: new Date().toISOString(),
};

const STORAGE_KEYS = {
  PDF_HEADER: 'garments_erp_pdf_header_settings',
  GENERAL_SETTINGS: 'garments_erp_general_settings',
};

/**
 * Loads current general settings from storage
 */
export function getGeneralSettingsFromStorage(): Record<string, any> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GENERAL_SETTINGS);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return null;
}

/**
 * Helper to fetch record-specific doc code prefix from settings
 */
export function getRecordDocCode(recordType: string, fallbackPrefix: string = 'DOC'): string {
  const settings = loadPdfHeaderSettings();
  if (settings.recordDocCodes && settings.recordDocCodes[recordType]) {
    return settings.recordDocCodes[recordType];
  }
  return fallbackPrefix || settings.docCodePrefix || 'VAL-QMS';
}

/**
 * Loads the PDF Header Settings, auto-syncing from General Settings if autoSyncWithGeneral is true
 */
export function loadPdfHeaderSettings(): PdfHeaderSettings {
  let settings = { ...DEFAULT_PDF_HEADER_SETTINGS };

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PDF_HEADER);
      if (raw) {
        const parsed = JSON.parse(raw);
        settings = {
          ...settings,
          ...parsed,
          recordDocCodes: {
            ...DEFAULT_PDF_HEADER_SETTINGS.recordDocCodes,
            ...(parsed.recordDocCodes || {}),
          },
          moduleWiseConfigs: {
            ...(parsed.moduleWiseConfigs || {}),
          },
          moduleWiseSignatures: {
            ...(parsed.moduleWiseSignatures || {}),
          },
          signatureSettings: {
            ...DEFAULT_PDF_SIGNATURE_SETTINGS,
            ...(parsed.signatureSettings || {}),
            slot1: {
              ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot1,
              ...(parsed.signatureSettings?.slot1 || {}),
            },
            slot2: {
              ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot2,
              ...(parsed.signatureSettings?.slot2 || {}),
            },
            slot3: {
              ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot3,
              ...(parsed.signatureSettings?.slot3 || {}),
            },
            slot4: {
              ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot4!,
              ...(parsed.signatureSettings?.slot4 || {}),
            },
            slot5: {
              ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot5!,
              ...(parsed.signatureSettings?.slot5 || {}),
            },
            slot6: {
              ...(DEFAULT_PDF_SIGNATURE_SETTINGS.slot6 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot3),
              ...(parsed.signatureSettings?.slot6 || parsed.signatureSettings?.slot3 || {}),
            },
          },
        };
      }
    } catch {
      // fallback
    }

    // Auto-sync company name, logo, address, phone, email, and tax reg from General Settings
    if (settings.autoSyncWithGeneral) {
      const general = getGeneralSettingsFromStorage();
      if (general) {
        if (general.companyLegalName || general.tradeName) {
          settings.companyName = general.companyLegalName || general.tradeName;
        }
        if (general.erpTagline) {
          settings.companySubtitle = general.erpTagline;
        }
        if (general.erpLogoUrl) {
          settings.logoUrl = general.erpLogoUrl;
        }
        if (general.factoryAddress || general.hqAddress) {
          settings.factoryAddress = general.factoryAddress || general.hqAddress;
        }
        if (general.supportPhone) {
          settings.phone = general.supportPhone;
        }
        if (general.officialEmail) {
          settings.email = general.officialEmail;
        }
        if (general.websiteUrl) {
          settings.website = general.websiteUrl;
        }
        if (general.vatRegistrationNo || general.taxIdentificationNo) {
          settings.taxRegistrationNumber = [general.vatRegistrationNo, general.bgmeaRegNo]
            .filter(Boolean)
            .join(' / ');
        }
      }
    }
  }

  return settings;
}

/**
 * Saves PDF Header Settings to localStorage and pushes to backend module store
 */
export function savePdfHeaderSettings(settings: PdfHeaderSettings): void {
  if (typeof window === 'undefined') return;

  const payload: PdfHeaderSettings = {
    ...settings,
    lastUpdatedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(STORAGE_KEYS.PDF_HEADER, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('erp_pdf_header_updated', { detail: payload }));
  } catch (err) {
    console.error('Failed to save PDF header settings to localStorage:', err);
  }

  const token = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
  // Asynchronously persist to backend module store
  fetch('/api/modules/pdf_header_settings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ data: payload }),
  }).catch((err) => {
    console.warn('Failed to sync PDF header settings to server:', err);
  });
}

/**
 * Resolves the configured Record Title and Document Code for any module,
 * prioritizing user customizations from settings and falling back to QMS standard defaults.
 */
export function getModuleExportConfig(
  settings: PdfHeaderSettings,
  moduleKey: string,
  type: 'register' | 'single' = 'register',
  itemIdentifier?: string
): {
  title: string;
  docCode: string;
  fullDocCode: string;
  department: string;
  prefix: string;
} {
  const normalizedKey =
    moduleKey === 'complaint' ? 'customer_complaint' :
    moduleKey === 'rca' ? 'root_cause' :
    moduleKey === 'sop' ? 'sop_management' :
    moduleKey === 'inspection' ? 'inspections' :
    moduleKey === 'defect_library' ? 'defects_library' :
    moduleKey === 'reports' ? 'report_analysis' :
    moduleKey;

  const definition = DEFAULT_MODULE_HEADER_CONFIGS.find((m) => m.key === normalizedKey || m.key === moduleKey);
  const custom = settings.moduleWiseConfigs?.[normalizedKey] || settings.moduleWiseConfigs?.[moduleKey];
  const prefix = settings.docCodePrefix || 'VAL-QMS';

  let title = '';
  let docCode = '';
  const department = definition?.department || 'Quality Assurance & Compliance Division';

  const legacyDocCode = type === 'register' ? (
    settings.recordDocCodes?.[normalizedKey + 'Register'] ||
    settings.recordDocCodes?.[moduleKey + 'Register'] ||
    (normalizedKey === 'customer_complaint' ? settings.recordDocCodes?.complaintRegister : undefined) ||
    (normalizedKey === 'capa' ? settings.recordDocCodes?.capaRegister : undefined) ||
    (normalizedKey === 'buyer_order' ? settings.recordDocCodes?.buyerOrderSummary : undefined) ||
    (normalizedKey === 'calibration' ? settings.recordDocCodes?.calibrationRegister : undefined) ||
    (normalizedKey === 'inspections' ? settings.recordDocCodes?.inspectionReport : undefined)
  ) : (
    settings.recordDocCodes?.[normalizedKey + 'Single'] ||
    settings.recordDocCodes?.[moduleKey + 'Single'] ||
    (normalizedKey === 'customer_complaint' ? settings.recordDocCodes?.complaintInvestigation : undefined) ||
    (normalizedKey === 'capa' ? settings.recordDocCodes?.capaRecord : undefined) ||
    (normalizedKey === 'buyer_order' ? settings.recordDocCodes?.buyerOrderSingle : undefined) ||
    (normalizedKey === 'calibration' ? settings.recordDocCodes?.calibrationCertificate : undefined) ||
    (normalizedKey === 'inspections' ? settings.recordDocCodes?.inspectionReport : undefined)
  );

  if (type === 'register') {
    title = custom?.registerTitle?.trim() || definition?.defaultRegisterTitle || 'MASTER RECORD REGISTER';
    docCode = custom?.registerDocCode?.trim() || legacyDocCode || definition?.defaultRegisterDocCode || 'REG';
  } else {
    title = custom?.singleTitle?.trim() || definition?.defaultSingleTitle || 'TECHNICAL RECORD DOSSIER';
    docCode = custom?.singleDocCode?.trim() || legacyDocCode || definition?.defaultSingleDocCode || 'SPEC';
  }

  const fullDocCode = itemIdentifier ? `${prefix}-${docCode}-${itemIdentifier}` : `${prefix}-${docCode}`;

  return {
    title,
    docCode,
    fullDocCode,
    department,
    prefix,
  };
}

/**
 * Convenient helper to render the PDF Header HTML directly using the module's configured settings
 */
export function renderPdfHeaderHtmlForModule(
  settings: PdfHeaderSettings,
  moduleKey: string,
  type: 'register' | 'single' = 'register',
  itemIdentifier?: string,
  docDate: string = new Date().toISOString().split('T')[0]
): string {
  const config = getModuleExportConfig(settings, moduleKey, type, itemIdentifier);
  return renderPdfHeaderHtml(settings, config.title, config.fullDocCode, docDate, config.department);
}

/**
 * Generates the clean HTML and inline CSS for printing this header across any module report/export
 */
export function renderPdfHeaderHtml(
  settings: PdfHeaderSettings,
  docTitle: string,
  docCode: string,
  docDate: string = new Date().toISOString().split('T')[0],
  department: string = 'Quality Assurance & Compliance Division'
): string {
  const {
    companyName,
    companySubtitle,
    logoUrl,
    logoWidth,
    showLogo,
    logoPosition = 'left',
    companyPosition = 'left',
    docCodePosition = 'right',
    factoryAddress,
    phone,
    email,
    website,
    taxRegistrationNumber,
    layoutStyle,
    accentColor,
    secondaryColor,
    headerDensity,
    fontFamily = 'inter',
    showIsoCertification,
    isoStandardBadge,
    showDocumentMetadata,
    showQrVerificationCode,
    showConfidentialNotice,
    confidentialNoticeText,
  } = settings;

  const fontStack =
    fontFamily === 'times'
      ? "Georgia, 'Times New Roman', Times, serif"
      : fontFamily === 'helvetica'
      ? "'Helvetica Neue', Helvetica, Arial, sans-serif"
      : fontFamily === 'roboto'
      ? "'Roboto', 'Segoe UI', Arial, sans-serif"
      : "-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif";

  const paddingY = headerDensity === 'compact' ? '8px' : headerDensity === 'spacious' ? '16px' : '12px';
  const logoImgHtml = showLogo && logoUrl
    ? `<img src="${logoUrl}" alt="${companyName}" style="max-height: 58px; max-width: ${logoWidth}px; object-fit: contain; border-radius: 4px;" />`
    : '';

  const qrHtml = showQrVerificationCode
    ? `
    <div style="text-align: right; margin-left: 14px;">
      <div style="display: inline-block; padding: 4px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; text-align: center;">
        <svg width="44" height="44" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="44" height="44" fill="white"/>
          <path fill-rule="evenodd" clip-rule="evenodd" d="M4 4H18V18H4V4ZM6 6H16V16H6V6ZM8 8H14V14H8V8ZM4 26H18V40H4V26ZM6 28H16V38H6V28ZM8 30H14V36H8V30ZM26 4H40V18H26V4ZM28 6H38V16H28V6ZM30 8H36V14H30V8ZM22 4H24V10H22V4ZM22 14H24V20H22V14ZM4 22H10V24H4V22ZM14 22H20V24H14V22ZM26 22H30V26H26V22ZM34 22H40V24H34V22ZM22 26H24V32H22V26ZM32 26H36V30H32V26ZM38 26H40V32H38V26ZM26 32H30V36H26V32ZM36 32H38V38H36V32ZM22 36H24V40H22V36ZM30 36H34V40H30V36ZM40 36H42V40H40V36Z" fill="#0f172a"/>
        </svg>
        <div style="font-size: 7px; font-weight: 700; color: #64748b; margin-top: 1px; font-family: monospace;">VERIFIED</div>
      </div>
    </div>`
    : '';

  // Helpers for Logo & Company Alignment
  const isLogoRight = logoPosition === 'right';
  const isLogoTop = logoPosition === 'top' || logoPosition === 'center';
  const logoFlexDir = isLogoTop ? 'column' : isLogoRight ? 'row-reverse' : 'row';
  const companyTextAlign = companyPosition === 'center' ? 'center' : companyPosition === 'right' ? 'right' : 'left';
  const companyAlignItems = companyPosition === 'center' ? 'center' : companyPosition === 'right' ? 'flex-end' : 'flex-start';

  // Helper for Document Code Block
  const renderDocCodeBlock = (align: 'left' | 'center' | 'right' = 'right') => {
    if (!showDocumentMetadata) return '';
    if (docCodePosition === 'below_title') {
      return `
        <div style="margin-top: 5px; display: inline-flex; align-items: center; gap: 6px; padding: 2px 8px; border-radius: 4px; background: #f8fafc; border: 1px solid #cbd5e1; font-family: monospace; font-size: 8.5px; color: #334155;">
          <span>DOC: <strong style="color: ${accentColor};">${docCode}</strong></span>
          <span>•</span>
          <span>DATE: <strong>${docDate}</strong></span>
        </div>
      `;
    }
    return `
      <div style="margin-top: 4px; font-family: monospace; font-size: 9px; color: #334155; line-height: 1.4; text-align: ${align};">
        <div>DOC CODE: <strong style="color: ${accentColor};">${docCode}</strong></div>
        <div>DATE: <strong>${docDate}</strong></div>
      </div>
    `;
  };

  // 1. Layout Style: Swiss Minimalist (Ultra-clean architectural typography, hairline dividers)
  if (layoutStyle === 'swiss_minimal') {
    const isCompanyCenter = companyPosition === 'center';
    const contactLine = [factoryAddress, phone ? `Tel: ${phone}` : '', email, website]
      .filter(Boolean)
      .join('  ·  ');
    return `
      <header class="universal-pdf-header" style="padding: ${paddingY} 0 10px 0; margin-bottom: 14px; border-bottom: 1px solid #cbd5e1; font-family: ${fontStack}; background: #ffffff;">
        <div style="display: flex; ${isCompanyCenter ? 'flex-direction: column; align-items: center; text-align: center; gap: 8px;' : `justify-content: space-between; align-items: flex-end; gap: 16px; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'};`}">
          <div style="display: flex; align-items: center; gap: 12px; flex-direction: ${logoFlexDir}; text-align: ${companyTextAlign};">
            ${logoImgHtml}
            <div>
              <div style="font-size: 16px; font-weight: 700; color: #0f172a; letter-spacing: -0.01em; line-height: 1.2;">${companyName}</div>
              ${companySubtitle ? `<div style="font-size: 9.5px; font-weight: 500; color: #64748b; margin-top: 2px;">${companySubtitle}</div>` : ''}
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 12px; ${companyPosition === 'right' ? 'flex-direction: row-reverse;' : ''}">
            <div style="text-align: ${docCodePosition === 'left' ? 'left' : docCodePosition === 'center' ? 'center' : 'right'};">
              <div style="font-size: 11px; font-weight: 700; color: ${accentColor}; text-transform: uppercase; letter-spacing: 0.08em;">${docTitle}</div>
              <div style="font-size: 8.5px; color: #64748b; margin-top: 2px;">${department}</div>
              ${showDocumentMetadata ? `<div style="font-size: 8.5px; color: #475569; margin-top: 3px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;">${docCode} &nbsp;|&nbsp; ${docDate}</div>` : ''}
            </div>
            ${qrHtml}
          </div>
        </div>
        <div style="margin-top: 8px; padding-top: 6px; border-top: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 8px; color: #64748b;">
          <span style="overflow: hidden; text-overflow: ellipsis;">${contactLine}${taxRegistrationNumber ? `  ·  ${taxRegistrationNumber}` : ''}</span>
          <span style="white-space: nowrap; display: inline-flex; align-items: center; gap: 8px;">
            ${showIsoCertification ? `<span style="color: ${accentColor}; font-weight: 600;">${isoStandardBadge}</span>` : ''}
            ${showConfidentialNotice ? `<span style="color: #991b1b; font-weight: 700;">${confidentialNoticeText}</span>` : ''}
          </span>
        </div>
      </header>
    `;
  }

  // 2. Layout Style: ISO Document Control Grid (ISO 9001:2026 Clause 7.5 structured 3-column table)
  if (layoutStyle === 'iso_control_grid') {
    const cellPad = headerDensity === 'compact' ? '5px 8px' : headerDensity === 'spacious' ? '10px 12px' : '7px 10px';
    return `
      <header class="universal-pdf-header" style="margin-bottom: 14px; font-family: ${fontStack}; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #94a3b8; table-layout: fixed;">
          <tbody>
            <tr>
              <td style="width: 28%; border: 1px solid #cbd5e1; padding: ${cellPad}; vertical-align: middle; text-align: ${companyTextAlign};">
                <div style="display: flex; align-items: center; gap: 8px; flex-direction: ${logoFlexDir}; justify-content: ${companyPosition === 'center' ? 'center' : companyPosition === 'right' ? 'flex-end' : 'flex-start'};">
                  ${logoImgHtml}
                  <div>
                    <div style="font-size: 12px; font-weight: 800; color: ${accentColor}; line-height: 1.25;">${companyName}</div>
                    ${taxRegistrationNumber ? `<div style="font-size: 7.5px; color: #64748b; margin-top: 2px;">${taxRegistrationNumber}</div>` : ''}
                  </div>
                </div>
              </td>
              <td style="width: 44%; border: 1px solid #cbd5e1; padding: ${cellPad}; vertical-align: middle; text-align: center;">
                <div style="font-size: 8px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.08em;">${department}</div>
                <div style="font-size: 13.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.02em; margin-top: 2px;">${docTitle}</div>
                ${showIsoCertification ? `<div style="font-size: 8px; font-weight: 700; color: ${accentColor}; margin-top: 3px;">${isoStandardBadge}</div>` : ''}
              </td>
              <td style="width: 28%; border: 1px solid #cbd5e1; padding: 0; vertical-align: middle;">
                <table style="width: 100%; border-collapse: collapse; font-size: 8.5px;">
                  <tbody>
                    <tr>
                      <td style="padding: 3.5px 7px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600; width: 42%;">Doc No.</td>
                      <td style="padding: 3.5px 7px; border-bottom: 1px solid #e2e8f0; color: ${accentColor}; font-weight: 800; font-family: ui-monospace, monospace;">${showDocumentMetadata ? docCode : 'CONTROLLED'}</td>
                    </tr>
                    <tr>
                      <td style="padding: 3.5px 7px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Issue Date</td>
                      <td style="padding: 3.5px 7px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-weight: 700; font-family: ui-monospace, monospace;">${docDate}</td>
                    </tr>
                    <tr>
                      <td style="padding: 3.5px 7px; color: #64748b; font-weight: 600;">Status</td>
                      <td style="padding: 3.5px 7px; color: #047857; font-weight: 700;">CONTROLLED COPY</td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
            <tr>
              <td colspan="3" style="border-top: 1px solid #cbd5e1; padding: 4px 10px; background: #f8fafc; font-size: 8px; color: #475569;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                  <span>${factoryAddress}${phone ? ` • Tel: ${phone}` : ''}${email ? ` • ${email}` : ''}</span>
                  ${showConfidentialNotice ? `<span style="color: #991b1b; font-weight: 700; white-space: nowrap;">${confidentialNoticeText}</span>` : ''}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </header>
    `;
  }

  // 3. Layout Style: Editorial Corporate Letterhead (Refined serif/editorial rule & quiet hierarchy)
  if (layoutStyle === 'editorial_letterhead') {
    const editorialFont = fontFamily === 'inter' ? "Georgia, 'Times New Roman', serif" : fontStack;
    return `
      <header class="universal-pdf-header" style="padding: ${paddingY} 0 10px 0; margin-bottom: 16px; border-bottom: 3px double ${accentColor}; font-family: ${editorialFont}; background: #ffffff;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'};">
          <div style="display: flex; align-items: center; gap: 14px; flex-direction: ${logoFlexDir}; text-align: ${companyTextAlign};">
            ${logoImgHtml}
            <div>
              <div style="font-size: 19px; font-weight: 700; color: #0f172a; letter-spacing: 0.04em;">${companyName}</div>
              ${companySubtitle ? `<div style="font-size: 10px; font-style: italic; color: #475569; margin-top: 2px;">${companySubtitle}</div>` : ''}
            </div>
          </div>
          <div style="text-align: ${companyPosition === 'right' ? 'left' : 'right'}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 8.5px; color: #64748b; line-height: 1.45;">
            <div>${factoryAddress}</div>
            <div>${[phone ? `T: ${phone}` : '', email, website].filter(Boolean).join(' • ')}</div>
            ${taxRegistrationNumber ? `<div>${taxRegistrationNumber}</div>` : ''}
          </div>
        </div>
        <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: baseline; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
          <div>
            <span style="font-size: 12.5px; font-weight: 800; color: ${accentColor}; text-transform: uppercase; letter-spacing: 0.06em;">${docTitle}</span>
            <span style="font-size: 8.5px; color: #64748b; margin-left: 8px;">— ${department}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 10px;">
            ${showIsoCertification ? `<span style="font-size: 8px; font-weight: 700; color: #475569;">${isoStandardBadge}</span>` : ''}
            ${showDocumentMetadata ? `<span style="font-size: 8.5px; font-family: ui-monospace, monospace; color: #334155;"><strong>${docCode}</strong> · ${docDate}</span>` : ''}
          </div>
        </div>
        ${showConfidentialNotice ? `<div style="margin-top: 4px; font-family: -apple-system, sans-serif; font-size: 7.5px; font-weight: 700; color: #991b1b; letter-spacing: 0.06em; text-align: right;">${confidentialNoticeText}</div>` : ''}
      </header>
    `;
  }

  // 4. Layout Style: Minimal Left Accent Bar (Pure white, crisp 4px left accent stripe, ink-efficient)
  if (layoutStyle === 'left_accent_stripe') {
    return `
      <header class="universal-pdf-header" style="padding: ${paddingY} 0 ${paddingY} 14px; margin-bottom: 14px; border-left: 4px solid ${accentColor}; border-bottom: 1px solid #e2e8f0; font-family: ${fontStack}; background: #ffffff;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'};">
          <div style="display: flex; align-items: center; gap: 12px; flex-direction: ${logoFlexDir}; text-align: ${companyTextAlign};">
            ${logoImgHtml}
            <div>
              <div style="font-size: 17px; font-weight: 800; color: #0f172a; letter-spacing: -0.01em;">${companyName}</div>
              ${companySubtitle ? `<div style="font-size: 9.5px; color: #64748b; margin-top: 1px;">${companySubtitle}</div>` : ''}
              <div style="font-size: 8.5px; color: #64748b; margin-top: 3px;">
                ${factoryAddress}${phone ? ` • ${phone}` : ''}${email ? ` • ${email}` : ''}
              </div>
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="text-align: ${docCodePosition === 'left' ? 'left' : 'right'};">
              <div style="font-size: 13px; font-weight: 800; color: ${accentColor}; text-transform: uppercase; letter-spacing: 0.03em;">${docTitle}</div>
              <div style="font-size: 8.5px; color: #64748b; margin-top: 1px;">${department}</div>
              ${showDocumentMetadata ? `
                <div style="margin-top: 5px; display: inline-flex; align-items: center; gap: 6px; padding: 2px 8px; border-radius: 999px; background: #f8fafc; border: 1px solid #e2e8f0; font-family: ui-monospace, monospace; font-size: 8.5px; color: #334155;">
                  <strong style="color: ${accentColor};">${docCode}</strong>
                  <span style="color: #cbd5e1;">|</span>
                  <span>${docDate}</span>
                </div>` : ''}
            </div>
            ${qrHtml}
          </div>
        </div>
        ${(showIsoCertification || showConfidentialNotice) ? `
          <div style="margin-top: 7px; display: flex; justify-content: space-between; align-items: center; font-size: 8px;">
            ${showIsoCertification ? `<span style="color: #475569; font-weight: 600;">${isoStandardBadge}</span>` : '<span></span>'}
            ${showConfidentialNotice ? `<span style="color: #991b1b; font-weight: 700;">${confidentialNoticeText}</span>` : ''}
          </div>` : ''}
      </header>
    `;
  }

  // 5. Layout Style: Buyer Audit Dossier (Soft whisper-tint rounded card + crisp white metadata pill)
  if (layoutStyle === 'buyer_dossier_clean') {
    return `
      <header class="universal-pdf-header" style="padding: ${paddingY} 16px; margin-bottom: 14px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-family: ${fontStack};">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'};">
          <div style="display: flex; align-items: center; gap: 12px; flex-direction: ${logoFlexDir}; text-align: ${companyTextAlign}; max-width: 58%;">
            ${logoImgHtml}
            <div>
              ${showIsoCertification ? `<div style="display: inline-block; padding: 1.5px 7px; border-radius: 999px; background: #ffffff; border: 1px solid #cbd5e1; font-size: 7.5px; font-weight: 700; color: ${accentColor}; letter-spacing: 0.04em; margin-bottom: 4px;">${isoStandardBadge}</div>` : ''}
              <div style="font-size: 16.5px; font-weight: 800; color: #0f172a; letter-spacing: -0.01em;">${companyName}</div>
              <div style="font-size: 8.5px; color: #64748b; margin-top: 2px; line-height: 1.35;">
                ${factoryAddress}${phone ? ` · ${phone}` : ''}${email ? ` · ${email}` : ''}
              </div>
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="background: #ffffff; border: 1px solid #e2e8f0; border-top: 2.5px solid ${accentColor}; border-radius: 8px; padding: 8px 12px; text-align: ${docCodePosition === 'left' ? 'left' : 'right'}; min-width: 205px;">
              <div style="font-size: 7.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.06em;">${department}</div>
              <div style="font-size: 12px; font-weight: 800; color: #0f172a; text-transform: uppercase; margin-top: 2px;">${docTitle}</div>
              ${showDocumentMetadata ? `
                <div style="margin-top: 5px; padding-top: 4px; border-top: 1px solid #f1f5f9; font-family: ui-monospace, monospace; font-size: 8.5px; color: #334155;">
                  <strong style="color: ${accentColor};">${docCode}</strong> &nbsp;·&nbsp; ${docDate}
                </div>` : ''}
            </div>
            ${qrHtml}
          </div>
        </div>
        ${showConfidentialNotice ? `<div style="margin-top: 8px; padding-top: 5px; border-top: 1px solid #e2e8f0; font-size: 7.5px; font-weight: 700; color: #991b1b; display: flex; justify-content: space-between;"><span>${confidentialNoticeText}</span><span style="color: #64748b; font-weight: 500;">${taxRegistrationNumber || website}</span></div>` : ''}
      </header>
    `;
  }

  // 6. Layout Style: Monochrome Ink-Saver (Pure B&W print-safe, zero fills, razor crisp)
  if (layoutStyle === 'monochrome_ink_saver') {
    return `
      <header class="universal-pdf-header" style="padding: ${paddingY} 0 8px 0; margin-bottom: 12px; border-top: 2px solid #0f172a; border-bottom: 1px solid #0f172a; font-family: ${fontStack}; background: #ffffff; color: #0f172a;">
        <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 14px; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'};">
          <div style="display: flex; align-items: center; gap: 10px; flex-direction: ${logoFlexDir};">
            ${logoImgHtml}
            <div>
              <div style="font-size: 16px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.03em;">${companyName}</div>
              <div style="font-size: 8.5px; color: #334155; margin-top: 1px;">${factoryAddress}${phone ? ` | ${phone}` : ''}${email ? ` | ${email}` : ''}</div>
            </div>
          </div>
          <div style="text-align: ${docCodePosition === 'left' ? 'left' : 'right'};">
            <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; text-transform: uppercase;">${docTitle}</div>
            <div style="font-size: 8.5px; color: #334155; margin-top: 2px; font-family: ui-monospace, monospace;">
              ${showDocumentMetadata ? `REF: <strong>${docCode}</strong> | DATE: <strong>${docDate}</strong>` : department}
            </div>
          </div>
        </div>
        ${(showIsoCertification || showConfidentialNotice) ? `
          <div style="margin-top: 5px; padding-top: 4px; border-top: 1px dotted #94a3b8; display: flex; justify-content: space-between; font-size: 7.5px; color: #334155;">
            <span>${showIsoCertification ? isoStandardBadge : department}</span>
            <span style="font-weight: 700;">${showConfidentialNotice ? confidentialNoticeText : ''}</span>
          </div>` : ''}
      </header>
    `;
  }

  // 7. Layout Style: Executive Centered
  if (layoutStyle === 'executive_centered') {
    return `
      <header class="universal-pdf-header" style="padding: ${paddingY} 0; border-bottom: 2px solid ${accentColor}; margin-bottom: 14px; text-align: ${companyTextAlign}; font-family: ${fontStack};">
        ${showLogo ? `<div style="margin-bottom: 6px; display: flex; justify-content: ${companyPosition === 'center' ? 'center' : companyPosition === 'right' ? 'flex-end' : 'flex-start'};">${logoImgHtml}</div>` : ''}
        <div style="font-size: 19px; font-weight: 900; color: ${accentColor}; letter-spacing: 0.5px; text-transform: uppercase;">${companyName}</div>
        ${companySubtitle ? `<div style="font-size: 11px; font-weight: 600; color: #475569; margin-top: 2px;">${companySubtitle}</div>` : ''}
        <div style="font-size: 9.5px; color: #64748b; margin-top: 3px;">
          ${factoryAddress} • Tel: ${phone} • Email: ${email}
          ${taxRegistrationNumber ? ` • ${taxRegistrationNumber}` : ''}
        </div>
        ${showIsoCertification ? `<div style="display: inline-block; margin-top: 5px; padding: 2px 8px; border-radius: 4px; background: #f1f5f9; font-size: 8.5px; font-weight: 700; color: ${accentColor}; border: 1px solid #e2e8f0;">${isoStandardBadge}</div>` : ''}
        
        <div style="margin-top: 10px; padding-top: 8px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; align-items: center; flex-direction: ${docCodePosition === 'left' ? 'row-reverse' : 'row'}; text-align: left;">
          <div>
            <div style="font-size: 14px; font-weight: 800; color: #0f172a; text-transform: uppercase;">${docTitle}</div>
            <div style="font-size: 9px; color: #64748b;">${department}</div>
            ${docCodePosition === 'below_title' && showDocumentMetadata ? `
              <div style="margin-top: 3px; font-family: monospace; font-size: 8.5px; color: #475569;">
                <span>REF: <strong>${docCode}</strong></span> | <span>DATE: <strong>${docDate}</strong></span>
              </div>` : ''}
          </div>
          ${showDocumentMetadata && docCodePosition !== 'below_title' ? `
          <div style="text-align: ${docCodePosition === 'left' ? 'left' : 'right'}; font-size: 9px; font-family: monospace; color: #334155;">
            <div><strong>DOC NO:</strong> ${docCode}</div>
            <div><strong>DATE:</strong> ${docDate}</div>
          </div>` : ''}
        </div>
        ${showConfidentialNotice ? `<div style="margin-top: 4px; font-size: 8px; font-weight: 800; color: #b91c1c; letter-spacing: 0.5px; text-align: center;">${confidentialNoticeText}</div>` : ''}
      </header>
    `;
  }

  // 8. Layout Style: Classic Bordered Factory
  if (layoutStyle === 'classic_bordered') {
    const isCompanyCenter = companyPosition === 'center';
    return `
      <header class="universal-pdf-header" style="padding: ${paddingY}; border: 2px solid ${accentColor}; border-radius: 6px; margin-bottom: 14px; background: #ffffff; font-family: ${fontStack};">
        <div style="display: flex; justify-content: ${isCompanyCenter ? 'center' : 'space-between'}; align-items: center; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'}; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 8px;">
          <div style="display: flex; align-items: center; gap: 12px; ${logoFlexDir === 'row-reverse' ? 'flex-direction: row-reverse;' : ''}">
            ${logoImgHtml}
            <div style="text-align: ${companyTextAlign};">
              <div style="font-size: 17px; font-weight: 900; color: ${accentColor}; text-transform: uppercase;">${companyName}</div>
              <div style="font-size: 9.5px; color: #475569;">${factoryAddress} • Email: ${email}</div>
            </div>
          </div>
          ${!isCompanyCenter ? qrHtml : ''}
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; flex-direction: ${docCodePosition === 'left' ? 'row-reverse' : 'row'};">
          <div style="text-align: ${docCodePosition === 'center' ? 'center' : 'left'}; ${docCodePosition === 'center' ? 'width: 100%;' : ''}">
            <span style="font-size: 13px; font-weight: 800; color: #0f172a; text-transform: uppercase;">${docTitle}</span>
            ${showIsoCertification ? `<span style="margin-left: 8px; font-size: 8.5px; font-weight: 700; color: #047857; background: #ecfdf5; padding: 1px 6px; border-radius: 3px;">${isoStandardBadge}</span>` : ''}
            ${docCodePosition === 'below_title' && showDocumentMetadata ? `
              <div style="font-size: 8.5px; font-family: monospace; color: #475569; margin-top: 2px;">
                <span>REF: <strong>${docCode}</strong></span> | <span>DATE: <strong>${docDate}</strong></span>
              </div>` : ''}
          </div>
          ${showDocumentMetadata && docCodePosition !== 'below_title' && docCodePosition !== 'center' ? `
          <div style="font-size: 9px; font-family: monospace; color: #475569; text-align: ${docCodePosition === 'left' ? 'left' : 'right'};">
            <span>REF: <strong>${docCode}</strong></span> | <span>DATE: <strong>${docDate}</strong></span>
          </div>` : ''}
        </div>
      </header>
    `;
  }

  // 9. Layout Style: Ribbon Accent Top
  if (layoutStyle === 'ribbon_accent') {
    const isCompanyCenter = companyPosition === 'center';
    return `
      <header class="universal-pdf-header" style="margin-bottom: 14px; font-family: ${fontStack};">
        <div style="height: 5px; background: linear-gradient(90deg, ${accentColor} 0%, ${secondaryColor} 100%); border-radius: 2px;"></div>
        <div style="padding: ${paddingY} 0; display: flex; ${isCompanyCenter ? 'flex-direction: column; align-items: center; text-align: center; gap: 8px;' : `justify-content: space-between; align-items: flex-start; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'};`} border-bottom: 1px solid #cbd5e1;">
          <div style="display: flex; align-items: ${companyAlignItems}; gap: 12px; flex-direction: ${logoFlexDir}; text-align: ${companyTextAlign}; ${isCompanyCenter ? 'width: 100%; justify-content: center;' : ''}">
            ${logoImgHtml}
            <div>
              <div style="font-size: 18px; font-weight: 900; color: ${accentColor}; letter-spacing: 0.3px;">${companyName}</div>
              <div style="font-size: 9.5px; color: #64748b; margin-top: 1px;">${factoryAddress} • Tel: ${phone} • ${website}</div>
              ${showIsoCertification ? `<div style="font-size: 8.5px; font-weight: 700; color: ${accentColor}; margin-top: 3px;">✓ ${isoStandardBadge}</div>` : ''}
            </div>
          </div>
          <div style="display: flex; align-items: center; ${isCompanyCenter ? 'width: 100%; justify-content: space-between; margin-top: 4px;' : companyPosition === 'right' ? 'flex-direction: row-reverse;' : ''}">
            <div style="text-align: ${docCodePosition === 'left' ? 'left' : docCodePosition === 'center' ? 'center' : 'right'}; ${isCompanyCenter && docCodePosition === 'center' ? 'width: 100%;' : ''}">
              <div style="font-size: 14px; font-weight: 900; color: #0f172a; text-transform: uppercase;">${docTitle}</div>
              ${renderDocCodeBlock(docCodePosition === 'left' ? 'left' : docCodePosition === 'center' ? 'center' : 'right')}
            </div>
            ${qrHtml}
          </div>
        </div>
        ${showConfidentialNotice ? `<div style="font-size: 7.5px; font-weight: 700; color: #991b1b; text-align: center; margin-top: 3px; letter-spacing: 0.5px;">${confidentialNoticeText}</div>` : ''}
      </header>
    `;
  }

  // 10. Layout Style: Compact Clean (for multi-page floor sheets)
  if (layoutStyle === 'compact_clean') {
    return `
      <header class="universal-pdf-header" style="padding: 6px 0; border-bottom: 1.5px solid #0f172a; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'}; font-family: ${fontStack};">
        <div style="display: flex; align-items: center; gap: 8px; ${logoFlexDir === 'row-reverse' ? 'flex-direction: row-reverse;' : ''}">
          ${logoImgHtml}
          <div style="text-align: ${companyTextAlign};">
            <span style="font-size: 14px; font-weight: 900; color: ${accentColor};">${companyName}</span>
            <span style="font-size: 9px; color: #64748b; margin-left: 8px;">${factoryAddress}</span>
          </div>
        </div>
        <div style="text-align: ${docCodePosition === 'left' ? 'left' : 'right'}; font-size: 9px;">
          <span style="font-size: 11px; font-weight: 800; color: #0f172a; text-transform: uppercase; margin-right: 10px;">${docTitle}</span>
          ${showDocumentMetadata ? `<span style="font-family: monospace; color: #475569;">${docCode} • ${docDate}</span>` : ''}
        </div>
      </header>
    `;
  }

  // 11. Default: Modern Split (Default standard high-impact split header)
  const isCompanyCenter = companyPosition === 'center';
  return `
    <header class="universal-pdf-header" style="padding: ${paddingY} 0; border-bottom: 2.5px solid ${accentColor}; margin-bottom: 14px; font-family: ${fontStack};">
      <div style="display: flex; ${isCompanyCenter ? 'flex-direction: column; align-items: center; text-align: center; gap: 8px;' : `justify-content: space-between; align-items: flex-start; flex-direction: ${companyPosition === 'right' ? 'row-reverse' : 'row'};`}">
        <!-- Logo & Company Identity -->
        <div style="display: flex; align-items: ${companyAlignItems}; gap: 14px; flex-direction: ${logoFlexDir}; text-align: ${companyTextAlign}; ${isCompanyCenter ? 'width: 100%; justify-content: center;' : 'max-width: 58%;'}">
          ${logoImgHtml}
          <div>
            <div style="font-size: 18px; font-weight: 900; color: ${accentColor}; letter-spacing: 0.5px; text-transform: uppercase;">
              ${companyName}
            </div>
            ${companySubtitle ? `<div style="font-size: 10.5px; font-weight: 600; color: #475569; margin-top: 1px;">${companySubtitle}</div>` : ''}
            <div style="font-size: 9px; color: #64748b; margin-top: 3px; max-width: 520px; line-height: 1.35;">
              ${factoryAddress}<br />
              <span>Tel: ${phone}</span> • <span>Email: ${email}</span> • <span>Web: ${website}</span>
              ${taxRegistrationNumber ? ` • <span>Reg: ${taxRegistrationNumber}</span>` : ''}
            </div>
            ${showIsoCertification ? `
            <div style="display: inline-block; margin-top: 4px; padding: 2px 7px; border-radius: 4px; background: #f8fafc; font-size: 8.5px; font-weight: 700; color: ${accentColor}; border: 1px solid #e2e8f0;">
              ✓ ${isoStandardBadge}
            </div>` : ''}
          </div>
        </div>

        <!-- Document Info & Metadata Block -->
        <div style="display: flex; align-items: flex-start; ${isCompanyCenter ? 'width: 100%; justify-content: space-between; margin-top: 6px; padding-top: 6px; border-top: 1px dashed #e2e8f0;' : companyPosition === 'right' ? 'flex-direction: row-reverse;' : ''}">
          <div style="text-align: ${docCodePosition === 'left' ? 'left' : docCodePosition === 'center' ? 'center' : 'right'}; ${isCompanyCenter && docCodePosition === 'center' ? 'width: 100%;' : ''}">
            <div style="font-size: 15px; font-weight: 900; color: #0f172a; text-transform: uppercase; letter-spacing: 0.3px;">
              ${docTitle}
            </div>
            <div style="font-size: 9.5px; font-weight: 600; color: #64748b; margin-top: 1px;">
              ${department}
            </div>
            ${renderDocCodeBlock(docCodePosition === 'left' ? 'left' : docCodePosition === 'center' ? 'center' : 'right')}
          </div>
          ${qrHtml}
        </div>
      </div>

      ${showConfidentialNotice ? `
      <div style="margin-top: 6px; padding-top: 3px; border-top: 1px solid #f1f5f9; display: flex; justify-content: space-between; font-size: 8px; color: #64748b;">
        <span style="font-weight: 800; color: #b91c1c; letter-spacing: 0.5px;">${confidentialNoticeText}</span>
        <span>Generated by Project ULTRA Garments QMS ERP</span>
      </div>` : ''}
    </header>
  `;
}

export interface RenderSignaturesOptions {
  signatureMode?: PdfSignatureMode;
  enabled?: boolean;
  dateStr?: string;
  moduleKey?: string;
  count?: number;
  slot1Override?: Partial<SignatureSlotConfig>;
  slot2Override?: Partial<SignatureSlotConfig>;
  slot3Override?: Partial<SignatureSlotConfig>;
  slot4Override?: Partial<SignatureSlotConfig>;
  slot5Override?: Partial<SignatureSlotConfig>;
  slot6Override?: Partial<SignatureSlotConfig>;
}

/**
 * Resolves signature configuration for a specific module or global defaults.
 */
export function getModuleSignatureSettings(
  settings?: PdfHeaderSettings | null,
  moduleKey?: string
): PdfSignatureSettings {
  if (!settings) return DEFAULT_PDF_SIGNATURE_SETTINGS;
  const globalSig: PdfSignatureSettings = {
    ...DEFAULT_PDF_SIGNATURE_SETTINGS,
    ...(settings.signatureSettings || {}),
    slot1: { ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot1, ...(settings.signatureSettings?.slot1 || {}) },
    slot2: { ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot2, ...(settings.signatureSettings?.slot2 || {}) },
    slot3: { ...DEFAULT_PDF_SIGNATURE_SETTINGS.slot3, ...(settings.signatureSettings?.slot3 || {}) },
    slot4: { ...(DEFAULT_PDF_SIGNATURE_SETTINGS.slot4!), ...(settings.signatureSettings?.slot4 || {}) },
    slot5: { ...(DEFAULT_PDF_SIGNATURE_SETTINGS.slot5!), ...(settings.signatureSettings?.slot5 || {}) },
    slot6: {
      ...(DEFAULT_PDF_SIGNATURE_SETTINGS.slot6 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot3),
      ...(settings.signatureSettings?.slot6 || settings.signatureSettings?.slot3 || {}),
    },
  };

  if (!moduleKey) return globalSig;

  const normalizedKey =
    moduleKey === 'complaint' ? 'customer_complaint' :
    moduleKey === 'rca' ? 'root_cause' :
    moduleKey === 'sop' ? 'sop_management' :
    moduleKey === 'inspection' ? 'inspections' :
    moduleKey === 'defect_library' ? 'defects_library' :
    moduleKey === 'reports' ? 'report_analysis' :
    moduleKey;

  const custom =
    settings.moduleWiseSignatures?.[normalizedKey] ||
    settings.moduleWiseSignatures?.[moduleKey] ||
    settings.moduleWiseConfigs?.[normalizedKey]?.signatureSettings ||
    settings.moduleWiseConfigs?.[moduleKey]?.signatureSettings;

  if (custom && custom.useModuleCustom) {
    return {
      ...globalSig,
      ...custom,
      enabled: custom.enabled ?? globalSig.enabled,
      mode: custom.mode || globalSig.mode,
      count: custom.count || globalSig.count,
      style: custom.style || globalSig.style,
      showDate: custom.showDate !== undefined ? custom.showDate : globalSig.showDate,
      slot1: { ...globalSig.slot1, ...(custom.slot1 || {}) },
      slot2: { ...globalSig.slot2, ...(custom.slot2 || {}) },
      slot3: { ...globalSig.slot3, ...(custom.slot3 || {}) },
      slot4: { ...(globalSig.slot4 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot4!), ...(custom.slot4 || {}) },
      slot5: { ...(globalSig.slot5 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot5!), ...(custom.slot5 || {}) },
      slot6: { ...(globalSig.slot6 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot6!), ...(custom.slot6 || {}) },
    };
  }

  return globalSig;
}

/**
 * Returns active signature slots (from 1 to 6) based on mode or count.
 */
export function getActiveSignatureSlots(
  sig: PdfSignatureSettings,
  modeOverride?: PdfSignatureMode
): SignatureSlotConfig[] {
  const mode = modeOverride || sig.mode || 'dual';
  if (mode === 'none') return [];

  const s1 = sig.slot1 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot1;
  const s2 = sig.slot2 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot2;
  const s3 = sig.slot3 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot3;
  const s4 = sig.slot4 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot4!;
  const s5 = sig.slot5 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot5!;
  const s6 = sig.slot6 || sig.slot3 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot6!;

  if (mode === 'single' || mode === ('1' as any)) {
    return [s6];
  }
  if (mode === 'dual' || mode === ('2' as any)) {
    return [s1, s6];
  }
  if (mode === 'triple' || mode === ('3' as any)) {
    return [s1, s2, s6];
  }
  if (mode === 'quad' || mode === ('4' as any)) {
    return [s1, s2, s4, s6];
  }
  if (mode === 'penta' || mode === ('5' as any)) {
    return [s1, s2, s3, s4, s6];
  }
  if (mode === 'hexa' || mode === ('6' as any)) {
    return [s1, s2, s3, s4, s5, s6];
  }

  return [s1, s6];
}

/**
 * Universal PDF Footer Signatures Renderer
 * Renders customizable authorization sign-off blocks (up to 6 signatures) based on settings or modal overrides.
 * Supports module-specific overrides when options.moduleKey is provided.
 * Returns empty string if signatures are disabled or mode is 'none'.
 */
export function renderPdfFooterSignaturesHtml(
  pdfSettings?: PdfHeaderSettings | null,
  options?: RenderSignaturesOptions
): string {
  const sig = getModuleSignatureSettings(pdfSettings, options?.moduleKey);

  // If explicitly disabled or mode is 'none', render nothing
  if (options?.enabled === false) return '';
  if (options?.signatureMode === 'none') return '';
  if (options?.signatureMode === undefined && !sig.enabled) return '';

  const mode: PdfSignatureMode = options?.signatureMode || sig.mode || 'dual';
  if (mode === 'none') return '';

  const dateText = options?.dateStr || new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const slot1: SignatureSlotConfig = {
    ...sig.slot1,
    ...(options?.slot1Override || {}),
  };
  const slot2: SignatureSlotConfig = {
    ...sig.slot2,
    ...(options?.slot2Override || {}),
  };
  const slot3: SignatureSlotConfig = {
    ...sig.slot3,
    ...(options?.slot3Override || {}),
  };
  const slot4: SignatureSlotConfig = {
    ...(sig.slot4 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot4!),
    ...(options?.slot4Override || {}),
  };
  const slot5: SignatureSlotConfig = {
    ...(sig.slot5 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot5!),
    ...(options?.slot5Override || {}),
  };
  const slot6: SignatureSlotConfig = {
    ...(sig.slot6 || sig.slot3 || DEFAULT_PDF_SIGNATURE_SETTINGS.slot6!),
    ...(options?.slot6Override || {}),
  };

  const style = sig.style || 'classic_line';
  const showDate = sig.showDate !== false;

  const renderSlotHtml = (slot: SignatureSlotConfig) => {
    if (style === 'bordered_card') {
      return `
        <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; background: #f8fafc; text-align: center;">
          <div style="font-size: 7.5px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.4px;">
            ${slot.title}
          </div>
          <div style="height: 36px; display: flex; align-items: center; justify-content: center; margin: 4px 0; border-bottom: 1px dashed #cbd5e1;">
            ${slot.name ? `<strong style="font-size: 10px; color: #0f172a; font-family: monospace;">${slot.name}</strong>` : `<span style="font-size: 7.5px; color: #94a3b8; font-style: italic;">Official Signature Stamp</span>`}
          </div>
          <div style="font-size: 8.5px; font-weight: 800; color: #1e293b; margin-top: 2px;">
            ${slot.name ? slot.name : slot.designation}
          </div>
          <div style="font-size: 7.5px; color: #64748b;">
            ${slot.name ? slot.designation : slot.department || ''}
            ${showDate ? ` • ${dateText}` : ''}
          </div>
        </div>
      `;
    }

    if (style === 'modern_minimal') {
      return `
        <div style="text-align: center; padding: 6px 8px;">
          <div style="height: 32px; border-bottom: 1.5px solid #0f172a; margin-bottom: 5px; display: flex; align-items: flex-end; justify-content: center;">
            ${slot.name ? `<strong style="font-size: 9.5px; color: #0f172a; margin-bottom: 2px;">${slot.name}</strong>` : ''}
          </div>
          <div style="font-size: 8px; font-weight: 800; text-transform: uppercase; color: #0f172a; letter-spacing: 0.3px;">
            ${slot.title}
          </div>
          <div style="font-size: 7.5px; color: #475569;">${slot.designation}</div>
          ${showDate ? `<div style="font-size: 7px; color: #94a3b8; font-family: monospace;">Date: ${dateText}</div>` : ''}
        </div>
      `;
    }

    // Default: classic_line
    return `
      <div style="text-align: center;">
        <div style="height: 34px; border-bottom: 1px dashed #64748b; margin-bottom: 5px; display: flex; align-items: flex-end; justify-content: center;">
          ${slot.name ? `<strong style="font-size: 9.5px; color: #1e293b; padding-bottom: 2px; font-family: monospace;">${slot.name}</strong>` : ''}
        </div>
        <div style="font-size: 8px; font-weight: 800; color: #1e293b; text-transform: uppercase; letter-spacing: 0.3px;">
          ${slot.title}
        </div>
        <div style="font-size: 7.5px; color: #64748b;">
          ${slot.designation}
        </div>
        ${slot.department ? `<div style="font-size: 7px; color: #94a3b8;">${slot.department}</div>` : ''}
        ${showDate ? `<div style="font-size: 7px; color: #94a3b8; margin-top: 1px; font-family: monospace;">Date: ${dateText}</div>` : ''}
      </div>
    `;
  };

  // Determine active slots based on mode or count
  let slotsToRender: SignatureSlotConfig[] = [];
  if (mode === 'single' || mode === ('1' as any) || options?.count === 1) {
    slotsToRender = [slot6];
  } else if (mode === 'dual' || mode === ('2' as any) || options?.count === 2) {
    slotsToRender = [slot1, slot6];
  } else if (mode === 'triple' || mode === ('3' as any) || options?.count === 3) {
    slotsToRender = [slot1, slot2, slot6];
  } else if (mode === 'quad' || mode === ('4' as any) || options?.count === 4) {
    slotsToRender = [slot1, slot2, slot4, slot6];
  } else if (mode === 'penta' || mode === ('5' as any) || options?.count === 5) {
    slotsToRender = [slot1, slot2, slot3, slot4, slot6];
  } else if (mode === 'hexa' || mode === ('6' as any) || options?.count === 6) {
    slotsToRender = [slot1, slot2, slot3, slot4, slot5, slot6];
  } else {
    slotsToRender = [slot1, slot6];
  }

  const count = slotsToRender.length;

  if (count === 1) {
    return `
      <div style="display: flex; justify-content: flex-end; margin-top: 24px; padding-top: 14px; border-top: 1px dashed #cbd5e1; page-break-inside: avoid;">
        <div style="width: 250px;">
          ${renderSlotHtml(slotsToRender[0])}
        </div>
      </div>
    `;
  }

  if (count === 2) {
    return `
      <div style="margin-top: 24px; padding-top: 14px; border-top: 1px dashed #cbd5e1; display: grid; grid-template-columns: repeat(2, 1fr); gap: 48px; max-width: 650px; margin-left: auto; margin-right: auto; page-break-inside: avoid;">
        ${slotsToRender.map(renderSlotHtml).join('')}
      </div>
    `;
  }

  if (count === 3) {
    return `
      <div style="margin-top: 24px; padding-top: 14px; border-top: 1px dashed #cbd5e1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; page-break-inside: avoid;">
        ${slotsToRender.map(renderSlotHtml).join('')}
      </div>
    `;
  }

  if (count === 4) {
    return `
      <div style="margin-top: 22px; padding-top: 14px; border-top: 1px dashed #cbd5e1; display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; page-break-inside: avoid;">
        ${slotsToRender.map(renderSlotHtml).join('')}
      </div>
    `;
  }

  if (count === 5) {
    return `
      <div style="margin-top: 20px; padding-top: 12px; border-top: 1px dashed #cbd5e1; display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; page-break-inside: avoid;">
        ${slotsToRender.map(renderSlotHtml).join('')}
      </div>
    `;
  }

  // 6 signatures: 2 balanced rows of 3 columns
  return `
    <div style="margin-top: 22px; padding-top: 14px; border-top: 1px dashed #cbd5e1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px 20px; page-break-inside: avoid;">
      ${slotsToRender.map(renderSlotHtml).join('')}
    </div>
  `;
}

/**
 * Yields to the browser UI thread before generating a PDF so Android/low-spec
 * floor tablets stay responsive and applies hardware-aware canvas scaling.
 */
export async function generateTabletSafePdf(
  element: HTMLElement,
  filename: string,
  options?: { orientation?: 'portrait' | 'landscape'; marginMm?: number }
): Promise<void> {
  if (typeof window === 'undefined') return;

  // Yield two animation frames so loading spinners / UI state flush before canvas capture
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );

  const isCompactDevice =
    window.innerWidth < 1024 ||
    (typeof navigator !== 'undefined' &&
      typeof (navigator as { deviceMemory?: number }).deviceMemory === 'number' &&
      ((navigator as { deviceMemory?: number }).deviceMemory || 8) <= 4);

  const html2pdfModule = await import('html2pdf.js');
  const html2pdf = html2pdfModule.default;

  const targetName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

  await html2pdf()
    .set({
      margin: options?.marginMm ?? 8,
      filename: targetName,
      image: { type: 'jpeg', quality: isCompactDevice ? 0.82 : 0.95 },
      html2canvas: {
        scale: isCompactDevice ? 1.25 : 2,
        useCORS: true,
        logging: false,
        windowWidth: element.scrollWidth || 1100,
      },
      jsPDF: {
        unit: 'mm',
        format: 'a4',
        orientation: options?.orientation || 'portrait',
      },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
    } as Record<string, any>)
    .from(element)
    .save();
}

/**
 * Opens a clean paginated A4 print window with table-header repetition and
 * page-break protection for thermal QR labels and commercial factory reports.
 */
export function openPaginatedPrintWindow(
  title: string,
  bodyHtml: string,
  options?: { orientation?: 'portrait' | 'landscape' }
): void {
  if (typeof window === 'undefined') return;

  const printWin = window.open('', '_blank', 'width=1050,height=800');
  if (!printWin) return;

  const orientation = options?.orientation || 'portrait';
  printWin.document.open();
  printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
  <style>
    @page { size: A4 ${orientation}; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 12px;
      background: #ffffff;
    }
    thead { display: table-header-group; }
    tr, .print-card, .signature-block {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${bodyHtml}
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () {
        window.focus();
        window.print();
      }, 350);
    });
  </script>
</body>
</html>`);
  printWin.document.close();
}

