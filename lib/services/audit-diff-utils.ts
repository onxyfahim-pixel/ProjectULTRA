import { RecordChangeDiff } from '../types/erp';

const ENTITY_ALIAS_MAP: Record<string, string> = {
  buyerorder: 'BuyerOrder',
  buyerorders: 'BuyerOrder',
  buyerprofile: 'BuyerProfile',
  erpbuyerslist: 'BuyerProfile',
  buyerslist: 'BuyerProfile',
  audit: 'QualityAudit',
  qualityaudit: 'QualityAudit',
  auditrecords: 'QualityAudit',
  capa: 'CapaItem',
  capaitem: 'CapaItem',
  caparecords: 'CapaItem',
  calibration: 'CalibrationDevice',
  calibrationdevice: 'CalibrationDevice',
  calibrationdevices: 'CalibrationDevice',
  complaint: 'CustomerComplaint',
  customercomplaint: 'CustomerComplaint',
  customercomplaints: 'CustomerComplaint',
  defect: 'DefectDefinition',
  defectdefinition: 'DefectDefinition',
  defectslibrary: 'DefectDefinition',
  inspection: 'InspectionRecord',
  inspectionrecord: 'InspectionRecord',
  inventory: 'InventoryItem',
  inventoryitem: 'InventoryItem',
  inventoryreceive: 'InventoryReceive',
  inventoryreceiverecords: 'InventoryReceive',
  inventoryissue: 'InventoryIssue',
  inventoryissuerecords: 'InventoryIssue',
  production: 'ProductionOrder',
  productionorder: 'ProductionOrder',
  productionrecord: 'ProductionOrder',
  productionrecords: 'ProductionOrder',
  subsupplier: 'SubSupplier',
  subsuppliers: 'SubSupplier',
  ppmmeeting: 'PpmMeeting',
  ppmmeetings: 'PpmMeeting',
  ppmmeetingrecord: 'PpmMeeting',
  machine: 'MachineMaster',
  machineasset: 'MachineMaster',
  machinemaster: 'MachineMaster',
  machinery: 'MachineMaster',
  breakdown: 'BreakdownRepair',
  breakdownreport: 'BreakdownRepair',
  breakdownrepair: 'BreakdownRepair',
  breakdownrepairs: 'BreakdownRepair',
  preventive: 'PreventiveMaintenance',
  preventivemaintenance: 'PreventiveMaintenance',
  certificate: 'FactoryCertificate',
  factorycertificate: 'FactoryCertificate',
  factorycertificates: 'FactoryCertificate',
  notice: 'CommunicationNotice',
  communicationnotice: 'CommunicationNotice',
  communicationnotices: 'CommunicationNotice',
  documentcontrol: 'DocumentControlISO',
  documentcontroliso: 'DocumentControlISO',
  controlleddocuments: 'DocumentControlISO',
  events: 'CompanyEventsAudits',
  companyeventsaudits: 'CompanyEventsAudits',
  factoryevents: 'CompanyEventsAudits',
  incomingqc: 'IncomingQC',
  incomingqclots: 'IncomingQC',
  jobdescription: 'JobDescriptions',
  jobdescriptions: 'JobDescriptions',
  kpi: 'KPIManagement',
  kpimanagement: 'KPIManagement',
  kpimetrics: 'KPIManagement',
  meetingminutes: 'MeetingMinutes',
  organogram: 'FactoryOrganogram',
  factoryorganogram: 'FactoryOrganogram',
  organogramnodes: 'FactoryOrganogram',
  procedure: 'StandardProcedures',
  standardprocedures: 'StandardProcedures',
  procedurelibrary: 'StandardProcedures',
  processflow: 'ProcessEngineeringFlows',
  processengineeringflows: 'ProcessEngineeringFlows',
  processflowlibrary: 'ProcessEngineeringFlows',
  qualitygoal: 'QualityObjectivesGoals',
  qualitygoals: 'QualityObjectivesGoals',
  qualityobjectivesgoals: 'QualityObjectivesGoals',
  qualitymanual: 'QualityManual',
  qualitymanualchapters: 'QualityManual',
  riskassessment: 'StyleRiskAssessment',
  styleriskassessment: 'StyleRiskAssessment',
  styleriskfmea: 'StyleRiskAssessment',
  rca: 'RootCauseAnalysis',
  rootcauseanalysis: 'RootCauseAnalysis',
  rootcausecases: 'RootCauseAnalysis',
  sop: 'StandardOperatingProcedures',
  standardoperatingprocedures: 'StandardOperatingProcedures',
  soplibrary: 'StandardOperatingProcedures',
  testing: 'LabTestingFabricTests',
  testingrecords: 'LabTestingFabricTests',
  labtestingfabrictests: 'LabTestingFabricTests',
  texpedia: 'TexpediaKnowledgeBase',
  texpediaposts: 'TexpediaKnowledgeBase',
  texpediaknowledgebase: 'TexpediaKnowledgeBase',
  traceability: 'BatchTraceability',
  traceabilityrecords: 'BatchTraceability',
  batchtraceability: 'BatchTraceability',
  training: 'TrainingSkillMatrix',
  trainingcourses: 'TrainingSkillMatrix',
  trainingskillmatrix: 'TrainingSkillMatrix',
  trainingexams: 'TrainingExam',
  trainingexam: 'TrainingExam',
  trainingevaluations: 'TrainingEvaluation',
  trainingevaluation: 'TrainingEvaluation',
  trainingannualschedule: 'TrainingSchedule',
  trainingschedule: 'TrainingSchedule',
  planning: 'PlanningIE',
  planningie: 'PlanningIE',
  systemsettings: 'SystemSettings',
  pdfheadersettings: 'PdfHeaderSettings',
  notificationconfig: 'NotificationConfig',
  securitysettings: 'SecuritySettings',
  cloudintegration: 'CloudIntegration',
  erpuserslist: 'UserManagement',
  usermanagement: 'UserManagement',
  erprolesmatrix: 'RBAC',
  rbac: 'RBAC',
  productionlines: 'ProductionLine',
  productionsections: 'ProductionSection',
};

export const MODULE_KEY_META: Record<string, { entity: string; moduleName: string }> = {
  buyer_orders: { entity: 'BuyerOrder', moduleName: 'Buyer Order Management' },
  erp_buyers_list: { entity: 'BuyerProfile', moduleName: 'Buyer & Orders' },
  production_records: { entity: 'ProductionOrder', moduleName: 'Production & Quality' },
  production_lines: { entity: 'ProductionLine', moduleName: 'Production & Quality' },
  production_sections: { entity: 'ProductionSection', moduleName: 'Production & Quality' },
  inventory_receive_records: { entity: 'InventoryReceive', moduleName: 'Raw Material Inventory' },
  inventory_issue_records: { entity: 'InventoryIssue', moduleName: 'Raw Material Inventory' },
  audit_records: { entity: 'QualityAudit', moduleName: 'Quality Audits (ISO & Social Compliance)' },
  capa_records: { entity: 'CapaItem', moduleName: 'CAPA (8D Corrective Action)' },
  calibration_devices: { entity: 'CalibrationDevice', moduleName: 'Calibration & Metrology' },
  customer_complaints: { entity: 'CustomerComplaint', moduleName: 'Customer Complaints' },
  defects_library: { entity: 'DefectDefinition', moduleName: 'Defects Library' },
  factory_certificates: { entity: 'FactoryCertificate', moduleName: 'Inspection & Compliance Certificates' },
  communication_notices: { entity: 'CommunicationNotice', moduleName: 'Communication & Floor Notices' },
  controlled_documents: { entity: 'DocumentControlISO', moduleName: 'Document Control & ISO' },
  factory_events: { entity: 'CompanyEventsAudits', moduleName: 'Company Events & Audits' },
  incoming_qc_lots: { entity: 'IncomingQC', moduleName: 'Incoming QC' },
  job_descriptions: { entity: 'JobDescriptions', moduleName: 'Job Descriptions' },
  kpi_metrics: { entity: 'KPIManagement', moduleName: 'KPI Management' },
  machine_master: { entity: 'MachineMaster', moduleName: 'Machine Maintenance Management' },
  preventive_maintenance: { entity: 'PreventiveMaintenance', moduleName: 'Machine Maintenance Management' },
  breakdown_repairs: { entity: 'BreakdownRepair', moduleName: 'Machine Maintenance Management' },
  meeting_minutes: { entity: 'MeetingMinutes', moduleName: 'MRM' },
  organogram_nodes: { entity: 'FactoryOrganogram', moduleName: 'Factory Organogram' },
  ppm_meetings: { entity: 'PpmMeeting', moduleName: 'Pre-Production Meeting (PPM)' },
  procedure_library: { entity: 'StandardProcedures', moduleName: 'Standard Procedures' },
  process_flow_library: { entity: 'ProcessEngineeringFlows', moduleName: 'Process Engineering Flows' },
  quality_goals: { entity: 'QualityObjectivesGoals', moduleName: 'Quality Objectives & Goals' },
  quality_manual_chapters: { entity: 'QualityManual', moduleName: 'Quality Manual' },
  risk_assessment: { entity: 'StyleRiskAssessment', moduleName: 'Style Risk Assessment' },
  root_cause_cases: { entity: 'RootCauseAnalysis', moduleName: 'Root Cause Analysis' },
  sop_library: { entity: 'StandardOperatingProcedures', moduleName: 'Standard Operating Procedures' },
  sub_suppliers: { entity: 'SubSupplier', moduleName: 'Sub-Supplier Profiles & Audits' },
  testing_records: { entity: 'LabTestingFabricTests', moduleName: 'Lab Testing & Fabric Tests' },
  texpedia_posts: { entity: 'TexpediaKnowledgeBase', moduleName: 'Texpedia Knowledge Base' },
  traceability_records: { entity: 'BatchTraceability', moduleName: 'Batch Traceability' },
  training_courses: { entity: 'TrainingSkillMatrix', moduleName: 'Training & Skill Matrix' },
  training_exams: { entity: 'TrainingExam', moduleName: 'Training & Skill Matrix' },
  training_evaluations: { entity: 'TrainingEvaluation', moduleName: 'Training & Skill Matrix' },
  training_annual_schedule: { entity: 'TrainingSchedule', moduleName: 'Training & Skill Matrix' },
  system_settings: { entity: 'SystemSettings', moduleName: 'System Settings' },
  pdf_header_settings: { entity: 'PdfHeaderSettings', moduleName: 'Export & PDF Templates' },
  notification_config: { entity: 'NotificationConfig', moduleName: 'Notification Engine' },
  security_settings: { entity: 'SecuritySettings', moduleName: 'Security & Privacy' },
  cloud_integration: { entity: 'CloudIntegration', moduleName: 'Cloud Integration' },
  erp_users_list: { entity: 'UserManagement', moduleName: 'Users & RBAC' },
  erp_roles_matrix: { entity: 'RBAC', moduleName: 'Users & RBAC' },
  style_master: { entity: 'StyleMaster', moduleName: 'Style Master Vault' },
};

export function normalizeEntityName(entity?: string): string {
  if (!entity) return '';
  const cleaned = entity.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return ENTITY_ALIAS_MAP[cleaned] || entity;
}

export function getModuleMeta(moduleKey: string): { entity: string; moduleName: string } {
  if (MODULE_KEY_META[moduleKey]) {
    return MODULE_KEY_META[moduleKey];
  }
  const normalized = normalizeEntityName(moduleKey);
  return {
    entity: normalized || moduleKey,
    moduleName: formatFieldLabel(moduleKey.replace(/_/g, ' ')),
  };
}

export function getRecordCode(record: Record<string, any> | null | undefined, fallback?: string): string {
  if (!record || typeof record !== 'object') return fallback || '';
  const candidates = [
    record.orderNumber,
    record.poNumber,
    record.sku,
    record.inspectionCode,
    record.capaNumber,
    record.auditCode,
    record.meetingCode,
    record.pmCode,
    record.breakdownTicket,
    record.machineId,
    record.deviceTag,
    record.complaintNumber,
    record.defectCode,
    record.docNumber,
    record.eventCode,
    record.lotNumber,
    record.roleCode,
    record.kpiCode,
    record.procedureCode,
    record.flowCode,
    record.goalCode,
    record.chapterNumber,
    record.fmeaCode,
    record.caseCode,
    record.sopNumber,
    record.testReportNo,
    record.garmentSerial,
    record.cartonBarcode,
    record.courseCode,
    record.examCode,
    record.grnNumber,
    record.sivNumber,
    record.certCode,
    record.certificateNumber,
    record.noticeNumber,
    record.code,
    record.title,
    record.name,
    record.id,
  ];
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (typeof val === 'number') return String(val);
  }
  return fallback || '';
}

const FIELD_LABEL_MAP: Record<string, string> = {
  status: 'Status',
  orderQuantity: 'Order Quantity (pcs)',
  fobPrice: 'FOB Price (USD)',
  currency: 'Currency',
  shipDate: 'Ship Date / CRD',
  cuttingStartDate: 'Cutting Start Date',
  styleNumber: 'Style Number',
  styleName: 'Style Name',
  styleDescription: 'Style Description',
  buyerName: 'Buyer Name',
  buyer: 'Buyer Name',
  brand: 'Brand',
  season: 'Season',
  qualityStandard: 'Quality Standard',
  merchandiserName: 'Merchandiser',
  merchandiserEmail: 'Merchandiser Email',
  merchandiserPhone: 'Merchandiser Phone',
  smv: 'SMV (Standard Minute Value)',
  productionTarget: 'Target Output Quantity',
  dailyTarget: 'Daily Target (pcs)',
  hourlyTarget: 'Hourly Target (pcs)',
  shiftTarget: 'Shift Target (pcs)',
  targetQuantity: 'Target Quantity (pcs)',
  completedQuantity: 'Completed Output (pcs)',
  sewingLine: 'Sewing / Floor Line',
  lineId: 'Line ID',
  section: 'Production Section',
  shift: 'Shift',
  dueDate: 'Due Date',
  defectRate: 'Defect Rate (%)',
  dhuRate: 'DHU Rate (%)',
  rftRate: 'RFT Rate (%)',
  efficiencyPercent: 'Efficiency (%)',
  totalDefects: 'Total Defects Count',
  rejectQuantity: 'Reject Quantity (pcs)',
  operatorCount: 'Operator Count',
  supervisorName: 'Supervisor',
  isReviewed: 'Review Completed',
  reviewStatus: 'Review Status',
  reviewedBy: 'Reviewed By',
  reviewNotes: 'Review Notes',
  quantityMeters: 'Stock Quantity (Meters)',
  rollCount: 'Roll Count',
  qualityGrade: 'Quality Grade',
  stockStatus: 'Stock Status',
  warehouseLocation: 'Warehouse Location',
  batchLot: 'Batch / Lot',
  batchLotNumber: 'Batch / Lot Number',
  unitCost: 'Unit Cost (USD)',
  sampleSize: 'AQL Sample Size',
  passCount: 'Pass Count',
  defectCount: 'Defect Count',
  majorDefects: 'Major Defects',
  minorDefects: 'Minor Defects',
  criticalDefects: 'Critical Defects',
  inspectorName: 'Auditor / Inspector',
  inspectionType: 'Inspection Type',
  stage: 'Inspection Stage',
  lotQuantity: 'Lot Quantity',
  rootCause: 'Root Cause (RCA)',
  correctiveAction: 'Corrective Action Plan',
  preventiveAction: 'Preventive Action',
  assignedTo: 'Assigned Specialist',
  priority: 'Priority Level',
  remarks: 'Remarks / Notes',
  notes: 'Notes',
  score: 'Audit Score (%)',
  scorePercentage: 'Score (%)',
  obtainedMarks: 'Obtained Marks',
  grade: 'Audit Grade',
  approvalStatus: 'Approval Status',
  approvedBy: 'Approved By',
  approvalNotes: 'Approval Notes',
  currentCondition: 'Machine Condition',
  repairStatus: 'Repair Status',
  downtimeMinutes: 'Downtime (min)',
  totalCostUSD: 'Total Cost (USD)',
  laborCostUSD: 'Labor Cost (USD)',
  sparePartsCostUSD: 'Spare Parts Cost (USD)',
  faultDescription: 'Fault Description',
  repairAction: 'Repair Action',
  overallResult: 'Overall Result',
  verdict: 'Verdict',
  result: 'Result',
  qualityGradeAssigned: 'Assigned Grade',
  bomItems: 'BOM Materials',
  colorSizeBreakdown: 'Color & Size Breakdown',
  hourlyReports: 'Hourly Reports',
  wipRecord: 'WIP Record',
  productionTracking: 'Production Tracking',
  logistics: 'Logistics',
  checklist: 'Checklist',
  checkingPoints: '11-Point Checklist',
  sparePartsUsed: 'Spare Parts Used',
  actionItems: 'Action Items',
  attendance: 'Attendance',
  defects: 'Defects',
  sizeBreakdown: 'Size Breakdown',
  attachments: 'Attachments',
  photos: 'Photos',
  title: 'Title',
  description: 'Description',
  summaryDecision: 'Summary Decision',
  generalNotes: 'General Notes',
};

const DEFAULT_IGNORED_KEYS = new Set([
  'id',
  'updatedAt',
  'lastModifiedAt',
  'lastUpdatedAt',
  'lastSyncedAt',
  'createdAt',
  'viewCount',
  'views',
  'auditTrail',
]);

export function formatFieldLabel(rawKey: string): string {
  return rawKey
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

function isEmptyVal(v: any): boolean {
  return v === undefined || v === null || v === '';
}

function isPrimitive(v: any): boolean {
  return v === null || v === undefined || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
}

function formatDiffVal(v: any): string | number | boolean | null {
  if (v === undefined || v === null) return null;
  if (typeof v === 'string') {
    if (v.startsWith('data:') && v.length > 120) {
      return '[Binary/Image File]';
    }
    return v.length > 160 ? `${v.slice(0, 157)}...` : v;
  }
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (Array.isArray(v)) return `${v.length} item(s)`;
  try {
    const s = JSON.stringify(v);
    return s.length > 120 ? `${s.slice(0, 117)}...` : s;
  } catch {
    return String(v);
  }
}

function getArrayItemIdentity(item: any, idx: number): string {
  if (!item || typeof item !== 'object') return `#${idx + 1}`;
  const id =
    item.id ??
    item.itemId ??
    item.pointNumber ??
    item.questionId ??
    item.stage ??
    item.hour ??
    item.timeSlot ??
    item.itemCode ??
    item.defectType ??
    item.size ??
    item.color;
  if (id !== undefined && id !== null && String(id).trim() !== '') {
    return `id:${String(id)}`;
  }
  return `idx:${idx}`;
}

function getArrayItemLabel(item: any, idx: number): string {
  if (!item || typeof item !== 'object') return `#${idx + 1}`;
  const label =
    item.itemName ||
    item.itemCode ||
    item.name ||
    item.parameter ||
    item.title ||
    item.stageLabel ||
    item.stage ||
    item.hour ||
    item.timeSlot ||
    item.clause ||
    item.question ||
    item.defectType ||
    item.partName ||
    item.colorName ||
    item.color ||
    item.size ||
    item.fileName ||
    item.action ||
    item.id;
  if (typeof label === 'string' && label.trim()) {
    return label.length > 28 ? `${label.slice(0, 25)}...` : label.trim();
  }
  if (typeof label === 'number') return String(label);
  return `#${idx + 1}`;
}

function resolveLabel(key: string, fullKey: string): string {
  return FIELD_LABEL_MAP[key] || FIELD_LABEL_MAP[fullKey] || formatFieldLabel(key);
}

/**
 * Universal deep diff generator: Compares two versions of an ERP record (including nested objects
 * and arrays of child entities like BOM items, hourly reports, checklists, defects, and WIP stages)
 * and extracts human-readable field-level changes.
 */
export function diffRecordFields(
  oldRecord: Record<string, any> | null | undefined,
  newRecord: Record<string, any> | null | undefined,
  ignoredKeys?: string[]
): RecordChangeDiff[] {
  if (!oldRecord && !newRecord) return [];

  const ignoredSet = new Set(ignoredKeys || DEFAULT_IGNORED_KEYS);

  if (!oldRecord && newRecord) {
    return Object.entries(newRecord)
      .filter(([k, v]) => !ignoredSet.has(k) && !isEmptyVal(v) && isPrimitive(v))
      .map(([k, v]) => ({
        field: k,
        fieldLabel: resolveLabel(k, k),
        oldValue: null,
        newValue: formatDiffVal(v),
      }));
  }

  if (oldRecord && !newRecord) {
    return [
      {
        field: 'status',
        fieldLabel: 'Status',
        oldValue: oldRecord.status || 'ACTIVE',
        newValue: 'DELETED',
      },
    ];
  }

  const diffs: RecordChangeDiff[] = [];
  const MAX_DIFFS = 60;

  const pushDiff = (diff: RecordChangeDiff) => {
    if (diffs.length < MAX_DIFFS) {
      diffs.push(diff);
    }
  };

  const compareValues = (
    oldVal: any,
    newVal: any,
    fieldPath: string,
    labelPath: string,
    depth: number
  ) => {
    if (diffs.length >= MAX_DIFFS) return;
    if (isEmptyVal(oldVal) && isEmptyVal(newVal)) return;

    // Both primitive (note: isPrimitive checks null explicitly so typeof null === 'object' never misroutes)
    if (isPrimitive(oldVal) && isPrimitive(newVal)) {
      if (oldVal !== newVal) {
        pushDiff({
          field: fieldPath,
          fieldLabel: labelPath,
          oldValue: formatDiffVal(oldVal),
          newValue: formatDiffVal(newVal),
        });
      }
      return;
    }

    // Arrays
    if (Array.isArray(oldVal) || Array.isArray(newVal)) {
      const oldArr = Array.isArray(oldVal) ? oldVal : [];
      const newArr = Array.isArray(newVal) ? newVal : [];
      if (JSON.stringify(oldArr) === JSON.stringify(newArr)) return;

      const isPrimitiveArr =
        oldArr.every((x) => isPrimitive(x)) && newArr.every((x) => isPrimitive(x));
      if (isPrimitiveArr) {
        if (oldArr.length <= 6 && newArr.length <= 6) {
          pushDiff({
            field: fieldPath,
            fieldLabel: labelPath,
            oldValue: oldArr.length ? oldArr.join(', ') : 'None',
            newValue: newArr.length ? newArr.join(', ') : 'None',
          });
        } else {
          const added = newArr.filter((x) => !oldArr.includes(x));
          const removed = oldArr.filter((x) => !newArr.includes(x));
          pushDiff({
            field: fieldPath,
            fieldLabel: labelPath,
            oldValue: `${oldArr.length} item(s)`,
            newValue: `${newArr.length} item(s) (+${added.length}/-${removed.length})`,
          });
        }
        return;
      }

      // Array of objects: match by identity and diff item fields
      if (depth < 3) {
        const oldMap = new Map<string, { item: any; idx: number }>();
        oldArr.forEach((item, idx) => {
          oldMap.set(getArrayItemIdentity(item, idx), { item, idx });
        });
        const matchedOldKeys = new Set<string>();

        newArr.forEach((newItem, newIdx) => {
          if (diffs.length >= MAX_DIFFS) return;
          const identity = getArrayItemIdentity(newItem, newIdx);
          const itemLabel = getArrayItemLabel(newItem, newIdx);
          const oldEntry = oldMap.get(identity);

          if (oldEntry) {
            matchedOldKeys.add(identity);
            if (JSON.stringify(oldEntry.item) !== JSON.stringify(newItem)) {
              if (oldEntry.item && typeof oldEntry.item === 'object' && newItem && typeof newItem === 'object') {
                compareObjects(
                  oldEntry.item,
                  newItem,
                  `${fieldPath}[${itemLabel}]`,
                  `${labelPath} [${itemLabel}]`,
                  depth + 1
                );
              } else {
                pushDiff({
                  field: `${fieldPath}[${newIdx}]`,
                  fieldLabel: `${labelPath} [${itemLabel}]`,
                  oldValue: formatDiffVal(oldEntry.item),
                  newValue: formatDiffVal(newItem),
                });
              }
            }
          } else {
            pushDiff({
              field: `${fieldPath}[+]`,
              fieldLabel: `${labelPath} [Added]`,
              oldValue: null,
              newValue: itemLabel,
            });
          }
        });

        oldArr.forEach((oldItem, oldIdx) => {
          if (diffs.length >= MAX_DIFFS) return;
          const identity = getArrayItemIdentity(oldItem, oldIdx);
          if (!matchedOldKeys.has(identity)) {
            const itemLabel = getArrayItemLabel(oldItem, oldIdx);
            pushDiff({
              field: `${fieldPath}[-]`,
              fieldLabel: `${labelPath} [Removed]`,
              oldValue: itemLabel,
              newValue: 'Removed',
            });
          }
        });
        return;
      }

      pushDiff({
        field: fieldPath,
        fieldLabel: labelPath,
        oldValue: `${oldArr.length} item(s)`,
        newValue:
          oldArr.length === newArr.length
            ? `${newArr.length} item(s) (Modified)`
            : `${newArr.length} item(s)`,
      });
      return;
    }

    // Plain objects (even if one side is empty/null, expand keys up to depth 4)
    const oldObj = oldVal && typeof oldVal === 'object' ? oldVal : {};
    const newObj = newVal && typeof newVal === 'object' ? newVal : {};
    if (JSON.stringify(oldObj) === JSON.stringify(newObj)) return;

    if (depth < 4) {
      compareObjects(oldObj, newObj, fieldPath, labelPath, depth + 1);
    } else {
      pushDiff({
        field: fieldPath,
        fieldLabel: labelPath,
        oldValue: formatDiffVal(oldVal),
        newValue: formatDiffVal(newVal),
      });
    }
  };

  const compareObjects = (
    objOld: Record<string, any>,
    objNew: Record<string, any>,
    prefix: string,
    labelPrefix: string,
    depth: number
  ) => {
    const allKeys = Array.from(new Set([...Object.keys(objOld || {}), ...Object.keys(objNew || {})]));
    for (const key of allKeys) {
      if (diffs.length >= MAX_DIFFS) break;
      const fullKey = prefix ? `${prefix}.${key}` : key;
      if (ignoredSet.has(key) || ignoredSet.has(fullKey)) continue;

      const keyLabel = resolveLabel(key, fullKey);
      const nextLabel = labelPrefix ? `${labelPrefix} › ${keyLabel}` : keyLabel;
      compareValues(objOld?.[key], objNew?.[key], fullKey, nextLabel, depth);
    }
  };

  compareObjects(oldRecord || {}, newRecord || {}, '', '', 0);
  return diffs;
}
