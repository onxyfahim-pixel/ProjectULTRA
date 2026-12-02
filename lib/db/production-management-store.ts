import { ProductionUnit, ProductionSection, ProductionLine, ProductionFloor } from '@/lib/types/production-management';

export const INITIAL_PRODUCTION_FLOORS: ProductionFloor[] = [];
export const INITIAL_PRODUCTION_UNITS: ProductionUnit[] = [];

/**
 * System-fixed canonical Production & Quality sections.
 * Locked against manual add/edit/delete because Main Dashboard KPIs,
 * Production Summary, WIP Tracking, and Reports & Analysis match records
 * deterministically against these core operational sections.
 */
export const FIXED_PRODUCTION_SECTIONS: ProductionSection[] = [
  {
    id: 'sec-cutting',
    name: 'Cutting Section',
    sectionCode: 'SEC-CUT',
    unitId: 'ALL',
    unitName: 'All Manufacturing Units',
    floor: 'All Plant Floors',
    inchargeName: 'System Master Link',
    status: 'ACTIVE',
    description:
      'Fabric spreading, CAD marker laying, cutting & numbering. Feeds Cutting Summary, WIP & Reports.',
    isSystemFixed: true,
    linkedModules: ['Production Summary', 'Reports & Analysis', 'WIP Tracking'],
  },
  {
    id: 'sec-sewing',
    name: 'Sewing Section',
    sectionCode: 'SEC-SEW',
    unitId: 'ALL',
    unitName: 'All Manufacturing Units',
    floor: 'All Plant Floors',
    inchargeName: 'System Master Link',
    status: 'ACTIVE',
    description:
      'Line assembly & hourly sewing output tracking. Directly linked to Main Dashboard Sewing KPIs, DHU & Reports.',
    isSystemFixed: true,
    linkedModules: ['Main Dashboard', 'Production Summary', 'Reports & Analysis'],
  },
  {
    id: 'sec-finishing',
    name: 'Finishing Section',
    sectionCode: 'SEC-FIN',
    unitId: 'ALL',
    unitName: 'All Manufacturing Units',
    floor: 'All Plant Floors',
    inchargeName: 'System Master Link',
    status: 'ACTIVE',
    description:
      'Thread trimming, ironing, pressing & final garment prep. Directly linked to Main Dashboard Finishing KPIs & Reports.',
    isSystemFixed: true,
    linkedModules: ['Main Dashboard', 'Production Summary', 'Reports & Analysis'],
  },
  {
    id: 'sec-packing',
    name: 'Packing Section',
    sectionCode: 'SEC-PCK',
    unitId: 'ALL',
    unitName: 'All Manufacturing Units',
    floor: 'All Plant Floors',
    inchargeName: 'System Master Link',
    status: 'ACTIVE',
    description:
      'Poly-bagging, folding, barcode tagging & export carton packing. Feeds Shipment Readiness & Summary.',
    isSystemFixed: true,
    linkedModules: ['Production Summary', 'Reports & Analysis', 'Shipment Readiness'],
  },
  {
    id: 'sec-washing',
    name: 'Washing Section',
    sectionCode: 'SEC-WSH',
    unitId: 'ALL',
    unitName: 'All Manufacturing Units',
    floor: 'All Plant Floors',
    inchargeName: 'System Master Link',
    status: 'ACTIVE',
    description:
      'Enzyme wash, garment dyeing & shade-lot wet processing. Feeds Production Summary & Lab/Wash Reports.',
    isSystemFixed: true,
    linkedModules: ['Production Summary', 'Reports & Analysis'],
  },
  {
    id: 'sec-qa',
    name: 'Quality & Audit (QA/QC)',
    sectionCode: 'SEC-QA',
    unitId: 'ALL',
    unitName: 'All Manufacturing Units',
    floor: 'All Plant Floors',
    inchargeName: 'System Master Link',
    status: 'ACTIVE',
    description:
      'In-line, end-line & AQL final quality audit checkpoints. Synced with Main Dashboard Quality Metrics & Reports.',
    isSystemFixed: true,
    linkedModules: ['Main Dashboard', 'Quality & AQL', 'Reports & Analysis'],
  },
];

export const INITIAL_PRODUCTION_SECTIONS: ProductionSection[] = FIXED_PRODUCTION_SECTIONS;
export const INITIAL_PRODUCTION_LINES: ProductionLine[] = [];

const STORAGE_KEYS = {
  UNITS: 'erp_production_units_v1',
  SECTIONS: 'erp_production_sections_v1',
  LINES: 'erp_production_lines_v1',
  FLOORS: 'erp_production_floors_v1',
};

// Dispatch custom events and broadcast when management changes
function notifyManagementUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('erp_production_management_updated'));
    window.dispatchEvent(new CustomEvent('erp_production_units_updated'));
    window.dispatchEvent(new CustomEvent('erp_production_sections_updated'));
    window.dispatchEvent(new CustomEvent('erp_production_lines_updated'));
    window.dispatchEvent(new CustomEvent('erp_production_floors_updated'));
    try {
      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel('garments_erp_sync');
        bc.postMessage({ type: 'erp_production_management_updated', timestamp: Date.now() });
        bc.close();
      }
    } catch {
      // Ignore broadcast channel errors
    }
  }
}

// -------------------------------------------------------------
// UNITS API
// -------------------------------------------------------------
export function getProductionUnits(): ProductionUnit[] {
  if (typeof window === 'undefined') return INITIAL_PRODUCTION_UNITS;
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      const rawZero = localStorage.getItem('erp_module_production_units') || localStorage.getItem(STORAGE_KEYS.UNITS);
      if (!rawZero) return [];
      const parsedZero = JSON.parse(rawZero);
      return Array.isArray(parsedZero) ? parsedZero : [];
    }
    const raw = localStorage.getItem('erp_module_production_units') || localStorage.getItem(STORAGE_KEYS.UNITS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(INITIAL_PRODUCTION_UNITS));
      return INITIAL_PRODUCTION_UNITS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PRODUCTION_UNITS;
  } catch {
    return INITIAL_PRODUCTION_UNITS;
  }
}

export function saveProductionUnits(units: ProductionUnit[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(units));
    localStorage.setItem('erp_module_production_units', JSON.stringify(units));
    notifyManagementUpdate();
    const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
    fetch('/api/modules/production_units', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      },
      body: JSON.stringify({ data: units }),
    }).catch(() => { });
  } catch (err) {
    console.error('Failed to save production units to localStorage', err);
  }
}

// -------------------------------------------------------------
// SECTIONS API (System-Fixed Master Sections)
// -------------------------------------------------------------
export function getProductionSections(): ProductionSection[] {
  return FIXED_PRODUCTION_SECTIONS.map((s) => ({ ...s }));
}

export function saveProductionSections(_sections: ProductionSection[]): void {
  // System-fixed sections (Cutting, Sewing, Finishing, Packing, Washing, QA/QC)
  // cannot be manually added, edited, or deleted because Dashboard, Production Summary,
  // and Reports & Analysis depend on these canonical section links.
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.SECTIONS, JSON.stringify(FIXED_PRODUCTION_SECTIONS));
    localStorage.setItem('erp_module_production_sections', JSON.stringify(FIXED_PRODUCTION_SECTIONS));
    notifyManagementUpdate();
  } catch (err) {
    console.error('Failed to sync system-fixed production sections', err);
  }
}

// -------------------------------------------------------------
// LINES API
// -------------------------------------------------------------
export function getProductionLines(): ProductionLine[] {
  if (typeof window === 'undefined') return INITIAL_PRODUCTION_LINES;
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      const rawZero = localStorage.getItem('erp_module_production_lines') || localStorage.getItem(STORAGE_KEYS.LINES);
      if (!rawZero) return [];
      const parsedZero = JSON.parse(rawZero);
      return Array.isArray(parsedZero) ? parsedZero : [];
    }
    const raw = localStorage.getItem('erp_module_production_lines') || localStorage.getItem(STORAGE_KEYS.LINES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(INITIAL_PRODUCTION_LINES));
      return INITIAL_PRODUCTION_LINES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PRODUCTION_LINES;
  } catch {
    return INITIAL_PRODUCTION_LINES;
  }
}

export function saveProductionLines(lines: ProductionLine[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(lines));
    localStorage.setItem('erp_module_production_lines', JSON.stringify(lines));
    notifyManagementUpdate();
    const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
    fetch('/api/modules/production_lines', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      },
      body: JSON.stringify({ data: lines }),
    }).catch(() => { });
  } catch (err) {
    console.error('Failed to save production lines to localStorage', err);
  }
}

// -------------------------------------------------------------
// FLOORS API
// -------------------------------------------------------------
export function getProductionFloors(): ProductionFloor[] {
  if (typeof window === 'undefined') return INITIAL_PRODUCTION_FLOORS;
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      const rawZero = localStorage.getItem('erp_module_production_floors') || localStorage.getItem(STORAGE_KEYS.FLOORS);
      if (!rawZero) return [];
      const parsedZero = JSON.parse(rawZero);
      return Array.isArray(parsedZero) ? parsedZero : [];
    }
    const raw = localStorage.getItem('erp_module_production_floors') || localStorage.getItem(STORAGE_KEYS.FLOORS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.FLOORS, JSON.stringify(INITIAL_PRODUCTION_FLOORS));
      return INITIAL_PRODUCTION_FLOORS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PRODUCTION_FLOORS;
  } catch {
    return INITIAL_PRODUCTION_FLOORS;
  }
}

export function saveProductionFloors(floors: ProductionFloor[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.FLOORS, JSON.stringify(floors));
    localStorage.setItem('erp_module_production_floors', JSON.stringify(floors));
    notifyManagementUpdate();
    const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
    fetch('/api/modules/production_floors', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      },
      body: JSON.stringify({ data: floors }),
    }).catch(() => { });
  } catch (err) {
    console.error('Failed to save production floors to localStorage', err);
  }
}

/**
 * Reconciles browser-cached production units, lines, and floors with the
 * authoritative backend store (/api/modules/production_*) so stale pre-cleanup
 * localStorage records (or remote updates) are replaced immediately.
 */
export async function syncProductionManagementFromServer(): Promise<{
  units: ProductionUnit[];
  sections: ProductionSection[];
  lines: ProductionLine[];
  floors: ProductionFloor[];
}> {
  if (typeof window === 'undefined') {
    return {
      units: INITIAL_PRODUCTION_UNITS,
      sections: FIXED_PRODUCTION_SECTIONS,
      lines: INITIAL_PRODUCTION_LINES,
      floors: INITIAL_PRODUCTION_FLOORS,
    };
  }

  const storedToken = localStorage.getItem('erp_token');
  const headers: Record<string, string> = storedToken ? { Authorization: `Bearer ${storedToken}` } : {};

  const targets: Array<{
    moduleKey: string;
    legacyKey: string;
    cacheKey: string;
  }> = [
    { moduleKey: 'production_units', legacyKey: STORAGE_KEYS.UNITS, cacheKey: 'erp_module_production_units' },
    { moduleKey: 'production_lines', legacyKey: STORAGE_KEYS.LINES, cacheKey: 'erp_module_production_lines' },
    { moduleKey: 'production_floors', legacyKey: STORAGE_KEYS.FLOORS, cacheKey: 'erp_module_production_floors' },
  ];

  let anySynced = false;
  await Promise.all(
    targets.map(async ({ moduleKey, legacyKey, cacheKey }) => {
      try {
        const res = await fetch(`/api/modules/${moduleKey}`, {
          headers,
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!json?.success) return;

        const authoritative = Array.isArray(json.data) ? json.data : [];
        localStorage.setItem(legacyKey, JSON.stringify(authoritative));
        localStorage.setItem(cacheKey, JSON.stringify(authoritative));
        anySynced = true;
      } catch {
        // Keep existing local cache when server is temporarily unreachable
      }
    })
  );

  try {
    localStorage.setItem(STORAGE_KEYS.SECTIONS, JSON.stringify(FIXED_PRODUCTION_SECTIONS));
    localStorage.setItem('erp_module_production_sections', JSON.stringify(FIXED_PRODUCTION_SECTIONS));
  } catch {}

  if (anySynced) {
    notifyManagementUpdate();
  }

  return {
    units: getProductionUnits(),
    sections: getProductionSections(),
    lines: getProductionLines(),
    floors: getProductionFloors(),
  };
}

// -------------------------------------------------------------
// CASCADE MANAGEMENT UPDATES TO PRODUCTION & MACHINE RECORDS
// -------------------------------------------------------------
export function cascadeManagementUpdateToRecords(
  type: 'line' | 'section' | 'unit' | 'floor',
  updatedItem: any,
  prevItem?: any
): void {
  if (typeof window === 'undefined') return;
  try {
    const prevName = prevItem?.name;
    const newName = updatedItem?.name;

    // 1. Production Sections are system-fixed across all units & floors (no cascade mutation).

    // 2. Cascade to Production Floors
    if (type === 'unit' && prevName && newName && prevName !== newName) {
      try {
        const rawFl = localStorage.getItem(STORAGE_KEYS.FLOORS);
        if (rawFl) {
          const fls = JSON.parse(rawFl);
          if (Array.isArray(fls)) {
            const modFls = fls.map((f: any) => {
              if (f.unitId === updatedItem.id || f.unitName === prevName) {
                return { ...f, unitName: newName, unitId: updatedItem.id || f.unitId };
              }
              return f;
            });
            localStorage.setItem(STORAGE_KEYS.FLOORS, JSON.stringify(modFls));
            localStorage.setItem('erp_module_production_floors', JSON.stringify(modFls));
          }
        }
      } catch {}
    }

    // 3. Cascade Floor changes to Lines
    if (type === 'floor' && prevName && newName && prevName !== newName) {
      try {
        const rawLines = localStorage.getItem(STORAGE_KEYS.LINES);
        if (rawLines) {
          const lns = JSON.parse(rawLines);
          if (Array.isArray(lns)) {
            const modLines = lns.map((l: any) => {
              if (l.floor === prevName) {
                return { ...l, floor: newName };
              }
              return l;
            });
            localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(modLines));
            localStorage.setItem('erp_module_production_lines', JSON.stringify(modLines));
          }
        }
      } catch {}
    }

    // 4. Cascade Section changes to Lines
    if (type === 'section' && prevName && newName && prevName !== newName) {
      try {
        const rawLines = localStorage.getItem(STORAGE_KEYS.LINES);
        if (rawLines) {
          const lns = JSON.parse(rawLines);
          if (Array.isArray(lns)) {
            const modLines = lns.map((l: any) => {
              if (l.sectionId === updatedItem.id || l.sectionName === prevName) {
                return { ...l, sectionName: newName, sectionId: updatedItem.id || l.sectionId };
              }
              return l;
            });
            localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(modLines));
            localStorage.setItem('erp_module_production_lines', JSON.stringify(modLines));
          }
        }
      } catch {}
    }

    // 5. Cascade Unit changes to Lines
    if (type === 'unit' && prevName && newName && prevName !== newName) {
      try {
        const rawLines = localStorage.getItem(STORAGE_KEYS.LINES);
        if (rawLines) {
          const lns = JSON.parse(rawLines);
          if (Array.isArray(lns)) {
            const modLines = lns.map((l: any) => {
              if (l.unitId === updatedItem.id || l.unitName === prevName) {
                return { ...l, unitName: newName, unitId: updatedItem.id || l.unitId };
              }
              return l;
            });
            localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(modLines));
            localStorage.setItem('erp_module_production_lines', JSON.stringify(modLines));
          }
        }
      } catch {}
    }

    // 6. Cascade to Machine Maintenance module
    try {
      const rawMachines = localStorage.getItem('erp_machines_v1');
      if (rawMachines) {
        const machines = JSON.parse(rawMachines);
        if (Array.isArray(machines)) {
          let machinesModified = false;
          const updatedMachines = machines.map((m: any) => {
            if (type === 'unit' && prevName && (m.unit === prevName || m.unit === prevItem?.unitCode)) {
              machinesModified = true;
              return { ...m, unit: newName };
            }
            if (type === 'floor' && prevName && m.floor === prevName) {
              machinesModified = true;
              return { ...m, floor: newName };
            }
            if (type === 'section' && prevName && (m.section === prevName || m.section === prevItem?.sectionCode)) {
              machinesModified = true;
              return { ...m, section: newName };
            }
            if (type === 'line' && prevName && (m.line === prevName || m.line === prevItem?.lineCode)) {
              machinesModified = true;
              return { ...m, line: newName };
            }
            return m;
          });
          if (machinesModified) {
            localStorage.setItem('erp_machines_v1', JSON.stringify(updatedMachines));
            window.dispatchEvent(new CustomEvent('erp_machines_updated'));
          }
        }
      }
    } catch {}

    // 7. Cascade to Production Orders
    const raw = localStorage.getItem('erp_production_orders_v1');
    if (raw) {
      const orders: any[] = JSON.parse(raw);
      if (Array.isArray(orders) && orders.length > 0) {
        let hasChanges = false;
        const updatedOrders = orders.map((o) => {
          if (type === 'line') {
            const matchesLine =
              (prevItem && (o.lineId === prevItem.id || o.lineId === prevItem.lineCode || o.sewingLine === prevItem.name)) ||
              o.lineId === updatedItem.id ||
              o.lineId === updatedItem.lineCode ||
              o.sewingLine === updatedItem.name;

            if (matchesLine) {
              hasChanges = true;
              return {
                ...o,
                lineId: updatedItem.lineCode || updatedItem.id || o.lineId,
                sewingLine: updatedItem.name || o.sewingLine,
                unit: updatedItem.unitName || o.unit,
                floor: updatedItem.floor || o.floor,
                section: updatedItem.sectionName || o.section,
                supervisorName: updatedItem.lineChief || o.supervisorName,
                qualityInspector: updatedItem.qualityController || o.qualityInspector,
              };
            }
          } else if (type === 'section') {
            const matchesSection =
              (prevItem && (o.section === prevItem.name || o.section === prevItem.sectionCode)) ||
              o.section === updatedItem.name;
            if (matchesSection) {
              hasChanges = true;
              return {
                ...o,
                section: updatedItem.name || o.section,
                unit: updatedItem.unitName || o.unit,
              };
            }
          } else if (type === 'unit') {
            const matchesUnit =
              (prevItem && (o.unit === prevItem.name || o.unit === prevItem.unitCode)) ||
              o.unit === updatedItem.name;
            if (matchesUnit) {
              hasChanges = true;
              return {
                ...o,
                unit: updatedItem.name || o.unit,
              };
            }
          } else if (type === 'floor') {
            const matchesFloor =
              (prevItem && o.floor === prevItem.name) ||
              o.floor === updatedItem.name;
            if (matchesFloor) {
              hasChanges = true;
              return {
                ...o,
                floor: updatedItem.name || o.floor,
              };
            }
          }
          return o;
        });

        if (hasChanges) {
          localStorage.setItem('erp_production_orders_v1', JSON.stringify(updatedOrders));
          window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
          window.dispatchEvent(new CustomEvent('erp_production_orders_updated'));
        }
      }
    }

    notifyManagementUpdate();
  } catch (err) {
    console.error('Failed to cascade management update to records:', err);
  }
}

