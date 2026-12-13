'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Building2,
  Factory,
  Layers,
  ShieldCheck,
  Target,
  Activity,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Users,
  Tag,
  FileText,
  Zap,
  Gauge,
  HelpCircle,
  TrendingUp,
  Search,
  Check,
  X,
  Award,
  BarChart2,
  Sliders,
  ChevronDown,
  Info,
} from 'lucide-react';
import {
  ProductionOrder,
  LineStatus,
  HourlyReportEntry,
  DefectCountEntry,
  TopDefectSummary,
} from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';
import {
  getProductionUnits,
  getProductionSections,
  getProductionLines,
  getProductionFloors,
} from '@/lib/db/production-management-store';
import {
  ProductionUnit,
  ProductionSection,
  ProductionLine,
  ProductionFloor,
  ProductionDefectItem,
  ProductionDefectCategory,
  ProductionDefectSeverity,
} from '@/lib/types/production-management';
import {
  getProductionDefects,
  getCommonProductionDefects,
  addProductionDefect,
  syncProductionDefectsFromServer,
} from '@/lib/db/production-defects-store';
import { isSewingSectionRecord } from '@/lib/db/production-records-store';
import { NotificationService } from '@/lib/notifications/notification-service';
import {
  getSectionTargetForOrder,
  normalizeSectionKey,
  getDefaultSectionTargets,
  calculateHourlyTarget,
  SECTION_METADATA,
} from '@/lib/utils/section-target-utils';
import { filterActiveOrdersForEntry } from '@/lib/utils/order-lifecycle-utils';
import { EntryPageStickyGuard } from '@/components/ui/EntryPageStickyGuard';

export interface AddProductionRecordPageProps {
  initialOrder?: ProductionOrder | null;
  onSave: (order: ProductionOrder) => void;
  onCancel: () => void;
  showToast: (msg: string) => void;
}

const SHIFT_OPTIONS = [
  'Shift A (Morning 08:00 - 16:30)',
  'Shift B (Evening 16:30 - 01:00)',
  'Shift C (Night 01:00 - 08:00)',
  'General Day Shift (08:30 - 17:30)',
  'Overtime Extended (17:00 - 21:00)',
];

const BUYERS = [
  'Inditex (Zara)',
  'H&M Global',
  'Nike Apparel',
  'Tommy Hilfiger',
  'Uniqlo (Fast Retailing)',
  'Gap Inc.',
  'M&S (Marks & Spencer)',
  'Next PLC',
  'Adidas',
  'Puma',
  'Levi Strauss & Co.',
  'Decathlon Sport',
];

const COMMON_DEFECTS = [
  'Broken Stitch',
  'Skip Stitch',
  'Puckering / Pleats',
  'Oil / Dirt Stain',
  'Raw Edge / Fraying',
  'Open Seam / Run-off',
  'Needle Mark / Fabric Cut',
  'Uneven Hem / Collar',
  'Measurement Out of Spec',
  'Shade Variation',
  'Button / Trim Defect',
  'Wavy Seam',
  'Loose Thread Ends',
];

const DEFAULT_HOURLY_SLOTS = [
  '08:00 - 09:00',
  '09:00 - 10:00',
  '10:00 - 11:00',
  '11:00 - 12:00',
  '12:00 - 13:00',
  '14:00 - 15:00',
  '15:00 - 16:00',
  '16:00 - 17:00',
];

export function AddProductionRecordPage({
  initialOrder,
  onSave,
  onCancel,
  showToast,
}: AddProductionRecordPageProps) {
  const isEditing = Boolean(initialOrder && initialOrder.id);

  // Form State
  const [recordDate, setRecordDate] = useState<string>(
    initialOrder?.recordDate ||
    initialOrder?.createdAt?.split('T')[0] ||
    new Date().toISOString().split('T')[0]
  );
  const [shift, setShift] = useState<string>(
    initialOrder?.shift || 'Shift A (Morning 08:00 - 16:30)'
  );
  const [orderNumber, setOrderNumber] = useState<string>(
    initialOrder?.orderNumber || ''
  );
  const [buyer, setBuyer] = useState<string>(initialOrder?.buyer || '');
  const [styleName, setStyleName] = useState<string>(
    initialOrder?.styleName || ''
  );
  const [styleNumber, setStyleNumber] = useState<string>(
    initialOrder?.styleNumber || ''
  );
  const [itemInfo, setItemInfo] = useState<string>(
    initialOrder?.itemInfo || ''
  );
  const [smvTarget, setSmvTarget] = useState<number>(
    initialOrder?.smvTarget || 0
  );
  const [unit, setUnit] = useState<string>(
    initialOrder?.unit || 'Unit 01 (Dhaka Complex)'
  );
  const [floor, setFloor] = useState<string>(
    initialOrder?.floor || 'Floor 2 (Sewing Lines)'
  );
  const [section, setSection] = useState<string>(
    initialOrder?.section || 'Sewing Floor'
  );
  const [sewingLine, setSewingLine] = useState<string>(
    initialOrder?.sewingLine || 'Sewing Line 01 (Knit Tops)'
  );
  const [lineId, setLineId] = useState<string>(initialOrder?.lineId || 'L-01');
  const [status, setStatus] = useState<LineStatus>(initialOrder?.status || 'RUNNING');
  const [targetQuantity, setTargetQuantity] = useState<number>(
    initialOrder?.targetQuantity || 0
  );
  const [hourlyTarget, setHourlyTarget] = useState<number>(() => {
    if (initialOrder?.hourlyTarget && initialOrder.hourlyTarget > 0) return initialOrder.hourlyTarget;
    if (initialOrder?.targetQuantity && initialOrder.targetQuantity > 0 && initialOrder.targetQuantity <= 2500) {
      return Math.round(initialOrder.targetQuantity / 8);
    }
    return 0;
  });
  const [shiftTarget, setShiftTarget] = useState<number>(() => {
    if (initialOrder?.shiftTarget && initialOrder.shiftTarget > 0) return initialOrder.shiftTarget;
    if (initialOrder?.hourlyTarget && initialOrder.hourlyTarget > 0) return initialOrder.hourlyTarget * 8;
    return 1200;
  });
  const [completedQuantity, setCompletedQuantity] = useState<number>(
    initialOrder?.completedQuantity || 0
  );
  const [totalDefects, setTotalDefects] = useState<number>(
    initialOrder?.totalDefects || 0
  );
  const [dhuRate, setDhuRate] = useState<number>(
    initialOrder?.dhuRate ?? initialOrder?.defectRate ?? 0
  );
  const [rftRate, setRftRate] = useState<number>(initialOrder?.rftRate ?? 0);
  const [efficiencyPercent, setEfficiencyPercent] = useState<number>(
    initialOrder?.efficiencyPercent ?? 0
  );
  const [rejectQuantity, setRejectQuantity] = useState<number>(
    initialOrder?.rejectQuantity ?? 0
  );
  const [dueDate, setDueDate] = useState<string>(
    initialOrder?.dueDate
      ? initialOrder.dueDate.split('T')[0]
      : new Date(Date.now() + 1000 * 60 * 60 * 24 * 20).toISOString().split('T')[0]
  );
  const [operatorCount, setOperatorCount] = useState<number>(
    initialOrder?.operatorCount || 48
  );
  const [supervisorName, setSupervisorName] = useState<string>(
    initialOrder?.supervisorName || 'Kabir Hossain (Senior Line Sup)'
  );
  const [qualityInspector, setQualityInspector] = useState<string>(
    initialOrder?.qualityInspector || ''
  );
  const [remarks, setRemarks] = useState<string>(initialOrder?.remarks || '');

  // Managed Units, Floors, Sections, Lines from Production Management
  const [managedUnits, setManagedUnits] = useState<ProductionUnit[]>([]);
  const [managedFloors, setManagedFloors] = useState<ProductionFloor[]>([]);
  const [managedSections, setManagedSections] = useState<ProductionSection[]>([]);
  const [managedLines, setManagedLines] = useState<ProductionLine[]>([]);
  const [selectedManagedLine, setSelectedManagedLine] = useState<ProductionLine | null>(null);

  useEffect(() => {
    const loadManagedData = () => {
      const u = getProductionUnits();
      const fls = getProductionFloors();
      const s = getProductionSections();
      const l = getProductionLines();
      setManagedUnits(u);
      setManagedFloors(fls);
      setManagedSections(s);
      setManagedLines(l);

      // Match initialOrder to line if present
      if (initialOrder?.lineId || initialOrder?.sewingLine) {
        const found = l.find(
          (item) =>
            item.id === initialOrder.lineId ||
            item.lineCode === initialOrder.lineId ||
            item.name === initialOrder.sewingLine ||
            item.name.toLowerCase() === (initialOrder.sewingLine || '').toLowerCase()
        );
        if (found) {
          setSelectedManagedLine(found);
          setSewingLine(found.name);
          setLineId(found.lineCode || found.id);
          setUnit(found.unitName || initialOrder.unit || 'Unit 01 (Dhaka Complex)');
          setSection(found.sectionName || initialOrder.section || 'Sewing Floor');
          if (found.floor) setFloor(found.floor);
        }
      } else if (!initialOrder && l.length > 0) {
        // Pre-select first managed line if creating a fresh record
        const defaultLine = l[0];
        setSelectedManagedLine(defaultLine);
        setUnit(defaultLine.unitName || 'Unit 01 (Dhaka Complex)');
        setSection(defaultLine.sectionName || 'Sewing Floor');
        if (defaultLine.floor) setFloor(defaultLine.floor);
        setSewingLine(defaultLine.name);
        setLineId(defaultLine.lineCode || defaultLine.id);
        if (!supervisorName) setSupervisorName(defaultLine.lineChief);
        if (!qualityInspector) setQualityInspector(defaultLine.qualityController);
        if (defaultLine.operatorCount) setOperatorCount(defaultLine.operatorCount);
      }
    };
    loadManagedData();

    window.addEventListener('erp_production_management_updated', loadManagedData);
    window.addEventListener('erp_production_floors_updated', loadManagedData);
    return () => {
      window.removeEventListener('erp_production_management_updated', loadManagedData);
      window.removeEventListener('erp_production_floors_updated', loadManagedData);
    };
  }, [initialOrder]);

  // Strictly floors belonging to selected unit
  const availableFloorsForUnit = useMemo(() => {
    const selectedUnitObj = managedUnits.find((u) => u.name === unit || u.id === unit);
    const matching = managedFloors.filter((f) => {
      if (!selectedUnitObj) return true;
      return f.unitId === selectedUnitObj.id || f.unitName === selectedUnitObj.name;
    });
    return matching.length > 0 ? matching : managedFloors;
  }, [managedUnits, managedFloors, unit]);

  // Strictly active Units from Management Tab
  const availableUnits = useMemo(() => {
    return managedUnits.filter((u) => u.status === 'ACTIVE' || !u.status);
  }, [managedUnits]);

  // Strictly Sections from Management Tab belonging to the currently selected Unit
  const availableSectionsForUnit = useMemo(() => {
    const selectedUnitObj = managedUnits.find((u) => u.name === unit || u.id === unit);
    const matchingSections = managedSections.filter((s) => {
      if (!selectedUnitObj || s.unitId === 'ALL') return true;
      return s.unitId === selectedUnitObj.id || s.unitName === selectedUnitObj.name;
    });

    const lineSectionsInUnit = new Set(
      managedLines
        .filter((l) => !selectedUnitObj || l.unitId === selectedUnitObj.id || l.unitName === selectedUnitObj.name)
        .map((l) => l.sectionName)
    );

    const merged = matchingSections.map((s) => s.name);
    lineSectionsInUnit.forEach((secName) => {
      if (secName && !merged.includes(secName)) {
        merged.push(secName);
      }
    });

    return merged.length > 0 ? merged : managedSections.map((s) => s.name);
  }, [managedUnits, managedSections, managedLines, unit]);

  // Strictly Lines from Management Tab belonging to the currently selected Unit AND Section
  const availableLinesForSection = useMemo(() => {
    const selectedUnitObj = managedUnits.find((u) => u.name === unit || u.id === unit);
    const matching = managedLines.filter((l) => {
      const matchUnit = !selectedUnitObj || l.unitId === selectedUnitObj.id || l.unitName === selectedUnitObj.name;
      const matchSec = !section || l.sectionName === section;
      return matchUnit && matchSec;
    });

    if (matching.length > 0) {
      return matching.map((l) => ({
        id: l.id,
        lineCode: l.lineCode || l.id,
        name: `${l.name} (${l.lineCode || l.id})`,
        rawName: l.name,
        chief: l.lineChief,
        qc: l.qualityController,
        operators: l.operatorCount,
        capacity: l.targetCapacityPerHour,
      }));
    }

    // Fallback within unit if section has no specific line
    const unitOnly = managedLines.filter(
      (l) => !selectedUnitObj || l.unitId === selectedUnitObj.id || l.unitName === selectedUnitObj.name
    );
    if (unitOnly.length > 0) {
      return unitOnly.map((l) => ({
        id: l.id,
        lineCode: l.lineCode || l.id,
        name: `${l.name} (${l.lineCode || l.id})`,
        rawName: l.name,
        chief: l.lineChief,
        qc: l.qualityController,
        operators: l.operatorCount,
        capacity: l.targetCapacityPerHour,
      }));
    }

    return managedLines.map((l) => ({
      id: l.id,
      lineCode: l.lineCode || l.id,
      name: `${l.name} (${l.lineCode || l.id})`,
      rawName: l.name,
      chief: l.lineChief,
      qc: l.qualityController,
      operators: l.operatorCount,
      capacity: l.targetCapacityPerHour,
    }));
  }, [managedUnits, managedLines, unit, section]);

  const handleSelectUnit = (newUnit: string) => {
    setUnit(newUnit);
    const selectedUnitObj = managedUnits.find((u) => u.name === newUnit || u.id === newUnit);

    // Auto-sync floor for newly selected unit
    const floorsInUnit = managedFloors.filter(
      (f) => !selectedUnitObj || f.unitId === selectedUnitObj.id || f.unitName === selectedUnitObj.name
    );
    if (floorsInUnit.length > 0 && !floorsInUnit.some((f) => f.name === floor)) {
      setFloor(floorsInUnit[0].name);
    }

    // Find sections in this unit (system-fixed sections with unitId === 'ALL' belong to all units)
    const sectionsInUnit = managedSections.filter(
      (s) => !selectedUnitObj || s.unitId === 'ALL' || s.unitId === selectedUnitObj.id || s.unitName === selectedUnitObj.name
    );
    const hasCurrentSec = sectionsInUnit.some((s) => s.name === section);
    let targetSec = section;
    if (!hasCurrentSec && sectionsInUnit.length > 0) {
      targetSec = sectionsInUnit[0].name;
      setSection(targetSec);
    }
    // Find lines in this unit and section
    const linesInUnitSec = managedLines.filter(
      (l) =>
        (!selectedUnitObj || l.unitId === selectedUnitObj.id || l.unitName === selectedUnitObj.name) &&
        (!targetSec || l.sectionName === targetSec)
    );
    if (linesInUnitSec.length > 0) {
      handleSelectLine(linesInUnitSec[0].id);
    } else {
      const anyInUnit = managedLines.filter(
        (l) => !selectedUnitObj || l.unitId === selectedUnitObj.id || l.unitName === selectedUnitObj.name
      );
      if (anyInUnit.length > 0) {
        handleSelectLine(anyInUnit[0].id);
      }
    }
  };

  const handleSelectSection = (newSection: string) => {
    setSection(newSection);

    // Section-Wise Target resolution from active Buyer Order WIP & IE Planning
    const activePO =
      selectedBuyerOrder ||
      availableBuyerOrders.find((bo) => bo.orderNumber === orderNumber);
    const secTarget = getSectionTargetForOrder(activePO, newSection);
    setSmvTarget(secTarget.smv);
    setHourlyTarget(secTarget.hourlyTarget);
    setShiftTarget(secTarget.dailyTarget || secTarget.hourlyTarget * 8);
    if (secTarget.manpower) setOperatorCount(secTarget.manpower);
    if (secTarget.targetEfficiency) setEfficiencyPercent(secTarget.targetEfficiency);

    // Sync all hourly inspection slots to this section's hourly target
    setHourlyReports((prev) =>
      prev.map((h) => ({
        ...h,
        targetQty: secTarget.hourlyTarget,
      }))
    );

    const selectedUnitObj = managedUnits.find((u) => u.name === unit || u.id === unit);
    const matchingManaged = managedLines.filter(
      (l) =>
        (l.sectionName === newSection || l.name.toLowerCase().includes(newSection.toLowerCase().slice(0, 3))) &&
        (!selectedUnitObj || l.unitName === selectedUnitObj.name || l.unitId === selectedUnitObj.id)
    );
    if (matchingManaged.length > 0) {
      handleSelectLine(matchingManaged[0].id);
    } else {
      const anyMatchingSec = managedLines.filter(
        (l) => l.sectionName === newSection || l.name.toLowerCase().includes(newSection.toLowerCase().slice(0, 3))
      );
      if (anyMatchingSec.length > 0) {
        handleSelectLine(anyMatchingSec[0].id);
      }
    }

    showToast(`✓ Switched to ${secTarget.sectionName}: Hourly Target ${secTarget.hourlyTarget} pcs/hr (SMV ${secTarget.smv}m) linked from Management & WIP`);
  };

  const handleSelectLine = (selectedIdOrName: string) => {
    const foundManaged = managedLines.find(
      (l) => l.id === selectedIdOrName || l.name === selectedIdOrName || l.lineCode === selectedIdOrName
    );
    if (foundManaged) {
      setSelectedManagedLine(foundManaged);
      setLineId(foundManaged.lineCode || foundManaged.id);
      setSewingLine(foundManaged.name);
      if (foundManaged.unitName) setUnit(foundManaged.unitName);
      if (foundManaged.floor) setFloor(foundManaged.floor);
      if (foundManaged.sectionName) setSection(foundManaged.sectionName);
      if (foundManaged.lineChief) setSupervisorName(foundManaged.lineChief);
      if (foundManaged.qualityController) setQualityInspector(foundManaged.qualityController);
      if (foundManaged.operatorCount) setOperatorCount(foundManaged.operatorCount);
      if (foundManaged.targetCapacityPerHour) {
        setHourlyTarget(foundManaged.targetCapacityPerHour);
        setShiftTarget(foundManaged.targetCapacityPerHour * 8);
      }
      showToast(`Linked Management Line: ${foundManaged.name} — Chief: ${foundManaged.lineChief}, QC: ${foundManaged.qualityController}`);
      return;
    }
    setLineId(selectedIdOrName);
    setSewingLine(selectedIdOrName);
  };

  // PO Auto-Suggest State
  const [poSearchFocus, setPoSearchFocus] = useState<boolean>(false);
  const [selectedBuyerOrder, setSelectedBuyerOrder] = useState<BuyerOrder | null>(null);
  const poDropdownRef = useRef<HTMLDivElement>(null);

  // Click outside listener for PO dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (poDropdownRef.current && !poDropdownRef.current.contains(event.target as Node)) {
        setPoSearchFocus(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Available Buyer Orders (strictly loaded from live Order Module, excludes Final-Audit-Passed / Shipped POs)
  const [availableBuyerOrders, setAvailableBuyerOrders] = useState<BuyerOrder[]>(() => {
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') return [];
      try {
        const stored =
          localStorage.getItem('erp_buyer_orders_v1') ||
          localStorage.getItem('erp_buyer_orders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            return filterActiveOrdersForEntry(parsed, {
              keepPoNumber: initialOrder?.orderNumber,
            });
          }
        }
      } catch { }
    }
    return [];
  });

  // Keep live orders updated immediately across modules (including when Final Inspection passes)
  useEffect(() => {
    const handleSync = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setAvailableBuyerOrders([]);
          return;
        }
        const stored =
          localStorage.getItem('erp_buyer_orders_v1') ||
          localStorage.getItem('erp_buyer_orders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setAvailableBuyerOrders(
              filterActiveOrdersForEntry(parsed, {
                keepPoNumber: initialOrder?.orderNumber,
              })
            );
            return;
          }
        }
        setAvailableBuyerOrders([]);
      } catch {
        setAvailableBuyerOrders([]);
      }
    };
    window.addEventListener('erp_buyer_orders_updated', handleSync);
    window.addEventListener('erp_inspections_updated', handleSync);
    window.addEventListener('erp_inspection_records_updated', handleSync);
    window.addEventListener('erp_system_reset_blank', handleSync);
    return () => {
      window.removeEventListener('erp_buyer_orders_updated', handleSync);
      window.removeEventListener('erp_inspections_updated', handleSync);
      window.removeEventListener('erp_inspection_records_updated', handleSync);
      window.removeEventListener('erp_system_reset_blank', handleSync);
    };
  }, [initialOrder?.orderNumber]);

  // Filtered PO Suggestions
  const matchingPOs = useMemo(() => {
    if (!orderNumber) return availableBuyerOrders.slice(0, 6);
    const q = orderNumber.toLowerCase().trim();
    return availableBuyerOrders.filter(
      (bo) =>
        bo.orderNumber.toLowerCase().includes(q) ||
        bo.buyerName.toLowerCase().includes(q) ||
        bo.styleNumber.toLowerCase().includes(q) ||
        bo.styleDescription.toLowerCase().includes(q)
    );
  }, [orderNumber, availableBuyerOrders]);

  // Select PO from suggestions and Auto-fill all related fields
  const handleSelectPO = (bo: BuyerOrder) => {
    setSelectedBuyerOrder(bo);
    setOrderNumber(bo.orderNumber);
    setBuyer(bo.buyerName);
    setStyleName(bo.styleDescription);
    setStyleNumber(bo.styleNumber);
    setTargetQuantity(bo.orderQuantity);
    setDueDate(bo.shipDate ? bo.shipDate.split('T')[0] : dueDate);

    // Extract item fabric info from BOM if present
    const fabricBOM = bo.bomItems?.find((b) => b.itemType === 'FABRIC');
    const desc = fabricBOM ? fabricBOM.description : bo.styleDescription;
    setItemInfo(desc);

    // Section-Wise Target & SMV resolution linked from Order WIP & IE Planning
    const secTarget = getSectionTargetForOrder(bo, section);
    const chosenHourly = bo.hourlyTarget && bo.hourlyTarget > 0 ? bo.hourlyTarget : secTarget.hourlyTarget;
    setSmvTarget(secTarget.smv);
    setHourlyTarget(chosenHourly);
    setShiftTarget(chosenHourly * 8);
    if (secTarget.manpower) setOperatorCount(secTarget.manpower);
    if (secTarget.targetEfficiency) setEfficiencyPercent(secTarget.targetEfficiency);

    // Update hourly inspection slots target to match Section Hourly Target
    setHourlyReports((prev) =>
      prev.map((h) => ({
        ...h,
        targetQty: chosenHourly,
      }))
    );

    setPoSearchFocus(false);
    showToast(
      `✓ Linked ${secTarget.sectionName} WIP: Hourly Target ${chosenHourly} pcs/hr (SMV ${secTarget.smv}m, ${secTarget.manpower || operatorCount} Ops) from PO: ${bo.orderNumber}`
    );
  };

  // Direct manual adjustments for Section Hourly Target and SMV
  const handleHourlyTargetChange = (val: number) => {
    const clamped = Math.max(0, val);
    setHourlyTarget(clamped);
    setShiftTarget(clamped * 8);
    setHourlyReports((prev) => prev.map((h) => ({ ...h, targetQty: clamped })));
  };

  const handleSmvChange = (val: number) => {
    const clamped = Math.max(0.1, val);
    setSmvTarget(clamped);
    const recalculated = calculateHourlyTarget(clamped, operatorCount || 48, efficiencyPercent || 84.5);
    setHourlyTarget(recalculated);
    setShiftTarget(recalculated * 8);
    setHourlyReports((prev) => prev.map((h) => ({ ...h, targetQty: recalculated })));
  };

  const handleOperatorCountChange = (val: number) => {
    const ops = Math.max(1, val);
    setOperatorCount(ops);
    if (smvTarget > 0) {
      const recalculated = calculateHourlyTarget(smvTarget, ops, efficiencyPercent || 84.5);
      setHourlyTarget(recalculated);
      setShiftTarget(recalculated * 8);
      setHourlyReports((prev) => prev.map((h) => ({ ...h, targetQty: recalculated })));
    }
  };

  const handleEfficiencyChange = (val: number) => {
    const eff = Math.max(1, val);
    setEfficiencyPercent(eff);
    if (smvTarget > 0) {
      const recalculated = calculateHourlyTarget(smvTarget, operatorCount || 48, eff);
      setHourlyTarget(recalculated);
      setShiftTarget(recalculated * 8);
      setHourlyReports((prev) => prev.map((h) => ({ ...h, targetQty: recalculated })));
    }
  };

  // Hourly Reports State with Granular Defect Breakdowns
  const [hourlyReports, setHourlyReports] = useState<HourlyReportEntry[]>(() => {
    if (initialOrder?.hourlyReports && initialOrder.hourlyReports.length > 0) {
      return initialOrder.hourlyReports;
    }
    // Default 8 slots
    return DEFAULT_HOURLY_SLOTS.map((slot, idx) => ({
      id: `hr-init-${Date.now()}-${idx}`,
      hourSlot: slot,
      targetQty: 140,
      checkedQty: 0,
      passedQty: 0,
      defectQty: 0,
      rejectQty: 0,
      defectRate: 0,
      rftRate: 100,
      defectBreakdown: [],
      topDefect: 'None',
      operatorId: `Station ${(idx % 12) + 1}`,
      remarks: '',
    }));
  });

  // Modal / Popover state for editing Defect Breakdown for a specific hour
  const [activeDefectModalHourIndex, setActiveDefectModalHourIndex] = useState<number | null>(null);

  // Common defects store & quick tap-to-add palette
  const [availableDefects, setAvailableDefects] = useState<ProductionDefectItem[]>([]);
  const [activeHourForQuickTap, setActiveHourForQuickTap] = useState<number>(0);
  const [quickTapCategoryFilter, setQuickTapCategoryFilter] = useState<string>('ALL');

  // Modal defect filter & new defect form states
  const [modalCategoryFilter, setModalCategoryFilter] = useState<string>('ALL');
  const [modalSearchQuery, setModalSearchQuery] = useState<string>('');
  const [isAddingNewDefectInline, setIsAddingNewDefectInline] = useState<boolean>(false);
  const [newDefectName, setNewDefectName] = useState<string>('');
  const [newDefectCategory, setNewDefectCategory] = useState<ProductionDefectCategory>('Sewing');
  const [newDefectSeverity, setNewDefectSeverity] = useState<ProductionDefectSeverity>('MAJOR');

  useEffect(() => {
    const loadDefects = () => {
      setAvailableDefects(getProductionDefects());
    };
    loadDefects();
    syncProductionDefectsFromServer().then((fresh) => setAvailableDefects(fresh)).catch(() => {});
    window.addEventListener('erp_production_defects_updated', loadDefects);
    return () => window.removeEventListener('erp_production_defects_updated', loadDefects);
  }, []);

  // Filtered defects for the Quick Tap bar above the table
  const tapBarDefects = useMemo(() => {
    return availableDefects.filter((d) => {
      if (quickTapCategoryFilter === 'ALL') {
        return d.isCommon;
      }
      return d.category === quickTapCategoryFilter;
    });
  }, [availableDefects, quickTapCategoryFilter]);

  // Filtered defects for the Active Hour Defect Modal
  const modalFilteredDefects = useMemo(() => {
    return availableDefects.filter((d) => {
      const q = modalSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q || d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q);
      const matchesCat = modalCategoryFilter === 'ALL' || d.category === modalCategoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [availableDefects, modalSearchQuery, modalCategoryFilter]);

  // Handle inline adding new defect from entry modal
  const handleCreateInlineDefect = () => {
    if (!newDefectName.trim()) return;
    const created = addProductionDefect({
      name: newDefectName.trim(),
      category: newDefectCategory,
      severity: newDefectSeverity,
      isCommon: true,
      description: 'Quick added from production entry hourly sheet',
    });
    setAvailableDefects(getProductionDefects());
    if (activeDefectModalHourIndex !== null) {
      handleAddDefectToHour(activeDefectModalHourIndex, created.name, 1);
    }
    setNewDefectName('');
    setIsAddingNewDefectInline(false);
    showToast(`Added defect "${created.name}" to QC master and logged count 1`);
  };

  const [validationError, setValidationError] = useState<string | null>(null);

  // Calculate Overall Top 3 Defects across all hours
  const top3DefectsSummary: TopDefectSummary[] = useMemo(() => {
    const defectMap: Record<string, number> = {};

    hourlyReports.forEach((hr) => {
      if (hr.defectBreakdown && hr.defectBreakdown.length > 0) {
        hr.defectBreakdown.forEach((db) => {
          if (db.count > 0 && db.defectType && db.defectType !== 'None') {
            defectMap[db.defectType] = (defectMap[db.defectType] || 0) + Number(db.count);
          }
        });
      } else if (hr.topDefect && hr.topDefect !== 'None' && hr.topDefect !== 'None / Clean Pass' && hr.defectQty > 0) {
        defectMap[hr.topDefect] = (defectMap[hr.topDefect] || 0) + Number(hr.defectQty);
      }
    });

    const totalDef = Object.values(defectMap).reduce((a, b) => a + b, 0);

    return Object.entries(defectMap)
      .filter(([_, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([defectType, count]) => ({
        defectType,
        count,
        percentage: totalDef > 0 ? Number(((count / totalDef) * 100).toFixed(1)) : 0,
      }));
  }, [hourlyReports]);

  // Hourly Totals & Summary Calculation
  // In garments manufacturing:
  // - Defects are repairable rework: line tailors fix them and they pass into good completed production.
  // - Rejects are unrecoverable scrap: they are permanently deducted from production (Passed = Checked - Rejects).
  // - RFT % measures first-time-right yield without any alteration rework or scrap.
  const hourlySummary = useMemo(() => {
    const totalTarget = hourlyReports.reduce((sum, h) => sum + (Number(h.targetQty) || 0), 0);
    const totalChecked = hourlyReports.reduce((sum, h) => sum + (Number(h.checkedQty) || 0), 0);
    const totalDef = hourlyReports.reduce((sum, h) => sum + (Number(h.defectQty) || 0), 0);
    const totalRejects = hourlyReports.reduce((sum, h) => sum + (Number(h.rejectQty) || 0), 0);
    const totalPassed = hourlyReports.reduce((sum, h) => sum + (Number(h.passedQty) || 0), 0);
    const avgDhu = totalChecked > 0 ? Number(((totalDef / totalChecked) * 100).toFixed(2)) : 0;
    const avgRft =
      totalChecked > 0
        ? Number((Math.max(0, (totalChecked - totalDef - totalRejects) / totalChecked) * 100).toFixed(1))
        : 98.5;
    const rejectRate = totalChecked > 0 ? Number(((totalRejects / totalChecked) * 100).toFixed(2)) : 0;
    const achievementRate = totalTarget > 0 ? Number(((totalPassed / totalTarget) * 100).toFixed(1)) : 0;

    return {
      totalTarget,
      totalChecked,
      totalPassed,
      totalDefects: totalDef,
      totalRejects,
      avgDhu,
      avgRft,
      rejectRate,
      achievementRate,
    };
  }, [hourlyReports]);

  // Update a single hourly report row
  const updateHourlyRow = (
    index: number,
    field: keyof HourlyReportEntry,
    value: any
  ) => {
    setHourlyReports((prev) => {
      const updated = [...prev];
      const row = { ...updated[index], [field]: value };

      // In garments QC:
      // Defects can be repaired on the line and are counted in good production.
      // Rejects are unrecoverable scrap and are deducted from good production.
      const checked = Number(field === 'checkedQty' ? value : row.checkedQty) || 0;
      const defects = Number(field === 'defectQty' ? value : row.defectQty) || 0;
      const rejects = Number(field === 'rejectQty' ? value : (row.rejectQty || 0)) || 0;

      row.passedQty = Math.max(0, checked - rejects);
      row.defectRate = checked > 0 ? Number(((defects / checked) * 100).toFixed(2)) : 0;
      row.rftRate =
        checked > 0
          ? Number((Math.max(0, (checked - defects - rejects) / checked) * 100).toFixed(1))
          : 100;

      updated[index] = row;
      return updated;
    });
  };

  // Add a specific defect with quantity to an hour's breakdown
  const handleAddDefectToHour = (
    hourIndex: number,
    defectType: string,
    countDelta: number
  ) => {
    setHourlyReports((prev) => {
      const updated = [...prev];
      const row = { ...updated[hourIndex] };
      let breakdown: DefectCountEntry[] = [...(row.defectBreakdown || [])];

      const existingIndex = breakdown.findIndex((d) => d.defectType === defectType);
      if (existingIndex >= 0) {
        const newCount = Math.max(0, breakdown[existingIndex].count + countDelta);
        if (newCount === 0) {
          breakdown = breakdown.filter((_, i) => i !== existingIndex);
        } else {
          breakdown[existingIndex] = { ...breakdown[existingIndex], count: newCount };
        }
      } else if (countDelta > 0) {
        breakdown.push({ defectType, count: countDelta });
      }

      // Sum defects
      const sumDefects = breakdown.reduce((sum, d) => sum + d.count, 0);
      const checked = Number(row.checkedQty) || 0;
      const rejects = Number(row.rejectQty || 0);

      // Defective pieces are repaired and passed into production; only scrap rejects are deducted
      row.defectBreakdown = breakdown;
      row.defectQty = sumDefects;
      row.passedQty = Math.max(0, checked - rejects);
      row.defectRate = checked > 0 ? Number(((sumDefects / checked) * 100).toFixed(2)) : 0;
      row.rftRate =
        checked > 0
          ? Number((Math.max(0, (checked - sumDefects - rejects) / checked) * 100).toFixed(1))
          : 100;

      // Find top defect for this hour
      if (breakdown.length > 0) {
        const sorted = [...breakdown].sort((a, b) => b.count - a.count);
        row.topDefect = sorted[0].defectType;
      } else {
        row.topDefect = 'None';
      }

      updated[hourIndex] = row;
      return updated;
    });
  };

  // Add new hourly slot
  const handleAddHourRow = () => {
    const lastHour = hourlyReports[hourlyReports.length - 1]?.hourSlot || '17:00 - 18:00';
    const nextStart = parseInt(lastHour.split('-')[1]?.trim().split(':')[0] || '17', 10);
    const nextSlot = `${String(nextStart).padStart(2, '0')}:00 - ${String(nextStart + 1).padStart(2, '0')}:00`;

    setHourlyReports((prev) => [
      ...prev,
      {
        id: `hr-${Date.now()}-${prev.length}`,
        hourSlot: nextSlot,
        targetQty: 130,
        checkedQty: 0,
        passedQty: 0,
        defectQty: 0,
        defectRate: 0,
        rftRate: 100,
        defectBreakdown: [],
        topDefect: 'None',
        operatorId: `Station ${prev.length + 1}`,
        remarks: 'Overtime / Extended Hour',
      },
    ]);
  };

  // Delete hourly row
  const handleDeleteHourRow = (index: number) => {
    if (hourlyReports.length <= 1) {
      showToast('At least one hourly reporting slot must remain.');
      return;
    }
    setHourlyReports((prev) => prev.filter((_, i) => i !== index));
  };

  // Pre-fill standard 8 hours with realistic inspection data
  const handlePreFillStandardHours = () => {
    const sampleDefects = [
      [{ defectType: 'Broken Stitch', count: 2 }, { defectType: 'Skip Stitch', count: 1 }],
      [{ defectType: 'Skip Stitch', count: 2 }],
      [{ defectType: 'Broken Stitch', count: 1 }, { defectType: 'Puckering / Pleats', count: 1 }],
      [{ defectType: 'Oil / Dirt Stain', count: 1 }],
      [{ defectType: 'Open Seam / Run-off', count: 2 }],
      [{ defectType: 'Broken Stitch', count: 2 }, { defectType: 'Raw Edge / Fraying', count: 1 }],
      [{ defectType: 'Skip Stitch', count: 1 }, { defectType: 'Uneven Hem / Collar', count: 1 }],
      [{ defectType: 'Broken Stitch', count: 1 }],
    ];

    const populated: HourlyReportEntry[] = DEFAULT_HOURLY_SLOTS.map((slot, idx) => {
      const breakdown = sampleDefects[idx % sampleDefects.length];
      const sumDef = breakdown.reduce((s, d) => s + d.count, 0);
      const checked = 145;
      const reject = idx === 2 || idx === 6 ? 1 : 0; // occasional unrecoverable fabric defect / knife cut scrap
      // In apparel manufacturing, defective pieces are repaired and passed into production.
      // Only scrap rejects cannot be repaired and are deducted.
      const passed = Math.max(0, checked - reject);
      const dhu = Number(((sumDef / checked) * 100).toFixed(2));
      const rft = Number((Math.max(0, (checked - sumDef - reject) / checked) * 100).toFixed(1));

      return {
        id: `hr-std-${Date.now()}-${idx}`,
        hourSlot: slot,
        targetQty: 150,
        checkedQty: checked,
        passedQty: passed,
        defectQty: sumDef,
        rejectQty: reject,
        defectRate: dhu,
        rftRate: rft,
        defectBreakdown: breakdown,
        topDefect: breakdown[0].defectType,
        operatorId: `Station ${(idx % 8) + 1}`,
        remarks: reject > 0 ? '1 scrap reject logged' : 'Standard inspection pace',
      };
    });

    setHourlyReports(populated);
    showToast('Loaded standard 8-hour production & QC inspection schedule with defect breakdown.');
  };

  // Sync Hourly Totals directly to Order Overall KPIs
  const handleSyncHourlyToOrder = () => {
    if (hourlySummary.totalPassed === 0 && hourlySummary.totalChecked === 0) {
      showToast('Enter hourly checked & passed figures first.');
      return;
    }
    setCompletedQuantity(hourlySummary.totalPassed);
    setTotalDefects(hourlySummary.totalDefects);
    setRejectQuantity(hourlySummary.totalRejects);
    setDhuRate(hourlySummary.avgDhu);
    setRftRate(hourlySummary.avgRft);
    showToast(
      `✓ Synced ${hourlySummary.totalPassed} passed pcs (defects repaired), ${hourlySummary.totalRejects} scrap rejects & ${hourlySummary.avgDhu}% DHU to Order Summary.`
    );
  };

  // Save Record
  const handleSave = () => {
    setValidationError(null);

    if (!orderNumber.trim()) {
      setValidationError('Order / PO Number is required. Please type or select a Buyer Order PO.');
      return;
    }
    if (!styleName.trim()) {
      setValidationError('Style Name is required.');
      return;
    }
    if (!recordDate) {
      setValidationError('Record Date is required.');
      return;
    }

    const orderToSave: ProductionOrder = {
      id: initialOrder?.id || `po-${Date.now()}`,
      orderNumber: orderNumber.trim(),
      recordDate: recordDate,
      shift: shift,
      buyer: buyer.trim(),
      styleName: styleName.trim(),
      styleNumber: styleNumber.trim(),
      itemInfo: itemInfo.trim(),
      smvTarget: Number(smvTarget) || 18.5,
      hourlyTarget: Number(hourlyTarget) || 0,
      shiftTarget: Number(shiftTarget) || (Number(hourlyTarget) * 8) || 0,
      unit: unit,
      floor: floor || selectedManagedLine?.floor || (managedLines.find((l) => l.name === sewingLine || l.lineCode === lineId)?.floor) || '',
      section: section,
      targetQuantity: Number(targetQuantity) || (Number(shiftTarget) || 0),
      completedQuantity: Number(completedQuantity) || hourlySummary.totalPassed || 0,
      totalDefects: Number(totalDefects) || hourlySummary.totalDefects || 0,
      defectRate: Number(dhuRate) || hourlySummary.avgDhu || 0,
      dhuRate: Number(dhuRate) || hourlySummary.avgDhu || 0,
      rftRate:
        Number(rftRate) ||
        hourlySummary.avgRft ||
        (hourlySummary.totalChecked > 0 || Number(completedQuantity) > 0 ? 100 : 0),
      efficiencyPercent:
        Number(efficiencyPercent) ||
        ((Number(shiftTarget) || Number(targetQuantity)) > 0
          ? Number(
              (
                ((Number(completedQuantity) || hourlySummary.totalPassed || 0) /
                  (Number(shiftTarget) || Number(targetQuantity))) *
                100
              ).toFixed(1)
            )
          : 0),
      rejectQuantity: Number(rejectQuantity) || hourlySummary.totalRejects || 0,
      sewingLine: sewingLine || selectedManagedLine?.name || lineId,
      lineId: lineId || selectedManagedLine?.lineCode || 'L-01',
      status: status,
      dueDate: dueDate,
      operatorCount: Number(operatorCount) || 48,
      supervisorName: supervisorName.trim(),
      qualityInspector: qualityInspector.trim(),
      remarks: remarks.trim(),
      createdAt: initialOrder?.createdAt || new Date().toISOString(),
      hourlyReports: hourlyReports,
      top3Defects: top3DefectsSummary,
    };

    onSave(orderToSave);

    // Dispatch real-time role-based notifications
    try {
      const cfg = NotificationService.getConfig();
      const currentDhu = orderToSave.dhuRate || 0;
      if (currentDhu >= (cfg.dhuThresholdPercent ?? 3.0)) {
        NotificationService.triggerAlert({
          alertTypeId: 'dhu_alert',
          title: `DHU Quality Alert: ${orderToSave.lineId || orderToSave.section} (${currentDhu.toFixed(1)}% DHU)`,
          message: `Quality DHU spiked to ${currentDhu.toFixed(1)}% on ${orderToSave.lineId || orderToSave.section} for style "${orderToSave.styleName}" (PO ${orderToSave.orderNumber}). Immediate line inspection required.`,
          severity: 'urgent',
          module: 'quality',
          linkId: orderToSave.orderNumber,
        });
      }

      const shiftTargetQty = Number(orderToSave.shiftTarget) || hourlySummary.totalTarget || (orderToSave.targetQuantity <= 2500 ? orderToSave.targetQuantity : 1200);
      const completedQty = orderToSave.completedQuantity || 0;
      if (shiftTargetQty > 0) {
        const deficitPct = ((shiftTargetQty - completedQty) / shiftTargetQty) * 100;
        if (deficitPct >= (cfg.targetDeficitPercent ?? 15.0) && completedQty < shiftTargetQty) {
          NotificationService.triggerAlert({
            alertTypeId: 'target_alert',
            title: `Target Deficit Alert: ${orderToSave.lineId || orderToSave.section} (-${deficitPct.toFixed(0)}%)`,
            message: `Line output deficit of ${deficitPct.toFixed(0)}% detected (${completedQty.toLocaleString()} / ${shiftTargetQty.toLocaleString()} pcs) on ${orderToSave.lineId || orderToSave.section} for order ${orderToSave.orderNumber}.`,
            severity: 'warning',
            module: 'production',
            linkId: orderToSave.orderNumber,
          });
        }
      }

      if (!orderToSave.hourlyReports || orderToSave.hourlyReports.length === 0) {
        NotificationService.triggerAlert({
          alertTypeId: 'line_report_missing',
          title: `Line Report Not Submitted: ${orderToSave.lineId || orderToSave.section}`,
          message: `Mandatory hourly QC/production report is missing for ${orderToSave.lineId || orderToSave.section}. Line supervisor report pending.`,
          severity: 'urgent',
          module: 'production',
          linkId: orderToSave.orderNumber,
        });
      }
    } catch (err) {
      console.warn('Failed to dispatch notification alert:', err);
    }
  };

  return (
    <EntryPageStickyGuard onSafeExit={onCancel} hideBottomBar>
    <div className="space-y-6 pb-24 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title="Back to Production Orders"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {isEditing ? `Edit Record: ${orderNumber}` : 'New Production & Quality Record'}
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>{recordDate || 'Select Date'}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                <Clock className="w-3 h-3 text-slate-500" />
                <span>{shift.split('(')[0].trim()}</span>
              </span>
              {selectedBuyerOrder && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Linked: {selectedBuyerOrder.orderNumber}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Auto-linked Buyer PO, Record Date, Hourly Quality Check (Defect Quantity, DHU% & RFT% auto-calculation), and Top 3 Defect Analysis.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end md:self-auto">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-md shadow-blue-500/20 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isEditing ? 'Save Changes' : 'Create Record'}</span>
          </button>
        </div>
      </div>

      {/* Validation Error Alert */}
      {validationError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-xs text-rose-800 font-semibold animate-in shake">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* SECTION 1: BUYER PO SELECTION & RECORD SPECIFICATIONS */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Tag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Buyer & Order PO Auto-Link & Record Information
              </h3>
              <p className="text-[11px] text-slate-500">
                Type letters in the PO field to auto-populate Buyer, Style, Item/Fabric info, Order Quantity, SMV Target, and Shipment Date.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-semibold">
            Step 1 of 3
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* PO / Order Number with Typeahead Auto-complete */}
          <div className="relative space-y-1.5 p-3 rounded-xl bg-gradient-to-br from-blue-50/70 to-indigo-50/40 border border-blue-200" ref={poDropdownRef}>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-blue-600" />
                Order / PO Number <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] font-mono text-blue-700 bg-blue-100/70 px-1.5 py-0.2 rounded font-semibold">
                Auto-Suggest
              </span>
            </div>

            {/* Buyer Order Direct Select Dropdown */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-blue-950 flex items-center gap-1.5">
                <Tag className="w-3 h-3 text-blue-600" />
                Pick Order from Buyer &amp; Order Module:
              </label>
              <select
                value={orderNumber}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) {
                    setOrderNumber('');
                    setSelectedBuyerOrder(null);
                    return;
                  }
                  const bo = availableBuyerOrders.find((b) => b.orderNumber === val);
                  if (bo) handleSelectPO(bo);
                  else setOrderNumber(val);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-blue-300 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs cursor-pointer"
              >
                <option value="">-- Choose PO / Style --</option>
                {availableBuyerOrders.length === 0 ? (
                  <option value="" disabled>
                    ⚠️ No PO orders found in Order Module
                  </option>
                ) : (
                  availableBuyerOrders.map((bo) => (
                    <option key={bo.id} value={bo.orderNumber}>
                      [{bo.orderNumber}] {bo.buyerName} • {bo.styleNumber} ({bo.styleDescription})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="relative pt-1">
              <div className="text-[10px] font-bold text-slate-600 mb-0.5">Or Type / Search PO:</div>
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => {
                  setOrderNumber(e.target.value);
                  setPoSearchFocus(true);
                }}
                onFocus={() => setPoSearchFocus(true)}
                placeholder="Type 'PO', 'HM', 'ZARA', '502'..."
                className="w-full px-3 py-2 text-xs font-mono font-bold bg-white border border-blue-300 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs"
                required
              />
              {orderNumber && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderNumber('');
                    setSelectedBuyerOrder(null);
                  }}
                  className="absolute right-2 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[10px] text-blue-700/80">
              Type to search live orders from the Buyer & Order module.
            </p>
            {isSewingSectionRecord({ section, sewingLine: section, lineId } as any) && (
              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] text-emerald-800 flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Sewing section checked quantity will automatically sync to PO {orderNumber || '(selected PO)'} in Buyer &amp; Order details page.
                </span>
              </div>
            )}

            {/* Floating PO Suggestions Popover */}
            {poSearchFocus && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white rounded-xl border border-blue-200 shadow-2xl max-h-72 overflow-y-auto divide-y divide-slate-100 animate-in fade-in slide-in-from-top-2">
                <div className="p-2 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                  <span>Matching Buyer Orders ({matchingPOs.length})</span>
                  <span className="text-blue-600 lowercase font-normal">click to auto-fill</span>
                </div>
                {matchingPOs.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400">
                    {availableBuyerOrders.length === 0
                      ? 'No PO orders found in Buyer & Order Module. Please create a PO in Order Module first.'
                      : 'No matching buyer PO found. Type custom order number.'}
                  </div>
                ) : (
                  matchingPOs.map((bo) => (
                    <button
                      key={bo.id}
                      type="button"
                      onClick={() => handleSelectPO(bo)}
                      className="w-full text-left p-3 hover:bg-blue-50/80 transition-colors flex flex-col gap-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-blue-700">
                          {bo.orderNumber}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-700">
                          {bo.buyerName}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        <span className="font-mono font-semibold text-slate-800">{bo.styleNumber}</span> — {bo.styleDescription}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 mt-1 font-mono">
                        <span>Qty: <strong className="text-slate-700">{bo.orderQuantity.toLocaleString()} pcs</strong></span>
                        <span>•</span>
                        <span className="text-indigo-600 font-bold bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                          SMV: {bo.smv ? `${bo.smv} min` : '18.5 min (Est)'}
                        </span>
                        {(bo.productionTarget || bo.dailyTarget) && (
                          <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
                            Target: {(bo.productionTarget || bo.dailyTarget)?.toLocaleString()} pcs/day
                          </span>
                        )}
                        <span>•</span>
                        <span>Ship: <strong className="text-slate-700">{bo.shipDate}</strong></span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Record Date - CRITICAL REQUIREMENT */}
          <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                Record Add Date <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setRecordDate(new Date().toISOString().split('T')[0])}
                className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Today
              </button>
            </div>
            <input
              type="date"
              value={recordDate}
              onChange={(e) => setRecordDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs"
              required
            />
            <p className="text-[10px] text-slate-500">Inspection & production record date.</p>
          </div>

          {/* Shift Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              Operating Shift
            </label>
            <select
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              {SHIFT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400">Shift pacing for line operators.</p>
          </div>

          {/* Quality Inspector Name (Manual Entry with Auto-Link Support) */}
          <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                Quality Inspector Name <span className="text-rose-500">*</span>
              </label>
              {selectedManagedLine?.qualityController && qualityInspector === selectedManagedLine.qualityController ? (
                <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded font-semibold">
                  Linked from Line QC
                </span>
              ) : (
                <span className="text-[10px] text-slate-400 font-medium">QC Auditor</span>
              )}
            </div>
            <input
              type="text"
              value={qualityInspector}
              onChange={(e) => setQualityInspector(e.target.value)}
              placeholder="e.g. Md. Rafiqul Islam"
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs"
              required
            />
            <p className="text-[10px] text-slate-500">
              Inspector responsible for hourly garment inspection (auto-assigned from Line QC, editable).
            </p>
          </div>

          {/* Buyer */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              Buyer / Client
            </label>
            <select
              value={buyer}
              onChange={(e) => setBuyer(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              {BUYERS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400">Auto-filled or select buyer.</p>
          </div>

          {/* Style Description / Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">
              Style Description <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={styleName}
              onChange={(e) => setStyleName(e.target.value)}
              placeholder="e.g. Men Heavyweight Cotton Crewneck Tee"
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          {/* Style Number */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Style Code / Number</label>
            <input
              type="text"
              value={styleNumber}
              onChange={(e) => setStyleNumber(e.target.value)}
              placeholder="e.g. STY-TS-2026"
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Item / Fabric Material Info */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Item / Material Info</label>
            <input
              type="text"
              value={itemInfo}
              onChange={(e) => setItemInfo(e.target.value)}
              placeholder="e.g. 100% Combed Cotton Single Jersey 180 GSM"
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Section Hourly Target (Primary Operational Target) */}
          <div className="space-y-1.5 p-3 rounded-xl bg-blue-50/50 border border-blue-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-blue-950 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-blue-600" />
                Section Hourly Target (pcs/hr) <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] font-bold text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded-md border border-blue-200">
                WIP &amp; IE Linked
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                value={hourlyTarget}
                onChange={(e) => handleHourlyTargetChange(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-blue-300 rounded-lg text-blue-950 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs"
                required
              />
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleHourlyTargetChange(hourlyTarget + 10)}
                  className="px-2 py-0.5 text-[10px] font-bold bg-white hover:bg-blue-100 text-blue-700 rounded border border-blue-200 cursor-pointer"
                  title="Increase hourly target by 10"
                >
                  +10
                </button>
                <button
                  type="button"
                  onClick={() => handleHourlyTargetChange(Math.max(10, hourlyTarget - 10))}
                  className="px-2 py-0.5 text-[10px] font-bold bg-white hover:bg-blue-100 text-blue-700 rounded border border-blue-200 cursor-pointer"
                  title="Decrease hourly target by 10"
                >
                  -10
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] text-blue-800 font-medium">
              <span>Shift Target (8h): <strong className="font-mono font-bold">{shiftTarget.toLocaleString()} pcs</strong></span>
              <span className="text-slate-500">Auto-syncs all 8 hour slots</span>
            </div>
          </div>

          {/* Section SMV Target & IE Pacing Formula */}
          <div className="space-y-1.5 p-3 rounded-xl bg-indigo-50/50 border border-indigo-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-indigo-600" />
                Section SMV (Minutes)
              </label>
              <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100/80 px-2 py-0.5 rounded-md border border-indigo-200">
                IE Standard
              </span>
            </div>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={smvTarget}
              onChange={(e) => handleSmvChange(parseFloat(e.target.value) || 18.5)}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-white border border-indigo-300 rounded-lg text-indigo-950 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-xs"
            />
            <p className="text-[10px] text-indigo-800 leading-tight">
              Formula: ({operatorCount || 48} Ops × 60 / {smvTarget || 18.5}m) × {efficiencyPercent || 84.5}% = <strong className="font-mono">{calculateHourlyTarget(smvTarget || 18.5, operatorCount || 48, efficiencyPercent || 84.5)} pcs/hr</strong>
            </p>
          </div>

          {/* Total Buyer Order Quantity (PO Lifecycle Target) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-slate-500" />
                Order Batch Total (PO Pcs)
              </label>
              <span className="text-[10px] text-slate-400 font-mono">PO Life</span>
            </div>
            <input
              type="number"
              min="1"
              value={targetQuantity}
              onChange={(e) => setTargetQuantity(parseInt(e.target.value, 10) || 0)}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[10px] text-slate-400">Total garments in buyer purchase order.</p>
          </div>

          {/* Shipment Date (Due Date) */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Shipment Date / Deadline
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Manufacturing Unit - Strictly from Management Tab */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                Manufacturing Unit <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded font-semibold border border-blue-200">
                Management Master
              </span>
            </div>
            <select
              value={unit}
              onChange={(e) => handleSelectUnit(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs cursor-pointer"
              required
            >
              {availableUnits.map((u) => (
                <option key={u.id} value={u.name}>
                  {u.name} ({u.unitCode})
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-500">Only units configured in Management Tab can be selected.</p>
          </div>

          {/* Plant Floor - Strictly from Management Tab */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-600" />
                Plant Floor <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] font-semibold text-sky-600 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-100">
                Floor Master
              </span>
            </div>
            <select
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-sky-500 shadow-xs cursor-pointer"
            >
              {availableFloorsForUnit.map((fl) => (
                <option key={fl.id || fl.name} value={fl.name}>
                  {fl.name}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-500">Auto-synced from Management Floors for {unit}.</p>
          </div>

          {/* Manufacturing Floor Section - Strictly from Management Tab */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                Manufacturing Section <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                Unit Specific
              </span>
            </div>
            <select
              value={section}
              onChange={(e) => handleSelectSection(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-indigo-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-xs cursor-pointer"
              required
            >
              {availableSectionsForUnit.map((secItem) => (
                <option key={secItem} value={secItem}>
                  {secItem}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-500">Filtered to sections created for {unit} in Management Tab.</p>
          </div>

          {/* Distinct Production Line / Workstation - Strictly from Management Tab */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Factory className="w-3.5 h-3.5 text-blue-600" />
                Line / Workstation <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] font-mono text-blue-600 font-semibold">
                {availableLinesForSection.length} Lines in Dept
              </span>
            </div>
            <select
              value={selectedManagedLine?.id || lineId}
              onChange={(e) => handleSelectLine(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-blue-300 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs cursor-pointer"
              required
            >
              {availableLinesForSection.map((lineItem) => (
                <option key={lineItem.id} value={lineItem.id}>
                  {lineItem.name} • Chief: {lineItem.chief || 'Lead'} • QC: {lineItem.qc || 'Inspector'}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-500">Only lines created in Management Tab for {unit} &gt; {section}.</p>
          </div>

          {/* Supervisor / Line Chief Name */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                Line Chief / Supervisor
              </label>
              {selectedManagedLine?.lineChief && supervisorName === selectedManagedLine.lineChief && (
                <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded font-semibold">
                  Linked from Line Chief
                </span>
              )}
            </div>
            <input
              type="text"
              value={supervisorName}
              onChange={(e) => setSupervisorName(e.target.value)}
              placeholder="e.g. Kabir Hossain (Senior Line Sup)"
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Active Operators Count */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Active Operators</label>
            <input
              type="number"
              min="1"
              value={operatorCount}
              onChange={(e) => setOperatorCount(parseInt(e.target.value, 10) || 0)}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Line Status */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Production Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as LineStatus)}
              className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              <option value="RUNNING">RUNNING (Active Production)</option>
              <option value="COMPLETED">COMPLETED (Order Closed)</option>
              <option value="PAUSED">PAUSED (On Hold / Changeover)</option>
            </select>
          </div>
        </div>
      </div>

      {/* SECTION-WISE WIP TARGET & SMV STRIP (ORDER WIP & IE PLANNING LINKAGE) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Section-Wise WIP Target &amp; SMV Master (Order &amp; IE Planning Linked)
              </h4>
              <p className="text-[11px] text-slate-500">
                Hourly and daily production targets vary section-wise based on SMV &amp; manpower configured on the Order WIP. Tap any section to switch.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
            Order: {orderNumber || 'Active Order'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {(
            [
              { key: 'cutting', label: 'Cutting Floor', name: 'Cutting Floor' },
              { key: 'sewing', label: 'Sewing Floor', name: 'Sewing Floor' },
              { key: 'washing', label: 'Industrial Washing', name: 'Industrial Washing' },
              { key: 'finishing', label: 'Finishing & Packing', name: 'Finishing & Packing' },
              { key: 'packing', label: 'Packing & Warehouse', name: 'Packing & Warehouse' },
              { key: 'qa', label: 'Quality Assurance', name: 'Quality Assurance (QA)' },
            ] as const
          ).map((s) => {
            const activeOrder =
              selectedBuyerOrder ||
              availableBuyerOrders.find((bo) => bo.orderNumber === orderNumber);
            const cfg = getSectionTargetForOrder(activeOrder, s.key);
            const isCurrentSection = normalizeSectionKey(section) === s.key;

            return (
              <button
                key={s.key}
                type="button"
                onClick={() => handleSelectSection(s.name)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${isCurrentSection
                  ? 'bg-blue-50/90 border-blue-400 shadow-xs ring-2 ring-blue-500/20'
                  : 'bg-slate-50/80 hover:bg-slate-100/80 border-slate-200'
                  }`}
              >
                {isCurrentSection && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                )}
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                  {s.label}
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-base font-black font-mono text-slate-900">
                    {cfg.hourlyTarget}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500">pcs/hr</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                  <span className="text-indigo-700 bg-indigo-50/80 px-1 py-0.2 rounded border border-indigo-100 font-bold">
                    SMV: {cfg.smv}m
                  </span>
                  <span className="text-slate-600">
                    {cfg.dailyTarget || cfg.hourlyTarget * 8} pcs/d
                  </span>
                </div>
                <div className="mt-1 text-[9px] text-slate-400 font-mono">
                  {cfg.manpower} Ops • {cfg.targetEfficiency}% Eff
                </div>
                {isCurrentSection && (
                  <div className="mt-1.5 text-[9px] font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="w-2.5 h-2.5" /> Active Section
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: LIVE HOURLY INSPECTION SHEET & DEFECT LOGGING */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Quality Inspector Hourly Monitoring & Defect Logger
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                  {hourlyReports.length} Hours Tracked
                </span>
                {qualityInspector && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    <ShieldCheck className="w-3 h-3 text-blue-600" />
                    Inspector: {qualityInspector.split('(')[0].trim()}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Log total checked quantity, record specific defects & their quantities per hour. DHU% and RFT% are auto-generated.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePreFillStandardHours}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              title="Populate standard 8-hour schedule"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Standard 8-Hour Shift</span>
            </button>
            <button
              type="button"
              onClick={handleAddHourRow}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Hour Slot</span>
            </button>
            <button
              type="button"
              onClick={handleSyncHourlyToOrder}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors cursor-pointer border border-emerald-200"
              title="Sync total hourly passed pcs & DHU to order total"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sync to Order Summary</span>
            </button>
          </div>
        </div>

        {/* TOP 3 IDENTIFIED DEFECTS WIDGET (CLEAN EXECUTIVE LIGHT DESIGN) */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs text-slate-900">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                <Award className="w-3.5 h-3.5" />
              </div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Live Top 3 Identified Defects
              </h4>
            </div>
            <span className="text-[10px] text-slate-500 font-mono">
              Auto-aggregated from all hourly QC inspection breakdowns
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
            {top3DefectsSummary.length === 0 ? (
              <div className="col-span-3 text-center py-2 text-xs text-slate-400">
                No defects logged in the hourly table yet. Enter checked and defect counts below.
              </div>
            ) : (
              top3DefectsSummary.map((td, rank) => {
                const rankLabels = ['Rank #1 (Major)', 'Rank #2', 'Rank #3'];
                const rankBadges = [
                  'bg-amber-50 text-amber-800 border-amber-200',
                  'bg-slate-100 text-slate-700 border-slate-200',
                  'bg-orange-50 text-orange-800 border-orange-200',
                ];

                return (
                  <div
                    key={td.defectType}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${rankBadges[rank]}`}>
                        {rankLabels[rank]}
                      </span>
                      <span className="font-mono font-bold text-xs text-slate-800">
                        {td.count} <span className="text-[10px] font-normal text-slate-500">pcs ({td.percentage}%)</span>
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 truncate" title={td.defectType}>
                      {td.defectType}
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${rank === 0 ? 'bg-amber-500' : rank === 1 ? 'bg-blue-500' : 'bg-orange-500'
                          }`}
                        style={{ width: `${Math.min(td.percentage, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Quality Standard Guidance Callout */}
        <div className="flex items-start sm:items-center gap-2.5 p-3 bg-blue-50/70 rounded-xl border border-blue-200/80 text-xs text-blue-900">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
          <div className="text-[11px] leading-relaxed">
            <strong className="font-bold text-blue-950">Factory QC Inspection Protocol:</strong>{' '}
            <strong className="text-amber-900 font-bold">Defects (Rework)</strong> are repairable alterations (repaired by line tailors & passed into production).{' '}
            <strong className="text-rose-900 font-bold">Rejects (Scrap)</strong> are unrecoverable fabric cuts or damages permanently excluded from production (<code className="bg-blue-100 px-1 py-0.5 rounded font-mono font-bold">Passed = Checked - Rejects</code>).{' '}
            <strong className="text-indigo-900 font-bold">RFT%</strong> measures garments passing cleanly on the first inspection without rework.
          </div>
        </div>

        {/* RAPID COMMON DEFECT TAP-TO-ADD BAR */}
        <div className="p-4 bg-gradient-to-r from-amber-50/90 via-orange-50/50 to-slate-50 rounded-2xl border border-amber-200/90 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                <Zap className="w-4 h-4 fill-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-950">
                    ⚡ Rapid Common Defect Tap Bar
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-900 border border-amber-300">
                    Tap defect to log count
                  </span>
                </div>
                <p className="text-[11px] text-amber-800">
                  Active Hour Slot:{' '}
                  <strong className="text-slate-900 font-mono font-bold bg-white px-2 py-0.5 rounded-md border border-amber-200">
                    {hourlyReports[activeHourForQuickTap]?.hourSlot || 'Select Hour'}
                  </strong>{' '}
                  • Instant defect logger for inline QA
                </p>
              </div>
            </div>

            {/* Hour Slot Switcher */}
            <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-1 sm:pb-0">
              <span className="text-[10px] font-bold text-slate-500 uppercase mr-1">Log to:</span>
              {hourlyReports.map((hr, idx) => (
                <button
                  key={hr.id || idx}
                  type="button"
                  onClick={() => setActiveHourForQuickTap(idx)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${activeHourForQuickTap === idx
                    ? 'bg-amber-500 text-white shadow-xs scale-105'
                    : 'bg-white text-slate-700 hover:bg-amber-100/60 border border-slate-200'
                    }`}
                  title={`Select hour ${hr.hourSlot} for 1-tap defect logging`}
                >
                  H{idx + 1}
                </button>
              ))}
            </div>
          </div>

          {/* Category Tabs & Tap Chips */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto text-[11px]">
              {(['ALL', 'Sewing', 'Fabric', 'Cutting', 'Finishing', 'Trims'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setQuickTapCategoryFilter(cat)}
                  className={`px-2.5 py-0.5 rounded-md font-semibold transition-colors cursor-pointer ${quickTapCategoryFilter === cat
                    ? 'bg-amber-900 text-white font-bold'
                    : 'bg-white/80 hover:bg-white text-slate-600 border border-amber-100'
                    }`}
                >
                  {cat === 'ALL' ? '⭐ Common Tap Palette' : cat}
                </button>
              ))}
            </div>

            {/* Tactile Defect Tap Chips */}
            <div className="flex flex-wrap items-center gap-2">
              {tapBarDefects.map((def) => {
                const loggedCount =
                  hourlyReports[activeHourForQuickTap]?.defectBreakdown?.find(
                    (d) => d.defectType === def.name
                  )?.count || 0;

                return (
                  <div
                    key={def.id || def.name}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold shadow-xs transition-all ${loggedCount > 0
                      ? 'bg-amber-100/90 border-amber-300 text-amber-950 font-bold'
                      : 'bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-800 border-slate-200'
                      }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        handleAddDefectToHour(activeHourForQuickTap, def.name, 1);
                        showToast(
                          `+1 ${def.name} on ${hourlyReports[activeHourForQuickTap]?.hourSlot}`
                        );
                      }}
                      className="flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-700" />
                      <span>{def.name}</span>
                    </button>

                    {loggedCount > 0 && (
                      <div className="flex items-center gap-1 ml-1 pl-1.5 border-l border-amber-300">
                        <span className="font-mono font-black text-amber-900 bg-white px-1.5 py-0.2 rounded-md text-[11px] border border-amber-200">
                          {loggedCount}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleAddDefectToHour(activeHourForQuickTap, def.name, -1)
                          }
                          className="w-4 h-4 rounded text-amber-700 hover:bg-amber-200 flex items-center justify-center font-bold text-xs cursor-pointer"
                          title="Reduce count by 1"
                        >
                          -
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setActiveDefectModalHourIndex(activeHourForQuickTap)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-dashed border-blue-300 hover:border-blue-500 bg-blue-50/60 hover:bg-blue-100 text-blue-800 text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-blue-600" />
                <span>+ More Defects / Breakdown</span>
              </button>
            </div>
          </div>
        </div>

        {/* Hourly Table with Granular Defect Breakdown and Scrap Rejects */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse min-w-[1050px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3 w-32">Hour Slot</th>
                <th className="py-2.5 px-3 w-28 text-right font-bold text-blue-900" title="Section Hourly Target from Order WIP & IE Planning">
                  Hourly Target
                </th>
                <th className="py-2.5 px-3 w-24 text-right bg-blue-50/50">Checked</th>
                <th className="py-2.5 px-3 w-24 text-right bg-amber-50/50" title="Repairable alterations reworked on the line">
                  Defects (Rework)
                </th>
                <th className="py-2.5 px-3 w-24 text-right bg-rose-50/50" title="Unrecoverable scrap pieces (deducted from production)">
                  Rejects (Scrap)
                </th>
                <th className="py-2.5 px-3 w-28 text-right bg-emerald-50/50" title="Good output delivered (Checked - Scrap Rejects). Repaired defects are counted.">
                  Passed (Output)
                </th>
                <th className="py-2.5 px-3 w-20 text-right">DHU %</th>
                <th className="py-2.5 px-3 w-20 text-right">RFT %</th>
                <th className="py-2.5 px-3 min-w-[240px]">Defects & Quantities Logged</th>
                <th className="py-2.5 px-3 w-36">Workstation / Remarks</th>
                <th className="py-2.5 px-3 w-10 text-center">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hourlyReports.map((row, index) => {
                const dhuVal = row.defectRate || 0;
                const rftVal =
                  row.rftRate ??
                  (row.checkedQty > 0
                    ? Number(
                      (
                        (Math.max(0, row.checkedQty - row.defectQty - (row.rejectQty || 0)) /
                          row.checkedQty) *
                        100
                      ).toFixed(1)
                    )
                    : 100);

                const dhuBadgeColor =
                  dhuVal === 0
                    ? 'bg-slate-100 text-slate-700'
                    : dhuVal <= 1.5
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : dhuVal <= 2.5
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200';

                const rftBadgeColor =
                  rftVal >= 97
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : rftVal >= 94
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200';

                const breakdown = row.defectBreakdown || [];

                return (
                  <tr key={row.id || index} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 text-center text-slate-400 font-mono text-[11px]">
                      {index + 1}
                    </td>

                    {/* Hour Slot */}
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        value={row.hourSlot}
                        onChange={(e) => updateHourlyRow(index, 'hourSlot', e.target.value)}
                        placeholder="08:00 - 09:00"
                        className="w-full px-2 py-1 text-xs font-mono font-bold bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </td>

                    {/* Target Pcs */}
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min="0"
                        value={row.targetQty}
                        onChange={(e) =>
                          updateHourlyRow(index, 'targetQty', parseInt(e.target.value, 10) || 0)
                        }
                        className="w-full px-2 py-1 text-xs font-mono text-right font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </td>

                    {/* Total Checked Pcs */}
                    <td className="py-2.5 px-3 bg-blue-50/20">
                      <input
                        type="number"
                        min="0"
                        value={row.checkedQty}
                        onChange={(e) =>
                          updateHourlyRow(index, 'checkedQty', parseInt(e.target.value, 10) || 0)
                        }
                        className="w-full px-2 py-1 text-xs font-mono text-right font-bold bg-white border border-blue-300 rounded-lg text-blue-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs"
                      />
                    </td>

                    {/* Defects Found (Repairable rework - auto calculated from breakdown) */}
                    <td className="py-2.5 px-3 text-right bg-amber-50/20">
                      <span
                        className="font-mono font-bold text-xs text-amber-800 bg-amber-100/70 px-2 py-1 rounded-md border border-amber-300"
                        title="Repairable defects reworked on the line by tailors"
                      >
                        {row.defectQty}
                      </span>
                    </td>

                    {/* Rejects / Scrap (Unrecoverable pieces deducted from output) */}
                    <td className="py-2.5 px-3 bg-rose-50/20">
                      <input
                        type="number"
                        min="0"
                        value={row.rejectQty ?? 0}
                        onChange={(e) =>
                          updateHourlyRow(index, 'rejectQty', parseInt(e.target.value, 10) || 0)
                        }
                        title="Unrecoverable scrap pieces (deducted from good output)"
                        className="w-full px-2 py-1 text-xs font-mono text-right font-bold bg-white border border-rose-300 rounded-lg text-rose-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500 shadow-xs"
                      />
                    </td>

                    {/* Passed Pcs (Auto-calculated: Checked - Rejects. Repaired defects included.) */}
                    <td className="py-2.5 px-3 text-right bg-emerald-50/20">
                      <div className="flex flex-col items-end">
                        <span
                          className="font-mono font-bold text-xs text-emerald-700 bg-emerald-100/60 px-2 py-1 rounded-md border border-emerald-200"
                          title="Good production pieces passed (Checked - Scrap Rejects). Repaired defects are included."
                        >
                          {row.passedQty}
                        </span>
                        {row.checkedQty > 0 && (
                          <span
                            className={`text-[10px] font-mono font-bold mt-0.5 ${row.passedQty >= row.targetQty ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                          >
                            {row.passedQty >= row.targetQty
                              ? `+${row.passedQty - row.targetQty} vs tgt`
                              : `${row.passedQty - row.targetQty} vs tgt`}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Auto-generated DHU % */}
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md font-mono font-bold text-[11px] border ${dhuBadgeColor}`}
                      >
                        {dhuVal.toFixed(2)}%
                      </span>
                    </td>

                    {/* Auto-generated RFT % */}
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md font-mono font-bold text-[11px] border ${rftBadgeColor}`}
                      >
                        {rftVal.toFixed(1)}%
                      </span>
                    </td>

                    {/* Granular Defects & Quantities Logged */}
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {breakdown.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">No defects</span>
                        ) : (
                          breakdown.map((d) => (
                            <span
                              key={d.defectType}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200"
                            >
                              <span>{d.defectType}:</span>
                              <strong className="font-mono text-amber-950">{d.count}</strong>
                              <button
                                type="button"
                                onClick={() => handleAddDefectToHour(index, d.defectType, -1)}
                                className="ml-0.5 text-amber-600 hover:text-amber-900"
                                title="Reduce count by 1"
                              >
                                ×
                              </button>
                            </span>
                          ))
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveDefectModalHourIndex(index)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-md bg-slate-100 hover:bg-blue-50 text-blue-700 border border-slate-200 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Defect</span>
                        </button>
                      </div>
                    </td>

                    {/* Remarks / Workstation */}
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        value={row.remarks || ''}
                        onChange={(e) => updateHourlyRow(index, 'remarks', e.target.value)}
                        placeholder="Station / QC note..."
                        className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                    </td>

                    {/* Delete Row */}
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteHourRow(index)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete hour slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Live Hourly KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Shift Target ({hourlyTarget}/hr)
            </div>
            <div className="text-base font-black font-mono text-slate-900 mt-0.5">
              {hourlySummary.totalTarget.toLocaleString()}{' '}
              <span className="text-[10px] font-normal text-slate-400">pcs</span>
            </div>
            <div className="text-[10px] text-blue-700 font-semibold font-mono">
              Sched: {shiftTarget.toLocaleString()} pcs
            </div>
          </div>

          <div>
            <div className="text-[10px] uppercase font-bold text-blue-600 tracking-wider">
              Total Checked
            </div>
            <div className="text-base font-black font-mono text-blue-700 mt-0.5">
              {hourlySummary.totalChecked.toLocaleString()}{' '}
              <span className="text-[10px] font-normal text-slate-400">pcs</span>
            </div>
          </div>

          <div>
            <div className="text-[10px] uppercase font-bold text-amber-700 tracking-wider">
              Repairable Defects
            </div>
            <div className="text-base font-black font-mono text-amber-800 mt-0.5">
              {hourlySummary.totalDefects.toLocaleString()}{' '}
              <span className="text-[10px] font-normal text-slate-400">def</span>
            </div>
            <div className="text-[10px] text-amber-700 font-medium">DHU: {hourlySummary.avgDhu}%</div>
          </div>

          <div>
            <div className="text-[10px] uppercase font-bold text-rose-600 tracking-wider">
              Scrap Rejects
            </div>
            <div className="text-base font-black font-mono text-rose-700 mt-0.5">
              {hourlySummary.totalRejects.toLocaleString()}{' '}
              <span className="text-[10px] font-normal text-slate-400">pcs</span>
            </div>
            <div className="text-[10px] text-rose-600 font-medium">{hourlySummary.rejectRate}% scrap</div>
          </div>

          <div>
            <div className="text-[10px] uppercase font-bold text-emerald-600 tracking-wider">
              Total Passed (Output)
            </div>
            <div className="text-base font-black font-mono text-emerald-700 mt-0.5">
              {hourlySummary.totalPassed.toLocaleString()}{' '}
              <span className="text-[10px] font-normal text-slate-400">pcs</span>
            </div>
            <div className="text-[10px] text-emerald-700 font-medium">Checked - Rejects</div>
          </div>

          <div>
            <div className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">
              Auto-RFT%
            </div>
            <div className="text-base font-black font-mono text-indigo-700 mt-0.5">
              {hourlySummary.avgRft}%
            </div>
            <div className="text-[10px] text-indigo-600 font-medium">First-pass clean</div>
          </div>
        </div>
      </div>

      {/* SECTION 3: OVERALL SHIFT SUMMARY & QUALITY METRICS */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Order Shift Metrics & Supervisor Observations
              </h3>
              <p className="text-[11px] text-slate-500">
                Consolidated production totals, line efficiency, and quality control summary notes.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-semibold">
            Step 3 of 3
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Completed / Total Output */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800">
                Total Output Completed (Pcs)
              </label>
              {hourlySummary.totalPassed > 0 && (
                <button
                  type="button"
                  onClick={() => setCompletedQuantity(hourlySummary.totalPassed)}
                  className="text-[10px] text-emerald-700 font-bold hover:underline cursor-pointer"
                >
                  Use Hourly ({hourlySummary.totalPassed})
                </button>
              )}
            </div>
            <input
              type="number"
              min="0"
              value={completedQuantity}
              onChange={(e) => setCompletedQuantity(parseInt(e.target.value, 10) || 0)}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Line Efficiency % */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-indigo-600" />
              Line Efficiency (%)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="100"
              value={efficiencyPercent}
              onChange={(e) => setEfficiencyPercent(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Right First Time (RFT) % */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Right First Time (RFT %)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="100"
              value={rftRate}
              onChange={(e) => setRftRate(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Unrecoverable Reject / Scrap */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800">Reject / Scrap (Pcs)</label>
              {hourlySummary.totalRejects > 0 && (
                <button
                  type="button"
                  onClick={() => setRejectQuantity(hourlySummary.totalRejects)}
                  className="text-[10px] text-rose-700 font-bold hover:underline cursor-pointer"
                >
                  Use Hourly ({hourlySummary.totalRejects})
                </button>
              )}
            </div>
            <input
              type="number"
              min="0"
              value={rejectQuantity}
              onChange={(e) => setRejectQuantity(parseInt(e.target.value, 10) || 0)}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-rose-700 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Supervisor / QA Remarks */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-1.5">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              Supervisor & QC In-Charge Remarks / Corrective Actions
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Critical 4-needle overlock tension calibrated. 100% inline needle check passed. Top defect Broken Stitch mitigated by adjusting loop tension."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* QUICK DEFECT LOGGER MODAL / POPOVER FOR ACTIVE HOUR */}
      {activeDefectModalHourIndex !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden space-y-4">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  Log Defects for Hour: {hourlyReports[activeDefectModalHourIndex]?.hourSlot}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Select defect, tap +1 / +5 to log counts, or add new custom defects to the QC master list.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveDefectModalHourIndex(null);
                  setIsAddingNewDefectInline(false);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 max-h-[65vh] overflow-y-auto">
              {/* Search & Category Filter Bar */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={modalSearchQuery}
                      onChange={(e) => setModalSearchQuery(e.target.value)}
                      placeholder="Search defects by name or code..."
                      className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddingNewDefectInline(!isAddingNewDefectInline)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-700" />
                    <span>{isAddingNewDefectInline ? 'Hide Form' : 'New Defect'}</span>
                  </button>
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto text-[11px]">
                  {(['ALL', 'Sewing', 'Fabric', 'Cutting', 'Finishing', 'Trims'] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setModalCategoryFilter(cat)}
                        className={`px-2.5 py-0.5 rounded-md font-semibold transition-colors cursor-pointer ${modalCategoryFilter === cat
                          ? 'bg-blue-600 text-white font-bold'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                          }`}
                      >
                        {cat === 'ALL' ? 'All Categories' : cat}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Inline Add New Defect Form */}
              {isAddingNewDefectInline && (
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2 animate-in fade-in">
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Add New Defect to Garment Master:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newDefectName}
                      onChange={(e) => setNewDefectName(e.target.value)}
                      placeholder="Defect name (e.g. Broken Zipper)..."
                      className="sm:col-span-1 px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-amber-500"
                    />
                    <select
                      value={newDefectCategory}
                      onChange={(e) =>
                        setNewDefectCategory(e.target.value as ProductionDefectCategory)
                      }
                      className="px-2 py-1.5 text-xs bg-white border border-amber-300 rounded-lg text-slate-800"
                    >
                      <option value="Sewing">Sewing</option>
                      <option value="Fabric">Fabric</option>
                      <option value="Cutting">Cutting</option>
                      <option value="Finishing">Finishing</option>
                      <option value="Trims">Trims</option>
                      <option value="Packaging">Packaging</option>
                    </select>
                    <div className="flex items-center gap-2">
                      <select
                        value={newDefectSeverity}
                        onChange={(e) =>
                          setNewDefectSeverity(e.target.value as ProductionDefectSeverity)
                        }
                        className="flex-1 px-2 py-1.5 text-xs bg-white border border-amber-300 rounded-lg text-slate-800"
                      >
                        <option value="MINOR">Minor</option>
                        <option value="MAJOR">Major</option>
                        <option value="CRITICAL">Critical</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleCreateInlineDefect}
                        className="px-3 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors cursor-pointer"
                      >
                        Add & Log
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Dynamic Defect Cards Grid */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                  <span>Defects Catalog ({modalFilteredDefects.length})</span>
                  <span className="text-[10px] text-slate-400">Tap +1 or +5 to increment count</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {modalFilteredDefects.map((def) => {
                    const existingCount =
                      hourlyReports[activeDefectModalHourIndex]?.defectBreakdown?.find(
                        (d) => d.defectType === def.name
                      )?.count || 0;

                    return (
                      <div
                        key={def.id || def.name}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-colors ${existingCount > 0
                          ? 'bg-rose-50/80 border-rose-200 text-rose-950 font-medium'
                          : 'bg-slate-50/80 hover:bg-slate-100 border-slate-200 text-slate-800'
                          }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-bold truncate" title={def.name}>
                            {def.name}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[9px] font-mono font-bold text-slate-400">
                              {def.code}
                            </span>
                            <span className="text-[9px] px-1 py-0.2 rounded bg-white/80 border border-slate-200 text-slate-600">
                              {def.category}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {existingCount > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAddDefectToHour(activeDefectModalHourIndex, def.name, -1)
                              }
                              className="w-6 h-6 rounded-md bg-rose-200 hover:bg-rose-300 text-rose-800 flex items-center justify-center font-bold text-xs cursor-pointer"
                              title="Decrease count by 1"
                            >
                              -
                            </button>
                          )}
                          <span
                            className={`w-7 text-center font-mono font-bold text-xs ${existingCount > 0 ? 'text-rose-900 font-black' : 'text-slate-400'
                              }`}
                          >
                            {existingCount}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleAddDefectToHour(activeDefectModalHourIndex, def.name, 1)
                            }
                            className="px-2 h-6 rounded-md bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center font-bold text-xs cursor-pointer"
                            title="Add 1 defect"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAddDefectToHour(activeDefectModalHourIndex, def.name, 5)
                            }
                            className="px-1.5 h-6 rounded-md bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center font-bold text-[10px] cursor-pointer"
                            title="Add 5 defects in bulk"
                          >
                            +5
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Current Hour Summary Box */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 font-mono">
                <div className="flex justify-between text-slate-600">
                  <span>Checked Pieces:</span>
                  <span className="font-bold text-slate-900">
                    {hourlyReports[activeDefectModalHourIndex]?.checkedQty || 0} pcs
                  </span>
                </div>
                <div className="flex justify-between text-rose-600">
                  <span>Total Repairable Defects:</span>
                  <span className="font-bold">
                    {hourlyReports[activeDefectModalHourIndex]?.defectQty || 0} pcs
                  </span>
                </div>
                <div className="flex justify-between text-emerald-600">
                  <span>Passed Output:</span>
                  <span className="font-bold">
                    {hourlyReports[activeDefectModalHourIndex]?.passedQty || 0} pcs
                  </span>
                </div>
                <div className="flex justify-between text-blue-700 font-bold pt-1 border-t border-slate-200">
                  <span>Auto-DHU% / Auto-RFT%:</span>
                  <span>
                    {hourlyReports[activeDefectModalHourIndex]?.defectRate || 0}% DHU /{' '}
                    {hourlyReports[activeDefectModalHourIndex]?.rftRate || 100}% RFT
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setActiveDefectModalHourIndex(null);
                  setIsAddingNewDefectInline(false);
                }}
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors cursor-pointer shadow-sm"
              >
                Done / Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sticky Action Strip */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 py-3 px-6 shadow-2xl flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs">
          <span className="font-semibold text-slate-600">
            Record Date: <strong className="text-blue-700">{recordDate}</strong>
          </span>
          <span className="hidden sm:inline-block text-slate-300">|</span>
          <span className="hidden sm:inline-block font-semibold text-slate-600">
            PO: <strong className="text-slate-800">{orderNumber || '—'}</strong>
          </span>
          <span className="hidden md:inline-block text-slate-300">|</span>
          <span className="hidden md:inline-block font-semibold text-slate-600">
            Hourly Passed: <strong className="text-emerald-700">{hourlySummary.totalPassed} pcs</strong> | DHU: <strong className="text-slate-900">{hourlySummary.avgDhu}%</strong> | RFT: <strong className="text-indigo-700">{hourlySummary.avgRft}%</strong>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-6 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-lg shadow-blue-500/25 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isEditing ? 'Save Changes' : 'Save Production Quality Record'}</span>
          </button>
        </div>
      </div>
    </div>
    </EntryPageStickyGuard>
  );
}
