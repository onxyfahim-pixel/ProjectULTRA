import fs from 'fs';
import path from 'path';
import {
  InventoryItem,
  InspectionRecord,
  ProductionOrder,
  AuditLog,
} from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';

let cachedDemoSnapshotRaw: string | null = null;

function loadDemoSnapshot(): Partial<FullDemoDataset> {
  if (cachedDemoSnapshotRaw === null) {
    try {
      const candidates = [
        path.join(process.cwd(), 'lib', 'db', 'demo-seed-snapshot.json'),
        path.resolve(__dirname, 'demo-seed-snapshot.json'),
        path.join(process.cwd(), '.next', 'server', 'lib', 'db', 'demo-seed-snapshot.json'),
      ];
      const found = candidates.find((p) => {
        try {
          return fs.existsSync(p);
        } catch {
          return false;
        }
      });
      if (found) {
        cachedDemoSnapshotRaw = fs.readFileSync(found, 'utf8');
      } else {
        cachedDemoSnapshotRaw = '{}';
      }
    } catch {
      cachedDemoSnapshotRaw = '{}';
    }
  }
  try {
    return JSON.parse(cachedDemoSnapshotRaw) as Partial<FullDemoDataset>;
  } catch {
    return {};
  }
}

export interface FullDemoDataset {
  buyerOrders: BuyerOrder[];
  inventory: InventoryItem[];
  inspections: InspectionRecord[];
  productionOrders: ProductionOrder[];
  productionRecords: ProductionOrder[];
  auditLogs: AuditLog[];
  modulesData: Record<string, any>;
}

const EMPTY_MODULES_TEMPLATE: Record<string, any> = {
  buyer_orders: [],
  erp_buyers_list: [],
  sub_suppliers: [],
  customer_complaints: [],
  inventory_receive_records: [],
  inventory_issue_records: [],
  incoming_qc_lots: [],
  production_floors: [],
  production_units: [],
  production_sections: [],
  production_lines: [],
  production_defects: [],
  production_records: [],
  ppm_meetings: [],
  defects_library: [],
  testing_records: [],
  calibration_devices: [],
  kpi_metrics: [],
  quality_goals: [],
  audit_records: [],
  audit_types: [],
  audit_questions: [],
  capa_records: [],
  root_cause_cases: [],
  risk_assessment: [],
  traceability_records: [],
  factory_certificates: [],
  controlled_documents: [],
  sop_library: [],
  quality_manual_chapters: [],
  procedure_library: [],
  process_flow_library: [],
  organogram_nodes: [],
  job_descriptions: [],
  training_courses: [],
  training_exams: [],
  training_evaluations: [],
  training_annual_schedule: [],
  meeting_minutes: [],
  factory_events: [],
  communication_notices: [],
  texpedia_posts: [],
  machine_master: [],
  preventive_maintenance: [],
  breakdown_repairs: [],
};

/**
 * Returns a fresh deep-cloned copy of the curated live ERP demo dataset.
 * All records are standard operational entries — fully editable and deletable by users.
 */
export function buildFullDemoDataset(): FullDemoDataset {
  const cloned = loadDemoSnapshot();
  const mergedModulesData: Record<string, any> = {
    ...JSON.parse(JSON.stringify(EMPTY_MODULES_TEMPLATE)),
    ...(cloned.modulesData || {}),
  };

  const buyerOrders = Array.isArray(cloned.buyerOrders) ? cloned.buyerOrders : [];
  const productionRecords = Array.isArray(cloned.productionRecords) ? cloned.productionRecords : [];
  const inventory = Array.isArray(cloned.inventory) ? cloned.inventory : [];
  const inspections = Array.isArray(cloned.inspections) ? cloned.inspections : [];

  mergedModulesData.buyer_orders = buyerOrders;
  mergedModulesData.production_records = productionRecords;

  return {
    buyerOrders,
    inventory,
    inspections,
    productionOrders: productionRecords,
    productionRecords,
    auditLogs: [],
    modulesData: mergedModulesData,
  };
}
