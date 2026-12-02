export interface ProductionUnit {
  id: string;
  name: string;
  unitCode: string;
  location: string;
  managerName?: string;
  status: 'ACTIVE' | 'INACTIVE';
  description?: string;
  createdAt?: string;
}

export interface ProductionFloor {
  id: string;
  name: string;
  floorCode: string;
  unitId?: string;
  unitName?: string;
  buildingName?: string;
  status: 'ACTIVE' | 'INACTIVE';
  description?: string;
  createdAt?: string;
}

export interface ProductionSection {
  id: string;
  name: string;
  sectionCode: string;
  unitId: string;
  unitName: string;
  floor?: string;
  inchargeName?: string;
  status: 'ACTIVE' | 'INACTIVE';
  description?: string;
  createdAt?: string;
  isSystemFixed?: boolean;
  linkedModules?: string[];
}

export interface ProductionLine {
  id: string;
  name: string;
  lineCode: string;
  unitId: string;
  unitName: string;
  sectionId: string;
  sectionName: string;
  floor?: string;
  lineChief: string; // Line Chief / Supervisor / Incharge
  qualityController: string; // Quality Controller / QC Auditor / Inspector
  targetCapacityPerHour?: number;
  operatorCount?: number;
  machineCount?: number;
  status: 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE';
  remarks?: string;
  createdAt?: string;
}

export type ProductionDefectCategory = 'Sewing' | 'Fabric' | 'Cutting' | 'Finishing' | 'Trims' | 'Packaging';
export type ProductionDefectSeverity = 'CRITICAL' | 'MAJOR' | 'MINOR';

export interface ProductionDefectItem {
  id: string;
  code: string;
  name: string;
  category: ProductionDefectCategory;
  severity: ProductionDefectSeverity;
  isCommon: boolean; // Show in quick tap-to-add
  description?: string;
  standardReworkTimeSec?: number;
  department?: string;
}
