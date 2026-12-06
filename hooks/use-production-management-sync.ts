'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ProductionUnit,
  ProductionSection,
  ProductionLine,
  ProductionFloor,
} from '@/lib/types/production-management';
import {
  getProductionUnits,
  getProductionSections,
  getProductionLines,
  getProductionFloors,
  syncProductionManagementFromServer,
} from '@/lib/db/production-management-store';
import { InspectionStage } from '@/lib/types/erp';

export function mapSectionToInspectionStage(sectionIdOrName?: string): InspectionStage {
  const norm = (sectionIdOrName || '').trim().toLowerCase();
  if (norm.includes('cut')) return 'CUTTING_INSPECTION';
  if (norm.includes('sew')) return 'SEWING_IN_LINE';
  if (norm.includes('qa') || norm.includes('qc') || norm.includes('audit') || norm.includes('end_line')) {
    return 'END_LINE_QC';
  }
  if (norm.includes('fabric') || norm.includes('inward')) return 'FABRIC_INWARD';
  if (norm.includes('finish') || norm.includes('pack') || norm.includes('wash')) {
    return 'FINISHING_PACKING';
  }
  return 'SEWING_IN_LINE';
}

export function resolveSectionForRecord(
  sections: ProductionSection[],
  savedSection?: string,
  savedStage?: InspectionStage
): ProductionSection | undefined {
  if (!sections.length) return undefined;

  const rawSec = (savedSection || '').trim().toLowerCase();
  if (rawSec) {
    const direct = sections.find(
      (s) =>
        s.id.toLowerCase() === rawSec ||
        s.name.toLowerCase() === rawSec ||
        s.sectionCode.toLowerCase() === rawSec
    );
    if (direct) return direct;
  }

  switch (savedStage) {
    case 'CUTTING_INSPECTION':
      return sections.find((s) => s.id === 'sec-cutting') || sections[0];
    case 'SEWING_IN_LINE':
      return sections.find((s) => s.id === 'sec-sewing') || sections[0];
    case 'END_LINE_QC':
      return sections.find((s) => s.id === 'sec-qa') || sections[0];
    case 'FINISHING_PACKING':
      return sections.find((s) => s.id === 'sec-finishing') || sections.find((s) => s.id === 'sec-packing') || sections[0];
    case 'FABRIC_INWARD':
      return sections.find((s) => s.id === 'sec-qa') || sections[0];
    default:
      return sections.find((s) => s.id === 'sec-sewing') || sections[0];
  }
}

export function formatUnitOptionLabel(unit: ProductionUnit): string {
  return unit.location ? `${unit.name} (${unit.location})` : unit.name;
}

export function formatLineOptionLabel(line: ProductionLine): string {
  const parts = [line.name];
  if (line.floor) parts.push(line.floor);
  return parts.join(' • ');
}

export function filterLinesForSelection(
  allLines: ProductionLine[],
  allUnits: ProductionUnit[],
  selectedUnitValue: string,
  selectedSectionId: string,
  sections: ProductionSection[]
): {
  exactLines: ProductionLine[];
  unitFallbackLines: ProductionLine[];
  sectionFallbackLines: ProductionLine[];
  activeLines: ProductionLine[];
} {
  const activeLines = allLines.filter((l) => l.status !== 'INACTIVE');
  const normUnit = (selectedUnitValue || '').trim().toLowerCase();
  const matchedUnit = allUnits.find(
    (u) =>
      u.id.toLowerCase() === normUnit ||
      u.name.toLowerCase() === normUnit ||
      formatUnitOptionLabel(u).toLowerCase() === normUnit
  );

  const matchedSection = sections.find(
    (s) =>
      s.id === selectedSectionId ||
      s.name.toLowerCase() === (selectedSectionId || '').trim().toLowerCase()
  );

  const lineMatchesUnit = (line: ProductionLine) => {
    if (!normUnit) return true;
    const lUnitName = (line.unitName || '').trim().toLowerCase();
    const lUnitId = (line.unitId || '').trim().toLowerCase();
    if (matchedUnit) {
      return (
        lUnitId === matchedUnit.id.toLowerCase() ||
        lUnitName === matchedUnit.name.toLowerCase() ||
        lUnitName === formatUnitOptionLabel(matchedUnit).toLowerCase()
      );
    }
    return lUnitName === normUnit || lUnitId === normUnit || normUnit.includes(lUnitName);
  };

  const lineMatchesSection = (line: ProductionLine) => {
    if (!selectedSectionId) return true;
    const lSecId = (line.sectionId || '').trim().toLowerCase();
    const lSecName = (line.sectionName || '').trim().toLowerCase();
    if (matchedSection) {
      return (
        lSecId === matchedSection.id.toLowerCase() ||
        lSecName === matchedSection.name.toLowerCase() ||
        lSecName.includes(matchedSection.name.replace(/\s*section$/i, '').trim().toLowerCase())
      );
    }
    return lSecId === selectedSectionId.toLowerCase() || lSecName === selectedSectionId.toLowerCase();
  };

  const exactLines = activeLines.filter((l) => lineMatchesUnit(l) && lineMatchesSection(l));
  const unitFallbackLines = activeLines.filter((l) => lineMatchesUnit(l) && !lineMatchesSection(l));
  const sectionFallbackLines = activeLines.filter((l) => !lineMatchesUnit(l) && lineMatchesSection(l));

  return {
    exactLines,
    unitFallbackLines,
    sectionFallbackLines,
    activeLines,
  };
}

export function useProductionManagementSync() {
  const [units, setUnits] = useState<ProductionUnit[]>(() => getProductionUnits());
  const [sections, setSections] = useState<ProductionSection[]>(() => getProductionSections());
  const [lines, setLines] = useState<ProductionLine[]>(() => getProductionLines());
  const [floors, setFloors] = useState<ProductionFloor[]>(() => getProductionFloors());
  const [syncedFromServer, setSyncedFromServer] = useState(false);

  const refreshFromStore = useCallback(() => {
    setUnits(getProductionUnits());
    setSections(getProductionSections());
    setLines(getProductionLines());
    setFloors(getProductionFloors());
  }, []);

  useEffect(() => {
    refreshFromStore();

    let active = true;
    syncProductionManagementFromServer()
      .then((synced) => {
        if (!active) return;
        setUnits(synced.units);
        setSections(synced.sections);
        setLines(synced.lines);
        setFloors(synced.floors);
        setSyncedFromServer(true);
      })
      .catch(() => {
        // Keep local store data if offline
      });

    const events = [
      'erp_production_management_updated',
      'erp_production_units_updated',
      'erp_production_sections_updated',
      'erp_production_lines_updated',
      'erp_production_floors_updated',
      'erp_module_production_units_updated',
      'erp_module_production_sections_updated',
      'erp_module_production_lines_updated',
      'erp_module_production_floors_updated',
      'storage',
    ];
    events.forEach((ev) => window.addEventListener(ev, refreshFromStore));

    let bc: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel('garments_erp_sync');
        bc.onmessage = (evt) => {
          const msgType = String(evt?.data?.type || '');
          if (
            msgType.includes('production_management') ||
            msgType.includes('production_units') ||
            msgType.includes('production_lines') ||
            msgType.includes('production_sections') ||
            msgType.includes('production_floors')
          ) {
            refreshFromStore();
          }
        };
      }
    } catch {
      // Ignore BroadcastChannel errors
    }

    return () => {
      active = false;
      events.forEach((ev) => window.removeEventListener(ev, refreshFromStore));
      if (bc) bc.close();
    };
  }, [refreshFromStore]);

  const activeUnits = units.filter((u) => u.status !== 'INACTIVE');
  const activeSections = sections.filter((s) => s.status !== 'INACTIVE');
  const activeLines = lines.filter((l) => l.status !== 'INACTIVE');

  return {
    units: activeUnits,
    allUnits: units,
    sections: activeSections,
    lines: activeLines,
    allLines: lines,
    floors,
    syncedFromServer,
    refreshFromStore,
  };
}
