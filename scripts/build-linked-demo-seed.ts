import fs from 'fs';
import path from 'path';
import {
  BuyerOrder,
  BuyerProfile,
  SubSupplier,
  DefectDefinition,
  PpmMeetingItem,
  IncomingQCLot,
  LabTestRecord,
  CalibrationDevice,
  KpiMetric,
  QualityGoal,
  QualityAudit,
  AuditTypeDefinition,
  ManagedAuditQuestion,
  CapaItem,
  CustomerComplaint,
  RootCauseCase,
  RiskFmeaItem,
  TraceabilityChain,
  FactoryCertificate,
  ControlledDocument,
  SopItem,
  QualityManualSection,
  ProcedureItem,
  ProcessFlowChart,
  OrganogramNode,
  JobDescriptionItem,
  TrainingMatrixItem,
  TrainingExamPaper,
  TrainingEvaluationRecord,
  AnnualTrainingScheduleItem,
  MeetingMinutesItem,
  FactoryEventItem,
  CommunicationNotice,
  TexpediaPost,
} from '../lib/types/modules';
import {
  InventoryItem,
  ReceiveRecord,
  IssueRecord,
  InspectionRecord,
  ProductionOrder,
  AuditLog,
} from '../lib/types/erp';
import {
  ProductionUnit,
  ProductionFloor,
  ProductionSection,
  ProductionLine,
  ProductionDefectItem,
} from '../lib/types/production-management';
import {
  MachineMasterRecord,
  PreventiveMaintenanceRecord,
  BreakdownRepairRecord,
} from '../lib/types/machine-maintenance';
import { DEMO_USERS } from '../lib/auth/jwt';
import { STANDARD_11_CHECKING_POINTS } from '../lib/db/machine-maintenance-mock-data';
import { getDefaultSectionTargets } from '../lib/utils/section-target-utils';
import { resolveInspectionSizeBreakdown } from '../components/modules/inspection/inspection-size-utils';

const SNAPSHOT_PATH = path.join(process.cwd(), 'lib', 'db', 'demo-seed-snapshot.json');
const LOCAL_STORE_PATH = path.join(process.cwd(), 'data', 'erp-central-store.json');

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function isoDateTimeOffset(hoursOffset: number): string {
  const d = new Date(Date.now() + hoursOffset * 3600 * 1000);
  return d.toISOString();
}

function main() {
  const rawSnap = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf-8'));
  const existingMd: Record<string, any> = rawSnap.modulesData || {};

  // =========================================================================
  // TIER 1: MASTER FOUNDATIONS (Buyers, Suppliers, Production Hierarchy, Defects, Machines)
  // =========================================================================

  // 1.1 Buyers (>= 10)
  const existingBuyers: BuyerProfile[] = Array.isArray(existingMd.erp_buyers_list)
    ? existingMd.erp_buyers_list
    : [];
  const extraBuyers: BuyerProfile[] = [
    {
      id: 'buyer-ms-uk',
      code: 'BUY-MS-008',
      name: 'Marks & Spencer',
      brandDivision: 'M&S Menswear & Casual',
      country: 'United Kingdom',
      segment: 'PREMIUM_APPAREL',
      aqlStandard: 'ISO 2859-1 AQL 1.5',
      complianceRating: 'A+',
      auditScore: 95,
      contactPerson: 'Oliver Bennett',
      email: 'oliver.bennett@marksandspencer.co.uk',
      phone: '+44 20 7935 4422',
      merchandiserName: 'Nadia Islam',
      merchandiserEmail: 'nadia.merch@texexport.com',
      merchandiserPhone: '+880 1711-900108',
      paymentTerms: 'LC 60 Days at Sight',
      activeOrdersCount: 2,
      totalOrderUnits: 18500,
      totalFobValueUSD: 148000,
      passRatePercent: 98.4,
      specialProtocols: ['M&S ECP Color Fastness', 'Zero Needle Policy', 'OEKO-TEX Standard 100'],
      status: 'ACTIVE',
      logoUrl: '',
    },
    {
      id: 'buyer-next-uk',
      code: 'BUY-NXT-009',
      name: 'Next Retail UK',
      brandDivision: 'Next Essentials & Kids',
      country: 'United Kingdom',
      segment: 'FAST_FASHION',
      aqlStandard: 'ISO 2859-1 AQL 2.5',
      complianceRating: 'A',
      auditScore: 92,
      contactPerson: 'Charlotte Hughes',
      email: 'c.hughes@next.co.uk',
      phone: '+44 116 284 2000',
      merchandiserName: 'Farhan Ahmed',
      merchandiserEmail: 'farhan.merch@texexport.com',
      merchandiserPhone: '+880 1711-900109',
      paymentTerms: 'TT 45 Days',
      activeOrdersCount: 2,
      totalOrderUnits: 22000,
      totalFobValueUSD: 129800,
      passRatePercent: 97.6,
      specialProtocols: ['Next Metal Free Kids Protocol', 'GRS Recycled Poly'],
      status: 'ACTIVE',
      logoUrl: '',
    },
    {
      id: 'buyer-gap-us',
      code: 'BUY-GAP-010',
      name: 'Gap Inc. (Old Navy)',
      brandDivision: 'Gap & Old Navy Essentials',
      country: 'United States',
      segment: 'BASIC_ESSENTIALS',
      aqlStandard: 'ISO 2859-1 AQL 1.5',
      complianceRating: 'A+',
      auditScore: 96,
      contactPerson: 'David Miller',
      email: 'david.miller@gap.com',
      phone: '+1 415 427 0100',
      merchandiserName: 'Tania Ahmed',
      merchandiserEmail: 'qa.lead@garmentserp.com',
      merchandiserPhone: '+880 1722-345678',
      paymentTerms: 'LC 30 Days',
      activeOrdersCount: 2,
      totalOrderUnits: 30000,
      totalFobValueUSD: 195000,
      passRatePercent: 98.9,
      specialProtocols: ['Gap Global Vendor Compliance', '100% Needle Detection', 'Zero Broken Stitch'],
      status: 'ACTIVE',
      logoUrl: '',
    },
  ];
  const buyers: BuyerProfile[] = [...existingBuyers];
  for (const b of extraBuyers) {
    if (!buyers.some((x) => x.name.toLowerCase() === b.name.toLowerCase())) {
      buyers.push(b);
    }
  }

  // 1.2 Sub-Suppliers (existing 13 >= 10)
  const suppliers: SubSupplier[] = Array.isArray(existingMd.sub_suppliers)
    ? existingMd.sub_suppliers
    : [];

  // 1.3 Production Master Hierarchy (Units -> Floors -> Sections -> Lines)
  const existingUnits: ProductionUnit[] = Array.isArray(existingMd.production_units)
    ? existingMd.production_units
    : [];
  const unit1: ProductionUnit = existingUnits[0] || {
    id: 'unit-01',
    name: 'Unit 01 - Main Garments Complex',
    unitCode: 'U-01',
    location: 'Gazipur Industrial Zone, Dhaka',
    managerName: 'Engr. Mahmudul Hasan',
    status: 'ACTIVE',
    description: 'Primary knit & woven apparel manufacturing complex',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
  const unit2: ProductionUnit = {
    id: 'unit-02',
    name: 'Unit 02 - Knit & Denim Export Wing',
    unitCode: 'U-02',
    location: 'Ashulia EPZ Extension, Dhaka',
    managerName: 'Engr. Kamrul Islam',
    status: 'ACTIVE',
    description: 'Dedicated high-volume denim, chino & fleece sewing and finishing wing',
    createdAt: '2026-01-10T00:00:00.000Z',
  };
  const productionUnits: ProductionUnit[] = [
    unit1,
    ...(existingUnits.some((u) => u.id === unit2.id) ? existingUnits.slice(1) : [unit2]),
  ];

  const existingFloors: ProductionFloor[] = Array.isArray(existingMd.production_floors)
    ? existingMd.production_floors
    : [];
  const floor1: ProductionFloor = existingFloors[0] || {
    id: 'floor-01',
    name: 'Ground Floor - Cutting & Store',
    floorCode: 'FL-G1',
    unitId: unit1.id,
    unitName: unit1.name,
    buildingName: 'Building A',
    status: 'ACTIVE',
    description: 'Fabric store, relaxation zone, and automated Gerber cutting tables',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
  const extraFloors: ProductionFloor[] = [
    {
      id: 'floor-02',
      name: '2nd Floor - Sewing Hall A',
      floorCode: 'FL-02',
      unitId: unit1.id,
      unitName: unit1.name,
      buildingName: 'Building A',
      status: 'ACTIVE',
      description: 'High-efficiency knit & polo assembly lines (Lines 01–06)',
      createdAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: 'floor-03',
      name: '3rd Floor - Finishing & Packing',
      floorCode: 'FL-03',
      unitId: unit1.id,
      unitName: unit1.name,
      buildingName: 'Building A',
      status: 'ACTIVE',
      description: 'Ironing, metal detection, folding, carton packing & Final AQL zone',
      createdAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: 'floor-04',
      name: 'Unit 02 - Woven & Denim Sewing Floor',
      floorCode: 'FL-U2-01',
      unitId: unit2.id,
      unitName: unit2.name,
      buildingName: 'Building B',
      status: 'ACTIVE',
      description: 'Heavy woven trousers, chinos & outerwear lines (Lines 07–12)',
      createdAt: '2026-01-12T00:00:00.000Z',
    },
  ];
  const productionFloors: ProductionFloor[] = [floor1];
  for (const f of [...existingFloors.slice(1), ...extraFloors]) {
    if (!productionFloors.some((x) => x.id === f.id)) productionFloors.push(f);
  }

  const productionSections: ProductionSection[] = [
    {
      id: 'sec-cutting',
      name: 'Cutting Section',
      sectionCode: 'SEC-CUT',
      unitId: unit1.id,
      unitName: unit1.name,
      floor: floor1.name,
      inchargeName: 'Md. Abdul Halim',
      status: 'ACTIVE',
      description: 'CAD marker plotting, spreading, cutting & numbering audit',
      isSystemFixed: true,
      linkedModules: ['production', 'inspections'],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'sec-sewing',
      name: 'Sewing Section',
      sectionCode: 'SEC-SEW',
      unitId: unit1.id,
      unitName: unit1.name,
      floor: '2nd Floor - Sewing Hall A',
      inchargeName: 'Md. Shafiqul Alam',
      status: 'ACTIVE',
      description: 'Traffic-light inline QC & end-line sewing assembly lines',
      isSystemFixed: true,
      linkedModules: ['production', 'inspections', 'machine_maintenance'],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'sec-washing',
      name: 'Washing Section',
      sectionCode: 'SEC-WSH',
      unitId: unit2.id,
      unitName: unit2.name,
      floor: 'Unit 02 - Woven & Denim Sewing Floor',
      inchargeName: 'Engr. Rashedul Karim',
      status: 'ACTIVE',
      description: 'Enzyme bio-wash, silicon softening, denim tint & drying plant',
      isSystemFixed: true,
      linkedModules: ['production', 'testing'],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'sec-finishing',
      name: 'Finishing Section',
      sectionCode: 'SEC-FIN',
      unitId: unit1.id,
      unitName: unit1.name,
      floor: '3rd Floor - Finishing & Packing',
      inchargeName: 'Nasrin Akter',
      status: 'ACTIVE',
      description: 'Thread trimming, spot removal, steam pressing & get-up audit',
      isSystemFixed: true,
      linkedModules: ['production', 'inspections'],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'sec-packing',
      name: 'Packing Section',
      sectionCode: 'SEC-PCK',
      unitId: unit1.id,
      unitName: unit1.name,
      floor: '3rd Floor - Finishing & Packing',
      inchargeName: 'Md. Tareq Aziz',
      status: 'ACTIVE',
      description: 'Folding, hangtag/barcode scan, metal detection & export carton sealing',
      isSystemFixed: true,
      linkedModules: ['production', 'inspections', 'traceability'],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'sec-qa',
      name: 'Quality Assurance (AQL)',
      sectionCode: 'SEC-QA',
      unitId: unit1.id,
      unitName: unit1.name,
      floor: '3rd Floor - Finishing & Packing',
      inchargeName: 'Tania Ahmed',
      status: 'ACTIVE',
      description: 'Statistical AQL 1.5/2.5 Final Inspection & Buyer QA release gate',
      isSystemFixed: true,
      linkedModules: ['inspections', 'audit', 'capa'],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  const existingLines: ProductionLine[] = Array.isArray(existingMd.production_lines)
    ? existingMd.production_lines
    : [];
  const extraLines: ProductionLine[] = [
    {
      id: 'line-07',
      name: 'Line 07 (Woven Chinos)',
      lineCode: 'LN-07',
      unitId: unit2.id,
      unitName: unit2.name,
      sectionId: 'sec-sewing',
      sectionName: 'Sewing Section',
      floor: 'Unit 02 - Woven & Denim Sewing Floor',
      lineChief: 'Md. Liton Mia',
      qualityController: 'Rafiqul Islam',
      targetCapacityPerHour: 145,
      operatorCount: 44,
      machineCount: 48,
      status: 'ACTIVE',
      remarks: 'Dedicated Zara & M&S tailored chino assembly',
      createdAt: '2026-01-15T00:00:00.000Z',
    },
    {
      id: 'line-08',
      name: 'Line 08 (Denim Bottoms)',
      lineCode: 'LN-08',
      unitId: unit2.id,
      unitName: unit2.name,
      sectionId: 'sec-sewing',
      sectionName: 'Sewing Section',
      floor: 'Unit 02 - Woven & Denim Sewing Floor',
      lineChief: 'Md. Sohel Rana',
      qualityController: 'Sadia Afrin',
      targetCapacityPerHour: 130,
      operatorCount: 46,
      machineCount: 52,
      status: 'ACTIVE',
      remarks: 'Heavy feed-off-arm & bar-tack denim setup',
      createdAt: '2026-01-15T00:00:00.000Z',
    },
    {
      id: 'line-09',
      name: 'Line 09 (Knit Polo Export)',
      lineCode: 'LN-09',
      unitId: unit1.id,
      unitName: unit1.name,
      sectionId: 'sec-sewing',
      sectionName: 'Sewing Section',
      floor: '2nd Floor - Sewing Hall A',
      lineChief: 'Farzana Yasmin',
      qualityController: 'Tania Ahmed',
      targetCapacityPerHour: 165,
      operatorCount: 38,
      machineCount: 42,
      status: 'ACTIVE',
      remarks: 'Placket & collar precision line for Uniqlo / PVH',
      createdAt: '2026-01-16T00:00:00.000Z',
    },
    {
      id: 'line-10',
      name: 'Finishing Line A (Press & QC)',
      lineCode: 'FIN-01',
      unitId: unit1.id,
      unitName: unit1.name,
      sectionId: 'sec-finishing',
      sectionName: 'Finishing Section',
      floor: '3rd Floor - Finishing & Packing',
      lineChief: 'Nasrin Akter',
      qualityController: 'Rafiqul Islam',
      targetCapacityPerHour: 240,
      operatorCount: 28,
      machineCount: 16,
      status: 'ACTIVE',
      remarks: 'Vacuum steam tables & thread sucker station',
      createdAt: '2026-01-16T00:00:00.000Z',
    },
    {
      id: 'line-11',
      name: 'Finishing Line B (Denim & Knit)',
      lineCode: 'FIN-02',
      unitId: unit2.id,
      unitName: unit2.name,
      sectionId: 'sec-finishing',
      sectionName: 'Finishing Section',
      floor: 'Unit 02 - Woven & Denim Sewing Floor',
      lineChief: 'Md. Jahangir Alam',
      qualityController: 'Sadia Afrin',
      targetCapacityPerHour: 220,
      operatorCount: 26,
      machineCount: 14,
      status: 'ACTIVE',
      remarks: 'Post-wash finishing, rivet check & poly packing',
      createdAt: '2026-01-16T00:00:00.000Z',
    },
    {
      id: 'line-12',
      name: 'Cutting Table 01 (Auto Gerber)',
      lineCode: 'CUT-01',
      unitId: unit1.id,
      unitName: unit1.name,
      sectionId: 'sec-cutting',
      sectionName: 'Cutting Section',
      floor: floor1.name,
      lineChief: 'Md. Abdul Halim',
      qualityController: 'Md. Arif Hossain',
      targetCapacityPerHour: 350,
      operatorCount: 18,
      machineCount: 6,
      status: 'ACTIVE',
      remarks: 'Auto spreader + CNC cutter + 100% panel check',
      createdAt: '2026-01-16T00:00:00.000Z',
    },
  ];
  const productionLines: ProductionLine[] = [...existingLines];
  for (const l of extraLines) {
    if (!productionLines.some((x) => x.id === l.id || x.lineCode === l.lineCode)) {
      productionLines.push(l);
    }
  }

  // 1.4 Defects Library (30) & Production Defects (60)
  const defectsLibrary: DefectDefinition[] = Array.isArray(existingMd.defects_library)
    ? existingMd.defects_library
    : [];
  const productionDefects: ProductionDefectItem[] = Array.isArray(existingMd.production_defects)
    ? existingMd.production_defects
    : [];

  // =========================================================================
  // TIER 2: BUYER ORDERS (>= 12, MIXED STAGES FOR SELECTABLE DROPDOWNS) & PPM (>= 10)
  // =========================================================================
  const existingOrders: BuyerOrder[] = Array.isArray(rawSnap.buyerOrders)
    ? rawSnap.buyerOrders
    : [];

  const templateOrder = existingOrders[0];
  const newOrders: BuyerOrder[] = [
    {
      ...templateOrder,
      id: 'ord-ms-2027-010',
      orderNumber: 'PO-MS-2027-010',
      buyerName: 'Marks & Spencer',
      brand: 'M&S Menswear & Casual',
      styleNumber: 'STY-MS-OXF-10',
      styleDescription: 'Mens Easy-Iron Organic Cotton Oxford Shirt',
      season: 'Autumn/Winter 2027',
      orderQuantity: 12000,
      fobPrice: 8.4,
      currency: 'USD',
      shipDate: isoDateOffset(72),
      cuttingStartDate: isoDateOffset(18),
      status: 'SEWING',
      qualityStandard: 'ISO 2859-1 AQL 1.5',
      merchandiserName: 'Nadia Islam',
      merchandiserEmail: 'nadia.merch@texexport.com',
      merchandiserPhone: '+880 1711-900108',
      factoryUnit: unit1.name,
      smv: 21.5,
      hourlyTarget: 140,
      dailyTarget: 1120,
      productionTarget: 1120,
      sectionTargets: getDefaultSectionTargets(),
      createdBy: 'Admin User',
      createdAt: isoDateTimeOffset(-240),
    },
    {
      ...templateOrder,
      id: 'ord-next-2027-011',
      orderNumber: 'PO-NEXT-2027-011',
      buyerName: 'Next Retail UK',
      brand: 'Next Essentials & Kids',
      styleNumber: 'STY-NXT-HDY-11',
      styleDescription: 'Unisex 300 GSM Brushed Fleece Zip Hoodie',
      season: 'Autumn/Winter 2027',
      orderQuantity: 16000,
      fobPrice: 7.25,
      currency: 'USD',
      shipDate: isoDateOffset(88),
      cuttingStartDate: isoDateOffset(26),
      status: 'CUTTING',
      qualityStandard: 'ISO 2859-1 AQL 2.5',
      merchandiserName: 'Farhan Ahmed',
      merchandiserEmail: 'farhan.merch@texexport.com',
      merchandiserPhone: '+880 1711-900109',
      factoryUnit: unit2.name,
      smv: 19.2,
      hourlyTarget: 155,
      dailyTarget: 1240,
      productionTarget: 1240,
      sectionTargets: getDefaultSectionTargets(),
      createdBy: 'Admin User',
      createdAt: isoDateTimeOffset(-190),
    },
    {
      ...templateOrder,
      id: 'ord-gap-2027-012',
      orderNumber: 'PO-GAP-2027-012',
      buyerName: 'Gap Inc. (Old Navy)',
      brand: 'Gap & Old Navy Essentials',
      styleNumber: 'STY-GAP-TEE-12',
      styleDescription: 'Supima Cotton Crewneck T-Shirt 190 GSM',
      season: 'Spring/Summer 2027',
      orderQuantity: 24000,
      fobPrice: 5.9,
      currency: 'USD',
      shipDate: isoDateOffset(54),
      cuttingStartDate: isoDateOffset(10),
      status: 'PLANNED',
      qualityStandard: 'ISO 2859-1 AQL 1.5',
      merchandiserName: 'Tania Ahmed',
      merchandiserEmail: 'qa.lead@garmentserp.com',
      merchandiserPhone: '+880 1722-345678',
      factoryUnit: unit1.name,
      smv: 11.4,
      hourlyTarget: 210,
      dailyTarget: 1680,
      productionTarget: 1680,
      sectionTargets: getDefaultSectionTargets(),
      createdBy: 'Admin User',
      createdAt: isoDateTimeOffset(-96),
    },
  ];
  const buyerOrders: BuyerOrder[] = [...existingOrders];
  for (const ord of newOrders) {
    if (!buyerOrders.some((o) => o.orderNumber === ord.orderNumber)) {
      buyerOrders.push(ord);
    }
  }

  // Spread existing demo orders across realistic manufacturing stages while keeping 10 active selectable POs
  const stageOverrides: Record<string, BuyerOrder['status']> = {
    'PO-HM-2026-001': 'SHIPPED',
    'PO-ZR-2026-002': 'FINAL_AUDIT_PASS',
    'PO-UNI-2027-001': 'READY_AUDIT',
    'PO-DEC-2027-001': 'PACKING',
    'PO-PVH-2026-003': 'PACKING',
    'PO-PVH-2027-004': 'SEWING',
    'PO-EXP-8708': 'SEWING',
    'PO-LEVI-2027-001': 'CUTTING',
  };
  for (const ord of buyerOrders) {
    if (stageOverrides[ord.orderNumber]) {
      ord.status = stageOverrides[ord.orderNumber];
    }
    // Reconcile colorSizeBreakdown sums to match ord.orderQuantity 1:1
    if (Array.isArray(ord.colorSizeBreakdown) && ord.colorSizeBreakdown.length > 0 && ord.orderQuantity > 0) {
      const currentTotal = ord.colorSizeBreakdown.reduce((sum, c) => {
        const sSum = (c.sizeBreakdown || []).reduce((a, b) => a + (Number(b.quantity) || 0), 0);
        return sum + (sSum || Number(c.totalQuantity) || 0);
      }, 0);
      if (currentTotal > 0 && currentTotal !== ord.orderQuantity) {
        const scale = ord.orderQuantity / currentTotal;
        let allocated = 0;
        const cloned = ord.colorSizeBreakdown.map((c) => ({
          ...c,
          sizeBreakdown: (c.sizeBreakdown || []).map((sr) => ({ ...sr })),
        }));
        const allCells: Array<{ cIdx: number; sIdx: number; val: number }> = [];
        cloned.forEach((c, cIdx) => {
          c.sizeBreakdown.forEach((sr, sIdx) => {
            allCells.push({ cIdx, sIdx, val: Number(sr.quantity) || 0 });
          });
        });
        allCells.forEach((cell, idx) => {
          const nextVal =
            idx === allCells.length - 1
              ? Math.max(0, ord.orderQuantity - allocated)
              : Math.round(cell.val * scale);
          allocated += nextVal;
          cloned[cell.cIdx].sizeBreakdown[cell.sIdx].quantity = nextVal;
        });
        cloned.forEach((c) => {
          c.totalQuantity = c.sizeBreakdown.reduce((a, b) => a + (Number(b.quantity) || 0), 0);
        });
        ord.colorSizeBreakdown = cloned;
      }
    }
  }

  // Ensure at least 6 orders are in active selectable stages (PLANNED/CUTTING/SEWING/PACKING/READY_AUDIT)
  const activeOrders = buyerOrders.filter(
    (o) => o.status !== 'FINAL_AUDIT_PASS' && o.status !== 'SHIPPED'
  );

  // 2.2 PPM Meetings (>= 10 — keep last 4 orders without PASSED PPM so New PPM dropdown has selectable POs!)
  const existingPpm: PpmMeetingItem[] = Array.isArray(existingMd.ppm_meetings)
    ? existingMd.ppm_meetings
    : [];
  const ppmTemplate = existingPpm[0];
  const ppmMeetings: PpmMeetingItem[] = [...existingPpm];
  const ppmStatuses: Array<PpmMeetingItem['status']> = [
    'PASSED',
    'PASSED',
    'CONDITIONAL_PASS',
    'SCHEDULED',
    'SCHEDULED',
    'IN_PROGRESS',
    'ACTIONS_PENDING',
  ];
  const ppmEligiblePool = buyerOrders.slice(0, Math.max(1, buyerOrders.length - 4));
  for (let i = 0; ppmMeetings.length < 10; i++) {
    const ord = ppmEligiblePool[i % ppmEligiblePool.length];
    const seq = ppmMeetings.length + 1;
    const code = `PPM-2026-${String(seq).padStart(3, '0')}`;
    if (ppmMeetings.some((p) => p.meetingCode === code)) continue;
    const st = ppmStatuses[i % ppmStatuses.length];
    ppmMeetings.push({
      ...ppmTemplate,
      id: `ppm-demo-${seq}`,
      meetingCode: code,
      title: `Pre-Production Risk & Tech Pack Review — ${ord.styleNumber}`,
      meetingDate: isoDateOffset(-14 + i * 2),
      meetingTime: '10:30',
      venue: i % 2 === 0 ? 'Unit 01 QMS Conference Room' : 'Unit 02 Technical Sample Room',
      chairperson: 'Tania Ahmed',
      scribeName: 'Nadia Islam',
      status: st,
      riskLevel: i % 3 === 0 ? 'HIGH' : i % 3 === 1 ? 'MEDIUM' : 'LOW',
      orderId: ord.id,
      poNumber: ord.orderNumber,
      buyerName: ord.buyerName,
      brand: ord.brand,
      styleNumber: ord.styleNumber,
      productName: ord.styleDescription,
      orderQuantity: ord.orderQuantity,
      fobPrice: ord.fobPrice,
      currency: ord.currency || 'USD',
      plannedProductionStartDate: ord.cuttingStartDate,
      shipDate: ord.shipDate,
      qualityStandard: ord.qualityStandard,
      productImage: ord.productImage,
      summaryDecision:
        st === 'PASSED'
          ? 'PP sample, wash standard & trims approved. Cleared for bulk cutting.'
          : 'Pending bulk fabric shade band sign-off and final needle gauge verification.',
      createdBy: 'Admin User',
      createdAt: isoDateTimeOffset(-120 + i * 10),
      lastUpdatedBy: 'Tania Ahmed',
      lastUpdatedAt: isoDateTimeOffset(-24 + i),
    });
  }

  // =========================================================================
  // TIER 3: INVENTORY (>= 12), GRN RECEIVE (>= 12), SIV ISSUE (>= 10),
  //         INCOMING QC (>= 10), LAB TESTING (>= 10), CALIBRATION (>= 10)
  // =========================================================================
  const existingInv: InventoryItem[] = Array.isArray(rawSnap.inventory) ? rawSnap.inventory : [];
  const invSpecs: Array<{
    sku: string;
    category: InventoryItem['category'];
    fabricType: string;
    color: string;
    unit: string;
    qty: number;
    rolls: number;
    cost: number;
    loc: string;
    gsm?: number;
  }> = [
    { sku: 'FAB-COT-180-NVY', category: 'FABRIC', fabricType: '100% Combed Cotton Single Jersey 180 GSM', color: 'Navy Blue', unit: 'meters', qty: 8400, rolls: 42, cost: 3.45, loc: 'WH-A1-R04', gsm: 180 },
    { sku: 'FAB-TWL-260-KHK', category: 'FABRIC', fabricType: '98/2 Cotton Elastane Peach Twill 260 GSM', color: 'Sand Khaki', unit: 'meters', qty: 6200, rolls: 35, cost: 4.9, loc: 'WH-A2-R02', gsm: 260 },
    { sku: 'FAB-FLC-300-GRY', category: 'FABRIC', fabricType: '80/20 CVC Brushed Fleece 300 GSM', color: 'Heather Grey', unit: 'meters', qty: 5100, rolls: 28, cost: 4.35, loc: 'WH-A3-R01', gsm: 300 },
    { sku: 'FAB-PIQ-210-WHT', category: 'FABRIC', fabricType: '100% Ring-Spun Pique Knit 210 GSM', color: 'Optic White', unit: 'meters', qty: 7300, rolls: 38, cost: 3.95, loc: 'WH-A1-R09', gsm: 210 },
    { sku: 'FAB-OXF-145-SKY', category: 'FABRIC', fabricType: '100% Organic Cotton Yarn-Dyed Oxford 145 GSM', color: 'Sky Blue', unit: 'meters', qty: 4850, rolls: 24, cost: 4.15, loc: 'WH-A2-R07', gsm: 145 },
    { sku: 'FAB-DNM-380-IND', category: 'FABRIC', fabricType: '11.5oz Indigo Comfort Stretch Denim', color: 'Dark Indigo', unit: 'meters', qty: 9200, rolls: 46, cost: 5.2, loc: 'WH-B1-R01', gsm: 380 },
    { sku: 'THR-COAT-120-AST', category: 'SEWING_THREAD', fabricType: 'Coats Epic Core-Spun Poly Thread Tkt 120', color: 'DTM Assorted', unit: 'cones', qty: 3200, rolls: 32, cost: 1.85, loc: 'TR-C1-B02' },
    { sku: 'ZIP-YKK-5M-ANT', category: 'ZIPPERS', fabricType: 'YKK #5 Antique Brass Auto-Lock Metal Zipper', color: 'Antique Brass', unit: 'pcs', qty: 18500, rolls: 18, cost: 0.42, loc: 'TR-C2-B05' },
    { sku: 'BTN-4H-18L-CHR', category: 'TRIMS_BUTTONS', fabricType: '18L 4-Hole Horn-Effect Chalk Button', color: 'Charcoal', unit: 'gross', qty: 420, rolls: 10, cost: 3.1, loc: 'TR-C3-B01' },
    { sku: 'LBL-CR-SAT-001', category: 'LABELS_PACKAGING', fabricType: 'Woven Satin Care & Brand Main Label Pack', color: 'White/Black', unit: 'pcs', qty: 42000, rolls: 12, cost: 0.08, loc: 'PK-D1-S03' },
  ];

  const inventory: InventoryItem[] = [...existingInv];
  for (let i = 0; i < invSpecs.length && inventory.length < 12; i++) {
    const spec = invSpecs[i];
    if (inventory.some((x) => x.sku === spec.sku)) continue;
    const ord = buyerOrders[i % buyerOrders.length];
    const sup = suppliers[i % Math.max(1, suppliers.length)];
    inventory.push({
      id: `inv-demo-${i + 1}`,
      sku: spec.sku,
      category: spec.category,
      styleNumber: ord.styleNumber,
      fabricType: spec.fabricType,
      color: spec.color,
      batchLot: `LOT-2026-${String(210 + i)}`,
      rollCount: spec.rolls,
      quantityMeters: spec.qty,
      unit: spec.unit,
      qualityGrade: i === 6 ? 'GRADE_B' : 'GRADE_A',
      warehouseLocation: spec.loc,
      status: i === 8 ? 'ALLOCATED' : i === 9 ? 'INSPECTING' : 'IN_STOCK',
      unitCost: spec.cost,
      updatedBy: 'Rafiqul Islam',
      lastUpdatedAt: isoDateTimeOffset(-12 - i * 4),
      createdAt: isoDateTimeOffset(-160 - i * 8),
      supplierName: sup?.name || 'Square Textiles Ltd',
      poNumber: ord.orderNumber,
      linkedOrderNumber: ord.orderNumber,
      buyerOrderId: ord.id,
      buyerName: ord.buyerName,
      gsm: spec.gsm,
      widthInches: spec.category === 'FABRIC' ? 60 : undefined,
      shrinkagePercent: spec.category === 'FABRIC' ? '-2.1% / -1.6%' : undefined,
      deltaE: spec.category === 'FABRIC' ? 0.55 : undefined,
      fourPointScore: spec.category === 'FABRIC' ? 14 + (i % 8) : undefined,
      barcode: `BC-${spec.sku}`,
      rollWeightKg: spec.category === 'FABRIC' ? 22.5 : undefined,
      inspectorName: 'Rafiqul Islam',
    });
  }

  // 3.2 Inventory Receive Records (GRN >= 12) & Issue Records (SIV >= 10)
  const receiveRecords: ReceiveRecord[] = inventory.slice(0, 12).map((item, i) => ({
    id: `grn-demo-${i + 1}`,
    grnNumber: `GRN-2026-${String(801 + i)}`,
    date: isoDateOffset(-20 + i),
    itemId: item.id,
    sku: item.sku,
    category: item.category || 'FABRIC',
    itemName: item.fabricType,
    supplierName: item.supplierName || suppliers[0]?.name || 'Square Textiles Ltd',
    poNumber: item.poNumber || buyerOrders[i % buyerOrders.length].orderNumber,
    challanNumber: `CH-2026-${String(4410 + i)}`,
    receivedQty: Math.round(item.quantityMeters * 0.6),
    unit: item.unit || 'Meters',
    rollsReceived: item.rollCount,
    batchLot: item.batchLot,
    qcStatus: i === 6 ? 'CONDITIONAL' : 'PASSED',
    qualityGrade: item.qualityGrade,
    warehouseLocation: item.warehouseLocation,
    receivedBy: 'Rafiqul Islam',
    inspectedBy: 'Tania Ahmed',
    notes: 'Verified shade band, roll length, and supplier packing list against PO.',
    buyerOrderId: item.buyerOrderId,
    buyerName: item.buyerName,
    styleNumber: item.styleNumber,
    approvalStatus: 'APPROVED',
    approvedBy: 'Admin User',
    approvedById: 'usr_admin',
    approvedByRole: 'Super Admin',
    approvedAt: isoDateTimeOffset(-18 + i),
  }));

  const issueRecords: IssueRecord[] = inventory.slice(0, 10).map((item, i) => {
    const line = productionLines[i % productionLines.length];
    return {
      id: `siv-demo-${i + 1}`,
      sivNumber: `SIV-2026-${String(501 + i)}`,
      date: isoDateOffset(-12 + i),
      itemId: item.id,
      sku: item.sku,
      category: item.category || 'FABRIC',
      itemName: item.fabricType,
      issuedTo: item.category === 'FABRIC' ? 'CUTTING_FLOOR' : 'SEWING_LINE',
      departmentDetail: line.name,
      poNumber: item.poNumber || buyerOrders[i % buyerOrders.length].orderNumber,
      styleNumber: item.styleNumber,
      requisitionNumber: `REQ-2026-${String(310 + i)}`,
      issuedQty: Math.max(50, Math.round(item.quantityMeters * 0.2)),
      unit: item.unit || 'Meters',
      issuedBy: 'Rafiqul Islam',
      receivedByFloor: line.lineChief,
      purpose: `Bulk production allocation for ${item.poNumber || item.styleNumber}`,
      rollsIssued: Math.max(2, Math.round(item.rollCount * 0.25)),
      buyerName: item.buyerName,
      notes: 'Issued with shade batch tag and relaxed 24h prior to spreading.',
      approvalStatus: 'APPROVED',
      approvedBy: 'Tania Ahmed',
      approvedById: 'usr_qa',
      approvedByRole: 'QC Manager',
      approvedAt: isoDateTimeOffset(-10 + i),
    };
  });

  // 3.3 Incoming QC Lots (4-Point & Trim QC >= 10)
  const incomingQcLots: IncomingQCLot[] = inventory.slice(0, 10).map((item, i) => {
    const isFab = (item.category || 'FABRIC') === 'FABRIC';
    const pts = isFab ? 11 + (i % 14) : undefined;
    const isCond = i === 6;
    const isRej = i === 9;
    return {
      id: `iqc-demo-${i + 1}`,
      lotNumber: `IQC-2026-${String(601 + i)}`,
      inventoryItemId: item.id,
      inventorySku: item.sku,
      materialCategory: item.category || 'FABRIC',
      materialName: item.fabricType,
      materialType: item.fabricType,
      supplierName: item.supplierName || suppliers[i % suppliers.length]?.name || 'Square Textiles Ltd',
      poNumber: item.poNumber,
      styleNumber: item.styleNumber,
      receivedQuantity: item.quantityMeters,
      unit: item.unit || 'Meters',
      inspectedQuantity: Math.max(100, Math.round(item.quantityMeters * 0.15)),
      inspectionMethod: isFab ? 'ASTM D5430 4-Point System (10% Roll Audit)' : 'ISO 2859-1 AQL 1.5 Sampling',
      aqlStandard: 'AQL 1.5',
      pointsPer100SqYd: pts,
      actualGsm: isFab ? (item.gsm || 180) + (i % 3) - 1 : undefined,
      targetGsm: isFab ? item.gsm || 180 : undefined,
      gsmVariancePercent: isFab ? Number((((i % 3) - 1) * 0.6).toFixed(1)) : undefined,
      rollWidthInches: isFab ? 60 : undefined,
      deltaE: isFab ? Number((0.4 + (i % 5) * 0.12).toFixed(2)) : undefined,
      bowingPercent: isFab ? 1.2 : undefined,
      skewingPercent: isFab ? 1.4 : undefined,
      rollsInspected: isFab ? Math.max(3, Math.round(item.rollCount * 0.15)) : undefined,
      washTestRequired: isFab,
      shrinkageLengthPercent: isFab ? -2.2 : undefined,
      shrinkageWidthPercent: isFab ? -1.8 : undefined,
      spiralityPercent: isFab ? 1.5 : undefined,
      washCycleTemp: isFab ? '40°C - 3 Cycles' : undefined,
      washTestResult: isFab ? (isRej ? 'FAILED' : 'PASSED') : undefined,
      shadeBandGroup: isFab ? `Band ${String.fromCharCode(65 + (i % 3))}` : undefined,
      shadeRatingGreyScale: isFab ? 4.5 : undefined,
      shadeRollToRoll: isFab ? 'GOOD' : undefined,
      shadeStatus: isFab ? (isRej ? 'REJECTED' : 'APPROVED') : undefined,
      moistureContentPercent: isFab ? 7.4 : undefined,
      moistureStatus: isFab ? 'NORMAL' : undefined,
      moistureTestMethod: isFab ? 'Aqua-Boy TEM-I Moisture Meter' : undefined,
      defectCount: isRej ? 9 : isCond ? 4 : 1,
      result: isRej ? 'REJECTED' : isCond ? 'CONDITIONAL_ACCEPT' : 'ACCEPTED',
      qualityGradeAssigned: isRej ? 'REJECTED' : isCond ? 'GRADE_B' : 'GRADE_A',
      inspectorName: i % 2 === 0 ? 'Rafiqul Islam' : 'Tania Ahmed',
      inspectionDate: isoDateOffset(-16 + i),
      shadeEvaluation: isRej ? 'OFF_SHADE_REJECTED' : 'MATCH_APPROVED_SWATCH',
      notes: isRej
        ? 'Center-to-selvedge shade delta exceeded 1.0 under D65 lightbox — quarantined for supplier return.'
        : 'Passed 4-point threshold (<28 pts/100 sq yd) and GSM tolerance.',
    };
  });

  // 3.4 Calibration Devices (>= 10)
  const existingCal: CalibrationDevice[] = Array.isArray(existingMd.calibration_devices)
    ? existingMd.calibration_devices
    : [];
  const calSpecs: Array<{
    tag: string;
    name: string;
    brand: string;
    model: string;
    dept: string;
    loc: string;
    basis: string;
    tol: string;
    range: string;
    dueOffset: number;
    status: CalibrationDevice['status'];
  }> = [
    { tag: 'CAL-LAB-002', name: 'Circular GSM Sample Cutter & Balance', brand: 'James Heal', model: 'ProPress + Mettler 0.01g', dept: 'Fabric Lab', loc: 'Unit 01 Textile Lab', basis: 'ISO 3801 / ASTM D3776', tol: '±0.01 g', range: '0–600 GSM', dueOffset: 110, status: 'CALIBRATED' },
    { tag: 'CAL-LAB-003', name: 'Color Assessment Light Box (D65/TL84)', brand: 'VeriVide', model: 'CAC 120-5', dept: 'Quality Assurance', loc: 'Shade Band Room', basis: 'ISO 3664 / AATCC EP9', tol: '±50 Lux (1500 Lux)', range: 'D65 / TL84 / UV / F', dueOffset: 22, status: 'DUE_SOON' },
    { tag: 'CAL-LAB-004', name: 'AATCC Electronic Crockmeter', brand: 'SDL Atlas', model: 'M238BB', dept: 'Fabric Lab', loc: 'Unit 01 Textile Lab', basis: 'ISO 105-X12 / AATCC 8', tol: '±0.2 N Load', range: '9 N Rubbing Force', dueOffset: 145, status: 'CALIBRATED' },
    { tag: 'CAL-QA-005', name: 'Conveyor Needle & Metal Detector', brand: 'Hashima', model: 'HN-870C-120', dept: 'Packing & QA', loc: '3rd Floor Metal Free Zone', basis: 'Buyer 1.0mm Fe Test Card', tol: '1.0 mm Ferrous Sphere', range: '9-Point Conveyor Check', dueOffset: 85, status: 'CALIBRATED' },
    { tag: 'CAL-QA-006', name: 'Snap & Button Pull Force Tester', brand: 'SafQ / Imada', model: 'DST-500N', dept: 'Quality Assurance', loc: 'QA Pull Test Bench', basis: 'ASTM F963 / EN 71-1', tol: '±0.5 N', range: '0–500 N', dueOffset: 14, status: 'DUE_SOON' },
    { tag: 'CAL-LAB-007', name: 'Digital Textile Moisture Meter', brand: 'Aqua-Boy', model: 'TEM-I', dept: 'Fabric Store', loc: 'Incoming QC Bay', basis: 'Manufacturer Ref Std', tol: '±0.2% MC', range: '2%–24% Moisture', dueOffset: 195, status: 'CALIBRATED' },
    { tag: 'CAL-LAB-008', name: 'Martindale Abrasion & Pilling Tester', brand: 'James Heal', model: 'Nu-Martindale 1606', dept: 'Fabric Lab', loc: 'Physical Testing Wing', basis: 'ISO 12945-2 / ISO 12947', tol: '±1 Cycle / ±0.5% Load', range: '9 kPa & 12 kPa', dueOffset: 130, status: 'CALIBRATED' },
    { tag: 'CAL-LAB-009', name: 'Wascator Shrinkage Reference Washer', brand: 'Electrolux', model: 'FOM71 CLS', dept: 'Fabric Lab', loc: 'Wash Test Room', basis: 'ISO 6330 / AATCC 135', tol: '±1.0°C / ±2 RPM', range: '30°C–95°C', dueOffset: -5, status: 'OVERDUE' },
    { tag: 'CAL-QA-010', name: 'Calibrated Steel Measuring Tape Set (10x)', brand: 'Mitutoyo / Tajima', model: 'ISO Class I Fiberglass', dept: 'Quality Assurance', loc: 'Final Inspection Tables', basis: 'OIML Class I', tol: '±0.5 mm / 1500 mm', range: '0–150 cm', dueOffset: 160, status: 'CALIBRATED' },
  ];
  const calibrationDevices: CalibrationDevice[] = [...existingCal];
  const calTemplate = existingCal[0];
  for (let i = 0; i < calSpecs.length && calibrationDevices.length < 10; i++) {
    const c = calSpecs[i];
    if (calibrationDevices.some((x) => x.deviceTag === c.tag)) continue;
    calibrationDevices.push({
      ...(calTemplate || {}),
      id: `cal-demo-${i + 2}`,
      deviceTag: c.tag,
      deviceName: c.name,
      brandName: c.brand,
      model: c.model,
      serialNumber: `SN-2026-${7800 + i}`,
      location: c.loc,
      department: c.dept,
      standardBasis: c.basis,
      accuracyTolerance: c.tol,
      measurementRange: c.range,
      lastCalibrationDate: isoDateOffset(c.dueOffset - 365),
      nextDueDate: isoDateOffset(c.dueOffset),
      calibrationFrequencyMonths: 12,
      status: c.status,
      isThirdPartyCertified: true,
      certificateNumber: `BSTI-CAL-2026-${410 + i}`,
      calibrationAgency: i % 2 === 0 ? 'ITS Intertek Calibration Lab (ISO 17025)' : 'SGS Bangladesh Metrology Lab',
      calibratedBy: 'Engr. Tanvir Rahman (ISO 17025)',
      calibrationResult: c.status === 'OVERDUE' ? 'OUT_OF_TOLERANCE' : 'PASS',
      remarks: 'Verified traceability to NIST / NPL primary reference standard.',
      calibrationHistory: [
        {
          id: `calh-${i + 2}`,
          calibrationDate: isoDateOffset(c.dueOffset - 365),
          expiryDate: isoDateOffset(c.dueOffset),
          certificateNumber: `BSTI-CAL-2026-${410 + i}`,
          agency: 'Intertek ISO 17025 Lab',
          isThirdParty: true,
          calibratedBy: 'Engr. Tanvir Rahman',
          standardUsed: c.basis,
          result: 'PASS',
          toleranceFound: c.tol,
          notes: 'Within permissible error band across full range.',
        },
      ],
    } as CalibrationDevice);
  }

  // 3.5 Lab Testing Records (>= 10, linked to Buyer Orders & Calibration Devices)
  const existingTests: LabTestRecord[] = Array.isArray(existingMd.testing_records)
    ? existingMd.testing_records
    : [];
  const testTypes: Array<{
    type: LabTestRecord['testType'];
    std: string;
    req: string;
    actual: string;
    verdict: LabTestRecord['verdict'];
    apparatus: string;
  }> = [
    { type: 'SHRINKAGE', std: 'ISO 6330 / AATCC 135', req: 'Length/Width ±3.0% Max', actual: 'L: -2.1%, W: -1.6%', verdict: 'PASS', apparatus: 'Electrolux Wascator FOM71 CLS' },
    { type: 'COLOR_FASTNESS', std: 'ISO 105-X12 (Crocking)', req: 'Dry ≥4.0 / Wet ≥3.0', actual: 'Dry 4.5 / Wet 3.5', verdict: 'PASS', apparatus: 'SDL Atlas Electronic Crockmeter' },
    { type: 'GSM_WEIGHT', std: 'ISO 3801 / ASTM D3776', req: '180 GSM ±5%', actual: '182.4 GSM (+1.3%)', verdict: 'PASS', apparatus: 'James Heal Circular GSM Cutter' },
    { type: 'PULL_TEST', std: 'ASTM F963 / EN 71-1', req: '≥ 90 N for 10 sec', actual: '118 N — No Detachment', verdict: 'PASS', apparatus: 'Imada DST-500N Pull Tester' },
    { type: 'PILLING', std: 'ISO 12945-2 Martindale', req: 'Grade ≥ 3.5 @ 2000 revs', actual: 'Grade 4.0', verdict: 'PASS', apparatus: 'James Heal Nu-Martindale 1606' },
    { type: 'SEAM_SLIPPAGE', std: 'ISO 13936-1', req: '≤ 6.0 mm @ 120 N', actual: '7.4 mm @ 120 N (Out of spec)', verdict: 'FAIL', apparatus: 'Titan5 Universal Strength Tester' },
    { type: 'PH_VALUE', std: 'ISO 3071', req: 'pH 4.0 – 7.5 (Skin Safe)', actual: 'pH 6.4', verdict: 'PASS', apparatus: 'Mettler Toledo Digital pH Meter' },
  ];
  const testingRecords: LabTestRecord[] = [...existingTests];
  for (let i = 0; testingRecords.length < 10; i++) {
    const t = testTypes[i % testTypes.length];
    const ord = buyerOrders[(i + 2) % buyerOrders.length];
    const inv = inventory[i % inventory.length];
    const rptNo = `LAB-2026-${String(301 + testingRecords.length)}`;
    testingRecords.push({
      id: `test-demo-${testingRecords.length + 1}`,
      testReportNo: rptNo,
      styleNumber: ord.styleNumber,
      fabricBatch: inv.batchLot,
      orderNumber: ord.orderNumber,
      buyerName: ord.buyerName,
      garmentItem: ord.styleDescription,
      testType: t.type,
      testStandard: t.std,
      requirement: t.req,
      actualResult: t.actual,
      verdict: t.verdict,
      testedBy: 'Farhana Akter (Lab Chemist)',
      testDate: isoDateOffset(-10 + i),
      labName: 'In-House ISO 17025 Accredited Textile Lab',
      apparatusUsed: t.apparatus,
      temperatureCelsius: 20,
      humidityPercentage: 65,
      conditioningHours: 4,
      remarks:
        t.verdict === 'FAIL'
          ? 'Seam slippage exceeded buyer limit on side seam; SPI increased from 10 to 12 with 5-thread safety stitch.'
          : 'Specimen conditioned 4h at 20°C / 65% RH per ISO 139. Full compliance.',
      rootCause: t.verdict === 'FAIL' ? 'Low seam allowance (8mm) combined with coarse stitch density.' : '',
      correctiveAction: t.verdict === 'FAIL' ? 'Revised seam allowance to 12mm and re-tested bulk sample.' : '',
      status: 'ACTIVE',
    });
  }

  // =========================================================================
  // TIER 4: PRODUCTION RECORDS (>= 14), INSPECTIONS (>= 12), MACHINES (>= 12),
  //         PM (>= 10), BREAKDOWNS (>= 10), TRACEABILITY (>= 10)
  // =========================================================================
  const existingProd: ProductionOrder[] = Array.isArray(rawSnap.productionRecords)
    ? rawSnap.productionRecords
    : [];
  const prodTemplate = existingProd[0];
  const productionRecords: ProductionOrder[] = [...existingProd];
  const commonDefectNames = defectsLibrary.slice(0, 8).map((d) => d.name);

  for (let i = 0; productionRecords.length < 14; i++) {
    const ord = activeOrders[i % activeOrders.length] || buyerOrders[i % buyerOrders.length];
    const line = productionLines[i % productionLines.length];
    const isFin = line.sectionId === 'sec-finishing';
    const isCut = line.sectionId === 'sec-cutting';
    const recDate = isoDateOffset(-(i % 6));
    const targetQty = isCut ? 2200 : isFin ? 1600 : 1200;
    const completedQty = Math.round(targetQty * (0.86 + (i % 4) * 0.04));
    const totalDefects = Math.max(8, Math.round(completedQty * (0.018 + (i % 3) * 0.006)));
    const rejectQty = Math.max(1, Math.round(totalDefects * 0.14));
    const dhuRate = Number(((totalDefects / completedQty) * 100).toFixed(2));
    const rftRate = Number(Math.max(88, 100 - dhuRate).toFixed(1));
    const eff = Number(((completedQty / targetQty) * 100).toFixed(1));
    const d1 = commonDefectNames[i % commonDefectNames.length] || 'Broken Stitch';
    const d2 = commonDefectNames[(i + 2) % commonDefectNames.length] || 'Skip Stitch';
    const d3 = commonDefectNames[(i + 4) % commonDefectNames.length] || 'Uncut Thread';
    const c1 = Math.round(totalDefects * 0.45);
    const c2 = Math.round(totalDefects * 0.32);
    const c3 = Math.max(1, totalDefects - c1 - c2);

    const hourlyBase = Math.round(completedQty / 8);
    const hourlyReports = [
      '08:00 - 09:00',
      '09:00 - 10:00',
      '10:00 - 11:00',
      '11:00 - 12:00',
      '13:00 - 14:00',
      '14:00 - 15:00',
      '15:00 - 16:00',
      '16:00 - 17:00',
    ].map((slot, hIdx) => {
      const produced = Math.max(40, hourlyBase + ((hIdx % 3) - 1) * 14);
      const checked = produced + Math.round(produced * 0.03);
      const hDef = Math.max(1, Math.round(totalDefects / 8) + (hIdx % 2));
      const hRej = hIdx % 3 === 0 ? 1 : 0;
      const hDhu = Number(((hDef / Math.max(1, checked)) * 100).toFixed(2));
      const hRft = Number(Math.max(85, ((checked - hDef - hRej) / Math.max(1, checked)) * 100).toFixed(1));
      const d1Cnt = Math.max(1, Math.round(hDef * 0.6));
      const d2Cnt = Math.max(0, hDef - d1Cnt);
      return {
        id: `hr-demo-${i}-${hIdx + 1}`,
        hour: hIdx + 1,
        timeSlot: slot,
        hourSlot: slot,
        targetQty: Math.round(targetQty / 8),
        checkedQty: checked,
        passedQty: Math.max(0, checked - hDef - hRej),
        defectQty: hDef,
        rejectQty: hRej,
        repairedQty: Math.max(0, hDef - hRej),
        defectRate: hDhu,
        dhuRate: hDhu,
        rftRate: hRft,
        actual: produced,
        topDefect: d1,
        defectBreakdown: [
          { defectType: d1, count: d1Cnt },
          ...(d2Cnt > 0 ? [{ defectType: d2, count: d2Cnt }] : []),
        ],
      };
    });

    productionRecords.push({
      ...(prodTemplate || {}),
      id: `prod-demo-${productionRecords.length + 1}`,
      orderNumber: ord.orderNumber,
      recordDate: recDate,
      shift: i % 4 === 3 ? 'Shift B (Evening)' : 'Shift A (Day)',
      buyer: ord.buyerName,
      styleName: ord.styleDescription,
      styleNumber: ord.styleNumber,
      itemInfo: `${ord.styleDescription} (${ord.season})`,
      smvTarget: ord.smv || 16.5,
      hourlyTarget: Math.round(targetQty / 8),
      shiftTarget: targetQty,
      unit: line.unitName,
      floor: line.floor || '2nd Floor - Sewing Hall A',
      section: line.sectionName,
      targetQuantity: targetQty,
      completedQuantity: completedQty,
      totalDefects,
      defectRate: dhuRate,
      dhuRate,
      rftRate,
      efficiencyPercent: eff,
      rejectQuantity: rejectQty,
      sewingLine: line.name,
      lineId: line.id,
      status: completedQty >= targetQty ? 'COMPLETED' : 'RUNNING',
      dueDate: ord.shipDate,
      operatorCount: line.operatorCount || 38,
      supervisorName: line.lineChief,
      qualityInspector: line.qualityController,
      remarks: 'Synced hourly output & inline traffic-light defect tracking.',
      createdAt: isoDateTimeOffset(-6 - i * 12),
      hourlyReports,
      top3Defects: [
        { defectType: d1, count: c1, percentage: Number(((c1 / totalDefects) * 100).toFixed(1)) },
        { defectType: d2, count: c2, percentage: Number(((c2 / totalDefects) * 100).toFixed(1)) },
        { defectType: d3, count: c3, percentage: Number(((c3 / totalDefects) * 100).toFixed(1)) },
      ],
    });
  }

  // 4.2 Inspections (>= 12, linking to real Buyer Orders, real Units/Sections/Lines, real Defects)
  // NOTE: Keep most new inspections INLINE / END_LINE / PRE_FINAL so active Buyer Orders remain selectable for Final Inspection!
  const existingInsp: InspectionRecord[] = Array.isArray(rawSnap.inspections)
    ? rawSnap.inspections
        .filter((insp: InspectionRecord) => !String(insp.id || '').startsWith('insp-demo-'))
        .map((insp: InspectionRecord) => ({
          ...insp,
          sizeBreakdown: resolveInspectionSizeBreakdown(insp, buyerOrders),
        }))
    : [];
  const inspTemplate = existingInsp[0];
  const inspections: InspectionRecord[] = [...existingInsp];
  const inspTypes: Array<{
    type: 'INLINE' | 'PRE_FINAL' | 'FINAL';
    stage: InspectionRecord['stage'];
    status: InspectionRecord['status'];
  }> = [
    { type: 'INLINE', stage: 'SEWING_IN_LINE', status: 'PASSED' },
    { type: 'INLINE', stage: 'END_LINE_QC', status: 'PASSED' },
    { type: 'INLINE', stage: 'SEWING_IN_LINE', status: 'CONDITIONAL_PASS' },
    { type: 'PRE_FINAL', stage: 'FINISHING_PACKING', status: 'PASSED' },
    { type: 'INLINE', stage: 'END_LINE_QC', status: 'PASSED' },
    { type: 'INLINE', stage: 'CUTTING_INSPECTION', status: 'PASSED' },
    { type: 'PRE_FINAL', stage: 'FINISHING_PACKING', status: 'REJECTED' },
    { type: 'INLINE', stage: 'END_LINE_QC', status: 'PASSED' },
    { type: 'INLINE', stage: 'SEWING_IN_LINE', status: 'PASSED' },
    { type: 'FINAL', stage: 'FINISHING_PACKING', status: 'PASSED' },
  ];

  for (let i = 0; inspections.length < 12; i++) {
    const cfg = inspTypes[i % inspTypes.length];
    // For FINAL PASSED, bind to an already-FINAL_AUDIT_PASS/SHIPPED order so we don't accidentally lock open POs
    const passedPool = buyerOrders.filter(
      (o) => o.status === 'FINAL_AUDIT_PASS' || o.status === 'SHIPPED'
    );
    const ord =
      cfg.type === 'FINAL' && passedPool.length > 0
        ? passedPool[i % passedPool.length]
        : activeOrders[i % activeOrders.length] || buyerOrders[i % buyerOrders.length];
    const line = productionLines[i % productionLines.length];
    const def = defectsLibrary[i % Math.max(1, defectsLibrary.length)];
    const seq = inspections.length + 1;
    const isFail = cfg.status === 'REJECTED';
    const isHold = cfg.status === 'CONDITIONAL_PASS';
    const major = isFail ? 8 : isHold ? 4 : i % 3;
    const minor = isFail ? 9 : 3 + (i % 4);
    const lotQty = cfg.type === 'FINAL' ? ord.orderQuantity : Math.round(ord.orderQuantity * 0.5);
    const sampleSize =
      cfg.type === 'FINAL'
        ? lotQty > 10000
          ? 315
          : 200
        : cfg.type === 'PRE_FINAL'
        ? 200
        : 80;

    const draftInsp: InspectionRecord = {
      ...(inspTemplate || {}),
      id: `insp-demo-${seq}`,
      inspectionCode: `INSP-2026-${String(400 + seq)}`,
      inspectionType: cfg.type,
      orderNumber: ord.orderNumber,
      poNumbers: [ord.orderNumber],
      isCombinedInspection: false,
      buyerOrderId: ord.id,
      styleNumber: ord.styleNumber,
      styleDescription: ord.styleDescription,
      lotNumber: `LOT-${ord.orderNumber.slice(-3)}-${seq}`,
      stage: cfg.stage,
      sampleSize,
      orderQuantity: ord.orderQuantity,
      lotQuantity: lotQty,
      sizeBreakdown: [],
      aqlCodeLetter: sampleSize >= 315 ? 'M' : sampleSize >= 200 ? 'L' : 'J',
      maxAllowedMajor: sampleSize >= 315 ? 14 : sampleSize >= 200 ? 10 : 5,
      majorRejectionPoint: sampleSize >= 315 ? 15 : sampleSize >= 200 ? 11 : 6,
      maxAllowedMinor: sampleSize >= 315 ? 21 : sampleSize >= 200 ? 14 : 7,
      minorRejectionPoint: sampleSize >= 315 ? 22 : sampleSize >= 200 ? 15 : 8,
      maxAllowedCritical: 0,
      cartonCount: Math.max(10, Math.round(lotQty / 48)),
      packedPercent: cfg.type === 'FINAL' ? 100 : 85,
      aqlLevel: '2.5 / 4.0',
      passCount: sampleSize - major - minor,
      defectCount: major + minor,
      majorDefects: major,
      minorDefects: minor,
      criticalDefects: 0,
      status: cfg.status,
      inspectorId: i % 2 === 0 ? 'usr_inspector' : 'usr_qa',
      inspectorName: i % 2 === 0 ? 'Rafiqul Islam' : 'Tania Ahmed',
      buyer: ord.buyerName,
      factoryUnit: line.unitName,
      unit: line.unitName,
      section: line.sectionName,
      sewingLine: line.name,
      lineId: line.id,
      shift: 'Shift A (Day)',
      remarks: isFail
        ? `Exceeded major defect tolerance on ${def?.name || 'Seam Open'}; lot held for 100% re-screening.`
        : 'Sampled per ISO 2859-1 Level II normal inspection; measurements & workmanship within spec.',
      correctiveAction: isFail ? 'Line supervisor re-trained operators and adjusted tension.' : '',
      inspectionDate: isoDateOffset(-10 + i),
      createdAt: isoDateTimeOffset(-10 * 24 + i * 20),
      defects: def
        ? [
            {
              id: `df-${seq}-1`,
              defectType: `${def.defectCode} — ${def.name}`,
              severity: isFail ? 'MAJOR' : 'MINOR',
              count: Math.max(1, major || minor),
              location: def.location || 'Front Panel',
            },
          ]
        : [],
    };
    inspections.push({
      ...draftInsp,
      sizeBreakdown: resolveInspectionSizeBreakdown(draftInsp, buyerOrders),
    });
  }

  // 4.3 Machine Master (>= 12, linked to real Production Units/Floors/Sections/Lines)
  const machineCatalog: Array<{
    code: string;
    name: string;
    type: string;
    brand: string;
    model: string;
    price: number;
    cond: MachineMasterRecord['currentCondition'];
  }> = [
    { code: 'MC-SEW-0101', name: 'Single Needle Lockstitch Direct Drive #01', type: 'Single Needle Lockstitch', brand: 'Juki', model: 'DDL-9000C-FMS', price: 1450, cond: 'OPERATIONAL' },
    { code: 'MC-SEW-0102', name: '4-Thread Overlock Direct Drive #02', type: 'Overlock 4-Thread', brand: 'Pegasus', model: 'MX5214-M03', price: 1680, cond: 'OPERATIONAL' },
    { code: 'MC-SEW-0103', name: '5-Thread Safety Stitch Overlock #03', type: 'Overlock 5-Thread', brand: 'Juki', model: 'MO-6816S', price: 1720, cond: 'UNDER_MAINTENANCE' },
    { code: 'MC-SEW-0104', name: 'Cylinder Bed Flatlock Coverstitch #04', type: 'Flatlock Interlock', brand: 'Kansai Special', model: 'WX-8803D', price: 2150, cond: 'OPERATIONAL' },
    { code: 'MC-SEW-0105', name: 'Computerized Bartack Machine #05', type: 'Bartack Machine', brand: 'Brother', model: 'KE-430HS', price: 3400, cond: 'OPERATIONAL' },
    { code: 'MC-SEW-0106', name: 'High-Speed Buttonhole Electronic #06', type: 'Buttonhole Machine', brand: 'Brother', model: 'HE-800C', price: 4200, cond: 'BREAKDOWN' },
    { code: 'MC-SEW-0107', name: 'Feed-Off-Arm Chainstitch Heavy Denim #07', type: 'Feed-Off-Arm', brand: 'Juki', model: 'MS-1261A', price: 2950, cond: 'OPERATIONAL' },
    { code: 'MC-SEW-0108', name: 'Auto Pocket Welting Machine #08', type: 'Pocket Welter', brand: 'Juki', model: 'APW-896N', price: 11800, cond: 'OPERATIONAL' },
    { code: 'MC-CUT-0201', name: 'Automatic CNC Fabric Cutter #09', type: 'CNC Auto Cutter', brand: 'Gerber', model: 'Paragon HX', price: 48500, cond: 'OPERATIONAL' },
    { code: 'MC-CUT-0202', name: 'Straight Knife Cutting Machine 10" #10', type: 'Straight Knife Cutter', brand: 'Eastman', model: 'Blue Streak II 629X', price: 1350, cond: 'OPERATIONAL' },
    { code: 'MC-FIN-0301', name: 'Conveyor Needle & Metal Detector #11', type: 'Needle Detector', brand: 'Hashima', model: 'HN-870C-120', price: 6900, cond: 'OPERATIONAL' },
    { code: 'MC-FIN-0302', name: 'Continuous Fusing Press Machine #12', type: 'Fusing Press', brand: 'Hashima', model: 'HP-900LS', price: 7400, cond: 'STANDBY' },
  ];

  const machineMaster: MachineMasterRecord[] = machineCatalog.map((mc, i) => {
    const line = productionLines[i % productionLines.length];
    return {
      id: `mc-demo-${i + 1}`,
      machineId: mc.code,
      machineName: mc.name,
      machineType: mc.type,
      brand: mc.brand,
      model: mc.model,
      serialNumber: `SN-${mc.brand.slice(0, 3).toUpperCase()}-2025-${8100 + i}`,
      quantity: 1,
      unit: line.unitName,
      floor: line.floor || '2nd Floor - Sewing Hall A',
      section: line.sectionName,
      line: line.name,
      purchaseDate: isoDateOffset(-520 + i * 25),
      supplier: `${mc.brand} Machinery Asia Pte Ltd`,
      warrantyExpiryDate: isoDateOffset(210 + i * 20),
      warrantyStatus: i % 4 === 0 ? 'EXTENDED' : 'UNDER_WARRANTY',
      currentCondition: mc.cond,
      purchasePriceUSD: mc.price,
      powerRating: '220V 550W Direct Drive Servo',
      airPressureRequired: i % 3 === 0 ? '0.5 MPa' : 'N/A',
      oilType: 'ISO VG 10 White Sewing Machine Oil',
      assignedOperator: line.lineChief,
      notes: `Assigned to ${line.name} under preventive maintenance cycle.`,
      status: 'ACTIVE',
      createdAt: '2026-01-05T08:00:00.000Z',
      updatedAt: isoDateTimeOffset(-12),
      createdBy: 'Admin User',
    };
  });

  // 4.4 Preventive Maintenance (>= 10, linked to Machine Master)
  const pmStatuses: PreventiveMaintenanceRecord['status'][] = [
    'COMPLETED', 'COMPLETED', 'COMPLETED', 'SCHEDULED', 'DUE', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE', 'SCHEDULED', 'COMPLETED',
  ];
  const preventiveMaintenance: PreventiveMaintenanceRecord[] = machineMaster.slice(0, 10).map((mc, i) => {
    const st = pmStatuses[i % pmStatuses.length];
    const done = st === 'COMPLETED';
    return {
      id: `pm-demo-${i + 1}`,
      pmCode: `PM-2026-${String(101 + i)}`,
      machineId: mc.machineId,
      machineName: mc.machineName,
      machineType: mc.machineType,
      location: { unit: mc.unit, floor: mc.floor, section: mc.section, line: mc.line },
      frequency: i % 3 === 0 ? 'MONTHLY' : i % 3 === 1 ? 'WEEKLY' : 'QUARTERLY',
      usageRunHoursThreshold: 250,
      currentRunHours: 210 + i * 8,
      dueDate: isoDateOffset(done ? -5 - i : st === 'OVERDUE' ? -3 : 4 + i),
      completionDate: done ? isoDateOffset(-5 - i) : undefined,
      assignedTechnician: i % 2 === 0 ? 'Md. Mizanur Rahman (Sr. Mechanic)' : 'Md. Rubel Mia (Electrical Tech)',
      status: st,
      checkingPoints: STANDARD_11_CHECKING_POINTS.map((cp, cpIdx) => ({
        ...cp,
        status: done ? (cpIdx === 4 && i === 2 ? 'ADJUSTED' : 'PASS') : 'NOT_CHECKED',
        remarks: done ? 'Checked & cleaned per OEM spec' : '',
      })),
      overallResult: done ? (i === 2 ? 'PASS_WITH_REMARKS' : 'PASS') : 'PENDING',
      verifiedBy: done ? 'Engr. Mahmudul Hasan' : undefined,
      verificationDate: done ? isoDateOffset(-5 - i) : undefined,
      nextScheduledDate: isoDateOffset(25 + i * 3),
      notes: `Scheduled lubrication, hook timing, tension disc & needle bar alignment for ${mc.machineId}.`,
      createdAt: isoDateTimeOffset(-140 + i * 8),
      updatedAt: isoDateTimeOffset(-6),
      createdBy: 'Admin User',
    };
  });

  // 4.5 Breakdown & Repairs (>= 10, linked to Machine Master)
  const faultSamples: Array<{
    cat: BreakdownRepairRecord['faultCategory'];
    desc: string;
    rc: string;
    fix: string;
    part: string;
    cost: number;
    prio: BreakdownRepairRecord['priority'];
    st: BreakdownRepairRecord['repairStatus'];
  }> = [
    { cat: 'MECHANICAL', desc: 'Rotary hook timing slipped causing frequent skip stitches', rc: 'Loose hook set screw after heavy seam impact', fix: 'Re-timed rotary hook clearance to 0.05mm and replaced set screw', part: 'Juki Rotary Hook Assembly', cost: 42, prio: 'HIGH', st: 'VERIFIED_CLOSED' },
    { cat: 'ELECTRICAL', desc: 'Servo motor controller throwing E-07 overload fault', rc: 'Lint buildup in encoder sensor housing', fix: 'Cleaned encoder sensor and reset servo control board', part: 'Optical Encoder Sensor', cost: 28, prio: 'CRITICAL_LINE_STOP', st: 'VERIFIED_CLOSED' },
    { cat: 'PNEUMATIC', desc: 'Auto thread trimmer solenoid valve air leak', rc: 'Worn polyurethane O-ring seal', fix: 'Replaced solenoid O-ring and verified 0.5 MPa line pressure', part: 'SMC Solenoid Seal Kit', cost: 14, prio: 'MEDIUM', st: 'REPAIRED' },
    { cat: 'MECHANICAL', desc: 'Upper looper chipped tip on 4-thread overlock', rc: 'Operator hit hidden pin during collar join', fix: 'Installed new Pegasus upper looper and re-gapped needle guard', part: 'Pegasus Upper Looper', cost: 24, prio: 'HIGH', st: 'VERIFIED_CLOSED' },
    { cat: 'OTHER', desc: 'Oil stain leaking onto garment needle plate', rc: 'Cracked oil return wick tube', fix: 'Replaced oil wick & gasket, ran 20-min dry test cloth check', part: 'Oil Wick & Pan Gasket', cost: 11, prio: 'CRITICAL_LINE_STOP', st: 'VERIFIED_CLOSED' },
    { cat: 'ELECTRONIC_SENSOR', desc: 'Buttonhole knife stop sensor intermittent trigger', rc: 'Damaged harness connector near presser arm', fix: 'Re-crimped sensor harness and calibrated knife drop', part: 'Micro Switch Sensor', cost: 19, prio: 'HIGH', st: 'IN_REPAIR' },
    { cat: 'MECHANICAL', desc: 'Feed dog uneven height causing seam puckering', rc: 'Worn feed lifting eccentric cam', fix: 'Replaced eccentric cam and leveled feed dog teeth to 0.8mm', part: 'Feed Lifting Cam', cost: 32, prio: 'MEDIUM', st: 'VERIFIED_CLOSED' },
    { cat: 'MECHANICAL', desc: 'V-belt fraying and squealing under high speed', rc: 'Normal fatigue after 3,500 operating hours', fix: 'Installed new reinforced cogged drive belt', part: 'Drive V-Belt M-34', cost: 9, prio: 'LOW', st: 'VERIFIED_CLOSED' },
    { cat: 'FABRIC_JAM', desc: 'Needle bar bushing play causing repeated needle breakage', rc: 'Bushing wear on heavy denim seams', fix: 'Pressed in new upper & lower needle bar bushings', part: 'Needle Bar Bushing Set', cost: 22, prio: 'HIGH', st: 'WAITING_SPARE_PARTS' },
    { cat: 'PNEUMATIC', desc: 'Fusing press belt tracking drifting right', rc: 'Alignment air cylinder pressure drop', fix: 'Cleaned regulator filter and re-centered PTFE belt', part: 'Air Regulator Cartridge', cost: 16, prio: 'MEDIUM', st: 'REPAIRED' },
  ];
  const breakdownRepairs: BreakdownRepairRecord[] = faultSamples.map((f, i) => {
    const mc = machineMaster[i % machineMaster.length];
    const startIso = isoDateTimeOffset(-120 + i * 10);
    const downMin = 35 + i * 12;
    const endIso =
      f.st === 'IN_REPAIR' || f.st === 'WAITING_SPARE_PARTS'
        ? undefined
        : new Date(new Date(startIso).getTime() + downMin * 60000).toISOString();
    return {
      id: `bd-demo-${i + 1}`,
      breakdownTicket: `BD-2026-${String(201 + i)}`,
      machineId: mc.machineId,
      machineName: mc.machineName,
      machineType: mc.machineType,
      location: { unit: mc.unit, floor: mc.floor, section: mc.section, line: mc.line },
      faultCategory: f.cat,
      faultDescription: f.desc,
      priority: f.prio,
      reportedBy: mc.assignedOperator || 'Line Supervisor',
      reportedTime: startIso,
      downtimeStart: startIso,
      downtimeEnd: endIso,
      downtimeMinutes: endIso ? downMin : undefined,
      assignedMechanic: i % 2 === 0 ? 'Md. Mizanur Rahman' : 'Md. Rubel Mia',
      mechanicPhone: '+880 1715-442210',
      rootCause: f.rc,
      repairAction: f.fix,
      sparePartsUsed: [
        {
          id: `sp-demo-${i + 1}`,
          partName: f.part,
          partNumber: `SP-${401 + i}`,
          quantity: 1,
          unitCostUSD: f.cost,
          totalCostUSD: f.cost,
        },
      ],
      laborCostUSD: 12,
      sparePartsCostUSD: f.cost,
      totalCostUSD: f.cost + 12,
      repairStatus: f.st,
      verifiedBy: f.st === 'VERIFIED_CLOSED' ? 'Tania Ahmed' : undefined,
      verificationNotes: 'Verified stitch quality on 10 trial pieces before resuming line.',
      verificationTimestamp: endIso,
      createdAt: startIso,
      updatedAt: endIso || startIso,
      createdBy: 'Admin User',
    };
  });

  // 4.6 End-to-End Traceability Chains (>= 10, linking Buyer Orders -> Inventory -> Lines -> Inspections)
  const traceabilityRecords: TraceabilityChain[] = buyerOrders.slice(0, 10).map((ord, i) => {
    const inv = inventory[i % inventory.length];
    const line = productionLines[i % productionLines.length];
    const insp = inspections[i % inspections.length];
    const grn = receiveRecords[i % receiveRecords.length];
    const recQty = ord.orderQuantity;
    const rejQty = Math.round(ord.orderQuantity * 0.008);
    return {
      id: `trc-demo-${i + 1}`,
      cartonBarcode: `CTN-${ord.orderNumber.replace(/[^A-Z0-9]/g, '')}-${String(101 + i)}`,
      garmentSerial: `GRM-${ord.styleNumber.replace(/[^A-Z0-9]/g, '')}-${String(1001 + i)}`,
      styleNumber: ord.styleNumber,
      buyer: ord.buyerName,
      sewingLine: line.name,
      cuttingTableLot: `CUT-LOT-${2026}-${10 + i}`,
      fabricRollBarcode: inv.barcode || `BC-${inv.sku}`,
      dyeingBatch: inv.batchLot,
      yarnLot: `YRN-BCI-${700 + i}`,
      cottonOrigin: i % 2 === 0 ? 'BCI Certified Cotton — India / USA' : 'GOTS Organic Cotton — Turkey',
      passedFinalDate: insp.inspectionDate || isoDateOffset(-2),
      poNumber: ord.orderNumber,
      orderNumber: ord.orderNumber,
      articleName: ord.styleDescription,
      styleDescription: ord.styleDescription,
      orderQuantity: ord.orderQuantity,
      season: ord.season,
      colorWay: inv.color,
      status: i === 8 ? 'FLAGGED' : i === 9 ? 'IN_PROGRESS' : 'VERIFIED',
      traceabilityScore: i === 8 ? 84 : 98,
      certificateStandard: i % 2 === 0 ? 'OEKO-TEX Standard 100' : 'GOTS v7.0 Transaction TC',
      certificateNumber: `TC-2026-${8801 + i}`,
      spinningMill: 'Square Yarns & Spinning Ltd',
      fabricMill: inv.supplierName || 'Square Textiles Ltd',
      ginningLocation: 'Gujarat / Izmir Certified Gin',
      inspectorName: insp.inspectorName || 'Rafiqul Islam',
      metalDetectionStatus: 'PASSED',
      needlePolicyVerified: true,
      receivedQty: recQty,
      issuedQty: recQty,
      cutQty: Math.round(recQty * 1.02),
      passedQty: recQty - rejQty,
      rejectQty: rejQty,
      excessQty: Math.round(recQty * 0.01),
      wasteQty: Math.round(recQty * 0.005),
      varianceQty: 0,
      reconciliationStatus: i === 8 ? 'VARIANCE_FLAGGED' : '100%_RECONCILED',
      invoiceNumber: `INV-2026-${5501 + i}`,
      invoiceDate: grn.date,
      challanNumber: grn.challanNumber,
      challanDate: grn.date,
      gatePassNumber: `GP-2026-${3201 + i}`,
      brandProtectionStatus: 'SECURED',
      notes: `Full fiber-to-carton custody linked to ${grn.grnNumber} and ${insp.inspectionCode}.`,
      updatedAt: isoDateTimeOffset(-8),
    };
  });

  // =========================================================================
  // TIER 5: AUDITS, COMPLAINTS, CAPA, RCA, RISK, KPI, GOALS, CERTIFICATES,
  //         DOCS, SOP, MANUAL, PROCEDURES, FLOWS, ORG, JD, TRAINING, MOM,
  //         EVENTS, NOTICES, TEXPEDIA, AUDIT LOGS
  // =========================================================================

  // 5.1 Audit Types (>= 10) & Managed Audit Questions (>= 12) & Quality Audits (>= 12)
  const auditTypes: AuditTypeDefinition[] = [
    { id: 'at-iso', code: 'AUD-ISO', name: 'ISO 9001:2026 Internal QMS Audit', category: 'INTERNAL', standard: 'ISO 9001:2026', description: 'Clause-by-clause internal quality management system compliance audit', defaultAuditorOrg: 'Internal QMS Audit Team', defaultDepartment: 'Quality Assurance', totalAvailableMarks: 100, passMarksThreshold: 80, criticalNcFailsAudit: true },
    { id: 'at-buyer', code: 'AUD-BUY', name: 'Buyer Technical QMS Audit', category: 'EXTERNAL', standard: 'Inditex / H&M / PVH Technical', description: 'Buyer production floor, needle control, metal detection & AQL readiness audit', defaultAuditorOrg: 'Buyer QA Delegation', defaultDepartment: 'Production & QA', totalAvailableMarks: 100, passMarksThreshold: 85, criticalNcFailsAudit: true },
    { id: 'at-sup', code: 'AUD-SUP', name: 'Sub-Supplier Mill Qualification Audit', category: 'SUB_SUPPLIER', standard: 'ISO 9001:2026 & ASTM D5430', description: 'On-site fabric mill, dyeing house & trims supplier technical evaluation', defaultAuditorOrg: 'Supplier QA Engineering', defaultDepartment: 'Procurement & Sourcing', totalAvailableMarks: 100, passMarksThreshold: 80, criticalNcFailsAudit: true },
    { id: 'at-soc', code: 'AUD-SOC', name: 'Social Compliance (WRAP / BSCI)', category: 'EXTERNAL', standard: 'amfori BSCI / WRAP', description: 'Working hours, wages, EHS & worker welfare audit', defaultAuditorOrg: 'SGS / Intertek Social', defaultDepartment: 'HR & Compliance', totalAvailableMarks: 100, passMarksThreshold: 85, criticalNcFailsAudit: true },
    { id: 'at-ctpat', code: 'AUD-SEC', name: 'C-TPAT Supply Chain Security Audit', category: 'EXTERNAL', standard: 'C-TPAT / GSV', description: 'Container seal verification, CCTV, loading bay & access control audit', defaultAuditorOrg: 'Bureau Veritas', defaultDepartment: 'Logistics & Security', totalAvailableMarks: 100, passMarksThreshold: 85, criticalNcFailsAudit: true },
    { id: 'at-higg', code: 'AUD-ENV', name: 'Higg FEM Environmental & Chemical Audit', category: 'EXTERNAL', standard: 'Higg FEM 4.0 / ZDHC', description: 'ETP effluent, energy, GHG & MRSL chemical inventory verification', defaultAuditorOrg: 'Cascale Verified Body', defaultDepartment: 'Sustainability & ETP', totalAvailableMarks: 100, passMarksThreshold: 75, criticalNcFailsAudit: false },
    { id: 'at-5s', code: 'AUD-5S', name: 'Monthly 5S Floor Housekeeping Audit', category: 'INTERNAL', standard: 'Lean 5S Factory Std', description: 'Sort, Set in order, Shine, Standardize, Sustain across all floors', defaultAuditorOrg: 'IE & Lean Team', defaultDepartment: 'Sewing & Cutting', totalAvailableMarks: 100, passMarksThreshold: 80, criticalNcFailsAudit: false },
    { id: 'at-safety', code: 'AUD-EHS', name: 'Fire, Electrical & Structural Safety Audit', category: 'INTERNAL', standard: 'RSC / BNBC Fire Code', description: 'Hydrants, fire doors, aisle clearance & electrical thermography audit', defaultAuditorOrg: 'EHS Safety Committee', defaultDepartment: 'Maintenance & EHS', totalAvailableMarks: 100, passMarksThreshold: 90, criticalNcFailsAudit: true },
    { id: 'at-lab', code: 'AUD-LAB', name: 'In-House Textile Lab ISO 17025 Audit', category: 'INTERNAL', standard: 'ISO/IEC 17025', description: 'Apparatus calibration, conditioning room & repeatability verification', defaultAuditorOrg: 'QA Lab Lead', defaultDepartment: 'Fabric Lab', totalAvailableMarks: 100, passMarksThreshold: 85, criticalNcFailsAudit: true },
    { id: 'at-needle', code: 'AUD-NDL', name: 'Broken Needle & Metal-Free Zone Audit', category: 'INTERNAL', standard: 'Zero Metal Contamination Std', description: 'Broken needle register, 9-point metal detector logs & sharp tools control', defaultAuditorOrg: 'QA Compliance Team', defaultDepartment: 'Finishing & Packing', totalAvailableMarks: 100, passMarksThreshold: 95, criticalNcFailsAudit: true },
  ];

  const auditQuestions: ManagedAuditQuestion[] = [
    { id: 'aq-01', auditTypeId: 'at-iso', clause: 'Clause 4.1', clauseNumber: '4.1', subClauseTitle: 'Context of Organization', question: 'Are internal/external quality issues and buyer requirements documented and reviewed annually?', maxMarks: 10, severityOnFailure: 'MINOR', status: 'UNANSWERED', sortOrder: 1 },
    { id: 'aq-02', auditTypeId: 'at-iso', clause: 'Clause 7.1.5', clauseNumber: '7.1.5', subClauseTitle: 'Monitoring & Measuring Resources', question: 'Are all inspection measuring devices & lab testers within valid ISO 17025 calibration dates?', maxMarks: 10, severityOnFailure: 'MAJOR', status: 'UNANSWERED', sortOrder: 2 },
    { id: 'aq-03', auditTypeId: 'at-iso', clause: 'Clause 8.5.1', clauseNumber: '8.5.1', subClauseTitle: 'Control of Production', question: 'Are approved PP samples, trim cards, and shade bands displayed at every active sewing line?', maxMarks: 10, severityOnFailure: 'MAJOR', status: 'UNANSWERED', sortOrder: 3 },
    { id: 'aq-04', auditTypeId: 'at-iso', clause: 'Clause 10.2', clauseNumber: '10.2', subClauseTitle: 'Nonconformity & Corrective Action', question: 'Are non-conformances analyzed via 5-Why/Fishbone RCA with verified effectiveness?', maxMarks: 10, severityOnFailure: 'MAJOR', status: 'UNANSWERED', sortOrder: 4 },
    { id: 'aq-05', auditTypeId: 'at-buyer', clause: 'Needle Policy', clauseNumber: 'NP-01', subClauseTitle: 'Broken Needle Control', question: 'Are 100% of broken needle fragments taped to the broken needle log with supervisor sign-off?', maxMarks: 15, severityOnFailure: 'CRITICAL', status: 'UNANSWERED', sortOrder: 5 },
    { id: 'aq-06', auditTypeId: 'at-buyer', clause: 'Metal Detection', clauseNumber: 'MD-02', subClauseTitle: '9-Point Conveyor Calibration', question: 'Is the Hashima metal detector tested every 2 hours with 1.0mm Fe 9-point calibration card?', maxMarks: 15, severityOnFailure: 'CRITICAL', status: 'UNANSWERED', sortOrder: 6 },
    { id: 'aq-07', auditTypeId: 'at-buyer', clause: 'Humidity Control', clauseNumber: 'HC-03', subClauseTitle: 'Finished Goods Carton Store', question: 'Are finished goods cartons stored on pallets away from walls with calibrated hygrometer <65% RH?', maxMarks: 10, severityOnFailure: 'MAJOR', status: 'UNANSWERED', sortOrder: 7 },
    { id: 'aq-08', auditTypeId: 'at-sup', clause: 'Mill QC', clauseNumber: 'MQ-01', subClauseTitle: 'ASTM D5430 4-Point Inspection', question: 'Does the fabric mill inspect 100% of export rolls using ASTM D5430 4-Point system before dispatch?', maxMarks: 15, severityOnFailure: 'MAJOR', status: 'UNANSWERED', sortOrder: 8 },
    { id: 'aq-09', auditTypeId: 'at-sup', clause: 'Shade Control', clauseNumber: 'SC-02', subClauseTitle: 'Spectrophotometer Delta-E', question: 'Are spectrophotometer CMC Delta-E readings (<0.8) attached to every dye lot batch?', maxMarks: 15, severityOnFailure: 'MAJOR', status: 'UNANSWERED', sortOrder: 9 },
    { id: 'aq-10', auditTypeId: 'at-5s', clause: 'Sort & Shine', clauseNumber: '5S-01', subClauseTitle: 'Sewing Floor Housekeeping', question: 'Are aisles clearly marked, machine oil pans clean, and rework bins segregated in red boxes?', maxMarks: 10, severityOnFailure: 'MINOR', status: 'UNANSWERED', sortOrder: 10 },
    { id: 'aq-11', auditTypeId: 'at-safety', clause: 'Fire Egress', clauseNumber: 'EHS-01', subClauseTitle: 'Emergency Exit Accessibility', question: 'Are all emergency exits unlocked, illuminated, and unobstructed during active shift hours?', maxMarks: 20, severityOnFailure: 'CRITICAL', status: 'UNANSWERED', sortOrder: 11 },
    { id: 'aq-12', auditTypeId: 'at-needle', clause: 'Sharp Tools', clauseNumber: 'NDL-01', subClauseTitle: 'Tethered Tools Register', question: 'Are scissors & thread clippers tethered to workstations and logged during shift handover?', maxMarks: 15, severityOnFailure: 'MAJOR', status: 'UNANSWERED', sortOrder: 12 },
  ];

  // Quality Audits (>= 12 — feeds Dashboard Audit Pass Rate & Audit Summary Donut!)
  const auditConfigs: Array<{
    type: string;
    cat: 'INTERNAL' | 'EXTERNAL' | 'SUB_SUPPLIER';
    std: string;
    dept: string;
    org: string;
    score: number;
    major: number;
    minor: number;
    verdict: QualityAudit['verdict'];
    approval: QualityAudit['approvalStatus'];
    dayOffset: number;
    supIdx?: number;
  }> = [
    { type: 'INTERNAL_QMS', cat: 'INTERNAL', std: 'ISO 9001:2026', dept: 'Sewing & QA (Unit 01)', org: 'Internal QMS Lead Auditors', score: 94, major: 0, minor: 2, verdict: 'PASSED_GRADE_A', approval: 'APPROVED', dayOffset: -28 },
    { type: 'BUYER_TECHNICAL', cat: 'EXTERNAL', std: 'Inditex / Zara Technical QMS', dept: 'Unit 01 — Main Complex', org: 'Inditex QA Delegation', score: 92, major: 0, minor: 3, verdict: 'PASSED_GRADE_A', approval: 'APPROVED', dayOffset: -24 },
    { type: 'SUB_SUPPLIER', cat: 'SUB_SUPPLIER', std: 'ASTM D5430 & ISO 9001:2026', dept: 'Fabric Sourcing', org: 'Supplier QA Team', score: 89, major: 0, minor: 2, verdict: 'PASSED_WITH_OBSERVATIONS', approval: 'APPROVED', dayOffset: -21, supIdx: 0 },
    { type: 'SOCIAL_COMPLIANCE', cat: 'EXTERNAL', std: 'amfori BSCI Grade A', dept: 'HR & Compliance', org: 'SGS Bangladesh', score: 96, major: 0, minor: 1, verdict: 'PASSED_GRADE_A', approval: 'APPROVED', dayOffset: -19 },
    { type: 'SAFETY', cat: 'INTERNAL', std: 'RSC Fire & Electrical Code', dept: 'Unit 02 — Export Wing', org: 'EHS Safety Committee', score: 91, major: 0, minor: 2, verdict: 'PASSED_GRADE_A', approval: 'APPROVED', dayOffset: -16 },
    { type: 'SUB_SUPPLIER', cat: 'SUB_SUPPLIER', std: 'Trim & Zipper Pull Std', dept: 'Trims Procurement', org: 'Supplier QA Team', score: 74, major: 2, minor: 3, verdict: 'ACTION_PLAN_REQUIRED', approval: 'CONDITIONAL', dayOffset: -14, supIdx: 2 },
    { type: '5S', cat: 'INTERNAL', std: 'Lean 5S Factory Standard', dept: 'Cutting & Store', org: 'IE & Lean Dept', score: 88, major: 0, minor: 3, verdict: 'PASSED_WITH_OBSERVATIONS', approval: 'APPROVED', dayOffset: -11 },
    { type: 'SECURITY_CTPAT', cat: 'EXTERNAL', std: 'C-TPAT / GSV Security', dept: 'Export Dispatch Bay', org: 'Bureau Veritas', score: 95, major: 0, minor: 1, verdict: 'PASSED_GRADE_A', approval: 'APPROVED', dayOffset: -9 },
    { type: 'INTERNAL_QMS', cat: 'INTERNAL', std: 'ISO/IEC 17025 Lab Readiness', dept: 'In-House Fabric Lab', org: 'Internal QMS Audit Team', score: 78, major: 1, minor: 2, verdict: 'ACTION_PLAN_REQUIRED', approval: 'CONDITIONAL', dayOffset: -7 },
    { type: 'SUSTAINABILITY', cat: 'EXTERNAL', std: 'Higg FEM 4.0 / ZDHC', dept: 'Washing & ETP Plant', org: 'Intertek Sustainability', score: 90, major: 0, minor: 2, verdict: 'PASSED_GRADE_A', approval: 'APPROVED', dayOffset: -5 },
    { type: 'BUYER_TECHNICAL', cat: 'EXTERNAL', std: 'M&S Technical Compliance', dept: 'Unit 01 — Finishing', org: 'M&S Regional QA', score: 93, major: 0, minor: 2, verdict: 'PASSED_GRADE_A', approval: 'APPROVED', dayOffset: -3 },
    { type: 'INTERNAL_QMS', cat: 'INTERNAL', std: 'ISO 9001:2026 Clause 8.5', dept: 'Unit 02 — Packing', org: 'Internal QMS Team', score: 86, major: 0, minor: 1, verdict: 'PASSED_WITH_OBSERVATIONS', approval: 'PENDING', dayOffset: -1 },
  ];
  const auditRecords: QualityAudit[] = auditConfigs.map((a, i) => {
    const sup = a.supIdx !== undefined ? suppliers[a.supIdx % Math.max(1, suppliers.length)] : undefined;
    return {
      id: `aud-demo-${i + 1}`,
      auditCode: `AUD-2026-${String(101 + i)}`,
      auditType: a.type,
      auditCategory: a.cat,
      standard: a.std,
      auditorName: i % 2 === 0 ? 'Tania Ahmed' : 'Engr. Mahmudul Hasan',
      auditorOrganization: a.org,
      auditeeDepartment: a.dept,
      supplierName: sup?.name,
      supplierCategory: sup?.category,
      subSupplierId: sup?.id,
      subSupplierCode: sup?.code,
      subSupplierCountry: sup?.country,
      subSupplierLocation: sup?.facilityLocation,
      subSupplierContact: sup?.contactPerson,
      subSupplierEmail: sup?.email,
      subSupplierPhone: sup?.phone,
      subSupplierRating: sup?.qualityRating,
      subSupplierAuditScore: sup?.auditScore,
      auditDate: isoDateOffset(a.dayOffset),
      totalMarks: 100,
      obtainedMarks: a.score,
      passMarks: 80,
      scorePercentage: a.score,
      isPassed: a.score >= 80 && a.major === 0,
      nonConformancesCount: a.major + a.minor,
      criticalNCs: 0,
      majorNCs: a.major,
      minorNCs: a.minor,
      observations: 2,
      verdict: a.verdict,
      nextAuditDate: isoDateOffset(a.dayOffset + 180),
      executiveSummary: `${a.std} evaluation completed for ${sup ? sup.name : a.dept} with ${a.score}% compliance score.`,
      leadAuditee: 'Admin User',
      approvalStatus: a.approval,
    };
  });

  // 5.2 Customer Complaints (>= 10, linked to real Buyers, Buyer Orders, Defects)
  const existingComplaints: CustomerComplaint[] = Array.isArray(existingMd.customer_complaints)
    ? existingMd.customer_complaints
    : [];
  const complaintTemplate = existingComplaints[0];
  const customerComplaints: CustomerComplaint[] = [...existingComplaints];
  const complaintCats: Array<CustomerComplaint['defectCategory']> = [
    'BROKEN_STITCH', 'MEASUREMENT_OUT_OF_TOLERANCE', 'COLOR_SHADING', 'PACKAGING_ERROR', 'FABRIC_FLAW', 'STAIN_SOIL',
  ];
  const complaintSevs: Array<CustomerComplaint['severity']> = ['MAJOR', 'CRITICAL', 'MINOR', 'MAJOR', 'MAJOR', 'MINOR', 'CRITICAL'];
  const complaintStatuses: Array<CustomerComplaint['status']> = ['LOGGED', 'INVESTIGATING', 'CAPA_ISSUED', 'SETTLED', 'SETTLED', 'CAPA_ISSUED', 'INVESTIGATING'];

  for (let i = 0; customerComplaints.length < 10; i++) {
    const ord = buyerOrders[(i + 1) % buyerOrders.length];
    const line = productionLines[i % productionLines.length];
    const seq = customerComplaints.length + 1;
    customerComplaints.push({
      ...(complaintTemplate || {}),
      id: `cmp-demo-${seq}`,
      complaintNumber: `CMP-2026-${String(200 + seq)}`,
      buyerName: ord.buyerName,
      brand: ord.brand,
      poNumber: ord.orderNumber,
      styleNumber: ord.styleNumber,
      styleDescription: ord.styleDescription,
      defectCategory: complaintCats[i % complaintCats.length],
      severity: complaintSevs[i % complaintSevs.length],
      reportedDate: isoDateOffset(-18 + i * 2),
      targetResolutionDate: isoDateOffset(6 + i * 2),
      claimAmountUSD: 850 + i * 420,
      affectedQuantityPcs: 45 + i * 25,
      sewingLineOrUnit: `${line.unitName} — ${line.name}`,
      status: complaintStatuses[i % complaintStatuses.length],
      rootCauseSummary: `Process drift detected during ${line.sectionName} on ${ord.styleNumber}; operator retraining & gauge calibration initiated.`,
      containmentAction: '100% warehouse stock quarantined and re-inspected immediately.',
      correctiveAction: 'Updated inline QC check frequency to every 30 minutes and recalibrated seam folder.',
      preventiveAction: 'Added mandatory pre-bulk checkpoint to SOP & PPM checklist.',
      assignedEngineer: 'Tania Ahmed',
      engineerEmail: 'qa.lead@garmentserp.com',
      engineerPhone: '+880 1722-345678',
      settlementType: i % 3 === 0 ? 'REWORK_AT_FACTORY' : i % 3 === 1 ? 'CREDIT_NOTE' : 'REPLACEMENT_SHIPMENT',
    } as CustomerComplaint);
  }

  // 5.3 CAPA Records (>= 10, linked to Complaints, Audits, Buyer Orders)
  const existingCapa: CapaItem[] = Array.isArray(existingMd.capa_records) ? existingMd.capa_records : [];
  const capaTemplate = existingCapa[0];
  const capaRecords: CapaItem[] = [...existingCapa];
  const capaStatuses: Array<CapaItem['status']> = ['IN_PROGRESS', 'CLOSED', 'OPEN', 'VERIFICATION_PENDING', 'CLOSED'];
  for (let i = 0; capaRecords.length < 10; i++) {
    const cmp = customerComplaints[(i + 3) % customerComplaints.length];
    const aud = auditRecords[i % auditRecords.length];
    const seq = capaRecords.length + 1;
    const st = capaStatuses[i % capaStatuses.length];
    capaRecords.push({
      ...(capaTemplate || {}),
      id: `capa-demo-${seq}`,
      capaNumber: `CAPA-2026-${String(100 + seq)}`,
      dateRaised: isoDateOffset(-15 + i * 2),
      source: i % 2 === 0 ? 'CUSTOMER_COMPLAINT' : 'INTERNAL_AUDIT',
      sourceReference: i % 2 === 0 ? cmp.complaintNumber : aud.auditCode,
      severity: i % 3 === 0 ? 'CRITICAL' : 'MAJOR',
      department: i % 2 === 0 ? 'Sewing & QA' : aud.auditeeDepartment || 'Quality Assurance',
      processStage: i % 2 === 0 ? 'Sewing Inline' : 'Final Packing',
      issueTitle:
        i % 2 === 0
          ? `Recurring ${cmp.defectCategory} variance on ${cmp.poNumber} (${cmp.styleNumber})`
          : `Audit NC closure for ${aud.auditCode} — ${aud.standard}`,
      problemDescription: `Non-conformity logged against ${cmp.poNumber} requiring root cause elimination and verification.`,
      rootCause: 'Inconsistent stitch tension calibration and missing hourly first-piece sign-off.',
      containmentAction: '100% screening of affected lot completed with zero escape.',
      containmentDate: isoDateOffset(-14 + i * 2),
      containmentOwner: 'Rafiqul Islam',
      correctiveAction: 'Installed calibrated tension gauges and re-trained 12 operators on defect zone A.',
      preventiveAction: 'Integrated mandatory check into shift handover checklist and weekly PM schedule.',
      sopUpdateRequired: true,
      trainingRequired: true,
      responsiblePerson: 'Tania Ahmed',
      raisedBy: 'Admin User',
      targetCompletionDate: isoDateOffset(10 + i * 3),
      status: st,
      effectivenessVerified: st === 'CLOSED',
      effectivenessRating: st === 'CLOSED' ? 'EFFECTIVE' : 'PENDING',
    } as CapaItem);
  }

  // 5.4 Root Cause Analysis Cases (>= 10, linked to CAPAs, Buyer Orders, Defects, Lines)
  const rootCauseCases: RootCauseCase[] = capaRecords.slice(0, 10).map((capa, i) => {
    const ord = buyerOrders[i % buyerOrders.length];
    const line = productionLines[i % productionLines.length];
    const def = defectsLibrary[i % Math.max(1, defectsLibrary.length)];
    return {
      id: `rca-demo-${i + 1}`,
      caseCode: `RCA-2026-${String(101 + i)}`,
      problemTitle: `${def?.name || 'Stitch Defect'} spike on ${ord.styleNumber} (${line.name})`,
      occurredLocation: `${line.unitName} — ${line.name}`,
      styleAffected: `${ord.styleNumber} (${ord.styleDescription})`,
      fiveWhys: {
        why1: `DHU on ${def?.name || 'seam quality'} rose above 3.5% during afternoon shift.`,
        why2: 'Needle thread tension drifted and feed dog pressure was uneven on heavy seam crossings.',
        why3: 'Machine was changed over from 160 GSM jersey to heavier fabric without gauge re-calibration.',
        why4: 'Style changeover checklist did not require mechanic tension verification sign-off.',
        why5: 'Standard Operating Procedure lacked a mandatory pre-run 5-piece first-off QA gate.',
      },
      fishboneFactors: {
        man: ['Relief operator assigned without style-specific skill verification'],
        machine: ['Rotary hook clearance slightly out of 0.05mm spec', 'Needle gauge not changed to 90/14'],
        material: ['Higher fabric thickness variance at side-seam overlap'],
        method: ['Missing first-off 5-garment QA sign-off after style changeover'],
        measurement: ['Inline roving interval was 2 hours instead of 45 minutes'],
        milieu: ['Elevated afternoon floor humidity increased thread friction'],
      },
      finalRootCause: 'Absence of mandatory mechanic tension calibration & first-off QA gate during style changeover.',
      createdDate: isoDateOffset(-14 + i),
      status: i < 5 ? 'VERIFIED_CLOSED' : i < 8 ? 'CAPA_ASSIGNED' : 'INVESTIGATING',
      department: line.sectionName,
      buyer: ord.buyerName,
      orderNumber: ord.orderNumber,
      severity: i % 3 === 0 ? 'CRITICAL' : 'MAJOR',
      targetClosureDate: isoDateOffset(8 + i * 2),
      actualClosureDate: i < 5 ? isoDateOffset(-3 + i) : undefined,
      investigationLead: 'Tania Ahmed',
      teamMembers: ['Rafiqul Islam', line.lineChief, 'Md. Mizanur Rahman'],
      containmentAction: `100% re-inspection of ${ord.orderNumber} WIP bundles on ${line.name}.`,
      problemDescription: capa.problemDescription,
      linkedCapaId: capa.capaNumber,
      linkedDefectCode: def?.defectCode,
      correctiveAction: capa.correctiveAction,
      preventiveAction: capa.preventiveAction,
      verificationNotes: 'Post-fix DHU dropped from 4.1% to 1.2% across 3 consecutive shifts.',
      appliedMethods: ['FIVE_WHY', 'FISHBONE'],
    };
  });

  // 5.5 Risk Assessment FMEA (>= 10, linked to Buyer Orders & Sections)
  const existingRisk: RiskFmeaItem[] = Array.isArray(existingMd.risk_assessment)
    ? existingMd.risk_assessment
    : [];
  const riskTemplate = existingRisk[0];
  const riskScenarios = [
    { step: 'Fabric Relaxation & Spreading', mode: 'Insufficient 24h relaxation for stretch knit', eff: 'Post-cut panel shrinkage exceeding ±1.5cm', cause: 'Urgent cutting schedule pressure', ctrl: 'Relaxation time tag & floor audit', s: 8, o: 4, d: 4 },
    { step: 'Shade Band Segregation', mode: 'Mixed roll shade panels in same garment', eff: 'Panel-to-panel color variation rejected by buyer', cause: 'Missing bundle numbering tag', ctrl: 'D65 lightbox shade card & sequential numbering', s: 9, o: 3, d: 3 },
    { step: 'Needle Control & Metal Free Zone', mode: 'Unaccounted broken needle tip in finished garment', eff: 'Zero-tolerance product safety recall', cause: 'Incomplete broken needle fragment recovery', ctrl: '100% Hashima 1.0mm Fe conveyor detector', s: 10, o: 2, d: 2 },
    { step: 'Garment Bio-Wash & Softening', mode: 'Enzyme overdosing or extended cycle time', eff: 'Fabric tearing strength drop & pilling failure', cause: 'Manual chemical dosing error', ctrl: 'Automated dosing & wash lot test report', s: 8, o: 3, d: 4 },
    { step: 'Snap & Button Attachment', mode: 'Insufficient clinch pressure on kids wear snaps', eff: 'Choking hazard — pull test <90N failure', cause: 'Worn die set on pneumatic press', ctrl: '2-hourly Imada pull test log', s: 10, o: 2, d: 3 },
    { step: 'Carton Moisture & Mould Prevention', mode: 'High warehouse humidity >70% RH during monsoon', eff: 'Mould growth inside sea-freight export cartons', cause: 'Unmonitored packing store ventilation', ctrl: 'Dehumidifier + silica gel + <12% carton moisture', s: 9, o: 4, d: 3 },
    { step: 'Barcode & Hangtag Verification', mode: 'Swapped size/EAN barcode sticker on polybag', eff: 'Buyer DC chargeback & shipment hold', cause: 'Multiple sizes packed simultaneously on one table', ctrl: 'Single-size table rule + 100% barcode scanner check', s: 8, o: 3, d: 2 },
    { step: 'Sub-Supplier Dye Lot Variance', mode: 'Off-shade dye lot shipped by mill', eff: 'Cutting stoppage & air-freight delay risk', cause: 'Skipped pre-dispatch lab dip confirmation', ctrl: 'Mandatory Incoming QC 4-point & Delta-E <0.8 gate', s: 7, o: 4, d: 3 },
    { step: 'Fusing Interlining Delamination', mode: 'Placket/collar bubbling after home laundering', eff: 'Customer complaint & credit note claim', cause: 'Fusing press temperature drop below 145°C', ctrl: 'Thermal strip check every 4 hours', s: 7, o: 3, d: 4 },
  ];
  const riskAssessment: RiskFmeaItem[] = [...existingRisk];
  for (let i = 0; riskAssessment.length < 10; i++) {
    const sc = riskScenarios[i % riskScenarios.length];
    const ord = buyerOrders[i % buyerOrders.length];
    const rpn = sc.s * sc.o * sc.d;
    const seq = riskAssessment.length + 1;
    riskAssessment.push({
      ...(riskTemplate || {}),
      id: `risk-demo-${seq}`,
      fmeaCode: `FMEA-2026-${String(100 + seq)}`,
      assessmentType: i % 3 === 0 ? 'PRODUCT' : i % 3 === 1 ? 'PROCESS' : 'CRITICAL_PROCESS',
      assessmentDate: isoDateOffset(-12 + i),
      title: `${sc.step} Risk Assessment — ${ord.styleNumber}`,
      styleNumber: ord.styleNumber,
      buyer: ord.buyerName,
      orderNumber: ord.orderNumber,
      buyerOrderId: ord.id,
      styleDescription: ord.styleDescription,
      season: ord.season,
      orderQuantity: ord.orderQuantity,
      department: 'Quality Assurance & Production',
      processStep: sc.step,
      potentialFailureMode: sc.mode,
      potentialEffect: sc.eff,
      potentialCauses: sc.cause,
      currentControls: sc.ctrl,
      severity: sc.s,
      occurrence: sc.o,
      detection: sc.d,
      rpn,
      riskLevel: rpn >= 120 ? 'HIGH' : rpn >= 70 ? 'MEDIUM' : 'LOW',
      mitigationAction: `Enforce ${sc.ctrl} with daily QA audit sign-off prior to bulk release.`,
      responsibleLead: 'Tania Ahmed',
      targetDate: isoDateOffset(14 + i * 3),
      status: i < 4 ? 'MITIGATED' : i < 8 ? 'IN_PROGRESS' : 'APPROVED',
      assessorName: 'Admin User',
      assessorTeam: ['Tania Ahmed', 'Rafiqul Islam', 'Engr. Mahmudul Hasan'],
      notes: 'Evaluated under ISO 9001:2026 Clause 6.1 Risk-Based Thinking.',
      createdAt: isoDateTimeOffset(-100 + i * 6),
      updatedAt: isoDateTimeOffset(-6),
    } as RiskFmeaItem);
  }

  // 5.6 KPI Metrics (>= 10 — drives Dashboard Key Insights & Factory KPIs!)
  const existingKpis: KpiMetric[] = Array.isArray(existingMd.kpi_metrics) ? existingMd.kpi_metrics : [];
  const kpiTemplate = existingKpis[0];
  const kpiSpecs: Array<{
    code: string;
    name: string;
    cat: KpiMetric['category'];
    dept: string;
    cur: number;
    tgt: number;
    unit: string;
    dir: 'HIGHER_IS_BETTER' | 'LOWER_IS_BETTER';
    st: KpiMetric['status'];
  }> = [
    { code: 'KPI-QA-004', name: 'Right First Time (RFT) Rate', cat: 'QUALITY', dept: 'Quality Assurance', cur: 96.8, tgt: 96.0, unit: '%', dir: 'HIGHER_IS_BETTER', st: 'ON_TRACK' },
    { code: 'KPI-PRD-005', name: 'Overall Sewing Line Efficiency', cat: 'PRODUCTIVITY', dept: 'Sewing Operations', cur: 78.4, tgt: 75.0, unit: '%', dir: 'HIGHER_IS_BETTER', st: 'ON_TRACK' },
    { code: 'KPI-QA-006', name: 'Final AQL First-Pass Acceptance', cat: 'QUALITY', dept: 'Final Inspection', cur: 98.2, tgt: 98.0, unit: '%', dir: 'HIGHER_IS_BETTER', st: 'ON_TRACK' },
    { code: 'KPI-QA-007', name: 'End-Line Defect Rate (DHU)', cat: 'QUALITY', dept: 'Sewing QC', cur: 2.3, tgt: 2.5, unit: '%', dir: 'LOWER_IS_BETTER', st: 'ON_TRACK' },
    { code: 'KPI-LOG-008', name: 'On-Time Shipment Delivery (OTD)', cat: 'DELIVERY', dept: 'Merchandising & Logistics', cur: 97.5, tgt: 98.0, unit: '%', dir: 'HIGHER_IS_BETTER', st: 'AT_RISK' },
    { code: 'KPI-SUP-009', name: 'Fabric 4-Point Incoming Pass Rate', cat: 'QUALITY', dept: 'Incoming QC', cur: 94.6, tgt: 95.0, unit: '%', dir: 'HIGHER_IS_BETTER', st: 'AT_RISK' },
    { code: 'KPI-MNT-010', name: 'Machine Uptime Availability', cat: 'PRODUCTIVITY', dept: 'Maintenance', cur: 98.7, tgt: 97.5, unit: '%', dir: 'HIGHER_IS_BETTER', st: 'ON_TRACK' },
  ];
  const kpiMetrics: KpiMetric[] = [...existingKpis];
  for (let i = 0; kpiMetrics.length < 10; i++) {
    const k = kpiSpecs[i % kpiSpecs.length];
    if (kpiMetrics.some((x) => x.kpiCode === k.code)) continue;
    kpiMetrics.push({
      ...(kpiTemplate || {}),
      id: `kpi-demo-${kpiMetrics.length + 1}`,
      kpiCode: k.code,
      metricName: k.name,
      category: k.cat,
      department: k.dept,
      ownerName: i % 2 === 0 ? 'Tania Ahmed' : 'Engr. Mahmudul Hasan',
      currentValue: k.cur,
      targetValue: k.tgt,
      unit: k.unit,
      benchmark: `${k.tgt}${k.unit}`,
      status: k.st,
      trend: k.st === 'ON_TRACK' ? 'UP' : 'STABLE',
      frequency: 'WEEKLY',
      formula: 'Calculated live from ERP operational records',
      desiredDirection: k.dir,
      toleranceThreshold: 2.0,
      description: `ISO 9001:2026 Clause 9.1 performance indicator tracking ${k.name}.`,
      history: [
        { id: `kpih-${i}-1`, period: 'W-3', value: Number((k.cur - 1.2).toFixed(1)), target: k.tgt },
        { id: `kpih-${i}-2`, period: 'W-2', value: Number((k.cur - 0.6).toFixed(1)), target: k.tgt },
        { id: `kpih-${i}-3`, period: 'W-1', value: Number((k.cur - 0.2).toFixed(1)), target: k.tgt },
        { id: `kpih-${i}-4`, period: 'Now', value: k.cur, target: k.tgt },
      ],
      actionItems: [],
      lastUpdated: isoDateOffset(0),
      createdAt: '2026-01-05T00:00:00.000Z',
    } as KpiMetric);
  }

  // 5.7 Quality Goals (>= 10)
  const existingGoals: QualityGoal[] = Array.isArray(existingMd.quality_goals)
    ? existingMd.quality_goals
    : [];
  const goalTemplate = existingGoals[0];
  const extraGoalTitles = [
    { title: 'Achieve 99.0% Broken Needle Accountability & Zero Metal Escapes', pillar: 'COMPLIANCE', dept: 'Finishing & Packing', metric: '100% Needle Recovery', pct: 98 },
    { title: 'Reduce End-Line Sewing DHU Below 2.0% Across All 12 Lines', pillar: 'DEFECT_REDUCTION', dept: 'Sewing Section', metric: '<2.0% DHU', pct: 86 },
    { title: '100% ISO 17025 Calibration Compliance for All Lab & QA Testers', pillar: 'COMPLIANCE', dept: 'Fabric Lab', metric: '0 Overdue Devices', pct: 90 },
    { title: 'Maintain 98.5% On-Time Ex-Factory Delivery for Top 10 Buyers', pillar: 'DELIVERY', dept: 'Merchandising', metric: '98.5% OTD', pct: 92 },
    { title: 'Train & Certify 100% of Inline QC Inspectors on ISO 2859-1 AQL', pillar: 'TRAINING', dept: 'Quality Assurance', metric: '100% Certified', pct: 94 },
  ];
  const qualityGoals: QualityGoal[] = [...existingGoals];
  for (let i = 0; qualityGoals.length < 10; i++) {
    const g = extraGoalTitles[i % extraGoalTitles.length];
    const seq = qualityGoals.length + 1;
    qualityGoals.push({
      ...(goalTemplate || {}),
      id: `qg-demo-${seq}`,
      goalCode: `QG-2026-${String(seq).padStart(3, '0')}`,
      goalTitle: g.title,
      pillar: g.pillar as any,
      department: g.dept,
      targetMetric: g.metric,
      baseline: '82%',
      target: '100%',
      currentAchievement: `${g.pct}%`,
      percentageAchieved: g.pct,
      ownerName: i % 2 === 0 ? 'Tania Ahmed' : 'Admin User',
      startDate: '2026-01-01',
      deadline: '2026-12-31',
      status: g.pct >= 92 ? 'ON_TRACK' : 'IN_PROGRESS',
      priority: i < 2 ? 'CRITICAL' : 'HIGH',
      reviewCycle: 'MONTHLY',
      approvedBy: 'Managing Director & QMR',
      description: `ISO 9001:2026 Clause 6.2 measurable quality objective for ${g.dept}.`,
      milestones: [],
      actionPlans: [],
      lastReviewedDate: isoDateOffset(-5),
      createdAt: '2026-01-05T00:00:00.000Z',
      updatedAt: isoDateTimeOffset(-12),
    } as QualityGoal);
  }

  // 5.8 Factory Certificates (>= 10, linked to Buyer Orders)
  const certSpecs: Array<{
    code: string;
    name: string;
    body: string;
    cat: FactoryCertificate['category'];
    std: string;
    daysLeft: number;
    scope: string;
  }> = [
    { code: 'CERT-ISO-001', name: 'ISO 9001:2026 Quality Management System', body: 'BSI Group Assurance', cat: 'QUALITY_QMS', std: 'ISO 9001:2026', daysLeft: 290, scope: 'Design, cutting, sewing, washing, finishing & export of knit and woven apparel' },
    { code: 'CERT-OEK-002', name: 'OEKO-TEX Standard 100 Class I & II', body: 'Hohenstein Textile Testing', cat: 'CHEMICAL_SAFETY', std: 'OEKO-TEX 100', daysLeft: 185, scope: 'Knitted & woven garments in cotton, cotton/elastane & recycled polyester' },
    { code: 'CERT-GOT-003', name: 'GOTS v7.0 Organic Textile Certificate', body: 'Control Union Certifications', cat: 'ENVIRONMENTAL', std: 'GOTS 7.0', daysLeft: 240, scope: 'Organic cotton garments manufacturing, wet processing & export trading' },
    { code: 'CERT-GRS-004', name: 'Global Recycled Standard (GRS 4.0)', body: 'Control Union Certifications', cat: 'SUPPLY_CHAIN', std: 'GRS 4.0', daysLeft: 165, scope: 'Recycled polyester fleece, sportswear & polybag packaging custody' },
    { code: 'CERT-BSC-005', name: 'amfori BSCI Social Compliance Grade A', body: 'SGS Bangladesh Ltd', cat: 'SOCIAL_COMPLIANCE', std: 'amfori BSCI', daysLeft: 210, scope: 'Full social accountability, working hours, compensation & worker safety' },
    { code: 'CERT-WRP-006', name: 'WRAP Gold Compliance Certification', body: 'Worldwide Responsible Accredited Production', cat: 'SOCIAL_COMPLIANCE', std: 'WRAP Gold', daysLeft: 42, scope: '12 Principles of ethical garment manufacturing — Unit 01 & Unit 02' },
    { code: 'CERT-SED-007', name: 'SEDEX SMETA 4-Pillar Ethical Audit', body: 'Intertek Bangladesh', cat: 'SOCIAL_COMPLIANCE', std: 'SMETA 4-Pillar', daysLeft: 140, scope: 'Labour standards, health & safety, environment & business ethics' },
    { code: 'CERT-HIG-008', name: 'Higg FEM 4.0 Verified Facility Certificate', body: 'Cascale / Worldly Verified', cat: 'ENVIRONMENTAL', std: 'Higg FEM 4.0', daysLeft: 195, scope: 'Environmental management, energy, water, wastewater ETP & chemicals' },
    { code: 'CERT-ZDH-009', name: 'ZDHC MRSL v3.1 Wastewater Conformance', body: 'TUV Rheinland', cat: 'CHEMICAL_SAFETY', std: 'ZDHC MRSL 3.1', daysLeft: 28, scope: 'Zero discharge of hazardous chemicals in washing & dyeing effluent' },
    { code: 'CERT-RSC-010', name: 'RSC Fire, Electrical & Structural Clearance', body: 'RMG Sustainability Council', cat: 'QUALITY_QMS', std: 'RSC Safety Std', daysLeft: 320, scope: '100% remediation verified for Unit 01 & Unit 02 buildings' },
  ];
  const factoryCertificates: FactoryCertificate[] = certSpecs.map((c, i) => {
    const ord = buyerOrders[i % buyerOrders.length];
    return {
      id: `cert-demo-${i + 1}`,
      certCode: c.code,
      name: c.name,
      issuingBody: c.body,
      certificateNumber: `${c.code}-BD-2026-${901 + i}`,
      category: c.cat,
      standardType: c.std,
      validFrom: isoDateOffset(c.daysLeft - 365),
      validUntil: isoDateOffset(c.daysLeft),
      daysRemaining: c.daysLeft,
      status: c.daysLeft <= 45 ? 'EXPIRING_SOON' : 'VALID',
      scope: c.scope,
      poNumber: ord.orderNumber,
      orderNumber: ord.orderNumber,
      styleNumber: ord.styleNumber,
      articleName: ord.styleDescription,
      buyerName: ord.buyerName,
      brand: ord.brand,
      orderQuantity: ord.orderQuantity,
      season: ord.season,
      facilityLocation: unit1.location,
      leadAuditor: 'External Accredited Lead Auditor',
      auditAgency: c.body,
      renewalLeadDays: 60,
      verifiedBy: 'Admin User',
      remarks: 'Active certificate verified in Buyer Compliance Portal.',
      updatedAt: isoDateTimeOffset(-24),
    };
  });

  // 5.9 Quality Manual Chapters (expand existing 7 -> 10 for complete ISO 9001:2026 Clauses 1–10!)
  const existingQm: QualityManualSection[] = Array.isArray(existingMd.quality_manual_chapters)
    ? existingMd.quality_manual_chapters
    : [];
  const qmTemplate = existingQm[0];
  const extraQmChapters = [
    { num: 8, title: 'Chapter 8 — ISO 9001:2026 Clause 8: Operation (Garment Manufacturing)', clause: 'ISO 9001:2026 Clause 8 — Operation', dept: 'Production & QA', summary: 'Controls order intake, PPM gate, fabric inward 4-point QC, cutting, sewing inline inspection, washing, finishing, and final AQL release.' },
    { num: 9, title: 'Chapter 9 — ISO 9001:2026 Clause 9: Performance Evaluation', clause: 'ISO 9001:2026 Clause 9 — Performance Evaluation', dept: 'Quality Assurance', summary: 'Defines KPI monitoring (DHU, RFT, OTD, Efficiency), internal QMS audit schedules, customer satisfaction surveys, and Management Review meetings.' },
    { num: 10, title: 'Chapter 10 — ISO 9001:2026 Clause 10: Improvement & CAPA', clause: 'ISO 9001:2026 Clause 10 — Improvement', dept: 'Executive Operations & QMS', summary: 'Establishes structured non-conformity control, 5-Why & Fishbone root cause analysis, CAPA verification, and continual lean improvement.' },
  ];
  const qualityManualChapters: QualityManualSection[] = [...existingQm];
  for (const ch of extraQmChapters) {
    if (!qualityManualChapters.some((x) => Number(x.chapterNumber) === ch.num)) {
      qualityManualChapters.push({
        ...(qmTemplate || {}),
        id: `qm-ch-${ch.num}`,
        chapterNumber: String(ch.num),
        title: ch.title,
        clauseReference: ch.clause,
        summary: ch.summary,
        responsibleDepartment: ch.dept,
        status: 'ACTIVE',
        version: 'Rev 1.0',
        effectiveDate: '2026-01-15',
        nextReviewDate: '2027-01-15',
        approvedBy: 'Managing Director & CEO',
        author: 'Admin User',
        reviewedBy: 'Tania Ahmed',
        isoStandard: 'ISO 9001:2026',
        createdAt: '2026-01-15T00:00:00.000Z',
        updatedAt: isoDateTimeOffset(-12),
      } as QualityManualSection);
    }
  }

  // 5.10 Controlled Documents (>= 10), SOPs (>= 10), Procedures (>= 10), Process Flows (>= 10)
  const docSpecs: Array<{
    num: string;
    title: string;
    dept: string;
    cat: ControlledDocument['category'];
    clause: string;
  }> = [
    { num: 'DOC-POL-001', title: 'Corporate Quality & Zero-Tolerance Safety Policy', dept: 'Executive Operations', cat: 'POLICY', clause: 'ISO 9001:2026 Clause 5.2' },
    { num: 'DOC-SOP-002', title: 'Fabric 4-Point Incoming Inspection & Shade Band Procedure', dept: 'Fabric Store & IQC', cat: 'SOP', clause: 'ISO 9001:2026 Clause 8.4' },
    { num: 'DOC-SOP-003', title: 'Broken Needle Control & Metal Detection Protocol', dept: 'Quality Assurance', cat: 'SOP', clause: 'ISO 9001:2026 Clause 8.5.1' },
    { num: 'DOC-SOP-004', title: 'Traffic-Light Inline Sewing Inspection Standard', dept: 'Sewing Operations', cat: 'SOP', clause: 'ISO 9001:2026 Clause 8.6' },
    { num: 'DOC-SOP-005', title: 'Statistical Final AQL 1.5 / 2.5 Inspection Procedure', dept: 'Final QA', cat: 'SOP', clause: 'ISO 9001:2026 Clause 8.6' },
    { num: 'DOC-WI-006', title: 'Work Instruction: Snap Button Pull Force Testing (ASTM F963)', dept: 'Fabric Lab', cat: 'WORK_INSTRUCTION', clause: 'ISO 9001:2026 Clause 7.1.5' },
    { num: 'DOC-WI-007', title: 'Work Instruction: Garment Measurement Tolerance Charting', dept: 'Quality Assurance', cat: 'WORK_INSTRUCTION', clause: 'ISO 9001:2026 Clause 8.5' },
    { num: 'DOC-FRM-008', title: 'Pre-Production Meeting (PPM) Risk Sign-Off Form', dept: 'Merchandising', cat: 'FORM_TEMPLATE', clause: 'ISO 9001:2026 Clause 8.2' },
    { num: 'DOC-FRM-009', title: 'Corrective & Preventive Action (CAPA) 8D Report Form', dept: 'Quality Assurance', cat: 'FORM_TEMPLATE', clause: 'ISO 9001:2026 Clause 10.2' },
    { num: 'DOC-SPC-010', title: 'Export Carton Humidity, Drop Test & Packing Specification', dept: 'Packing & Logistics', cat: 'SPECIFICATION', clause: 'ISO 9001:2026 Clause 8.5.4' },
  ];
  const controlledDocuments: ControlledDocument[] = docSpecs.map((d, i) => ({
    id: `cdoc-demo-${i + 1}`,
    docNumber: d.num,
    title: d.title,
    department: d.dept,
    category: d.cat,
    version: `Rev ${1 + (i % 3)}.0`,
    approvedBy: 'Admin User',
    effectiveDate: '2026-01-15',
    nextReviewDate: '2027-01-15',
    status: i === 8 ? 'UNDER_REVISION' : 'APPROVED_ACTIVE',
    scope: `Applies across ${unit1.name} and ${unit2.name} (${d.dept}).`,
    purpose: `Standardizes ${d.title.toLowerCase()} in alignment with ${d.clause}.`,
    preparedBy: 'Tania Ahmed',
    reviewedBy: 'Engr. Mahmudul Hasan',
    isoClause: d.clause,
    distributionList: ['QA Desk', 'Sewing Floor', 'Cutting Master', 'Finishing Incharge'],
    confidentialityLevel: 'INTERNAL_CONFIDENTIAL',
  }));

  const sopSpecs = [
    { code: 'SOP-IQC-001', title: 'Fabric 4-Point Inspection & GSM Verification', dept: 'Incoming QC', proc: 'Fabric Receiving' },
    { code: 'SOP-CUT-002', title: 'Fabric Relaxation, Spreading & Panel Numbering', dept: 'Cutting Section', proc: 'Bulk Cutting' },
    { code: 'SOP-SEW-003', title: 'Traffic-Light 7-Garment Inline Roving Audit', dept: 'Sewing Section', proc: 'Inline Quality Control' },
    { code: 'SOP-SEW-004', title: 'Broken Needle Recovery & Replacement Control', dept: 'Sewing Section', proc: 'Product Safety' },
    { code: 'SOP-QA-005', title: 'End-Line 100% Garment Checking & Rework Loop', dept: 'Quality Assurance', proc: 'End-Line QC' },
    { code: 'SOP-WSH-006', title: 'Enzyme Bio-Wash Shade & Shrinkage Control', dept: 'Washing Section', proc: 'Garment Washing' },
    { code: 'SOP-FIN-007', title: 'Steam Pressing, Spot Cleaning & Get-Up Audit', dept: 'Finishing Section', proc: 'Finishing Quality' },
    { code: 'SOP-PCK-008', title: 'Hashima Metal Detection 9-Point Calibration & Scan', dept: 'Packing Section', proc: 'Metal-Free Packing' },
    { code: 'SOP-QA-009', title: 'ISO 2859-1 Final AQL 1.5/2.5 Lot Release Inspection', dept: 'Quality Assurance', proc: 'Final Audit' },
    { code: 'SOP-MNT-010', title: 'Sewing Machine Preventive Maintenance & Oil-Free Check', dept: 'Maintenance', proc: 'Machine Maintenance' },
  ];
  const sopLibrary: SopItem[] = sopSpecs.map((s, i) => ({
    id: `sop-demo-${i + 1}`,
    sopNumber: s.code,
    title: s.title,
    department: s.dept,
    process: s.proc,
    version: `v${2 + (i % 2)}.0`,
    revision: `Rev ${2 + (i % 2)}.0`,
    effectiveDate: '2026-01-20',
    reviewDate: '2027-01-20',
    status: i === 9 ? 'REVIEW_DUE' : 'ACTIVE',
    purpose: `Ensure zero-defect execution of ${s.title.toLowerCase()} per ISO 9001:2026 and buyer technical manuals.`,
    scope: `Mandatory for all supervisors, operators, and inspectors in ${s.dept}.`,
    responsibility: `${s.dept} Incharge & QA Manager`,
    procedure: [
      { id: `sstep-${i}-1`, stepNumber: 1, stepTitle: 'Verify Approved Standard', actionDetails: 'Confirm signed PP sample, trim card, and spec sheet at workstation.', qualityControlPoints: 'PP Tag Match', responsibleRole: 'Line Chief' },
      { id: `sstep-${i}-2`, stepNumber: 2, stepTitle: 'Execute Controlled Process', actionDetails: `Perform ${s.proc} with calibrated tools and record live metrics in ERP.`, qualityControlPoints: 'Hourly DHU <2.5%', responsibleRole: 'Operator & Inline QC' },
      { id: `sstep-${i}-3`, stepNumber: 3, stepTitle: 'Segregate Non-Conforming Units', actionDetails: 'Tag any defects in red rework bin and log defect code immediately.', qualityControlPoints: '100% Red Bin Trace', responsibleRole: 'Inline QC' },
      { id: `sstep-${i}-4`, stepNumber: 4, stepTitle: 'Supervisor Sign-Off & Release', actionDetails: 'Verify corrective action and authorize handover to next stage.', qualityControlPoints: 'Shift Sign-Off', responsibleRole: 'QA Manager' },
    ],
    stepsCount: 4,
    safetyInstructions: 'Use finger guards, eye shields, and follow lockout-tagout during adjustment.',
    qualityControlPoints: ['First-off 5-piece verification', 'Hourly DHU < 2.5%', '100% traceability tag intact'],
    requiredEquipment: ['Calibrated Tape', 'D65 Lightbox', 'ERP Mobile Tablet'],
    preparedBy: 'Tania Ahmed',
    reviewedBy: 'Engr. Mahmudul Hasan',
    approvedBy: 'Admin User',
    expiryReminderDays: 240,
    expiryStatus: 'VALID',
    sopCategory: i === 9 ? 'MAINTENANCE' : i % 2 === 0 ? 'QUALITY' : 'PRODUCTION',
    updatedAt: isoDateTimeOffset(-20),
  }));

  const procedureStations: ProcedureItem['station'][] = [
    'FABRIC_INSPECTION', 'SPREADING_CUTTING', 'SEWING_ASSEMBLY', 'SEWING_ASSEMBLY', 'FUSING', 'IRONING_FINISHING', 'PACKING_CARTONING', 'QUALITY_ASSURANCE', 'FULL_PROCESS_CHAIN', 'SEWING_ASSEMBLY',
  ];
  const procedureLibrary: ProcedureItem[] = sopSpecs.map((s, i) => ({
    id: `proc-demo-${i + 1}`,
    procedureCode: `PRO-QMS-${String(101 + i)}`,
    title: `Standard Operating Procedure — ${s.title}`,
    companyName: 'Garments QMS Enterprise',
    department: s.dept,
    documentType: 'QMS Procedure',
    documentReference: controlledDocuments[i]?.docNumber,
    issueNo: '02',
    revision: 'Rev 2.0',
    status: 'APPROVED',
    approvalDate: '2026-01-18',
    effectiveDate: '2026-01-20',
    nextReviewDate: '2027-01-20',
    authorName: 'Tania Ahmed',
    approvedByName: 'Admin User',
    controlledDocument: true,
    purposeAndScope: `Defines mandatory quality controls, authority matrix, and record keeping for ${s.proc} under ISO 9001:2026.`,
    station: procedureStations[i % procedureStations.length],
    criticalCheckpoints: [
      'Verify PP sample & tech pack match before run',
      'Record hourly checks directly into ERP',
      'Quarantine non-conforming garments in red bin',
    ],
    ppeRequirement: i === 1 ? 'Cut-Resistant Mesh Gloves' : 'Needle Guard & Safety Footwear',
    tags: [s.dept, 'ISO 9001:2026', s.proc],
    createdAt: '2026-01-18T00:00:00.000Z',
    updatedAt: isoDateTimeOffset(-16),
  }));

  const flowSpecs = [
    { code: 'PFC-KNT-001', title: 'Basic Crewneck T-Shirt End-to-End Flow', cat: 'Knitwear', dept: 'Production & QA' },
    { code: 'PFC-PLO-002', title: 'Pique Polo Shirt with Placket & Collar Flow', cat: 'Knitwear', dept: 'Sewing Operations' },
    { code: 'PFC-FLC-003', title: 'Brushed Fleece Zip Hoodie Assembly Flow', cat: 'Activewear', dept: 'Sewing Operations' },
    { code: 'PFC-CHN-004', title: 'Woven Stretch Chino Trouser Process Flow', cat: 'Woven Bottoms', dept: 'Unit 02 Woven' },
    { code: 'PFC-DNM-005', title: '5-Pocket Denim Jeans & Enzyme Wash Flow', cat: 'Woven Denim', dept: 'Unit 02 Denim' },
    { code: 'PFC-OXF-006', title: 'Mens Yarn-Dyed Oxford Dress Shirt Flow', cat: 'Woven Tops', dept: 'Sewing Operations' },
    { code: 'PFC-IQC-007', title: 'Fabric Inward 4-Point Inspection & Relaxation Flow', cat: 'Quality Control', dept: 'Incoming QC' },
    { code: 'PFC-CUT-008', title: 'CAD Marker to Bundled Cut Panel QA Flow', cat: 'Cutting', dept: 'Cutting Section' },
    { code: 'PFC-FIN-009', title: 'Finishing, Metal Detection & Export Packing Flow', cat: 'Finishing', dept: 'Finishing & Packing' },
    { code: 'PFC-AQL-010', title: 'Final AQL 2.5 Audit to Container Gate-In Flow', cat: 'Final Inspection', dept: 'Quality Assurance' },
  ];
  const processFlowLibrary: ProcessFlowChart[] = flowSpecs.map((f, i) => ({
    id: `pfc-demo-${i + 1}`,
    flowCode: f.code,
    title: f.title,
    productCategory: f.cat,
    department: f.dept,
    version: 'v2.0',
    status: 'ACTIVE',
    author: 'Engr. Mahmudul Hasan',
    approvedBy: 'Admin User',
    effectiveDate: '2026-01-25',
    reviewDate: '2027-01-25',
    description: `ISO 9001:2026 process interaction map for ${f.title.toLowerCase()} with embedded quality gates.`,
    steps: [
      { id: `st-${i}-1`, stepNumber: 1, stageName: 'Material & Trim Verification', department: 'Store / IQC', inputMaterials: 'Bulk Fabric Rolls & Trims', transformation: '4-Point inspection, GSM & shade band grading', qualityGate: '4-Point < 28 pts/100 sq yd', standardTool: 'D65 Lightbox & Inspection Table', leadTimeHours: 4, responsibleRole: 'IQC Inspector', criticalGate: true, nodeType: 'INSPECTION', statusState: 'VERIFIED' },
      { id: `st-${i}-2`, stepNumber: 2, stageName: 'Spreading, Cutting & Numbering', department: 'Cutting', inputMaterials: 'Relaxed Fabric Lays', transformation: 'CAD marker spreading, CNC cutting & bundle numbering', qualityGate: 'Cut Panel Spec ±1.5mm', standardTool: 'Gerber Paragon CNC Cutter', leadTimeHours: 8, responsibleRole: 'Cutting Master', criticalGate: false, nodeType: 'PROCESS', statusState: 'VERIFIED' },
      { id: `st-${i}-3`, stepNumber: 3, stageName: 'Sewing Assembly & Traffic-Light QC', department: 'Sewing', inputMaterials: 'Numbered Cut Panels & Threads', transformation: 'Line assembly with 7-pc hourly inline roving audit', qualityGate: 'Inline DHU < 2.5%', standardTool: 'Direct-Drive Servo Machines', leadTimeHours: 24, responsibleRole: 'Line Chief & Inline QC', criticalGate: true, nodeType: 'PROCESS', statusState: 'VERIFIED' },
      { id: `st-${i}-4`, stepNumber: 4, stageName: 'Finishing, Metal Scan & Packing', department: 'Finishing & Packing', inputMaterials: 'Sewn Garments & Cartons', transformation: 'Steam pressing, 1.0mm Fe metal scan & carton packing', qualityGate: '100% Metal-Free & Barcode Match', standardTool: 'Hashima HN-870C Detector', leadTimeHours: 8, responsibleRole: 'Finishing Incharge', criticalGate: true, nodeType: 'INSPECTION', statusState: 'VERIFIED' },
      { id: `st-${i}-5`, stepNumber: 5, stageName: 'Final AQL 2.5 Release & Shipment', department: 'Quality Assurance', inputMaterials: 'Packed Export Cartons', transformation: 'ISO 2859-1 statistical lot release & container gate-in', qualityGate: 'AQL 1.5/2.5 Pass (0 Critical)', standardTool: 'ERP Mobile AQL App', leadTimeHours: 4, responsibleRole: 'Final QA Auditor', criticalGate: true, nodeType: 'DECISION', statusState: 'VERIFIED' },
    ],
    totalLeadTimeHours: 72 + i * 6,
    criticalGatesCount: 4,
    tags: [f.cat, 'ISO 9001:2026'],
    createdAt: '2026-01-25T00:00:00.000Z',
    updatedAt: isoDateTimeOffset(-18),
  }));

  // 5.11 Organogram (>= 12 hierarchical nodes) & Job Descriptions (>= 10)
  const organogramNodes: OrganogramNode[] = [
    { id: 'org-01', name: 'Admin User', title: 'Director of Quality & QMR', department: 'Executive Operations & QMS', email: 'admin@example.com', headcount: 1, grade: 'E1 - Director', phone: '+880 1711-234567', officeLocation: 'HQ Floor 4', status: 'ACTIVE', responsibilities: ['Overall ISO 9001:2026 Governance', 'Buyer Compliance Approval'], certifications: ['ISO 9001 Lead Auditor'] },
    { id: 'org-02', name: 'Engr. Mahmudul Hasan', title: 'General Manager — Production', department: 'Production Operations', reportsToId: 'org-01', email: 'mahmudul.prod@texexport.com', headcount: 1, grade: 'M1 - GM', phone: '+880 1711-234502', officeLocation: 'Unit 01 Floor 2', status: 'ACTIVE', responsibilities: ['Unit 01 & 02 Daily Output', 'Efficiency & OTD Delivery'] },
    { id: 'org-03', name: 'Tania Ahmed', title: 'Senior QA Manager', department: 'Quality Assurance & AQL', reportsToId: 'org-01', email: 'qa.lead@garmentserp.com', headcount: 1, grade: 'M2 - Sr. Manager', phone: '+880 1722-345678', officeLocation: 'Unit 01 QA Hub', status: 'ACTIVE', responsibilities: ['AQL Final Release', 'CAPA & Audit Management'] },
    { id: 'org-04', name: 'Nadia Islam', title: 'Head of Merchandising', department: 'Merchandising', reportsToId: 'org-01', email: 'nadia.merch@texexport.com', headcount: 1, grade: 'M2 - Manager', phone: '+880 1711-900108', officeLocation: 'HQ Floor 3', status: 'ACTIVE', responsibilities: ['Buyer PO Planning', 'BOM & TNA Execution'] },
    { id: 'org-05', name: 'Engr. Kamrul Islam', title: 'Plant Manager — Unit 02', department: 'Unit 02 Woven & Denim', reportsToId: 'org-02', email: 'kamrul.u2@texexport.com', headcount: 1, grade: 'M3 - Manager', phone: '+880 1711-234505', officeLocation: 'Unit 02', status: 'ACTIVE' },
    { id: 'org-06', name: 'Md. Abdul Halim', title: 'Cutting Master & Incharge', department: 'Cutting Section', reportsToId: 'org-02', email: 'halim.cut@texexport.com', headcount: 24, grade: 'S1 - Incharge', status: 'ACTIVE' },
    { id: 'org-07', name: 'Md. Shafiqul Alam', title: 'Sewing Production Manager', department: 'Sewing Section', reportsToId: 'org-02', email: 'shafiq.sew@texexport.com', headcount: 420, grade: 'M3 - Manager', status: 'ACTIVE' },
    { id: 'org-08', name: 'Rafiqul Islam', title: 'Senior AQL & Incoming QC Inspector', department: 'Quality Assurance & AQL', reportsToId: 'org-03', email: 'rafiq.wh@garmentserp.com', headcount: 18, grade: 'S2 - Lead QC', status: 'ACTIVE' },
    { id: 'org-09', name: 'Farhana Akter', title: 'Textile Lab Incharge (ISO 17025)', department: 'Fabric Lab', reportsToId: 'org-03', email: 'farhana.lab@texexport.com', headcount: 6, grade: 'S1 - Lab Lead', status: 'ACTIVE' },
    { id: 'org-10', name: 'Farhan Ahmed', title: 'Senior Merchandiser', department: 'Merchandising', reportsToId: 'org-04', email: 'farhan.merch@texexport.com', headcount: 5, grade: 'S1 - Sr. Exec', status: 'ACTIVE' },
    { id: 'org-11', name: 'Nasrin Akter', title: 'Finishing & Packing Incharge', department: 'Finishing & Packing', reportsToId: 'org-02', email: 'nasrin.fin@texexport.com', headcount: 85, grade: 'S1 - Incharge', status: 'ACTIVE' },
    { id: 'org-12', name: 'Md. Mizanur Rahman', title: 'Chief Maintenance Engineer', department: 'Machine Maintenance', reportsToId: 'org-02', email: 'mizan.mnt@texexport.com', headcount: 14, grade: 'S1 - Chief Eng', status: 'ACTIVE' },
  ];

  const jdSpecs = [
    { code: 'JD-QA-001', title: 'Quality Management Representative (QMR)', dept: 'Executive Operations & QMS', lvl: 'Director', inc: 'Admin User', exp: 12, edu: 'B.Sc / M.Sc in Textile Engineering + ISO 9001 Lead Auditor' },
    { code: 'JD-QA-002', title: 'Senior QA Manager (Knit & Woven)', dept: 'Quality Assurance & AQL', lvl: 'Manager', inc: 'Tania Ahmed', exp: 8, edu: 'B.Sc in Textile / Apparel Engineering' },
    { code: 'JD-QA-003', title: 'Final AQL Quality Inspector', dept: 'Quality Assurance & AQL', lvl: 'Senior Officer', inc: 'Rafiqul Islam', exp: 5, edu: 'Diploma / B.Sc in Apparel Manufacturing' },
    { code: 'JD-MER-004', title: 'Senior Apparel Merchandiser', dept: 'Merchandising', lvl: 'Manager', inc: 'Nadia Islam', exp: 7, edu: 'BBA / B.Sc in Apparel Merchandising' },
    { code: 'JD-CUT-005', title: 'Cutting Floor Master & CAD Lead', dept: 'Cutting Section', lvl: 'Incharge', inc: 'Md. Abdul Halim', exp: 9, edu: 'Diploma in Pattern Making & CAD' },
    { code: 'JD-SEW-006', title: 'Sewing Line Chief / Supervisor', dept: 'Sewing Section', lvl: 'Supervisor', inc: 'Md. Liton Mia', exp: 6, edu: 'Higher Secondary + Industrial Sewing Certification' },
    { code: 'JD-LAB-007', title: 'ISO 17025 Textile Testing Chemist', dept: 'Fabric Lab', lvl: 'Executive', inc: 'Farhana Akter', exp: 4, edu: 'B.Sc in Wet Processing / Textile Chemistry' },
    { code: 'JD-STR-008', title: 'Fabric & Trims Storekeeper (IQC)', dept: 'Warehouse & Inventory', lvl: 'Officer', inc: 'Md. Arif Hossain', exp: 4, edu: 'Bachelor Degree + Supply Chain Training' },
    { code: 'JD-MNT-009', title: 'Chief Sewing Machine Maintenance Engineer', dept: 'Machine Maintenance', lvl: 'Chief Engineer', inc: 'Md. Mizanur Rahman', exp: 10, edu: 'Diploma / B.Sc in Mechanical Engineering' },
    { code: 'JD-FIN-010', title: 'Finishing, Metal Detection & Packing Incharge', dept: 'Finishing & Packing', lvl: 'Incharge', inc: 'Nasrin Akter', exp: 6, edu: 'Bachelor Degree + Buyer Packing Protocol Cert' },
  ];
  const jobDescriptions: JobDescriptionItem[] = jdSpecs.map((j, i) => ({
    id: `jd-demo-${i + 1}`,
    roleCode: j.code,
    title: j.title,
    department: j.dept,
    level: j.lvl,
    keyResponsibilities: [
      `Execute daily ${j.dept} operations aligned with ISO 9001:2026 standards`,
      'Maintain live ERP records, KPI targets, and audit readiness',
      'Escalate non-conformities and enforce containment within 2 hours',
    ],
    educationRequirement: j.edu,
    experienceYears: j.exp,
    technicalSkills: ['ISO 9001:2026', 'ISO 2859-1 AQL', 'Garment Construction', 'ERP Live Reporting'],
    incumbentName: j.inc,
    companyIdNo: `VG-EMP-2026-${String(101 + i)}`,
    supervisorName: i === 0 ? 'Managing Director' : 'Admin User',
    supervisorTitle: i === 0 ? 'MD & CEO' : 'Director of Quality & QMR',
    status: 'ACTIVE',
    employmentType: 'FULL_TIME',
    isoClauseMapping: ['Clause 5.3', 'Clause 7.2', 'Clause 8.5'],
    decisionAuthority: 'Authorized to hold non-conforming lots and initiate CAPA.',
    effectiveDate: '2026-01-10',
    revision: 'Rev 2.0',
    approvedBy: 'Admin User',
    createdAt: '2026-01-10T00:00:00.000Z',
    updatedAt: isoDateTimeOffset(-20),
  }));

  // 5.12 Training Suite (Courses >= 10, Exams >= 10, Evaluations >= 10, Annual Schedule >= 10)
  const trainingTopics: Array<{
    code: string;
    title: string;
    dept: string;
    sec: AnnualTrainingScheduleItem['section'];
    secName: string;
    cat: TrainingMatrixItem['category'];
    audience: string;
    trainer: string;
  }> = [
    { code: 'TRN-AQL-001', title: 'ISO 2859-1 AQL 1.5/2.5 Statistical Sampling Mastery', dept: 'Quality Assurance', sec: 'QUALITY_ASSURANCE', secName: 'Quality Assurance', cat: 'TECHNICAL_QMS', audience: 'Final & End-Line QC Inspectors', trainer: 'Tania Ahmed' },
    { code: 'TRN-4PT-002', title: 'ASTM D5430 Fabric 4-Point Inspection & Shade Banding', dept: 'Fabric Lab', sec: 'FABRIC_LAB', secName: 'Fabric Lab', cat: 'TECHNICAL_QMS', audience: 'Fabric Store & IQC Inspectors', trainer: 'Farhana Akter' },
    { code: 'TRN-NDL-003', title: 'Zero Broken Needle & Sharp Tools Safety Policy', dept: 'Sewing Operations', sec: 'SEWING_SECTION', secName: 'Sewing Section', cat: 'SAFETY_COMPLIANCE', audience: 'All Sewing Operators & Supervisors', trainer: 'Rafiqul Islam' },
    { code: 'TRN-TLG-004', title: 'Traffic-Light 7-Garment Inline Roving Audit System', dept: 'Sewing Operations', sec: 'SEWING_SECTION', secName: 'Sewing Section', cat: 'TECHNICAL_QMS', audience: 'Inline QC & Line Chiefs', trainer: 'Tania Ahmed' },
    { code: 'TRN-ISO-005', title: 'ISO 9001:2026 Internal Quality Auditor Workshop', dept: 'Quality Assurance', sec: 'QUALITY_ASSURANCE', secName: 'Quality Assurance', cat: 'MANAGEMENT_AUDITING', audience: 'Department Heads & Internal Auditors', trainer: 'Admin User' },
    { code: 'TRN-RCA-006', title: '5-Why, Fishbone & 8D CAPA Root Cause Investigation', dept: 'Quality Assurance', sec: 'QUALITY_ASSURANCE', secName: 'Quality Assurance', cat: 'MANAGEMENT_AUDITING', audience: 'QA Engineers & Line Managers', trainer: 'Admin User' },
    { code: 'TRN-CUT-007', title: 'Knit Fabric Relaxation, Spreading Tension & Marker Audit', dept: 'Cutting Section', sec: 'CUTTING_SECTION', secName: 'Cutting Section', cat: 'MACHINE_OPERATION', audience: 'Spreaders & Cutting Operators', trainer: 'Md. Abdul Halim' },
    { code: 'TRN-MTL-008', title: 'Hashima Metal Detector 9-Point Calibration & Metal-Free Packing', dept: 'Finishing & Packing', sec: 'FINISHING_PACKING', secName: 'Finishing & Packing', cat: 'SAFETY_COMPLIANCE', audience: 'Packing Operators & QA', trainer: 'Nasrin Akter' },
    { code: 'TRN-ZDH-009', title: 'ZDHC MRSL Chemical Handling & Spill Containment', dept: 'Washing & Lab', sec: 'FABRIC_LAB', secName: 'Fabric Lab', cat: 'CHEMICAL_ENVIRONMENTAL', audience: 'Wash Plant & Lab Technicians', trainer: 'Engr. Rashedul Karim' },
    { code: 'TRN-MNT-010', title: 'Direct-Drive Servo Hook Timing & Oil-Stain Prevention', dept: 'Maintenance', sec: 'MAINTENANCE_SAFETY', secName: 'Maintenance & Safety', cat: 'MACHINE_OPERATION', audience: 'Floor Mechanics & Technicians', trainer: 'Md. Mizanur Rahman' },
  ];

  const trainingCourses: TrainingMatrixItem[] = trainingTopics.map((t, i) => ({
    id: `trn-demo-${i + 1}`,
    courseCode: t.code,
    title: t.title,
    targetAudience: t.audience,
    trainerName: t.trainer,
    frequency: i % 3 === 0 ? 'QUARTERLY' : i % 3 === 1 ? 'SEMI_ANNUAL' : 'ANNUAL',
    trainedCount: 18 + i * 4,
    passRatePercent: 91 + (i % 8),
    nextScheduledDate: isoDateOffset(7 + i * 9),
    status: i < 6 ? 'COMPLETED' : i < 9 ? 'SCHEDULED' : 'IN_PROGRESS',
    department: t.dept,
    section: t.secName,
    scheduledDay: 'Wednesday',
    timeSlot: '14:30 - 16:30',
    category: t.cat,
    durationHours: 2,
    venue: 'Unit 01 QMS Training Academy',
    maxCapacity: 35,
    syllabusTopics: ['Standard Requirements', 'Hands-On Floor Demo', 'Defect Identification', 'Competency Assessment'],
    isoClause: 'ISO 9001:2026 Clause 7.2',
    examPaperId: `exam-demo-${i + 1}`,
    examCode: `EXM-2026-${String(101 + i)}`,
    latestEvaluationId: `eval-demo-${i + 1}`,
    createdAt: '2026-01-10T00:00:00.000Z',
    updatedAt: isoDateTimeOffset(-10),
  }));

  const trainingExams: TrainingExamPaper[] = trainingTopics.map((t, i) => ({
    id: `exam-demo-${i + 1}`,
    examCode: `EXM-2026-${String(101 + i)}`,
    title: `Competency Assessment — ${t.title}`,
    courseCode: t.code,
    courseTitle: t.title,
    targetDepartment: t.dept,
    durationMinutes: 30,
    totalMarks: 100,
    passingPercentage: 80,
    questions: [
      { id: `q-${i}-1`, questionNumber: 1, questionText: `What is the primary acceptance threshold defined under ${t.title}?`, type: 'MCQ', options: ['Per Buyer & ISO 9001:2026 Standard', 'Supervisor Discretion', 'No Limit', 'Optional'], correctAnswer: 'Per Buyer & ISO 9001:2026 Standard', points: 25 },
      { id: `q-${i}-2`, questionNumber: 2, questionText: 'What is the immediate containment action when a critical defect is spotted?', type: 'MCQ', options: ['Stop line & quarantine lot immediately', 'Continue until shift end', 'Ignore if <5 pcs', 'Ship anyway'], correctAnswer: 'Stop line & quarantine lot immediately', points: 25 },
      { id: `q-${i}-3`, questionNumber: 3, questionText: 'Where must all live floor inspection & calibration readings be logged?', type: 'MCQ', options: ['Garments QMS ERP live module', 'Loose scrap paper', 'Verbal handover only', 'Nowhere'], correctAnswer: 'Garments QMS ERP live module', points: 25 },
      { id: `q-${i}-4`, questionNumber: 4, questionText: 'All trainees must achieve at least 80% score to receive competency certification.', type: 'TRUE_FALSE', options: ['True', 'False'], correctAnswer: 'True', points: 25 },
    ],
    instructions: 'Answer all questions clearly. Minimum 80% required for ISO 9001:2026 Clause 7.2 certification.',
    status: 'ACTIVE',
    createdBy: t.trainer,
    createdAt: '2026-01-12T00:00:00.000Z',
    updatedAt: isoDateTimeOffset(-20),
  }));

  const trainingEvaluations: TrainingEvaluationRecord[] = trainingTopics.map((t, i) => ({
    id: `eval-demo-${i + 1}`,
    evaluationCode: `EVL-2026-${String(201 + i)}`,
    trainingId: `trn-demo-${i + 1}`,
    courseCode: t.code,
    courseTitle: t.title,
    sessionDate: isoDateOffset(-25 + i * 2),
    trainerName: t.trainer,
    evaluatorName: 'Tania Ahmed',
    evaluatorTitle: 'Senior QA Manager',
    totalAttendees: 20,
    passedCount: 19,
    failedCount: 1,
    averageScorePercent: 91 + (i % 7),
    trainees: [
      { id: `ta-${i}-1`, employeeId: 'VG-QC-101', name: 'Rafiqul Islam', designation: 'Lead QC Inspector', department: t.dept, attendanceStatus: 'PRESENT', examScorePercent: 96, passed: true },
      { id: `ta-${i}-2`, employeeId: 'VG-QC-102', name: 'Sadia Afrin', designation: 'Inline QC', department: t.dept, attendanceStatus: 'PRESENT', examScorePercent: 92, passed: true },
      { id: `ta-${i}-3`, employeeId: 'VG-SEW-108', name: 'Md. Liton Mia', designation: 'Line Chief', department: t.dept, attendanceStatus: 'PRESENT', examScorePercent: 88, passed: true },
    ],
    trainerRemarks: 'High floor engagement; practical floor simulation verified.',
    competencyCertified: true,
    status: 'VERIFIED',
    updatedAt: isoDateTimeOffset(-12),
  }));

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October'];
  const trainingAnnualSchedule: AnnualTrainingScheduleItem[] = trainingTopics.map((t, i) => ({
    id: `tsch-demo-${i + 1}`,
    scheduleCode: `SCH-2026-${String(i + 1).padStart(2, '0')}`,
    month: months[i % months.length],
    monthIndex: i,
    dayOfWeek: 'Wednesday',
    date: `2026-${String(i + 1).padStart(2, '0')}-15`,
    timeSlot: '14:30 - 16:30',
    durationHours: 2,
    section: t.sec,
    sectionName: t.secName,
    courseCode: t.code,
    topicTitle: t.title,
    trainerName: t.trainer,
    venue: 'Unit 01 QMS Training Academy',
    targetSeats: 30,
    status: i < 5 ? 'COMPLETED' : i < 8 ? 'SCHEDULED' : 'UPCOMING',
    mandatoryFor: t.audience,
    notes: 'Annual ISO 9001:2026 Clause 7.2 factory competency calendar.',
  }));

  // 5.13 Meeting Minutes (>= 10), Factory Events (>= 10), Communication Notices (>= 10)
  const meetingTopics = [
    'Monthly ISO 9001:2026 Management Review Meeting (MRM)',
    'Weekly Buyer Order TNA & Ex-Factory Shipment Sync',
    'Daily Floor DHU & Top-5 Defect Reduction Standup',
    'CAPA Review Board & Root Cause Closure Sign-Off',
    'Sub-Supplier Fabric 4-Point Quality Performance Review',
    'Pre-Audit Readiness Briefing — Buyer Technical Audit',
    'Preventive Maintenance & Machine Downtime Review',
    'In-House Lab Calibration & Testing Turnaround Sync',
    'Broken Needle & Metal-Free Zone Zero-Tolerance Review',
    'Q3 Quality Goals & Operator Training Competency Review',
  ];
  const meetingMinutes: MeetingMinutesItem[] = meetingTopics.map((title, i) => {
    const ord = buyerOrders[i % buyerOrders.length];
    return {
      id: `mom-demo-${i + 1}`,
      meetingCode: `MOM-2026-${String(301 + i)}`,
      title,
      meetingDate: isoDateOffset(-20 + i * 2),
      meetingTime: '10:00',
      durationMinutes: 60,
      venue: i % 2 === 0 ? 'HQ Board Room' : 'Unit 01 QA Conference Room',
      meetingType: i === 0 ? 'MANAGEMENT_REVIEW' : i % 3 === 0 ? 'BUYER_QUALITY_REVIEW' : 'WEEKLY_QMS',
      chairperson: i % 2 === 0 ? 'Admin User' : 'Tania Ahmed',
      scribeName: 'Nadia Islam',
      buyerName: ord.buyerName,
      orderPoNumber: ord.orderNumber,
      styleNumber: ord.styleNumber,
      attendeesCount: 8 + (i % 5),
      attendees: [
        { id: `att-${i}-1`, name: 'Admin User', organization: 'FACTORY', role: 'Director of QMS', department: 'Executive', attendanceStatus: 'PRESENT', signatureConfirmed: true },
        { id: `att-${i}-2`, name: 'Tania Ahmed', organization: 'FACTORY', role: 'Senior QA Manager', department: 'Quality Assurance', attendanceStatus: 'PRESENT', signatureConfirmed: true },
        { id: `att-${i}-3`, name: 'Engr. Mahmudul Hasan', organization: 'FACTORY', role: 'GM Production', department: 'Production', attendanceStatus: 'PRESENT', signatureConfirmed: true },
        { id: `att-${i}-4`, name: 'Nadia Islam', organization: 'FACTORY', role: 'Head of Merchandising', department: 'Merchandising', attendanceStatus: 'PRESENT', signatureConfirmed: true },
      ],
      agenda: `Review live ERP KPIs, ${ord.orderNumber} (${ord.buyerName}) delivery & quality risk status, and open CAPA deadlines.`,
      discussionNotes: [
        `Reviewed current efficiency & DHU trend for ${ord.styleNumber}.`,
        'Confirmed all inline QC tablets syncing hourly reports cleanly.',
        'Assigned follow-up owners with strict closure target dates.',
      ],
      actionItems: [
        { id: `act-${i}-1`, task: `Verify CAPA closure & re-check DHU on ${ord.orderNumber}`, assignee: 'Tania Ahmed', department: 'Quality Assurance', dueDate: isoDateOffset(5 + i), priority: 'HIGH', completed: i < 4 },
        { id: `act-${i}-2`, task: `Confirm bulk trims & packing ratio readiness for ${ord.styleNumber}`, assignee: 'Nadia Islam', department: 'Merchandising', dueDate: isoDateOffset(7 + i), priority: 'MEDIUM', completed: i < 3 },
      ],
      status: i < 5 ? 'CLOSED' : 'ACTIONS_PENDING',
      preparedBy: 'Nadia Islam',
      approvedBy: 'Admin User',
      targetClosureDate: isoDateOffset(10 + i),
      createdAt: isoDateTimeOffset(-48),
      updatedAt: isoDateTimeOffset(-6),
    };
  });

  const eventSpecs: Array<{ title: string; type: FactoryEventItem['type']; loc: string; offset: number; status: FactoryEventItem['status'] }> = [
    { title: 'Inditex / Zara Technical QA Delegation Visit', type: 'BUYER_VISIT', loc: 'Unit 01 & Show Room', offset: 6, status: 'UPCOMING' },
    { title: 'ISO 9001:2026 Annual Surveillance Audit (BSI)', type: 'AUDIT_INSPECTION', loc: 'HQ & Unit 01/02', offset: 14, status: 'UPCOMING' },
    { title: 'Factory Quality Awareness Week & Zero-Defect Drive', type: 'QUALITY_MONTH', loc: 'All Sewing & Finishing Floors', offset: 2, status: 'IN_PROGRESS' },
    { title: 'Marks & Spencer Autumn/Winter 2027 Bulk PPM', type: 'PRE_PRODUCTION_MEETING', loc: 'Unit 01 Sample Room', offset: 4, status: 'UPCOMING' },
    { title: 'Scheduled Boiler & Servo Generator Preventive Shutdown', type: 'MAINTENANCE_SHUTDOWN', loc: 'Utility & Maintenance Block', offset: 11, status: 'UPCOMING' },
    { title: 'Uniqlo / Fast Retailing Senior QC Walkthrough', type: 'BUYER_VISIT', loc: 'Unit 01 Sewing Lines 01–09', offset: 19, status: 'UPCOMING' },
    { title: 'RSC Quarterly Fire Evacuation & Hydrant Drill', type: 'AUDIT_INSPECTION', loc: 'Main Factory Assembly Yard', offset: -4, status: 'CONCLUDED' },
    { title: 'H&M Sustainability & Higg FEM Verification Visit', type: 'BUYER_VISIT', loc: 'Washing & ETP Plant', offset: -9, status: 'CONCLUDED' },
    { title: 'Intertek Lab ISO 17025 Annual Calibration Drive', type: 'AUDIT_INSPECTION', loc: 'Unit 01 Textile Lab', offset: 25, status: 'UPCOMING' },
    { title: 'Next Retail UK Kids-Wear Metal-Free Protocol Review', type: 'PRE_PRODUCTION_MEETING', loc: 'Unit 02 Packing Zone', offset: 16, status: 'UPCOMING' },
  ];
  const factoryEvents: FactoryEventItem[] = eventSpecs.map((e, i) => {
    const b = buyers[i % buyers.length];
    return {
      id: `evt-demo-${i + 1}`,
      eventCode: `EVT-2026-${String(101 + i)}`,
      title: e.title,
      type: e.type,
      eventDate: isoDateOffset(e.offset),
      endDate: isoDateOffset(e.offset + 1),
      timeSlot: '09:30 - 16:00',
      location: e.loc,
      leadOrganizer: i % 2 === 0 ? 'Admin User' : 'Tania Ahmed',
      buyerName: b.name,
      department: 'Quality Assurance & Compliance',
      priority: i < 3 ? 'CRITICAL' : 'HIGH',
      status: e.status,
      description: `Scheduled factory milestone coordinated with ${b.name} and internal QMS leadership.`,
      readinessPercentage: e.status === 'CONCLUDED' ? 100 : 82 + (i % 15),
      attendeesCount: 12 + i * 2,
      createdAt: isoDateTimeOffset(-120),
      updatedAt: isoDateTimeOffset(-10),
    };
  });

  const noticeSpecs: Array<{ title: string; urgency: CommunicationNotice['urgency']; dept: string; body: string }> = [
    { title: 'Mandatory ISO 9001:2026 Clause 8.5 First-Off 5-Pc Sign-Off', urgency: 'HIGH_PRIORITY', dept: 'All Sewing Lines', body: 'Effective immediately, no sewing line may start bulk run after style changeover without a signed 5-piece first-off QA check logged in ERP.' },
    { title: 'Updated Hashima Metal Detector 2-Hourly 9-Point Test Log', urgency: 'HIGH_PRIORITY', dept: 'Finishing & Packing', body: 'All packing shifts must verify 1.0mm Ferrous detection across all 9 belt zones every 2 hours and retain test strips.' },
    { title: 'Monsoon Carton Moisture Control (<12% MC & <65% RH)', urgency: 'HIGH_PRIORITY', dept: 'Warehouse & Logistics', body: 'Dehumidifiers must remain active 24/7 in Finished Goods store; inspect carton moisture before loading export containers.' },
    { title: 'Inditex / Zara Summer 2027 Shade Band Approval Reminder', urgency: 'STANDARD', dept: 'Cutting & Fabric Store', body: 'Ensure approved D65 shade band cards are clipped to every cut bundle prior to sewing input.' },
    { title: 'Updated Needle Exchange Register — Zero Unaccounted Tips', urgency: 'HIGH_PRIORITY', dept: 'Sewing & QA', body: 'Broken needle fragments must be taped to the shift card; missing tips require mandatory metal detection sweep of surrounding 2m radius.' },
    { title: 'Monthly 5S Floor Housekeeping Competition Results', urgency: 'INFO', dept: 'All Departments', body: 'Congratulations to Line 09 and Finishing Line A for scoring 96% in this month 5S lean factory audit!' },
    { title: 'Bulk PO Excel/Copy-Paste Import Now Live in ERP', urgency: 'INFO', dept: 'Merchandising', body: 'Merchandisers can now upload 200+ POs directly from Excel or paste from Google Sheets inside Buyer & Order Management.' },
    { title: 'Calibration Drive Scheduled for Lab & Pull-Force Testers', urgency: 'HIGH_PRIORITY', dept: 'Fabric Lab & QA', body: 'Intertek ISO 17025 metrology engineers will visit next week; submit all portable gauges to Lab Incharge by Monday 09:00.' },
    { title: 'Weekly Preventive Maintenance Window — Unit 02 Lines 07–08', urgency: 'STANDARD', dept: 'Maintenance & Production', body: 'Routine servo calibration and hook timing checks scheduled Saturday 17:00–19:00.' },
    { title: 'Texpedia Knowledge Base — Share Your Best Floor Fixes', urgency: 'INFO', dept: 'All Staff', body: 'Log your proven stitch-tension, wash-shrinkage, and machine troubleshooting guides in Texpedia under your verified ERP profile.' },
  ];
  const communicationNotices: CommunicationNotice[] = noticeSpecs.map((n, i) => {
    const ord = buyerOrders[i % buyerOrders.length];
    return {
      id: `ntc-demo-${i + 1}`,
      noticeNumber: `NTC-2026-${String(401 + i)}`,
      title: n.title,
      urgency: n.urgency,
      category: i < 2 ? 'QUALITY_FLASH' : i % 3 === 0 ? 'COMPLIANCE_SAFETY' : 'OPERATIONAL_CIRCULAR',
      author: i % 2 === 0 ? 'Admin User' : 'Tania Ahmed',
      authorRole: i % 2 === 0 ? 'Director of QMS' : 'Senior QA Manager',
      targetDepartment: n.dept,
      targetAudience: [n.dept, 'Quality Assurance'],
      publishedDate: isoDateOffset(-10 + i),
      effectiveUntil: isoDateOffset(30 + i * 5),
      content: n.body,
      actionRequired: 'Acknowledge receipt and brief floor team during morning standup.',
      isRead: i < 5,
      status: 'PUBLISHED',
      buyerRef: ord.buyerName,
      orderRef: ord.orderNumber,
      styleRef: ord.styleNumber,
      totalRecipientsCount: 45,
      acknowledgedCount: 34 + (i % 10),
      pinned: i < 2,
      createdAt: isoDateTimeOffset(-120 + i * 10),
      updatedAt: isoDateTimeOffset(-8),
    };
  });

  // 5.14 Texpedia Posts (>= 10, authored by REAL DEMO_USERS with real viewer/upvote/comment metadata!)
  const realUsers = DEMO_USERS;
  const texSpecs: Array<{
    title: string;
    cat: TexpediaPost['category'];
    tags: string[];
    summary: string;
    content: string;
    verified: boolean;
  }> = [
    {
      title: 'Eliminating Needle Cutting Holes on 180 GSM Single Jersey Knits',
      cat: 'SEWING_MACHINERY',
      tags: ['Ballpoint Needle', 'Single Jersey', 'Needle Holes'],
      summary: 'Switch to SES 70/10 medium ballpoint needles, inspect throat plate burrs, and cap speed at 3,800 SPM to drop needle cuts to 0%.',
      content: 'Root Cause: Sharp-point needles sever cotton loops when fabric moisture drops below 6%.\n\nStep-by-Step Floor Fix:\n1. Replace standard R-point needles with SES (Light Ballpoint) size 70/10 or 75/11.\n2. Polish throat plate hole and feed dog teeth with fine emery cord.\n3. Verify fabric conditioning humidity is 60–65% RH before cutting.\n4. Run 10-piece stretch test after every 4 hours of sewing.',
      verified: true,
    },
    {
      title: 'Fixing Skip Stitches on Heavy Denim Waistband & Cross Seams',
      cat: 'SEWING_MACHINERY',
      tags: ['Skip Stitch', 'Denim', 'Hook Timing'],
      summary: 'Set rotary hook-to-needle clearance to 0.05mm, use 110/18 titanium needles, and balance presser foot compensating spring.',
      content: 'When crossing 6-ply denim seams, needle deflection pulls the thread loop away from the hook point.\n\nFloor Solution:\n1. Upgrade needle to Groz-Beckert SAN 6 / 110/18.\n2. Re-time rotary hook clearance to 0.05mm when needle rises 2.2mm from BDC.\n3. Use hinged compensating presser foot to prevent climbing jump.\n4. Log post-fix test in Machine Maintenance module.',
      verified: true,
    },
    {
      title: 'Preventing Side-Seam Twisting (Spirality) in Knit T-Shirts After Wash',
      cat: 'FABRIC_WEAVING',
      tags: ['Spirality', 'Shrinkage', 'Fabric Relaxation'],
      summary: 'Enforce 24-hour tensionless fabric relaxation and verify knit yarn twist balance (<3% spirality per ISO 16322) during Incoming QC.',
      content: 'Spirality above 3% causes buyer rejection during wash testing.\n\nPrevention Checklist:\n1. Reject rolls exceeding 3.0% spirality at Incoming QC wash test.\n2. Relax tubular & open-width jersey rolls 24h flat before spreading.\n3. Zero-tension spreading on Gerber table with relaxed end-catchers.\n4. Match differential feed ratio (1.1:1) on 4-thread overlock.',
      verified: true,
    },
    {
      title: 'Controlling Center-to-Selvedge Shade Variation Under D65 Lightbox',
      cat: 'DYEING_WASHING',
      tags: ['Shade Band', 'Delta-E', 'D65 Lightbox'],
      summary: 'Group dye rolls by CMC Delta-E <0.8 and enforce 100% sequential bundle numbering from cutting through sewing.',
      content: 'Mixing shade bands A and B on the same garment creates sleeve-to-body shading defects.\n\nBest Practice:\n1. Cut 15cm blanket strips from head, middle, and tail of every roll.\n2. Evaluate under VeriVide D65 and TL84 light sources.\n3. Segregate into Band A / B / C and never mix bands in one lay.\n4. Audit bundle stickers at inline sewing every hour.',
      verified: true,
    },
    {
      title: 'Passing ASTM F963 90N Snap Button Pull-Force Test Every Time',
      cat: 'QUALITY_AUDIT',
      tags: ['Pull Test', 'Snap Button', 'Kids Safety'],
      summary: 'Calibrate pneumatic press dwell time, verify backing interlining, and run 2-hourly Imada 90N pull checks.',
      content: 'Kids and infant garments carry zero tolerance for detachable hardware.\n\nControl Steps:\n1. Use double-layer non-woven fusible interlining behind every prong snap.\n2. Check air line pressure at 0.55 MPa before shift start.\n3. Test 3 samples every 2 hours on Imada DST-500N gauge (hold 90N for 10 seconds).\n4. Log pull readings directly into Lab Testing & Calibration modules.',
      verified: true,
    },
    {
      title: 'Zero-Puckering Formula for Lightweight 145 GSM Cotton Oxford Shirts',
      cat: 'SEWING_MACHINERY',
      tags: ['Seam Puckering', 'Oxford Shirt', 'SPI'],
      summary: 'Use fine core-spun Tkt 120 thread, 14–15 SPI, light presser foot tension, and minimum 75/11 needle size.',
      content: 'Structural jamming occurs when thick thread displaces fine warp yarns.\n\nProven Settings:\n1. Thread: Coats Epic Tkt 120 or 150.\n2. Needle: Slim 75/11 sharp point.\n3. Bobbin tension: Just enough to hold bobbin case weight (20–25g).\n4. Feed dog height: 0.7mm with fine 24-teeth-per-inch pitch.',
      verified: false,
    },
    {
      title: 'Quick Guide to ISO 2859-1 Level II Sample Size & AQL 2.5/4.0 Tables',
      cat: 'QUALITY_AUDIT',
      tags: ['ISO 2859-1', 'AQL 2.5', 'Final Inspection'],
      summary: 'Practical reference for lot sizes 501–35,000 pcs with exact accept/reject thresholds for Critical, Major, and Minor defects.',
      content: 'Always draw cartons randomly from top, middle, and bottom tiers using square-root carton rule.\n\nQuick Ref:\n- Lot 1,201–3,200 → Code K → Sample 125 → Major 7/8, Minor 10/11\n- Lot 3,201–10,000 → Code L → Sample 200 → Major 10/11, Minor 14/15\n- Lot 10,001–35,000 → Code M → Sample 315 → Major 14/15, Minor 21/22\n- Critical Defects: ALWAYS 0 Accept / 1 Reject.',
      verified: true,
    },
    {
      title: 'Preventing Machine Oil Stains in High-Speed White Knit Sewing Lines',
      cat: 'TECHNICAL_TIPS',
      tags: ['Oil Stain', 'White Garments', 'Maintenance'],
      summary: 'Use semi-dry head Juki DDL-9000C machines, run 5-min scrap cloth warm-up after weekend, and inspect oil wick seals weekly.',
      content: 'Oil spots on optic white knits cause costly spot-gun rings and rework.\n\nFloor Protocol:\n1. Run white scrap fabric for 2 minutes every morning before touching bulk panels.\n2. Verify needle bar oil seal integrity during weekly PM.\n3. Keep solvent spot-cleaning guns calibrated with dry air filter.',
      verified: true,
    },
    {
      title: 'Export Carton Mould Prevention Checklist for Monsoon Sea Shipments',
      cat: 'FINISHING_PACKING',
      tags: ['Mould Prevention', 'Packing', 'Humidity'],
      summary: 'Keep carton moisture below 12%, store pallets 30cm off walls, and pack Micro-Pak anti-mould stickers inside sealed polybags.',
      content: 'Sea freight containers experience 40°C day-to-night condensation swings.\n\nPacking Rules:\n1. Garment moisture must be <9% and 5-ply carton <12% before sealing.\n2. Never pack garments warm directly off steam iron tables — cool 20 min first.\n3. Verify container roof for light pinholes and dry floor before loading.',
      verified: false,
    },
    {
      title: 'Mastering Collar & Placket Symmetry on Pique Polo Shirts',
      cat: 'CUTTING_PATTERN',
      tags: ['Polo Placket', 'Collar Symmetry', 'Workmanship'],
      summary: 'Use precision metal placket templates, heat-set fold lines, and verify placket box alignment within ±1.5mm tolerance.',
      content: 'Uneven placket lengths and wavy rib collars are top buyer defects on polos.\n\nSteps:\n1. Fuse 35 GSM tricot interlining evenly on both placket sides.\n2. Pre-crease using heated pneumatic placket folder.\n3. Mark center front & shoulder notches clearly in cutting.\n4. Check placket bottom box squareness at every 7-pc inline audit.',
      verified: true,
    },
  ];
  const texpediaPosts: TexpediaPost[] = texSpecs.map((tp, i) => {
    const authorUser = realUsers[i % realUsers.length];
    const commenterUser = realUsers[(i + 1) % realUsers.length];
    const createdDate = isoDateOffset(-14 + i);
    return {
      id: `post-demo-${i + 1}`,
      title: tp.title,
      category: tp.cat,
      tags: tp.tags,
      summary: tp.summary,
      content: tp.content,
      author: {
        userId: authorUser.id,
        name: authorUser.name,
        email: authorUser.email,
        role: authorUser.designation || authorUser.role,
        designation: authorUser.designation,
        department: authorUser.department,
        avatarUrl: authorUser.avatarUrl,
        badges: authorUser.isSuperAdmin ? ['Verified Admin'] : ['QA Contributor'],
      },
      images: [],
      upvotesCount: 4 + (i % 6),
      upvotedByUserIds: [authorUser.id, commenterUser.id],
      bookmarkedByUserIds: i % 2 === 0 ? [authorUser.id] : [],
      isVerifiedSolution: tp.verified,
      verifiedBy: tp.verified ? 'Tania Ahmed' : undefined,
      isPinned: i < 2,
      viewsCount: 14 + i * 3,
      viewedByUsers: [
        {
          userId: authorUser.id,
          name: authorUser.name,
          role: authorUser.role,
          department: authorUser.department,
          viewedAt: isoDateTimeOffset(-36 + i * 2),
        },
        {
          userId: commenterUser.id,
          name: commenterUser.name,
          role: commenterUser.role,
          department: commenterUser.department,
          viewedAt: isoDateTimeOffset(-12 + i),
        },
      ],
      createdAt: `${createdDate} 10:${String(15 + i * 3).padStart(2, '0')}`,
      updatedAt: `${createdDate} 11:00`,
      comments: [
        {
          id: `cmt-demo-${i + 1}-1`,
          authorId: commenterUser.id,
          authorName: commenterUser.name,
          authorRole: commenterUser.designation || commenterUser.role,
          authorEmail: commenterUser.email,
          authorAvatar: commenterUser.avatarUrl,
          department: commenterUser.department,
          timestamp: `${createdDate} 14:20`,
          content: `Applied this exact fix on ${productionLines[i % productionLines.length].name} — reduced defects by over 60% in one shift!`,
          likesCount: 3,
          likedByUserIds: [authorUser.id],
          isAcceptedAnswer: i % 2 === 0,
        },
      ],
    };
  });

  // 5.15 Audit Logs (>= 15 realistic ERP activity trail events)
  const auditLogs: AuditLog[] = [
    ...buyerOrders.slice(0, 5).map((ord, i) => ({
      id: `alog-demo-ord-${i + 1}`,
      action: 'CREATE_BUYER_ORDER',
      entity: 'BuyerOrder',
      entityId: ord.id,
      entityCode: ord.orderNumber,
      moduleName: 'Buyer Order Management',
      performedBy: 'Admin User',
      userRole: 'Super Admin',
      userId: 'usr_admin',
      timestamp: isoDateTimeOffset(-72 + i * 4),
      details: `Registered PO ${ord.orderNumber} (${ord.buyerName} — ${ord.styleNumber}, ${ord.orderQuantity.toLocaleString()} pcs)`,
    })),
    ...inspections.slice(0, 5).map((insp, i) => ({
      id: `alog-demo-insp-${i + 1}`,
      action: 'CREATE_INSPECTION',
      entity: 'InspectionRecord',
      entityId: insp.id,
      entityCode: insp.inspectionCode || insp.id,
      moduleName: 'Quality Inspection',
      performedBy: insp.inspectorName || 'Rafiqul Islam',
      userRole: 'Inspector',
      userId: insp.inspectorId || 'usr_inspector',
      timestamp: isoDateTimeOffset(-48 + i * 3),
      details: `Logged ${insp.inspectionType} inspection for ${insp.orderNumber} — Result: ${insp.status}`,
    })),
    ...auditRecords.slice(0, 5).map((aud, i) => ({
      id: `alog-demo-aud-${i + 1}`,
      action: 'COMPLETE_AUDIT',
      entity: 'QualityAudit',
      entityId: aud.id,
      entityCode: aud.auditCode,
      moduleName: 'Audit Management',
      performedBy: aud.auditorName,
      userRole: 'QC Manager',
      userId: 'usr_qa',
      timestamp: isoDateTimeOffset(-24 + i * 2),
      details: `Completed ${aud.standard} audit (${aud.auditCode}) — Score ${aud.scorePercentage}% (${aud.verdict})`,
    })),
  ];

  // =========================================================================
  // ASSEMBLE COMPLETE LINKED DEMO SNAPSHOT
  // =========================================================================
  const nextSnapshot = {
    ...rawSnap,
    version: 2,
    lastSavedAt: new Date().toISOString(),
    buyerOrders,
    inventory,
    inspections,
    productionRecords,
    productionOrders: productionRecords,
    auditLogs,
    modulesData: {
      ...existingMd,
      buyer_orders: buyerOrders,
      erp_buyers_list: buyers,
      sub_suppliers: suppliers,
      production_units: productionUnits,
      production_floors: productionFloors,
      production_sections: productionSections,
      production_lines: productionLines,
      production_defects: productionDefects,
      production_records: productionRecords,
      defects_library: defectsLibrary,
      ppm_meetings: ppmMeetings,
      inventory_receive_records: receiveRecords,
      inventory_issue_records: issueRecords,
      incoming_qc_lots: incomingQcLots,
      testing_records: testingRecords,
      calibration_devices: calibrationDevices,
      kpi_metrics: kpiMetrics,
      quality_goals: qualityGoals,
      audit_types: auditTypes,
      audit_questions: auditQuestions,
      audit_records: auditRecords,
      capa_records: capaRecords,
      customer_complaints: customerComplaints,
      root_cause_cases: rootCauseCases,
      risk_assessment: riskAssessment,
      traceability_records: traceabilityRecords,
      factory_certificates: factoryCertificates,
      controlled_documents: controlledDocuments,
      sop_library: sopLibrary,
      quality_manual_chapters: qualityManualChapters,
      procedure_library: procedureLibrary,
      process_flow_library: processFlowLibrary,
      organogram_nodes: organogramNodes,
      job_descriptions: jobDescriptions,
      training_courses: trainingCourses,
      training_exams: trainingExams,
      training_evaluations: trainingEvaluations,
      training_annual_schedule: trainingAnnualSchedule,
      meeting_minutes: meetingMinutes,
      factory_events: factoryEvents,
      communication_notices: communicationNotices,
      texpedia_posts: texpediaPosts,
      machine_master: machineMaster,
      preventive_maintenance: preventiveMaintenance,
      breakdown_repairs: breakdownRepairs,
    },
  };

  // =========================================================================
  // REFERENTIAL INTEGRITY & MINIMUM-10 VALIDATION SUITE
  // =========================================================================
  const errors: string[] = [];

  const min10Checks: Array<[string, any[]]> = [
    ['buyerOrders', nextSnapshot.buyerOrders],
    ['inventory', nextSnapshot.inventory],
    ['inspections', nextSnapshot.inspections],
    ['productionRecords', nextSnapshot.productionRecords],
    ['auditLogs', nextSnapshot.auditLogs],
    ['erp_buyers_list', nextSnapshot.modulesData.erp_buyers_list],
    ['sub_suppliers', nextSnapshot.modulesData.sub_suppliers],
    ['production_lines', nextSnapshot.modulesData.production_lines],
    ['defects_library', nextSnapshot.modulesData.defects_library],
    ['ppm_meetings', nextSnapshot.modulesData.ppm_meetings],
    ['inventory_receive_records', nextSnapshot.modulesData.inventory_receive_records],
    ['inventory_issue_records', nextSnapshot.modulesData.inventory_issue_records],
    ['incoming_qc_lots', nextSnapshot.modulesData.incoming_qc_lots],
    ['testing_records', nextSnapshot.modulesData.testing_records],
    ['calibration_devices', nextSnapshot.modulesData.calibration_devices],
    ['kpi_metrics', nextSnapshot.modulesData.kpi_metrics],
    ['quality_goals', nextSnapshot.modulesData.quality_goals],
    ['audit_types', nextSnapshot.modulesData.audit_types],
    ['audit_questions', nextSnapshot.modulesData.audit_questions],
    ['audit_records', nextSnapshot.modulesData.audit_records],
    ['capa_records', nextSnapshot.modulesData.capa_records],
    ['customer_complaints', nextSnapshot.modulesData.customer_complaints],
    ['root_cause_cases', nextSnapshot.modulesData.root_cause_cases],
    ['risk_assessment', nextSnapshot.modulesData.risk_assessment],
    ['traceability_records', nextSnapshot.modulesData.traceability_records],
    ['factory_certificates', nextSnapshot.modulesData.factory_certificates],
    ['controlled_documents', nextSnapshot.modulesData.controlled_documents],
    ['sop_library', nextSnapshot.modulesData.sop_library],
    ['quality_manual_chapters', nextSnapshot.modulesData.quality_manual_chapters],
    ['procedure_library', nextSnapshot.modulesData.procedure_library],
    ['process_flow_library', nextSnapshot.modulesData.process_flow_library],
    ['organogram_nodes', nextSnapshot.modulesData.organogram_nodes],
    ['job_descriptions', nextSnapshot.modulesData.job_descriptions],
    ['training_courses', nextSnapshot.modulesData.training_courses],
    ['training_exams', nextSnapshot.modulesData.training_exams],
    ['training_evaluations', nextSnapshot.modulesData.training_evaluations],
    ['training_annual_schedule', nextSnapshot.modulesData.training_annual_schedule],
    ['meeting_minutes', nextSnapshot.modulesData.meeting_minutes],
    ['factory_events', nextSnapshot.modulesData.factory_events],
    ['communication_notices', nextSnapshot.modulesData.communication_notices],
    ['texpedia_posts', nextSnapshot.modulesData.texpedia_posts],
    ['machine_master', nextSnapshot.modulesData.machine_master],
    ['preventive_maintenance', nextSnapshot.modulesData.preventive_maintenance],
    ['breakdown_repairs', nextSnapshot.modulesData.breakdown_repairs],
  ];

  for (const [name, arr] of min10Checks) {
    if (!Array.isArray(arr) || arr.length < 10) {
      errors.push(`Module "${name}" has only ${arr?.length ?? 0} records (required >= 10)`);
    }
  }

  // Referential link checks
  const poSet = new Set(buyerOrders.map((o) => o.orderNumber));
  const machineIdSet = new Set(machineMaster.map((m) => m.machineId));
  const lineNameSet = new Set(productionLines.map((l) => l.name));
  const activeSelectablePos = buyerOrders.filter(
    (o) => o.status !== 'FINAL_AUDIT_PASS' && o.status !== 'SHIPPED'
  );
  if (activeSelectablePos.length < 5) {
    errors.push(`Expected >= 5 active selectable Buyer Orders for entry dropdowns, found ${activeSelectablePos.length}`);
  }
  for (const pm of preventiveMaintenance) {
    if (!machineIdSet.has(pm.machineId)) errors.push(`PM ${pm.pmCode} references missing machine ${pm.machineId}`);
  }
  for (const bd of breakdownRepairs) {
    if (!machineIdSet.has(bd.machineId)) errors.push(`Breakdown ${bd.breakdownTicket} references missing machine ${bd.machineId}`);
  }
  for (const trc of traceabilityRecords) {
    if (trc.poNumber && !poSet.has(trc.poNumber)) errors.push(`Traceability ${trc.id} references missing PO ${trc.poNumber}`);
    if (!lineNameSet.has(trc.sewingLine)) errors.push(`Traceability ${trc.id} references missing line ${trc.sewingLine}`);
  }

  if (errors.length > 0) {
    console.error('❌ Demo Seed Integrity Validation FAILED:\n - ' + errors.join('\n - '));
    process.exit(1);
  }

  // Write to lib/db/demo-seed-snapshot.json
  fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(nextSnapshot, null, 2), 'utf-8');
  const snapSizeMb = (fs.statSync(SNAPSHOT_PATH).size / (1024 * 1024)).toFixed(2);
  console.log(`✅ Wrote ${SNAPSHOT_PATH} (${snapSizeMb} MB)`);

  // Also refresh local data/erp-central-store.json preserving user accounts/roles/settings if present
  if (fs.existsSync(LOCAL_STORE_PATH)) {
    try {
      const localExisting = JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, 'utf-8'));
      const preservedKeys = [
        'erp_users_list',
        'erp_roles_matrix',
        'erp_totp_root_secret',
        'erp_active_sessions',
        'system_settings',
        'pdf_header_settings',
        'notification_config',
        'security_settings',
        'cloud_integration',
        'appearance_settings',
        'erp_setup_state',
      ];
      const preserved: Record<string, any> = {};
      for (const pk of preservedKeys) {
        if (localExisting?.modulesData?.[pk] !== undefined) {
          preserved[pk] = localExisting.modulesData[pk];
        }
      }
      const mergedLocal = {
        ...nextSnapshot,
        modulesData: {
          ...nextSnapshot.modulesData,
          ...preserved,
        },
      };
      fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(mergedLocal, null, 2), 'utf-8');
      console.log(`✅ Synced local central store (${LOCAL_STORE_PATH}) while preserving existing user/settings config.`);
    } catch (err) {
      console.warn('⚠️ Could not merge local central store:', err);
    }
  }

  console.log('\n📊 Verified Module Record Counts (ALL >= 10):');
  for (const [name, arr] of min10Checks) {
    console.log(`  - ${name.padEnd(28)} : ${arr.length}`);
  }
  console.log(`  - production_units             : ${productionUnits.length} (hierarchy)`);
  console.log(`  - production_floors            : ${productionFloors.length} (hierarchy)`);
  console.log(`  - production_sections          : ${productionSections.length} (canonical sections)`);
  console.log(`  - Active selectable POs        : ${activeSelectablePos.length} / ${buyerOrders.length}`);
}

main();
