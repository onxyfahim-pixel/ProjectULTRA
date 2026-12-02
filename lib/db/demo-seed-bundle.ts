import {
  InventoryItem,
  InspectionRecord,
  ProductionOrder,
  AuditLog,
} from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';

export interface FullDemoDataset {
  buyerOrders: BuyerOrder[];
  inventory: InventoryItem[];
  inspections: InspectionRecord[];
  productionOrders: ProductionOrder[];
  productionRecords: ProductionOrder[];
  auditLogs: AuditLog[];
  modulesData: Record<string, any>;
}

/**
 * Clean 0-record dataset template (all mock/demo records permanently removed).
 */
export function buildFullDemoDataset(): FullDemoDataset {
  return {
    buyerOrders: [],
    inventory: [],
    inspections: [],
    productionOrders: [],
    productionRecords: [],
    auditLogs: [],
    modulesData: {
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
    },
  };
}
