'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  getProductionUnits,
  saveProductionUnits,
  getProductionSections,
  saveProductionSections,
  getProductionLines,
  saveProductionLines,
  getProductionFloors,
  saveProductionFloors,
} from '@/lib/db/production-management-store';
import {
  ProductionUnit,
  ProductionSection,
  ProductionLine,
  ProductionFloor,
} from '@/lib/types/production-management';

export interface SyncedUnitOption {
  id: string;
  code: string;
  name: string;
  label: string;
  location?: string;
}

export interface SyncedSectionOption {
  id: string;
  code: string;
  name: string;
  label: string;
  unitId?: string;
  unitName?: string;
}

export interface SyncedLineOption {
  id: string;
  code: string;
  name: string;
  label: string;
  unitId?: string;
  unitName?: string;
  sectionId?: string;
  sectionName?: string;
  floor?: string;
  machineCount?: number;
  sourceModule: 'Production' | 'Quality' | 'Standard';
}

export interface SyncedFloorOption {
  id: string;
  code: string;
  name: string;
  label: string;
  unitId?: string;
  unitName?: string;
  buildingName?: string;
}

// Fallback standard options if storage is uninitialized
const DEFAULT_UNITS = [
  'Unit 01 (Dhaka Complex)',
  'Unit 02 (Chittagong SEZ)',
  'Unit 03 (Ashulia Modern Plant)',
  'Unit 04 (Gazipur Export Zone)',
];

const DEFAULT_SECTIONS = [
  'Sewing Floor',
  'Cutting Section',
  'Finishing & Packing',
  'Industrial Washing',
  'Quality Assurance (AQL)',
  'End-Line 100% Quality Inspection',
  'Sample Development Room',
  'Maintenance & Engineering Workshop',
];

const DEFAULT_FLOORS = [
  'Ground Floor',
  'Floor 1 (Cutting & Preparation)',
  'Floor 2 (Sewing Lines)',
  'Floor 3 (Finishing & Inspection)',
  'Floor 4 (Executive & Sampling)',
  'Basement (Utility & Compressors)',
];

// Quality Inspection lines synced from Quality module
const QUALITY_INSPECTION_LINES: SyncedLineOption[] = [
  {
    id: 'qc-inline-01',
    code: 'QC-INL-01',
    name: 'Sewing In-Line Quality Gate 01',
    label: 'Sewing In-Line Quality Gate 01 [Quality Module]',
    sectionName: 'Quality Assurance (AQL)',
    sourceModule: 'Quality',
  },
  {
    id: 'qc-inline-02',
    code: 'QC-INL-02',
    name: 'Sewing In-Line Quality Gate 02',
    label: 'Sewing In-Line Quality Gate 02 [Quality Module]',
    sectionName: 'Quality Assurance (AQL)',
    sourceModule: 'Quality',
  },
  {
    id: 'qc-end-01',
    code: 'QC-END-01',
    name: 'End-Line 100% QC Station 01',
    label: 'End-Line 100% QC Station 01 [Quality Module]',
    sectionName: 'End-Line 100% Quality Inspection',
    sourceModule: 'Quality',
  },
  {
    id: 'qc-end-02',
    code: 'QC-END-02',
    name: 'End-Line 100% QC Station 02',
    label: 'End-Line 100% QC Station 02 [Quality Module]',
    sectionName: 'End-Line 100% Quality Inspection',
    sourceModule: 'Quality',
  },
  {
    id: 'qc-aql-01',
    code: 'QA-AQL-01',
    name: 'AQL Pre-Final Audit Station 01',
    label: 'AQL Pre-Final Audit Station 01 [Quality Module]',
    sectionName: 'Quality Assurance (AQL)',
    sourceModule: 'Quality',
  },
  {
    id: 'qc-defect-01',
    code: 'QC-DEF-01',
    name: 'Defect Alteration & Rework Bay 01',
    label: 'Defect Alteration & Rework Bay 01 [Quality Module]',
    sectionName: 'Quality Assurance (AQL)',
    sourceModule: 'Quality',
  },
];

/**
 * Normalizes name for loose matching (e.g. "Unit 1" matches "Unit 01 (Dhaka Complex)")
 */
function normalizeKey(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Retrieve all active factory units dynamically synced from Production & Quality modules
 */
export function getSyncedUnits(): SyncedUnitOption[] {
  try {
    const prodUnits = getProductionUnits();
    if (prodUnits && prodUnits.length > 0) {
      return prodUnits
        .filter((u) => u.status !== 'INACTIVE')
        .map((u) => ({
          id: u.id,
          code: u.unitCode,
          name: u.name,
          label: `${u.name} [${u.unitCode}]`,
          location: u.location,
        }));
    }
  } catch (err) {
    console.warn('Error fetching production units:', err);
  }

  return DEFAULT_UNITS.map((u, i) => ({
    id: `unit-${i + 1}`,
    code: `U-0${i + 1}`,
    name: u,
    label: u,
  }));
}

/**
 * Retrieve floors dynamically synced from Production Management store,
 * optionally prioritizing those associated with the selected unit.
 */
export function getSyncedFloors(selectedUnit?: string): string[] {
  let floors: string[] = [];

  try {
    const prodFloors = getProductionFloors();
    if (prodFloors && prodFloors.length > 0) {
      const activeFloors = prodFloors.filter((f) => f.status !== 'INACTIVE');
      if (selectedUnit) {
        const normUnit = normalizeKey(selectedUnit);
        const unitFloors = activeFloors.filter(
          (f) => !f.unitName || normalizeKey(f.unitName).includes(normUnit) || normUnit.includes(normalizeKey(f.unitName || ''))
        );
        const otherFloors = activeFloors.filter(
          (f) => f.unitName && !normalizeKey(f.unitName).includes(normUnit) && !normUnit.includes(normalizeKey(f.unitName || ''))
        );
        floors = [...unitFloors.map((f) => f.name), ...otherFloors.map((f) => f.name)];
      } else {
        floors = activeFloors.map((f) => f.name);
      }
    }
  } catch (err) {
    console.warn('Error fetching production floors:', err);
  }

  // Ensure unique list merged with defaults
  const uniqueFloors = new Set<string>();
  floors.forEach((f) => uniqueFloors.add(f));
  DEFAULT_FLOORS.forEach((f) => uniqueFloors.add(f));

  return Array.from(uniqueFloors);
}

/**
 * Retrieve sections dynamically synced from Production and Quality modules,
 * optionally filtered or prioritized by selected Unit.
 */
export function getSyncedSections(selectedUnit?: string): SyncedSectionOption[] {
  let sections: SyncedSectionOption[] = [];

  try {
    const prodSections = getProductionSections();
    if (prodSections && prodSections.length > 0) {
      sections = prodSections
        .filter((s) => s.status !== 'INACTIVE')
        .map((s) => ({
          id: s.id,
          code: s.sectionCode,
          name: s.name,
          label: `${s.name} (${s.sectionCode})`,
          unitId: s.unitId,
          unitName: s.unitName,
        }));
    }
  } catch (err) {
    console.warn('Error fetching production sections:', err);
  }

  // Include quality sections
  const qualitySections: SyncedSectionOption[] = [
    {
      id: 'sec-qa-inline',
      code: 'QA-INL',
      name: 'Sewing In-Line Inspection',
      label: 'Sewing In-Line Inspection [Quality QA]',
    },
    {
      id: 'sec-qa-endline',
      code: 'QA-END',
      name: 'End-Line 100% Quality Inspection',
      label: 'End-Line 100% Quality Inspection [Quality QA]',
    },
    {
      id: 'sec-qa-aql',
      code: 'QA-AQL',
      name: 'Quality Assurance (AQL)',
      label: 'Quality Assurance (AQL Audit Room)',
    },
  ];

  // Merge unique sections
  const seenNames = new Set<string>();
  const combined: SyncedSectionOption[] = [];

  [...sections, ...qualitySections].forEach((s) => {
    if (!seenNames.has(s.name.toLowerCase())) {
      seenNames.add(s.name.toLowerCase());
      combined.push(s);
    }
  });

  // Ensure default base sections are included
  DEFAULT_SECTIONS.forEach((ds) => {
    if (!seenNames.has(ds.toLowerCase())) {
      seenNames.add(ds.toLowerCase());
      combined.push({
        id: `sec-def-${normalizeKey(ds)}`,
        code: 'SEC',
        name: ds,
        label: ds,
      });
    }
  });

  // If a unit is selected, prioritize unit sections
  if (selectedUnit) {
    const normUnit = normalizeKey(selectedUnit);
    const unitMatches = combined.filter(
      (s) => s.unitName && (normalizeKey(s.unitName).includes(normUnit) || normUnit.includes(normalizeKey(s.unitName)))
    );
    if (unitMatches.length > 0) {
      const nonMatches = combined.filter((s) => !unitMatches.some((um) => um.id === s.id));
      return [...unitMatches, ...nonMatches];
    }
  }

  return combined;
}

/**
 * Retrieve production lines and quality inspection stations synced across modules
 */
export function getSyncedLines(
  selectedUnit?: string,
  selectedSection?: string
): SyncedLineOption[] {
  let lines: SyncedLineOption[] = [];

  try {
    const prodLines = getProductionLines();
    if (prodLines && prodLines.length > 0) {
      lines = prodLines
        .filter((l) => l.status !== 'INACTIVE')
        .map((l) => ({
          id: l.id,
          code: l.lineCode,
          name: l.name,
          label: `${l.name} [Code: ${l.lineCode}]`,
          unitId: l.unitId,
          unitName: l.unitName,
          sectionId: l.sectionId,
          sectionName: l.sectionName,
          floor: l.floor,
          machineCount: l.machineCount,
          sourceModule: 'Production',
        }));
    }
  } catch (err) {
    console.warn('Error fetching production lines:', err);
  }

  // Combine with Quality module inspection stations
  const combined = [...lines, ...QUALITY_INSPECTION_LINES];

  // If prioritized by unit
  let prioritized = combined;
  if (selectedUnit) {
    const normUnit = normalizeKey(selectedUnit);
    const unitMatches = combined.filter(
      (l) => !l.unitName || normalizeKey(l.unitName).includes(normUnit) || normUnit.includes(normalizeKey(l.unitName))
    );
    if (unitMatches.length > 0) {
      const nonMatches = combined.filter((l) => !unitMatches.some((um) => um.id === l.id));
      prioritized = [...unitMatches, ...nonMatches];
    }
  }

  // If prioritized by section
  if (selectedSection) {
    const normSec = normalizeKey(selectedSection);
    const secMatches = prioritized.filter(
      (l) =>
        !l.sectionName ||
        normalizeKey(l.sectionName).includes(normSec) ||
        normSec.includes(normalizeKey(l.sectionName))
    );
    if (secMatches.length > 0) {
      const remaining = prioritized.filter((l) => !secMatches.some((sm) => sm.id === l.id));
      return [...secMatches, ...remaining];
    }
  }

  return prioritized;
}

// -------------------------------------------------------------
// QUICK ADDITION HELPERS (Syncs to Production Management Store)
// -------------------------------------------------------------

export function addQuickUnit(name: string, code?: string, location?: string): SyncedUnitOption {
  const current = getProductionUnits();
  const newUnit: ProductionUnit = {
    id: `unit-${Date.now()}`,
    name: name.trim(),
    unitCode: (code || `UNIT-0${current.length + 1}`).trim().toUpperCase(),
    location: (location || 'Factory Complex').trim(),
    status: 'ACTIVE',
    createdAt: new Date().toISOString().split('T')[0],
  };
  saveProductionUnits([...current, newUnit]);
  return {
    id: newUnit.id,
    code: newUnit.unitCode,
    name: newUnit.name,
    label: `${newUnit.name} [${newUnit.unitCode}]`,
    location: newUnit.location,
  };
}

export function addQuickFloor(name: string, code?: string, unitName?: string): string {
  const current = getProductionFloors();
  const newFloor: ProductionFloor = {
    id: `floor-${Date.now()}`,
    name: name.trim(),
    floorCode: (code || `FL-0${current.length + 1}`).trim().toUpperCase(),
    unitName: unitName?.trim(),
    status: 'ACTIVE',
    createdAt: new Date().toISOString().split('T')[0],
  };
  saveProductionFloors([...current, newFloor]);
  return newFloor.name;
}

export function addQuickSection(name: string, code?: string, unitName?: string): SyncedSectionOption {
  const current = getProductionSections();
  const newSection: ProductionSection = {
    id: `sec-${Date.now()}`,
    name: name.trim(),
    sectionCode: (code || `SEC-0${current.length + 1}`).trim().toUpperCase(),
    unitId: 'unit-01',
    unitName: (unitName || 'Unit 01 (Dhaka Complex)').trim(),
    status: 'ACTIVE',
    createdAt: new Date().toISOString().split('T')[0],
  };
  saveProductionSections([...current, newSection]);
  return {
    id: newSection.id,
    code: newSection.sectionCode,
    name: newSection.name,
    label: `${newSection.name} (${newSection.sectionCode})`,
    unitName: newSection.unitName,
  };
}

export function addQuickLine(
  name: string,
  code?: string,
  unitName?: string,
  sectionName?: string,
  floor?: string
): SyncedLineOption {
  const current = getProductionLines();
  const newLine: ProductionLine = {
    id: `line-${Date.now()}`,
    name: name.trim(),
    lineCode: (code || `L-0${current.length + 1}`).trim().toUpperCase(),
    unitId: 'unit-01',
    unitName: (unitName || 'Unit 01 (Dhaka Complex)').trim(),
    sectionId: 'sec-01',
    sectionName: (sectionName || 'Sewing Floor').trim(),
    floor: floor?.trim(),
    lineChief: 'Unassigned Line Supervisor',
    qualityController: 'Unassigned QC Auditor',
    status: 'ACTIVE',
    createdAt: new Date().toISOString().split('T')[0],
  };
  saveProductionLines([newLine, ...current]);
  return {
    id: newLine.id,
    code: newLine.lineCode,
    name: newLine.name,
    label: `${newLine.name} [Code: ${newLine.lineCode}]`,
    unitName: newLine.unitName,
    sectionName: newLine.sectionName,
    floor: newLine.floor,
    sourceModule: 'Production',
  };
}

/**
 * Reactive custom hook that automatically keeps Unit, Floor, Section, and Line
 * dropdowns in 100% real-time synchronization whenever changes happen in Production
 * Management, Planning & IE, or Quality inspection.
 */
export function useLiveLocationSync(selectedUnit?: string, selectedSection?: string) {
  const [syncVersion, setSyncVersion] = useState(0);

  const triggerRefresh = useCallback(() => {
    setSyncVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    const handleUpdate = () => triggerRefresh();

    window.addEventListener('erp_production_management_updated', handleUpdate);
    window.addEventListener('erp_production_units_updated', handleUpdate);
    window.addEventListener('erp_production_sections_updated', handleUpdate);
    window.addEventListener('erp_production_lines_updated', handleUpdate);
    window.addEventListener('erp_production_floors_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        bc = new BroadcastChannel('garments_erp_sync');
        bc.onmessage = (event) => {
          if (
            event.data?.type === 'erp_production_management_updated' ||
            event.data?.type?.startsWith('erp_production_')
          ) {
            triggerRefresh();
          }
        };
      }
    } catch {
      // Ignore broadcast channel errors
    }

    return () => {
      window.removeEventListener('erp_production_management_updated', handleUpdate);
      window.removeEventListener('erp_production_units_updated', handleUpdate);
      window.removeEventListener('erp_production_sections_updated', handleUpdate);
      window.removeEventListener('erp_production_lines_updated', handleUpdate);
      window.removeEventListener('erp_production_floors_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
      if (bc) bc.close();
    };
  }, [triggerRefresh]);

  const unitOptions = useMemo(() => getSyncedUnits(), [syncVersion]);
  const floorOptions = useMemo(() => getSyncedFloors(selectedUnit), [syncVersion, selectedUnit]);
  const sectionOptions = useMemo(
    () => getSyncedSections(selectedUnit),
    [syncVersion, selectedUnit]
  );
  const lineOptions = useMemo(
    () => getSyncedLines(selectedUnit, selectedSection),
    [syncVersion, selectedUnit, selectedSection]
  );

  return {
    unitOptions,
    floorOptions,
    sectionOptions,
    lineOptions,
    syncVersion,
    triggerRefresh,
  };
}
