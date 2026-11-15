// Types for Machine Maintenance Management Module

export type MachineCondition =
  | 'OPERATIONAL'
  | 'UNDER_MAINTENANCE'
  | 'BREAKDOWN'
  | 'STANDBY'
  | 'DECOMMISSIONED'
  | 'SCRAPPED';

export type MachineWarrantyStatus = 'UNDER_WARRANTY' | 'EXPIRED' | 'EXTENDED' | 'NOT_APPLICABLE';

export interface MachineMasterRecord {
  id: string;
  machineId: string; // Unique Machine ID (e.g. "MC-SEW-0101")
  machineName: string; // e.g. "Single Needle Lockstitch Direct Drive"
  machineType: string; // e.g. "Single Needle Lockstitch", "Overlock 4-Thread", etc.
  brand: string; // e.g. "Juki", "Brother", "Jack"
  model: string; // e.g. "DDL-9000C"
  serialNumber: string; // e.g. "SN-2024-88910"
  quantity?: number; // Total physical count/quantity of machine units (default 1)
  unit: string; // e.g. "Unit 1"
  floor: string; // e.g. "Floor 2"
  section: string; // e.g. "Sewing Floor", "Cutting Section", "Finishing"
  line: string; // e.g. "Line 04"
  purchaseDate: string; // YYYY-MM-DD
  supplier: string; // e.g. "Juki Machinery Singapore Pte"
  warrantyExpiryDate: string; // YYYY-MM-DD
  warrantyStatus: MachineWarrantyStatus;
  currentCondition: MachineCondition;
  purchasePriceUSD?: number;
  powerRating?: string; // e.g. "220V 550W Servo"
  airPressureRequired?: string; // e.g. "0.5 MPa"
  oilType?: string; // e.g. "Juki Defrix Oil No. 1 (ISO VG 10)"
  assignedOperator?: string;
  notes?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'VOIDED';
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy?: string;
}

// 11 Standard Checking Points for Garment Factory Machinery
export type CheckingPointStatus = 'PASS' | 'FAIL' | 'ADJUSTED' | 'NOT_CHECKED';

export interface CheckingPointItem {
  id: number;
  name: string;
  standardCriteria: string;
  status: CheckingPointStatus;
  remarks?: string;
  actionTaken?: string;
}

export type PMFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'USAGE_BASED';
export type PMStatus = 'SCHEDULED' | 'DUE' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE' | 'CANCELLED';
export type PMOverallResult = 'PASS' | 'PASS_WITH_REMARKS' | 'FAIL_NEEDS_REPAIR' | 'PENDING';

export interface PreventiveMaintenanceRecord {
  id: string;
  pmCode: string; // e.g. "PM-2026-0042"
  machineId: string; // Machine Master Reference
  machineName: string;
  machineType: string;
  location: {
    unit: string;
    floor: string;
    section: string;
    line: string;
  };
  frequency: PMFrequency;
  usageRunHoursThreshold?: number; // For usage-based PM
  currentRunHours?: number;
  dueDate: string; // YYYY-MM-DD
  completionDate?: string; // YYYY-MM-DD
  assignedTechnician: string;
  status: PMStatus;
  checkingPoints: CheckingPointItem[]; // 11 standard points
  overallResult: PMOverallResult;
  verifiedBy?: string;
  verificationDate?: string;
  nextScheduledDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

// Breakdown & Repair
export type FaultCategory =
  | 'MECHANICAL'
  | 'ELECTRICAL'
  | 'PNEUMATIC'
  | 'ELECTRONIC_SENSOR'
  | 'OPERATOR_ERROR'
  | 'FABRIC_JAM'
  | 'OTHER';

export type BreakdownPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL_LINE_STOP';

export type RepairStatus =
  | 'REPORTED'
  | 'ASSIGNED'
  | 'IN_REPAIR'
  | 'WAITING_SPARE_PARTS'
  | 'REPAIRED'
  | 'VERIFIED_CLOSED'
  | 'VOIDED';

export interface SparePartUsed {
  id: string;
  partName: string;
  partNumber: string;
  quantity: number;
  unitCostUSD: number;
  totalCostUSD: number;
}

export interface BreakdownRepairRecord {
  id: string;
  breakdownTicket: string; // e.g. "BD-2026-0189"
  machineId: string; // Machine Master Reference
  machineName: string;
  machineType: string;
  location: {
    unit: string;
    floor: string;
    section: string;
    line: string;
  };
  faultCategory: FaultCategory;
  faultDescription: string;
  priority: BreakdownPriority;
  reportedBy: string;
  reportedTime: string; // ISO datetime
  downtimeStart: string; // ISO datetime
  downtimeEnd?: string; // ISO datetime
  downtimeMinutes?: number; // Automatically calculated
  assignedMechanic: string;
  mechanicPhone?: string;
  rootCause?: string;
  repairAction?: string;
  sparePartsUsed: SparePartUsed[];
  laborCostUSD: number;
  sparePartsCostUSD: number;
  totalCostUSD: number;
  repairStatus: RepairStatus;
  verifiedBy?: string;
  verificationNotes?: string;
  verificationTimestamp?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

// KPI Dashboard Metrics
export interface MaintenanceKpiSummary {
  totalMachines: number;
  operationalMachines: number;
  underMaintenanceMachines: number;
  breakdownMachines: number;
  standbyMachines: number;
  machineAvailabilityPercent: number; // ((Operating hours - Downtime hours) / Operating hours) * 100
  totalDowntimeHours: number;
  totalDowntimeMinutes: number;
  totalBreakdownIncidents: number;
  activeLineStops: number;
  mtbfHours: number; // Mean Time Between Failures
  mttrHours: number; // Mean Time To Repair
  scheduledPmCount: number;
  completedPmCount: number;
  overduePmCount: number;
  pmCompliancePercent: number; // (Completed on time / Total due) * 100
  totalRepairCostUSD: number;
  totalSparePartsCostUSD: number;
  totalLaborCostUSD: number;
  categoryBreakdown: Record<FaultCategory, number>;
  sectionDowntimeMap: Record<string, number>;
}
