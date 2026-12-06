'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  X,
  Check,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Package,
  Layers,
  Calendar,
  User,
  Sliders,
  ShieldCheck,
  Clock,
  Sparkles,
  Search,
  FileText,
  Building2,
  Factory,
  AlertCircle,
  Scale,
  TrendingUp,
  TrendingDown,
  RefreshCw,
} from 'lucide-react';
import {
  InspectionRecord,
  InspectionType,
  InspectionConductedBy,
  InspectionStatus,
  InspectionStage,
  DefectItem,
  CheckpointItem,
  CombinedPoItem,
  InspectionSizeBreakdownItem,
} from '@/lib/types/erp';
import { BuyerOrder } from '@/lib/types/modules';
import {
  useProductionManagementSync,
  filterLinesForSelection,
  formatUnitOptionLabel,
  formatLineOptionLabel,
  mapSectionToInspectionStage,
  resolveSectionForRecord,
} from '@/hooks/use-production-management-sync';
import {
  deriveSizeBreakdownFromBuyerOrder,
  deriveSizeBreakdownFromOrders,
  calculateSizeSamplePickups,
  isOrderAlreadyPassedOrShipped,
  doesOrderMatchInspection,
  findMatchedOrdersForInspection,
  STANDARD_INSPECTION_SIZES,
} from './inspection-size-utils';
import { InspectionSizeBreakdownSection } from './InspectionSizeBreakdownSection';
import {
  calculateAqlInspection,
  evaluateAqlVerdict,
  calculateQuantityVariance,
  AqlCalculationResult,
  QuantityVarianceResult,
} from '@/lib/aql';
import {
  STANDARD_11_CHECKPOINTS,
  syncRecordCheckpoints,
  getDefaultCheckpoints,
} from './inspection-checkpoints';

interface InspectionEntryPageProps {
  mode?: 'add' | 'edit';
  record?: InspectionRecord | null;
  orders?: BuyerOrder[];
  existingInspections?: InspectionRecord[];
  onSave: (recordData: InspectionRecord) => void;
  onCancel: () => void;
  showToast: (msg: string) => void;
}

const COMMON_GARMENT_DEFECTS = [
  'Skip Stitch',
  'Broken Stitch',
  'Seam Puckering',
  'Open / Raw Seam',
  'Needle Hole / Thread Pull',
  'Oil Stain / Spot',
  'Shade Variation (Band)',
  'Uneven Hem / Cuff',
  'Pleat / Fold Misalignment',
  'Label Position Off-Center',
  'Buttonhole Frayed / Misplaced',
  'Polybag Barcode Unreadable',
  'Carton Marking Inaccurate',
];

const INSPECTION_SHIFTS = [
  'Morning Shift A (08:00 - 16:30)',
  'Evening Shift B (16:30 - 01:00)',
  'Night Shift C (01:00 - 08:00)',
  'General Day Shift (08:30 - 17:30)',
];

export function InspectionEntryPage({
  mode = 'add',
  record,
  orders = [],
  existingInspections = [],
  onSave,
  onCancel,
  showToast,
}: InspectionEntryPageProps) {
  // Initial Inspection Type
  const initialType: InspectionType =
    record?.inspectionType ||
    (record?.stage === 'SEWING_IN_LINE' || record?.stage === 'CUTTING_INSPECTION'
      ? 'INLINE'
      : record?.stage === 'FINISHING_PACKING' && (record?.packedPercent || 100) < 80
      ? 'PRE_FINAL'
      : 'FINAL');

  // Live Buyer Orders synced with props and storage (strictly from Order Module)
  const [liveOrders, setLiveOrders] = useState<BuyerOrder[]>(() => {
    if (orders && orders.length > 0) return orders;
    if (typeof window !== 'undefined') {
      if (localStorage.getItem('erp_zero_state') === 'true') return [];
      try {
        const stored =
          localStorage.getItem('erp_buyer_orders_v1') ||
          localStorage.getItem('erp_buyer_orders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });

  React.useEffect(() => {
    if (orders && orders.length > 0) {
      setLiveOrders(orders);
    }
  }, [orders]);

  React.useEffect(() => {
    const handleSync = () => {
      try {
        if (localStorage.getItem('erp_zero_state') === 'true') {
          setLiveOrders([]);
          return;
        }
        const stored =
          localStorage.getItem('erp_buyer_orders_v1') ||
          localStorage.getItem('erp_buyer_orders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setLiveOrders(parsed);
            return;
          }
        }
        setLiveOrders([]);
      } catch {
        setLiveOrders([]);
      }
    };
    window.addEventListener('erp_buyer_orders_updated', handleSync);
    window.addEventListener('erp_system_reset_blank', handleSync);
    return () => {
      window.removeEventListener('erp_buyer_orders_updated', handleSync);
      window.removeEventListener('erp_system_reset_blank', handleSync);
    };
  }, []);

  // Filter out POs that already passed inspection or are marked SHIPPED (for new inspections)
  // When editing an existing record, keep its own linked PO(s) selectable.
  const selectableOrders = React.useMemo(() => {
    return liveOrders.filter((ord) => {
      if (mode === 'edit' && record && doesOrderMatchInspection(ord, record)) {
        return true;
      }
      if (record && record.buyerOrderId && ord.id === record.buyerOrderId) {
        return true;
      }
      return !isOrderAlreadyPassedOrShipped(
        ord,
        existingInspections,
        mode === 'edit' ? record?.id : undefined
      );
    });
  }, [liveOrders, existingInspections, mode, record]);

  const defaultOrder = record?.buyerOrderId
    ? liveOrders.find((o) => o.id === record.buyerOrderId)
    : record?.orderNumber
    ? liveOrders.find((o) => o.orderNumber === record.orderNumber)
    : selectableOrders[0];

  // Form State - Unified All in One Page
  const [inspectionType, setInspectionType] = useState<InspectionType>(initialType);
  const [inspectionCode] = useState(
    record?.inspectionCode || `QMS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    record?.buyerOrderId || (defaultOrder?.id || '')
  );
  const [orderNumber, setOrderNumber] = useState(
    record?.orderNumber || (defaultOrder?.orderNumber || '')
  );
  const [styleNumber, setStyleNumber] = useState(
    record?.styleNumber || (defaultOrder?.styleNumber || '')
  );
  const [styleDescription, setStyleDescription] = useState(
    record?.styleDescription || (defaultOrder?.styleDescription || '')
  );
  const [inspectionDate, setInspectionDate] = useState<string>(
    record?.inspectionDate ||
      (record?.createdAt ? record.createdAt.split('T')[0] : new Date().toISOString().split('T')[0])
  );
  const [buyer, setBuyer] = useState(record?.buyer || (defaultOrder?.buyerName || ''));
  const [inspectionBy, setInspectionBy] = useState<InspectionConductedBy>(
    record?.inspectionBy || 'SELF'
  );
  const [stage, setStage] = useState<InspectionStage>(
    record?.stage ||
      (initialType === 'INLINE'
        ? 'SEWING_IN_LINE'
        : 'FINISHING_PACKING')
  );
  const [orderQuantity, setOrderQuantity] = useState<number>(
    record?.orderQuantity || (defaultOrder?.orderQuantity || 0)
  );
  const [lotQuantity, setLotQuantity] = useState<number>(
    record?.lotQuantity || record?.orderQuantity || (defaultOrder?.orderQuantity || 0)
  );
  const [majorAqlStandard, setMajorAqlStandard] = useState<'1.0' | '1.5' | '2.5' | '4.0'>('2.5');
  const [minorAqlStandard, setMinorAqlStandard] = useState<'2.5' | '4.0'>('4.0');
  const [isSampleSizeManual, setIsSampleSizeManual] = useState<boolean>(false);

  // Auto-calculated ISO 2859-1 Level II Sampling Plan & Defect Tolerances
  const aqlCalc: AqlCalculationResult = React.useMemo(() => {
    return calculateAqlInspection(lotQuantity, majorAqlStandard, minorAqlStandard);
  }, [lotQuantity, majorAqlStandard, minorAqlStandard]);

  // Order Quantity vs Inspection Quantity Variance (Excess / Shortage)
  const qtyVariance: QuantityVarianceResult = React.useMemo(() => {
    return calculateQuantityVariance(orderQuantity, lotQuantity);
  }, [orderQuantity, lotQuantity]);

  const [cartonCount, setCartonCount] = useState<number>(
    record?.cartonCount || (defaultOrder?.orderQuantity ? Math.ceil(defaultOrder.orderQuantity / 24) : 0)
  );
  const [packedPercent, setPackedPercent] = useState<number>(
    record?.packedPercent !== undefined ? record.packedPercent : initialType === 'FINAL' ? 100 : 70
  );
  const [aqlLevel, setAqlLevel] = useState(
    record?.aqlLevel || `AQL 2.5 General Inspection Level II (Code ${aqlCalc.codeLetter})`
  );
  const [sampleSize, setSampleSize] = useState<number>(record?.sampleSize || aqlCalc.sampleSize);

  // Automatically keep sampleSize synchronized with ISO 2859-1 AQL chart unless user explicitly sets manual override
  React.useEffect(() => {
    if (!isSampleSizeManual) {
      setSampleSize(aqlCalc.sampleSize);
    }
  }, [aqlCalc.sampleSize, isSampleSizeManual]);

  // Multiple POs for Combined Inspection
  const initialCombinedOrders: CombinedPoItem[] =
    record?.combinedOrders && record.combinedOrders.length > 0
      ? record.combinedOrders
      : record?.poNumbers && record.poNumbers.length > 0
      ? record.poNumbers.map((po, idx) => {
          const matchedOrd = liveOrders.find((o) => o.orderNumber.trim().toLowerCase() === po.trim().toLowerCase());
          return {
            poNumber: po,
            orderQuantity: matchedOrd?.orderQuantity || Math.round((record?.orderQuantity || 0) / record.poNumbers!.length),
            cartonCount: matchedOrd?.orderQuantity
              ? Math.ceil(matchedOrd.orderQuantity / 24)
              : Math.round((record?.cartonCount || 0) / record.poNumbers!.length),
            styleNumber: matchedOrd?.styleNumber || record?.styleNumber || '',
            colorOrDestination: matchedOrd?.buyerName ? `${matchedOrd.buyerName} Shipment` : `Destination 0${idx + 1}`,
          };
        })
      : defaultOrder
      ? [
          {
            poNumber: record?.orderNumber || defaultOrder.orderNumber,
            orderQuantity: record?.orderQuantity || defaultOrder.orderQuantity,
            cartonCount: record?.cartonCount || Math.ceil(defaultOrder.orderQuantity / 24),
            styleNumber: record?.styleNumber || defaultOrder.styleNumber,
            colorOrDestination: `${defaultOrder.buyerName} Shipment`,
          },
        ]
      : record?.orderNumber
      ? [
          {
            poNumber: record.orderNumber,
            orderQuantity: record.orderQuantity || 0,
            cartonCount: record.cartonCount || 0,
            styleNumber: record.styleNumber || '',
            colorOrDestination: 'Main Shipment',
          },
        ]
      : [];

  const [combinedOrders, setCombinedOrders] = useState<CombinedPoItem[]>(initialCombinedOrders);
  const [isCombinedInspection, setIsCombinedInspection] = useState<boolean>(
    record?.isCombinedInspection || initialCombinedOrders.length > 1
  );

  // Helper: Resolve BuyerOrders matching a list of CombinedPoItems
  const resolveOrdersForPos = (poList: CombinedPoItem[]): BuyerOrder[] => {
    const matched: BuyerOrder[] = [];
    const seen = new Set<string>();
    for (const po of poList) {
      const poStr = (po.poNumber || '').trim().toLowerCase();
      if (!poStr) continue;
      const found = liveOrders.find((o) => (o.orderNumber || '').trim().toLowerCase() === poStr);
      if (found && !seen.has(found.id)) {
        seen.add(found.id);
        matched.push(found);
      }
    }
    return matched;
  };

  // Size-Wise & Colorway Breakdown State (synced immediately from defaultOrder or combined POs)
  const [sizeBreakdown, setSizeBreakdown] = useState<InspectionSizeBreakdownItem[]>(() => {
    if (record?.sizeBreakdown && record.sizeBreakdown.length > 0) {
      // If record already has colorways or has no linked order with colorSizeBreakdown, keep it
      const matched = findMatchedOrdersForInspection(record, liveOrders);
      const recordHasColors = record.sizeBreakdown.some((s) => Boolean(s.colorName && s.colorName.trim()));
      const ordersHaveColors = matched.some((o) => o.colorSizeBreakdown && o.colorSizeBreakdown.length > 0);
      if (recordHasColors || !ordersHaveColors) {
        return record.sizeBreakdown;
      }
      return deriveSizeBreakdownFromOrders(
        matched,
        record.lotQuantity || record.orderQuantity || 0,
        record.sampleSize || aqlCalc.sampleSize
      );
    }
    const initOrders =
      record && findMatchedOrdersForInspection(record, liveOrders).length > 0
        ? findMatchedOrdersForInspection(record, liveOrders)
        : defaultOrder
        ? [defaultOrder]
        : [];
    const initQty =
      initOrders.reduce((s, o) => s + (Number(o.orderQuantity) || 0), 0) ||
      record?.lotQuantity ||
      record?.orderQuantity ||
      0;
    const initSample = record?.sampleSize || calculateAqlInspection(initQty, majorAqlStandard, minorAqlStandard).sampleSize;
    return deriveSizeBreakdownFromOrders(initOrders, initQty, initSample);
  });

  // Automatically recalculate size-wise sample pickup quantities when total sampleSize changes
  React.useEffect(() => {
    setSizeBreakdown((prev) => calculateSizeSamplePickups(prev, sampleSize));
  }, [sampleSize]);
  // Live Production & Quality Management Hierarchy (Units, Sections, Lines)
  const {
    units: liveUnits,
    sections: liveSections,
    lines: liveLines,
  } = useProductionManagementSync();

  const [selectedSectionId, setSelectedSectionId] = useState<string>(() => {
    const resolved = resolveSectionForRecord(
      liveSections,
      record?.section,
      record?.stage || (initialType === 'INLINE' ? 'SEWING_IN_LINE' : 'FINISHING_PACKING')
    );
    return resolved?.id || liveSections[0]?.id || 'sec-sewing';
  });
  const [factoryUnit, setFactoryUnit] = useState<string>(
    record?.factoryUnit || record?.unit || ''
  );
  const [sewingLine, setSewingLine] = useState<string>(
    record?.sewingLine || record?.lineId || ''
  );

  // Filtered live lines matching the selected Unit & Section from Production Management
  const lineMatches = React.useMemo(
    () => filterLinesForSelection(liveLines, liveUnits, factoryUnit, selectedSectionId, liveSections),
    [liveLines, liveUnits, factoryUnit, selectedSectionId, liveSections]
  );

  const selectableLiveLines = React.useMemo(() => {
    if (lineMatches.exactLines.length > 0) return lineMatches.exactLines;
    if (lineMatches.unitFallbackLines.length > 0) return lineMatches.unitFallbackLines;
    if (lineMatches.sectionFallbackLines.length > 0) return lineMatches.sectionFallbackLines;
    return lineMatches.activeLines;
  }, [lineMatches]);

  // Auto-populate default Manufacturing Unit once live units sync (if blank)
  React.useEffect(() => {
    if (!factoryUnit && liveUnits.length > 0) {
      setFactoryUnit(liveUnits[0].name);
    }
  }, [factoryUnit, liveUnits]);

  // Auto-populate default Line / Station once live lines sync (if blank)
  React.useEffect(() => {
    if (!sewingLine && selectableLiveLines.length > 0) {
      setSewingLine(selectableLiveLines[0].name);
    }
  }, [sewingLine, selectableLiveLines]);

  const handleSelectUnitChange = (nextUnitName: string) => {
    setFactoryUnit(nextUnitName);
    const nextMatches = filterLinesForSelection(
      liveLines,
      liveUnits,
      nextUnitName,
      selectedSectionId,
      liveSections
    );
    const nextList =
      nextMatches.exactLines.length > 0
        ? nextMatches.exactLines
        : nextMatches.unitFallbackLines.length > 0
        ? nextMatches.unitFallbackLines
        : nextMatches.sectionFallbackLines.length > 0
        ? nextMatches.sectionFallbackLines
        : nextMatches.activeLines;
    if (nextList.length > 0 && !nextList.some((l) => l.name === sewingLine)) {
      setSewingLine(nextList[0].name);
    } else if (nextList.length === 0) {
      setSewingLine('');
    }
  };

  const handleSelectSectionChange = (nextSectionId: string) => {
    setSelectedSectionId(nextSectionId);
    const secObj = liveSections.find((s) => s.id === nextSectionId);
    setStage(mapSectionToInspectionStage(secObj?.id || secObj?.name || nextSectionId));
    const nextMatches = filterLinesForSelection(
      liveLines,
      liveUnits,
      factoryUnit,
      nextSectionId,
      liveSections
    );
    const nextList =
      nextMatches.exactLines.length > 0
        ? nextMatches.exactLines
        : nextMatches.unitFallbackLines.length > 0
        ? nextMatches.unitFallbackLines
        : nextMatches.sectionFallbackLines.length > 0
        ? nextMatches.sectionFallbackLines
        : nextMatches.activeLines;
    if (nextList.length > 0 && !nextList.some((l) => l.name === sewingLine)) {
      setSewingLine(nextList[0].name);
    } else if (nextList.length === 0) {
      setSewingLine('');
    }
  };

  const [shift, setShift] = useState(record?.shift || 'Morning Shift A (08:00 - 16:30)');
  const [inspectorName, setInspectorName] = useState(record?.inspectorName || '');
  const [inspectorId] = useState(record?.inspectorId || 'usr_qa_lead');
  const [remarks, setRemarks] = useState(
    record?.remarks ||
      'Quality inspection audit conducted according to ISO 2859-1 standards. All sampling pieces checked.'
  );
  const [correctiveAction, setCorrectiveAction] = useState(
    record?.correctiveAction || ''
  );

  // Unified sync helper for Single & Combined PO changes: updates Order Qty, Offered Lot Qty, Cartons, AQL Sample & Colorway/Size Matrix
  const syncTotalsAndBreakdownFromPos = (
    nextPos: CombinedPoItem[],
    overridePrimaryOrder?: BuyerOrder | null
  ) => {
    const totalQty = nextPos.reduce((s, p) => s + (Number(p.orderQuantity) || 0), 0);
    const totalCartons = nextPos.reduce((s, p) => s + (Number(p.cartonCount) || 0), 0);
    setOrderQuantity(totalQty);
    setLotQuantity(totalQty);
    setCartonCount(totalCartons);
    setOrderNumber(nextPos.map((p) => p.poNumber).filter(Boolean).join(', '));

    const matchedOrders = resolveOrdersForPos(nextPos);
    if (overridePrimaryOrder && !matchedOrders.some((o) => o.id === overridePrimaryOrder.id)) {
      matchedOrders.unshift(overridePrimaryOrder);
    }

    const primary = overridePrimaryOrder || matchedOrders[0];
    if (primary) {
      setSelectedOrderId(primary.id);
      if (nextPos.length === 1 || !buyer) setBuyer(primary.buyerName);
      if (nextPos.length === 1 || !styleNumber) setStyleNumber(primary.styleNumber);
      if (nextPos.length === 1 || !styleDescription) setStyleDescription(primary.styleDescription || '');
    }

    const nextAql = calculateAqlInspection(totalQty, majorAqlStandard, minorAqlStandard);
    const targetSample = isSampleSizeManual ? sampleSize : nextAql.sampleSize;
    const derived = deriveSizeBreakdownFromOrders(matchedOrders, totalQty, targetSample);
    setSizeBreakdown(derived);
  };

  const handleResyncSizeBreakdown = () => {
    const matched = resolveOrdersForPos(combinedOrders);
    if (matched.length === 0 && selectedOrderId) {
      const ord = liveOrders.find((o) => o.id === selectedOrderId);
      if (ord) matched.push(ord);
    }
    const totalQty =
      matched.reduce((s, o) => s + (Number(o.orderQuantity) || 0), 0) || orderQuantity;
    const derived = deriveSizeBreakdownFromOrders(matched, totalQty, sampleSize);
    setSizeBreakdown(derived);
    if (matched.length > 0) {
      setOrderQuantity(totalQty);
      setLotQuantity(totalQty);
      showToast(
        `Synced Colorway & Size Breakdown from ${matched.length} linked order${matched.length > 1 ? 's' : ''} (${totalQty.toLocaleString()} pcs).`
      );
    } else {
      showToast('Re-synced Size Breakdown to current order quantity.');
    }
  };

  const handleAddPo = () => {
    const nextIdx = combinedOrders.length + 1;
    const availableOrder = selectableOrders.find(
      (lo) => !combinedOrders.some((co) => co.poNumber.trim().toLowerCase() === lo.orderNumber.trim().toLowerCase())
    );
    const newPo: CombinedPoItem = {
      poNumber: availableOrder
        ? availableOrder.orderNumber
        : `PO-${buyer ? buyer.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, '') : 'PO'}-${Math.floor(1000 + Math.random() * 9000)}`,
      orderQuantity: availableOrder?.orderQuantity || 3000,
      cartonCount: availableOrder?.orderQuantity ? Math.ceil(availableOrder.orderQuantity / 24) : 120,
      styleNumber: availableOrder?.styleNumber || styleNumber,
      colorOrDestination: availableOrder?.buyerName ? `${availableOrder.buyerName} Shipment` : `Destination Split 0${nextIdx}`,
    };
    const updated = [...combinedOrders, newPo];
    setCombinedOrders(updated);
    setIsCombinedInspection(true);
    syncTotalsAndBreakdownFromPos(updated);
  };

  const handleRemovePo = (index: number) => {
    if (combinedOrders.length <= 1) return;
    const updated = combinedOrders.filter((_, i) => i !== index);
    setCombinedOrders(updated);
    if (updated.length <= 1) {
      setIsCombinedInspection(false);
    }
    syncTotalsAndBreakdownFromPos(updated);
  };

  const handleUpdatePo = (index: number, field: keyof CombinedPoItem, value: any) => {
    let updated = combinedOrders.map((p, i) => (i === index ? { ...p, [field]: value } : p));
    if (field === 'poNumber') {
      const matched = liveOrders.find(
        (o) => o.orderNumber.trim().toLowerCase() === String(value || '').trim().toLowerCase()
      );
      if (matched) {
        updated = updated.map((p, i) =>
          i === index
            ? {
                ...p,
                poNumber: matched.orderNumber,
                orderQuantity: matched.orderQuantity || p.orderQuantity,
                cartonCount: Math.ceil((matched.orderQuantity || p.orderQuantity || 0) / 24),
                styleNumber: matched.styleNumber || p.styleNumber,
                colorOrDestination: `${matched.buyerName} Shipment`,
              }
            : p
        );
      }
      setCombinedOrders(updated);
      syncTotalsAndBreakdownFromPos(updated);
      return;
    }

    setCombinedOrders(updated);
    if (field === 'orderQuantity' || field === 'cartonCount') {
      const totalQty = updated.reduce((s, p) => s + (Number(p.orderQuantity) || 0), 0);
      const totalCartons = updated.reduce((s, p) => s + (Number(p.cartonCount) || 0), 0);
      setOrderQuantity(totalQty);
      if (field === 'orderQuantity') {
        setLotQuantity(totalQty);
      }
      setCartonCount(totalCartons);
    }
  };

  const handleQuickAddBuyerOrder = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const ordId = e.target.value;
    if (!ordId) return;
    const ord = selectableOrders.find((o) => o.id === ordId);
    if (ord) {
      if (combinedOrders.some((p) => p.poNumber.trim().toLowerCase() === ord.orderNumber.trim().toLowerCase())) {
        showToast(`PO ${ord.orderNumber} is already in the combined inspection.`);
        return;
      }
      const newPo: CombinedPoItem = {
        poNumber: ord.orderNumber,
        orderQuantity: ord.orderQuantity || 5000,
        cartonCount: Math.ceil((ord.orderQuantity || 5000) / 24),
        styleNumber: ord.styleNumber || styleNumber,
        colorOrDestination: `${ord.buyerName} Shipment`,
      };
      const basePos = combinedOrders.filter((p) => p.poNumber && p.poNumber.trim());
      const updated = isCombinedInspection
        ? [...basePos, newPo]
        : basePos.length > 0
        ? [basePos[0], newPo]
        : [newPo];
      setCombinedOrders(updated);
      setIsCombinedInspection(updated.length > 1);
      syncTotalsAndBreakdownFromPos(updated);
      showToast(`Added ${ord.orderNumber} & synced Colorway/Size Breakdown to combined lot.`);
    }
  };

  // Type-specific flags
  const [metalDetectionPassed, setMetalDetectionPassed] = useState(true);
  const [cartonDropTestPassed, setCartonDropTestPassed] = useState(true);
  const [spiCalibrated, setSpiCalibrated] = useState(true);

  // Defect Items State
  const [defects, setDefects] = useState<DefectItem[]>(
    record?.defects && record.defects.length > 0
      ? record.defects
      : [
          {
            id: `d-init-1`,
            defectType: 'Skip Stitch',
            severity: 'MAJOR',
            count: 2,
            location: 'Side Seam Line 04',
          },
          {
            id: `d-init-2`,
            defectType: 'Loose Thread Ends',
            severity: 'MINOR',
            count: 4,
            location: 'Cuff & Hem',
          },
        ]
  );

  // Checkpoints State - Standard 11 Verifications with clean Tik mark
  const [checkpoints, setCheckpoints] = useState<CheckpointItem[]>(() =>
    syncRecordCheckpoints(record?.checkpoints)
  );

  // When user selects a single BuyerOrder from dropdown
  const handleSelectBuyerOrder = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const ordId = e.target.value;
    setSelectedOrderId(ordId);
    const ord = liveOrders.find((o) => o.id === ordId);
    if (ord) {
      const singlePo: CombinedPoItem = {
        poNumber: ord.orderNumber,
        orderQuantity: ord.orderQuantity || 0,
        cartonCount: Math.ceil((ord.orderQuantity || 0) / 24),
        styleNumber: ord.styleNumber || '',
        colorOrDestination: `${ord.buyerName} Shipment`,
      };
      setCombinedOrders([singlePo]);
      setIsCombinedInspection(false);
      syncTotalsAndBreakdownFromPos([singlePo], ord);
      showToast(`Synced PO ${ord.orderNumber} colorway & size breakdown (${ord.orderQuantity.toLocaleString()} pcs).`);
    }
  };

  // Switching Inspection Type smoothly in the same page
  const handleTypeSwitch = (newType: InspectionType) => {
    setInspectionType(newType);
    if (newType === 'INLINE') {
      setStage('SEWING_IN_LINE');
      setPackedPercent(30);
      setSampleSize(125);
    } else if (newType === 'PRE_FINAL') {
      setStage('FINISHING_PACKING');
      setPackedPercent(70);
      setSampleSize(200);
    } else {
      setStage('FINISHING_PACKING');
      setPackedPercent(100);
      setSampleSize(315);
    }
  };

  // Calculations
  const criticalCount = defects
    .filter((d) => d.severity === 'CRITICAL')
    .reduce((sum, d) => sum + (Number(d.count) || 0), 0);
  const majorCount = defects
    .filter((d) => d.severity === 'MAJOR')
    .reduce((sum, d) => sum + (Number(d.count) || 0), 0);
  const minorCount = defects
    .filter((d) => d.severity === 'MINOR')
    .reduce((sum, d) => sum + (Number(d.count) || 0), 0);
  const totalDefects = criticalCount + majorCount + minorCount;
  const passCount = Math.max(0, sampleSize - totalDefects);

  // Dynamic AQL Verdict Evaluation based on ISO 2859-1 Defect Allowances
  const aqlVerdictResult = React.useMemo(() => {
    return evaluateAqlVerdict(criticalCount, majorCount, minorCount, aqlCalc);
  }, [criticalCount, majorCount, minorCount, aqlCalc]);

  const computedVerdict: InspectionStatus = aqlVerdictResult.verdict;

  const [status, setStatus] = useState<InspectionStatus>(record?.status || computedVerdict);

  // Automatically update status recommendation when defects change
  React.useEffect(() => {
    setStatus(computedVerdict);
  }, [computedVerdict]);

  // Sync recommendation if user hasn't explicitly overridden
  const handleAddDefect = () => {
    setDefects([
      ...defects,
      {
        id: `d-${Date.now()}`,
        defectType: COMMON_GARMENT_DEFECTS[0],
        severity: 'MAJOR',
        count: 1,
        location: 'Assembly Stitch',
      },
    ]);
  };

  const handleRemoveDefect = (id: string) => {
    setDefects(defects.filter((d) => d.id !== id));
  };

  const handleToggleCheckpoint = (id: string) => {
    setCheckpoints((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const next = c.status === 'PASS' ? 'FAIL' : 'PASS';
          return { ...c, status: next };
        }
        return c;
      })
    );
  };

  const handleMarkAllCheckpoints = (status: 'PASS' | 'FAIL') => {
    setCheckpoints((prev) => prev.map((c) => ({ ...c, status })));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const poNumbers = combinedOrders.map((p) => p.poNumber.trim()).filter(Boolean);
    const finalizedRecord: InspectionRecord = {
      id: record?.id || `insp-${Date.now().toString().slice(-6)}`,
      inspectionCode,
      inspectionType,
      inspectionBy,
      orderNumber: poNumbers.length > 0 ? poNumbers.join(', ') : orderNumber,
      poNumbers: poNumbers.length > 0 ? poNumbers : [orderNumber],
      combinedOrders: isCombinedInspection ? combinedOrders : undefined,
      isCombinedInspection: isCombinedInspection && combinedOrders.length > 1,
      buyerOrderId: selectedOrderId,
      styleNumber,
      styleDescription,
      lotNumber: '',
      stage,
      sampleSize: Number(sampleSize),
      orderQuantity: Number(orderQuantity),
      lotQuantity: Number(lotQuantity),
      excessQuantity: qtyVariance.excessQty,
      shortQuantity: qtyVariance.shortQty,
      quantityVariance: qtyVariance.diff,
      aqlCodeLetter: aqlCalc.codeLetter,
      maxAllowedMajor: aqlCalc.majorAc,
      majorRejectionPoint: aqlCalc.majorRe,
      maxAllowedMinor: aqlCalc.minorAc,
      minorRejectionPoint: aqlCalc.minorRe,
      maxAllowedCritical: 0,
      cartonCount: Number(cartonCount),
      packedPercent: Number(packedPercent),
      aqlLevel: aqlCalc.aqlStandardName,
      passCount,
      defectCount: totalDefects,
      majorDefects: majorCount,
      minorDefects: minorCount,
      criticalDefects: criticalCount,
      status,
      inspectorId,
      inspectorName,
      buyer,
      factoryUnit,
      sewingLine,
      unit: factoryUnit,
      section: liveSections.find((s) => s.id === selectedSectionId)?.name || stage,
      lineId: sewingLine,
      shift,
      remarks,
      correctiveAction,
      inspectionDate: inspectionDate || new Date().toISOString().split('T')[0],
      createdAt: record?.createdAt || new Date().toISOString(),
      defects,
      measurements: [],
      checkpoints,
      sizeBreakdown,
      // Preserve mobile inspection evidence and digital signatures
      poSheetPhotos: record?.poSheetPhotos || [],
      sampleCartonPhotos: record?.sampleCartonPhotos || [],
      testRecords: record?.testRecords || [],
      compliancePhotos: record?.compliancePhotos || [],
      packingZeroToleranceChecks: record?.packingZeroToleranceChecks || [],
      hasZeroToleranceFail: record?.hasZeroToleranceFail || false,
      measurementSheetPhotos: record?.measurementSheetPhotos || [],
      representativeName: record?.representativeName || '',
      representativeSignature: record?.representativeSignature || '',
      inspectorSignature: record?.inspectorSignature || '',
      isMobileEntry: record?.isMobileEntry || false,
    };

    onSave(finalizedRecord);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 animate-in fade-in duration-200">
      {/* Top Action Bar - Exactly matching Buyer & Order module */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title="Cancel & return"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>{mode === 'edit' ? 'Edit Inspection Record' : 'Log New QMS Inspection Audit'}</span>
              <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                {inspectionCode}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                <Calendar className="w-3 h-3 text-slate-500" />
                <span>{inspectionDate}</span>
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              All-in-one quality audit dossier covering Inline, Pre-Final, and Final inspection stages
            </p>
          </div>
        </div>

        {/* Action Buttons - Styled identically to Buyer & Order module */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-xs hover:shadow-md cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{mode === 'edit' ? 'Save All Changes' : 'Save & Sign-Off Inspection'}</span>
          </button>
        </div>
      </div>

      {/* THREE-TYPE SELECTOR BANNER - ALL IN ONE PAGE */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-blue-600" />
            <span>Select Inspection Stage (Three Core Apparel Types)</span>
          </span>
          <span className="text-[11px] text-slate-400">
            Toggling tunes the form sections & checklist dynamically
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {[
            {
              type: 'INLINE' as InspectionType,
              title: '1. Inline Inspection',
              subtitle: 'Sewing lines, cutting tables, SPI checks & live needle control',
              icon: '🧵',
              activeCls: 'bg-blue-50/80 border-blue-500 text-blue-900 ring-2 ring-blue-500/20 shadow-xs',
            },
            {
              type: 'PRE_FINAL' as InspectionType,
              title: '2. Pre-Final Inspection',
              subtitle: '50%–80% packed goods, carton packing, size assortment & polybagging',
              icon: '📦',
              activeCls: 'bg-amber-50/80 border-amber-500 text-amber-900 ring-2 ring-amber-500/20 shadow-xs',
            },
            {
              type: 'FINAL' as InspectionType,
              title: '3. Final Inspection (FRI)',
              subtitle: '100% finished, AQL 2.5 random sampling, drop test & metal detection',
              icon: '🏆',
              activeCls: 'bg-emerald-50/80 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/20 shadow-xs',
            },
          ].map((item) => {
            const isSelected = inspectionType === item.type;
            return (
              <div
                key={item.type}
                onClick={() => handleTypeSwitch(item.type)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? item.activeCls
                    : 'bg-slate-50 hover:bg-slate-100/70 border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-lg">{item.icon}</span>
                  <span className="text-xs font-bold">{item.title}</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">{item.subtitle}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: ORDER & PRODUCT SPECIFICATION (WITH COMBINED MULTI-PO SUPPORT) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              1. Order & Product Specification
            </h3>
            {isCombinedInspection && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                ⚡ Combined ({combinedOrders.length} POs)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Mode Switch Tabs */}
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsCombinedInspection(false);
                  if (combinedOrders.length > 1) {
                    const first = [combinedOrders[0]];
                    setCombinedOrders(first);
                    syncTotalsAndBreakdownFromPos(first);
                  }
                }}
                className={`px-3 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  !isCombinedInspection
                    ? 'bg-white text-slate-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Single PO
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCombinedInspection(true);
                  if (combinedOrders.length <= 1) {
                    handleAddPo();
                  }
                }}
                className={`px-3 py-1 rounded-md font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                  isCombinedInspection
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Combine Multiple POs</span>
                <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full">
                  {combinedOrders.length}
                </span>
              </button>
            </div>

            {/* Quick Link Buyer Order Dropdown (Excludes Passed / Shipped POs) */}
            {selectableOrders.length > 0 && (
              <select
                value=""
                onChange={handleQuickAddBuyerOrder}
                className="px-2.5 py-1 text-xs rounded-lg bg-slate-50 border border-slate-200 font-medium text-slate-700 hover:border-blue-400 focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="">+ Quick Add Active PO to Combine...</option>
                {selectableOrders
                  .filter(
                    (o) =>
                      !combinedOrders.some(
                        (co) => co.poNumber.trim().toLowerCase() === o.orderNumber.trim().toLowerCase()
                      )
                  )
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      + {o.orderNumber} ({o.buyerName} - {o.orderQuantity.toLocaleString()} pcs)
                    </option>
                  ))}
              </select>
            )}
          </div>
        </div>

        {/* COMBINED MULTI-PO LOT SECTION */}
        {isCombinedInspection ? (
          <div className="space-y-3 bg-indigo-50/40 p-4 rounded-xl border border-indigo-200/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Combined Purchase Orders in this Inspection Lot</span>
                </h4>
                <p className="text-[11px] text-indigo-700 mt-0.5">
                  Combine multiple active POs into one unified audit. Colorway &amp; Size Breakdown, Order Qty, and AQL 2.5 sample size automatically merge across all selected POs.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddPo}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another PO</span>
              </button>
            </div>

            {/* Combined POs Table */}
            <div className="overflow-x-auto bg-white rounded-lg border border-indigo-200 shadow-2xs">
              <datalist id="selectable-po-datalist">
                {selectableOrders.map((o) => (
                  <option key={o.id} value={o.orderNumber}>
                    {o.buyerName} — {o.styleNumber} ({o.orderQuantity.toLocaleString()} pcs)
                  </option>
                ))}
              </datalist>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-indigo-50/70 text-indigo-900 border-b border-indigo-200 font-semibold">
                    <th className="py-2 px-3 w-10">#</th>
                    <th className="py-2 px-3">Purchase Order (PO#)</th>
                    <th className="py-2 px-3">Style Reference</th>
                    <th className="py-2 px-3">Order Qty (pcs)</th>
                    <th className="py-2 px-3">Carton Count</th>
                    <th className="py-2 px-3">Split / Color / Destination</th>
                    <th className="py-2 px-2 text-center w-12">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {combinedOrders.map((po, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2 px-3 font-bold text-slate-400 text-center">{idx + 1}</td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          list="selectable-po-datalist"
                          value={po.poNumber}
                          onChange={(e) => handleUpdatePo(idx, 'poNumber', e.target.value)}
                          placeholder="e.g. PO-ZR-1049"
                          className="w-full px-2.5 py-1 text-xs font-mono font-bold text-indigo-700 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500"
                          required
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={po.styleNumber || styleNumber}
                          onChange={(e) => handleUpdatePo(idx, 'styleNumber', e.target.value)}
                          placeholder="Style #"
                          className="w-full px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="1"
                          value={po.orderQuantity}
                          onChange={(e) =>
                            handleUpdatePo(idx, 'orderQuantity', parseInt(e.target.value, 10) || 0)
                          }
                          className="w-28 px-2.5 py-1 text-xs font-mono font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500"
                          required
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="0"
                          value={po.cartonCount || 0}
                          onChange={(e) =>
                            handleUpdatePo(idx, 'cartonCount', parseInt(e.target.value, 10) || 0)
                          }
                          className="w-20 px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={po.colorOrDestination || ''}
                          onChange={(e) =>
                            handleUpdatePo(idx, 'colorOrDestination', e.target.value)
                          }
                          placeholder="e.g. Navy / USA Outlet"
                          className="w-full px-2.5 py-1 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          disabled={combinedOrders.length <= 1}
                          onClick={() => handleRemovePo(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded disabled:opacity-30 disabled:hover:text-slate-400 cursor-pointer"
                          title="Remove PO from Combined Lot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Combined Totals Footer */}
              <div className="bg-indigo-50/50 px-4 py-2.5 border-t border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
                <span className="font-semibold text-indigo-900">
                  Combined Lot Aggregate Totals:
                </span>
                <div className="flex items-center gap-4 font-mono font-bold text-indigo-950">
                  <span>
                    Total Combined Units:{' '}
                    <span className="text-emerald-700 text-sm">
                      {orderQuantity.toLocaleString()} pcs
                    </span>
                  </span>
                  <span>•</span>
                  <span>
                    Total Cartons:{' '}
                    <span className="text-blue-700 text-sm">{cartonCount} boxes</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3 bg-blue-50/40 rounded-xl border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <span className="font-bold text-blue-900 shrink-0">Active Buyer Order:</span>
              {selectableOrders.length > 0 ? (
                <select
                  value={selectedOrderId}
                  onChange={handleSelectBuyerOrder}
                  className="flex-1 min-w-[220px] max-w-[440px] px-3 py-1.5 rounded-lg bg-white border border-blue-300 font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">-- Select Pending PO from Order Module --</option>
                  {selectableOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} • {o.buyerName} • {o.styleNumber} ({o.orderQuantity.toLocaleString()} pcs)
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-amber-700 font-semibold">
                  All existing buyer orders have already passed inspection / shipped.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setIsCombinedInspection(true);
                handleAddPo();
              }}
              className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Enable Combined Multi-PO Audit</span>
            </button>
          </div>
        )}

        {/* STYLE, BUYER, LOT AND DESCRIPTION FIELDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>Inspection Date *</span>
            </label>
            <input
              type="date"
              value={inspectionDate}
              onChange={(e) => setInspectionDate(e.target.value)}
              className="w-full px-3 py-2 border border-blue-200 rounded-xl bg-blue-50/30 focus:bg-white focus:ring-2 focus:ring-blue-500 font-semibold text-slate-900"
              required
            />
          </div>
          {!isCombinedInspection && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Purchase Order (PO#)</label>
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => {
                  const val = e.target.value;
                  setOrderNumber(val);
                  const matched = liveOrders.find(
                    (o) => o.orderNumber.trim().toLowerCase() === val.trim().toLowerCase()
                  );
                  if (matched) {
                    const singlePo: CombinedPoItem = {
                      poNumber: matched.orderNumber,
                      orderQuantity: matched.orderQuantity || 0,
                      cartonCount: Math.ceil((matched.orderQuantity || 0) / 24),
                      styleNumber: matched.styleNumber || '',
                      colorOrDestination: `${matched.buyerName} Shipment`,
                    };
                    setCombinedOrders([singlePo]);
                    syncTotalsAndBreakdownFromPos([singlePo], matched);
                  } else {
                    setCombinedOrders([
                      {
                        ...(combinedOrders[0] || {
                          orderQuantity,
                          cartonCount,
                          styleNumber,
                          colorOrDestination: 'Main Shipment',
                        }),
                        poNumber: val,
                      },
                    ]);
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                required
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Style Number</label>
            <input
              type="text"
              value={styleNumber}
              onChange={(e) => setStyleNumber(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-mono font-bold"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Buyer Account</label>
            <select
              value={buyer}
              onChange={(e) => setBuyer(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
            >
              {Array.from(
                new Set([
                  ...(buyer ? [buyer] : []),
                  ...liveOrders.map((o) => o.buyerName).filter(Boolean),
                  'Inditex (Zara)',
                  'H&M Global',
                  'Nike Apparel',
                  'PVH (Tommy Hilfiger)',
                  'Fast Retailing (Uniqlo)',
                  'Gap Inc.',
                  'Target Global Sourcing',
                ])
              ).map((bName) => (
                <option key={bName} value={bName}>
                  {bName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Inspection Conducted By *</label>
            <select
              value={inspectionBy}
              onChange={(e) => setInspectionBy(e.target.value as InspectionConductedBy)}
              className="w-full px-3 py-2 border border-indigo-200 rounded-xl bg-indigo-50/40 focus:bg-white focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-900 cursor-pointer"
            >
              <option value="SELF">Self Inspection (Internal QA)</option>
              <option value="THIRD_PARTY">Third Party Inspection</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Inspector Name *</label>
            <input
              type="text"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              placeholder={
                inspectionBy === 'THIRD_PARTY'
                  ? 'e.g. SGS / Intertek / QIMA Inspector Name'
                  : 'Enter inspector full name'
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-semibold text-slate-900"
              required
            />
          </div>

          <div className={isCombinedInspection ? 'sm:col-span-2' : 'sm:col-span-1'}>
            <label className="block font-semibold text-slate-700 mb-1">Garment Style Description</label>
            <input
              type="text"
              value={styleDescription}
              onChange={(e) => setStyleDescription(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. Mens 100% Cotton Polo Shirt with Flatknit Collar"
            />
          </div>

          {!isCombinedInspection ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700">Total Order Quantity (Pcs)</label>
                <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  Auto / Order
                </span>
              </div>
              <input
                type="number"
                min="1"
                value={orderQuantity}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) || 1;
                  setOrderQuantity(val);
                  setCombinedOrders([
                    {
                      ...combinedOrders[0],
                      orderQuantity: val,
                    },
                  ]);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-mono font-bold text-slate-900"
              />
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700">Total Order Quantity (Pcs)</label>
                <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                  ⚡ Auto Summed
                </span>
              </div>
              <div className="w-full px-3 py-2 border border-indigo-200 rounded-xl bg-indigo-50/60 font-mono font-black text-indigo-950 text-sm flex items-center justify-between">
                <span>{orderQuantity.toLocaleString()} pcs</span>
                <span className="text-[10px] font-normal text-indigo-600">({combinedOrders.length} POs)</span>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-blue-900">
                Total Inspection Quantity (Offered Lot)
              </label>
              <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                Manual Input
              </span>
            </div>
            <input
              type="number"
              min="1"
              value={lotQuantity}
              onChange={(e) => setLotQuantity(Math.max(1, parseInt(e.target.value, 10) || 0))}
              className="w-full px-3 py-2 border border-blue-300 rounded-xl bg-blue-50/40 focus:bg-white focus:ring-2 focus:ring-blue-500 font-mono font-bold text-blue-700 text-sm"
              placeholder="Enter presented lot size"
              required
            />
          </div>
        </div>

        {/* SUBSECTION: UNIT, SECTION & LINE AUDIT LOCATION */}
        <div className="p-4 bg-slate-50/80 border border-slate-200 rounded-xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Factory className="w-4 h-4 text-blue-600" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Manufacturing Unit, Inspection Section &amp; Line Location
              </h4>
            </div>
            <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-semibold">
              Live Sync: Production Management ({liveUnits.length} Units • {liveLines.length} Lines)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* 1. Unit (Live from Production Management) */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Manufacturing Unit *</span>
              </label>
              <select
                value={factoryUnit}
                onChange={(e) => handleSelectUnitChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 cursor-pointer"
              >
                {liveUnits.length === 0 && !factoryUnit && (
                  <option value="">— Add Units in Production Management —</option>
                )}
                {factoryUnit && !liveUnits.some((u) => u.name === factoryUnit || formatUnitOptionLabel(u) === factoryUnit) && (
                  <option value={factoryUnit}>{factoryUnit} (Saved)</option>
                )}
                {liveUnits.map((u) => (
                  <option key={u.id} value={u.name}>
                    {formatUnitOptionLabel(u)}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Section (Live from Production Management) */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                <span>Inspection Section *</span>
              </label>
              <select
                value={selectedSectionId}
                onChange={(e) => handleSelectSectionChange(e.target.value)}
                className="w-full px-3 py-2 border border-indigo-200 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800 cursor-pointer"
              >
                {liveSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name} ({sec.sectionCode})
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Line / Station (Live filtered by Unit & Section from Production Management) */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Factory className="w-3.5 h-3.5 text-blue-600" />
                <span>Production Line / Station *</span>
              </label>
              <select
                value={sewingLine}
                onChange={(e) => setSewingLine(e.target.value)}
                className="w-full px-3 py-2 border border-blue-300 rounded-xl bg-white focus:ring-2 focus:ring-blue-500 font-bold text-slate-900 cursor-pointer"
              >
                {selectableLiveLines.length === 0 && !sewingLine && (
                  <option value="">— Add Lines in Production Management —</option>
                )}
                {sewingLine && !selectableLiveLines.some((l) => l.name === sewingLine) && (
                  <option value={sewingLine}>{sewingLine} (Saved)</option>
                )}
                {lineMatches.exactLines.length > 0 && (
                  <optgroup label={`Matching Lines (${factoryUnit || 'Unit'})`}>
                    {lineMatches.exactLines.map((l) => (
                      <option key={l.id} value={l.name}>
                        {formatLineOptionLabel(l)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {lineMatches.unitFallbackLines.length > 0 && (
                  <optgroup label="Other Lines in This Unit">
                    {lineMatches.unitFallbackLines.map((l) => (
                      <option key={l.id} value={l.name}>
                        {formatLineOptionLabel(l)} ({l.sectionName})
                      </option>
                    ))}
                  </optgroup>
                )}
                {lineMatches.exactLines.length === 0 &&
                  lineMatches.unitFallbackLines.length === 0 &&
                  selectableLiveLines.map((l) => (
                    <option key={l.id} value={l.name}>
                      {formatLineOptionLabel(l)} ({l.unitName})
                    </option>
                  ))}
              </select>
            </div>

            {/* 4. Shift */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Operating Shift</span>
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 cursor-pointer"
              >
                {INSPECTION_SHIFTS.map((sh) => (
                  <option key={sh} value={sh}>
                    {sh}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* INTERACTIVE QUANTITY RECONCILIATION & EXCESS / SHORTAGE CARD */}
        <div className="p-4 rounded-xl border border-slate-200 bg-gradient-to-r from-slate-50 via-blue-50/20 to-slate-50 shadow-2xs space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-indigo-600 shrink-0" />
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Quantity Reconciliation &amp; Variance Engine
                </h4>
                <p className="text-[11px] text-slate-500">
                  Total Order Quantity vs Total Inspection Quantity (Presented). Excess or shortage is automatically calculated.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setLotQuantity(orderQuantity);
                showToast('Synchronized Total Inspection Quantity to match Order Quantity (100% offered).');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200 rounded-lg shadow-2xs transition-colors shrink-0 cursor-pointer"
              title="Set Presented Inspection Quantity equal to Total Order Quantity"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Presented = Order Qty</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {/* Total Order Quantity */}
            <div className="p-3 bg-white rounded-xl border border-slate-200">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Total Order Quantity (Auto)</div>
              <div className="text-lg font-black font-mono text-slate-900 mt-0.5">
                {orderQuantity.toLocaleString()} <span className="text-xs font-medium text-slate-500">pcs</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {isCombinedInspection ? `Summed from ${combinedOrders.length} combined POs` : `Linked buyer order`}
              </div>
            </div>

            {/* Total Inspection Quantity */}
            <div className="p-3 bg-white rounded-xl border border-blue-300 ring-2 ring-blue-500/10">
              <div className="text-[10px] text-blue-700 font-bold uppercase">Total Inspection Qty (Manual Presented)</div>
              <div className="text-lg font-black font-mono text-blue-700 mt-0.5">
                {lotQuantity.toLocaleString()} <span className="text-xs font-medium text-slate-500">pcs</span>
              </div>
              <div className="text-[10px] text-blue-600 mt-0.5">
                Offered by sewing/finishing line for audit
              </div>
            </div>

            {/* Excess / Shortage Quantity */}
            <div className={`p-3 rounded-xl border ${qtyVariance.badgeCls}`}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  {qtyVariance.isExcess ? 'Excess Quantity (+)' : qtyVariance.isShort ? 'Short Quantity (-)' : 'Variance'}
                </span>
                {qtyVariance.isExcess && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
                    <TrendingUp className="w-3 h-3" /> Overproduction
                  </span>
                )}
                {qtyVariance.isShort && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800">
                    <TrendingDown className="w-3 h-3" /> Shortage
                  </span>
                )}
                {qtyVariance.isExact && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
                    Exact Match
                  </span>
                )}
              </div>

              <div className="text-lg font-black font-mono mt-0.5">
                {qtyVariance.isExcess && `+${qtyVariance.excessQty.toLocaleString()} pcs`}
                {qtyVariance.isShort && `-${qtyVariance.shortQty.toLocaleString()} pcs`}
                {qtyVariance.isExact && '0 pcs variance'}
              </div>

              <div className="text-[10px] font-medium mt-0.5">
                {qtyVariance.isExcess && <span>Overproduction rate: +{qtyVariance.percentage}% against PO</span>}
                {qtyVariance.isShort && <span>Shortage: {qtyVariance.percentage}% below order quantity</span>}
                {qtyVariance.isExact && <span>100% of order quantity presented for inspection</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: AUDIT CONTEXT & TYPE-SPECIFIC PARAMETERS */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            <span>2. Audit Context & {inspectionType} Parameters</span>
          </h3>
          <span className="text-[11px] font-mono font-bold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
            Stage: {stage}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Factory Plant / Unit</label>
            <select
              value={factoryUnit}
              onChange={(e) => handleSelectUnitChange(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              {liveUnits.length === 0 && !factoryUnit && (
                <option value="">— No Units Configured —</option>
              )}
              {factoryUnit && !liveUnits.some((u) => u.name === factoryUnit || formatUnitOptionLabel(u) === factoryUnit) && (
                <option value={factoryUnit}>{factoryUnit}</option>
              )}
              {liveUnits.map((u) => (
                <option key={u.id} value={u.name}>
                  {formatUnitOptionLabel(u)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Sewing Line / Station</label>
            <select
              value={sewingLine}
              onChange={(e) => setSewingLine(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              {selectableLiveLines.length === 0 && !sewingLine && (
                <option value="">— No Lines Configured —</option>
              )}
              {sewingLine && !selectableLiveLines.some((l) => l.name === sewingLine) && (
                <option value={sewingLine}>{sewingLine}</option>
              )}
              {selectableLiveLines.map((l) => (
                <option key={l.id} value={l.name}>
                  {formatLineOptionLabel(l)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Production Shift</label>
            <select
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
            >
              <option value="Morning Shift A (08:00 - 16:30)">Morning Shift A (08:00 - 16:30)</option>
              <option value="Evening Shift B (16:30 - 01:00)">Evening Shift B (16:30 - 01:00)</option>
              <option value="General Day Shift (09:00 - 18:00)">General Day Shift (09:00 - 18:00)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Inspector Name</label>
            <input
              type="text"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              placeholder="Enter inspector full name"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* DYNAMIC PARAMETERS BASED ON SELECTED TYPE */}
          {inspectionType === 'INLINE' && (
            <>
              <div>
                <label className="block font-semibold text-blue-900 mb-1">Stitches Per Inch (SPI)</label>
                <input
                  type="text"
                  defaultValue="11 - 12 SPI"
                  className="w-full px-3 py-2 border border-blue-200 rounded-xl bg-blue-50/50 font-mono text-blue-900"
                />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <input
                  type="checkbox"
                  id="spi-calib"
                  checked={spiCalibrated}
                  onChange={(e) => setSpiCalibrated(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <label htmlFor="spi-calib" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Machine Looper & Needle Tension Calibrated
                </label>
              </div>
            </>
          )}

          {inspectionType === 'PRE_FINAL' && (
            <>
              <div>
                <label className="block font-semibold text-amber-900 mb-1">Packed Percentage (%)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={packedPercent}
                  onChange={(e) => setPackedPercent(parseInt(e.target.value, 10) || 70)}
                  className="w-full px-3 py-2 border border-amber-200 rounded-xl bg-amber-50/50 font-mono font-bold text-amber-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-amber-900 mb-1">Cartons Ready for Audit</label>
                <input
                  type="number"
                  min="1"
                  value={cartonCount}
                  onChange={(e) => setCartonCount(parseInt(e.target.value, 10) || 100)}
                  className="w-full px-3 py-2 border border-amber-200 rounded-xl bg-amber-50/50 font-mono font-bold text-amber-900"
                />
              </div>
            </>
          )}

          {inspectionType === 'FINAL' && (
            <>
              <div>
                <label className="block font-semibold text-emerald-900 mb-1">Master Export Cartons</label>
                <input
                  type="number"
                  min="1"
                  value={cartonCount}
                  onChange={(e) => setCartonCount(parseInt(e.target.value, 10) || 400)}
                  className="w-full px-3 py-2 border border-emerald-200 rounded-xl bg-emerald-50/50 font-mono font-bold text-emerald-900"
                />
              </div>
              <div className="flex items-center gap-3 pt-6 sm:col-span-2">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={metalDetectionPassed}
                    onChange={(e) => setMetalDetectionPassed(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <span className="font-semibold text-slate-800">100% Metal Detection Calibration Passed</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cartonDropTestPassed}
                    onChange={(e) => setCartonDropTestPassed(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <span className="font-semibold text-slate-800">Carton Drop Test (10 Drops) OK</span>
                </label>
              </div>
            </>
          )}
        </div>
      </div>

      {/* SECTION 3: AQL 2.5 SAMPLING CALCULATOR & DEFECT TOLERANCES */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                3. ISO 2859-1 / ANSI/ASQ Z1.4 Level II AQL Sampling Engine
              </h3>
              <p className="text-[11px] text-slate-500">
                Code Letter: <strong className="text-slate-900 font-mono">Code {aqlCalc.codeLetter}</strong> • Auto Sample Size: <strong className="text-blue-700 font-mono">{sampleSize} pcs</strong> (Based on offered lot of {lotQuantity.toLocaleString()} pcs)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border ${
                computedVerdict === 'PASSED'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : computedVerdict === 'CONDITIONAL_PASS'
                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                  : 'bg-rose-100 text-rose-800 border-rose-200'
              }`}
            >
              AQL Verdict: {computedVerdict.replace('_', ' ')}
            </span>
          </div>
        </div>

        {/* AQL Chart Parameters & Defect Allowances Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {/* Major AQL Standard */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Major Defects AQL Standard
            </label>
            <select
              value={majorAqlStandard}
              onChange={(e) => setMajorAqlStandard(e.target.value as any)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-semibold"
            >
              <option value="2.5">AQL 2.5 (Industry Garment Standard)</option>
              <option value="1.5">AQL 1.5 (Strict Quality Standard)</option>
              <option value="1.0">AQL 1.0 (Luxury / Tailored)</option>
              <option value="4.0">AQL 4.0 (Relaxed Standard)</option>
            </select>
          </div>

          {/* Minor AQL Standard */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Minor Defects AQL Standard
            </label>
            <select
              value={minorAqlStandard}
              onChange={(e) => setMinorAqlStandard(e.target.value as any)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-semibold"
            >
              <option value="4.0">AQL 4.0 (Normal Garments Standard)</option>
              <option value="2.5">AQL 2.5 (Strict Cosmetic Standard)</option>
            </select>
          </div>

          {/* Sample Size (Auto with manual override option) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-slate-700">Sample Size (Pcs)</label>
              <span className="text-[10px] text-blue-600 font-bold">Auto AQL</span>
            </div>
            <div className="relative">
              <input
                type="number"
                min="1"
                value={sampleSize}
                onChange={(e) => {
                  setIsSampleSizeManual(true);
                  setSampleSize(parseInt(e.target.value, 10) || 1);
                }}
                className="w-full px-3 py-2 border border-blue-300 rounded-xl bg-blue-50/40 focus:bg-white focus:ring-2 focus:ring-blue-500 font-mono font-black text-blue-900 text-sm"
              />
              {isSampleSizeManual && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSampleSizeManual(false);
                    setSampleSize(aqlCalc.sampleSize);
                  }}
                  className="absolute right-2 top-2 text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Reset Auto
                </button>
              )}
            </div>
          </div>

          {/* Good Units Passed & Pass Rate */}
          <div>
            <label className="block font-semibold text-emerald-700 mb-1">Good Units Passed</label>
            <div className="px-3 py-2 bg-emerald-50 rounded-xl border border-emerald-200 font-mono font-black text-emerald-800 text-sm flex items-center justify-between">
              <span>{passCount} / {sampleSize} pcs</span>
              <span className="text-xs font-bold text-emerald-600">
                {sampleSize > 0 ? ((passCount / sampleSize) * 100).toFixed(1) : 0}%
              </span>
            </div>
          </div>
        </div>

        {/* AQL DEFECT ALLOWANCE THRESHOLDS DISPLAY (CRITICAL, MAJOR, MINOR) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {/* Critical Defect Allowance */}
          <div className={`p-3.5 rounded-xl border text-xs ${criticalCount > 0 ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1">
                <span>🚨</span> Critical Flaws
              </span>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${criticalCount > 0 ? 'bg-rose-200 text-rose-900' : 'bg-emerald-100 text-emerald-800'}`}>
                {criticalCount > 0 ? 'REJECTED' : 'PASSED'}
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-2">
              <div className="font-mono text-xl font-black">
                {criticalCount} <span className="text-xs font-normal text-slate-500">found</span>
              </div>
              <div className="text-right text-[11px] font-mono text-slate-600">
                Max Allowed: <strong className="text-slate-900 font-bold">{aqlCalc.criticalAc}</strong> (Re: {aqlCalc.criticalRe})
              </div>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              Zero tolerance policy: 1 critical defect immediately fails the entire lot.
            </div>
          </div>

          {/* Major Defect Allowance */}
          <div className={`p-3.5 rounded-xl border text-xs ${majorCount >= aqlCalc.majorRe ? 'bg-rose-50 border-rose-300 text-rose-900' : majorCount === aqlCalc.majorAc ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-emerald-50/50 border-emerald-200 text-slate-800'}`}>
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1">
                <span>⚠️</span> Major Defect Allowance (AQL {majorAqlStandard})
              </span>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${majorCount >= aqlCalc.majorRe ? 'bg-rose-200 text-rose-900' : majorCount === aqlCalc.majorAc ? 'bg-amber-200 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>
                {majorCount >= aqlCalc.majorRe ? 'EXCEEDED' : majorCount === aqlCalc.majorAc ? 'AT LIMIT' : 'WITHIN LIMIT'}
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-2">
              <div className="font-mono text-xl font-black">
                {majorCount} <span className="text-xs font-normal text-slate-500">/ {aqlCalc.majorAc} Max Allowed</span>
              </div>
              <div className="text-right text-[11px] font-mono text-slate-600">
                Accept (Ac): <strong className="text-emerald-700">{aqlCalc.majorAc}</strong> • Reject (Re): <strong className="text-rose-700">{aqlCalc.majorRe}</strong>
              </div>
            </div>
            {/* Visual Allowance Progress Bar */}
            <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className={`h-1.5 rounded-full transition-all ${majorCount >= aqlCalc.majorRe ? 'bg-rose-600' : majorCount >= aqlCalc.majorAc * 0.7 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                style={{ width: `${Math.min(100, (majorCount / Math.max(1, aqlCalc.majorRe)) * 100)}%` }}
              />
            </div>
          </div>

          {/* Minor Defect Allowance */}
          <div className={`p-3.5 rounded-xl border text-xs ${minorCount >= aqlCalc.minorRe ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1">
                <span>ℹ️</span> Minor Defect Allowance (AQL {minorAqlStandard})
              </span>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${minorCount >= aqlCalc.minorRe ? 'bg-rose-200 text-rose-900' : 'bg-emerald-100 text-emerald-800'}`}>
                {minorCount >= aqlCalc.minorRe ? 'EXCEEDED' : 'WITHIN LIMIT'}
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-2">
              <div className="font-mono text-xl font-black">
                {minorCount} <span className="text-xs font-normal text-slate-500">/ {aqlCalc.minorAc} Max Allowed</span>
              </div>
              <div className="text-right text-[11px] font-mono text-slate-600">
                Accept (Ac): <strong className="text-emerald-700">{aqlCalc.minorAc}</strong> • Reject (Re): <strong className="text-rose-700">{aqlCalc.minorRe}</strong>
              </div>
            </div>
            {/* Visual Allowance Progress Bar */}
            <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className={`h-1.5 rounded-full transition-all ${minorCount >= aqlCalc.minorRe ? 'bg-rose-600' : 'bg-blue-600'}`}
                style={{ width: `${Math.min(100, (minorCount / Math.max(1, aqlCalc.minorRe)) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Real-time Verdict Reason Banner */}
        <div className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
          computedVerdict === 'PASSED'
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            : computedVerdict === 'CONDITIONAL_PASS'
            ? 'bg-amber-50/70 border-amber-200 text-amber-900'
            : 'bg-rose-50/70 border-rose-200 text-rose-900'
        }`}>
          <div className="flex items-center gap-2">
            {computedVerdict === 'PASSED' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : computedVerdict === 'CONDITIONAL_PASS' ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-semibold">{aqlVerdictResult.reason}</span>
          </div>
          <span className="font-mono text-[11px] text-slate-600 font-bold shrink-0">
            {aqlCalc.aqlStandardName}
          </span>
        </div>
      </div>

      {/* SECTION 3B: SIZE-WISE BREAKDOWN & SAMPLE PICKUP ALLOCATION */}
      <InspectionSizeBreakdownSection
        items={sizeBreakdown}
        onChange={setSizeBreakdown}
        totalSampleSize={sampleSize}
        currentLotQuantity={lotQuantity}
        currentOrderQuantity={orderQuantity}
        onResyncFromOrders={handleResyncSizeBreakdown}
        onSyncLotQuantityToSizes={(newTotalLot) => {
          setLotQuantity(newTotalLot);
          showToast(`Synchronized Offered Lot Quantity to ${newTotalLot.toLocaleString()} pcs from size matrix.`);
        }}
      />

      {/* SECTION 4: INTERACTIVE DEFECT LOGGING MATRIX */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600" />
              <span>4. Defect Logging Matrix ({defects.length} items logged)</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Crit: <span className="font-bold text-rose-700">{criticalCount}</span> • Maj: <span className="font-bold text-amber-700">{majorCount}</span> • Min: <span className="font-bold text-slate-700">{minorCount}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddDefect}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors border border-blue-200 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Defect Entry</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {defects.map((d, index) => (
            <div
              key={d.id}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
            >
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2 w-full">
                <div>
                  <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Defect Type</label>
                  <input
                    type="text"
                    value={d.defectType}
                    list={`defect-list-${index}`}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDefects(defects.map((item) => (item.id === d.id ? { ...item, defectType: val } : item)));
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                  <datalist id={`defect-list-${index}`}>
                    {COMMON_GARMENT_DEFECTS.map((def) => (
                      <option key={def} value={def} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Severity</label>
                  <select
                    value={d.severity}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      setDefects(defects.map((item) => (item.id === d.id ? { ...item, severity: val } : item)));
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                  >
                    <option value="CRITICAL">🚨 Critical (Immediate Fail)</option>
                    <option value="MAJOR">⚠️ Major (AQL Defect)</option>
                    <option value="MINOR">ℹ️ Minor (Cosmetic)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Garment Location</label>
                  <input
                    type="text"
                    value={d.location}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDefects(defects.map((item) => (item.id === d.id ? { ...item, location: val } : item)));
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                    placeholder="e.g. Front Placket"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Size (Optional)</label>
                  <select
                    value={d.size || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDefects(defects.map((item) => (item.id === d.id ? { ...item, size: val || undefined } : item)));
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800"
                  >
                    <option value="">All Sizes / Unspecified</option>
                    {Array.from(new Set([...(sizeBreakdown || []).map((s) => s.size), ...STANDARD_INSPECTION_SIZES])).map((sz) => (
                      <option key={sz} value={sz}>
                        Size {sz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                <div>
                  <label className="block text-[10px] text-slate-400 font-semibold mb-0.5 text-right">Count</label>
                  <input
                    type="number"
                    min="1"
                    value={d.count}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 1;
                      setDefects(defects.map((item) => (item.id === d.id ? { ...item, count: val } : item)));
                    }}
                    className="w-16 px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-right"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveDefect(d.id)}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 mt-3 cursor-pointer"
                  title="Remove defect"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {defects.length === 0 && (
            <div className="p-6 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              No defects added yet. Click "Add Defect Entry" to record issues.
            </div>
          )}
        </div>
      </div>

      {/* SECTION 5: INSPECTION CHECKPOINTS VERIFICATION (11 CHECKPOINTS WITH TIK MARK) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>
                5. Inspection Checkpoints Verification ({checkpoints.filter((c) => c.status === 'PASS').length} of {checkpoints.length} Tik OK ✓)
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Click individual checkpoint or toggle quick action to verify all checkpoints
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleMarkAllCheckpoints('PASS')}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Tik All ✓ OK</span>
            </button>
            <button
              type="button"
              onClick={() => handleMarkAllCheckpoints('FAIL')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {checkpoints.map((c, idx) => {
            const isPass = c.status === 'PASS';
            return (
              <div
                key={c.id || idx}
                onClick={() => handleToggleCheckpoint(c.id)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer select-none flex items-center justify-between gap-3 ${
                  isPass
                    ? 'bg-emerald-50/50 border-emerald-200/90 hover:bg-emerald-50 hover:border-emerald-300'
                    : 'bg-rose-50/50 border-rose-200/90 hover:bg-rose-50 hover:border-rose-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-black shrink-0 ${
                      isPass ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-900 block leading-tight truncate">
                      {c.checkpoint}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 block mt-0.5">
                      {c.category}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleCheckpoint(c.id);
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs ${
                      isPass
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300'
                    }`}
                  >
                    {isPass ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>✓ OK</span>
                      </>
                    ) : (
                      <>
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>✗ Issue</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 6: FINAL VERDICT, REMARKS & SIGN-OFF */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <FileText className="w-4 h-4 text-indigo-600" />
            <span>6. Final Verdict & Digital Sign-off</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Official QC Verdict</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as InspectionStatus)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-bold text-slate-900"
            >
              <option value="PASSED">✓ PASSED (Acceptable to Ship / Next Stage)</option>
              <option value="CONDITIONAL_PASS">~ CONDITIONAL PASS (Minor Rework Required)</option>
              <option value="REJECTED">✗ REJECTED (100% Factory Rework Mandatory)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Auditor Remarks</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
              placeholder="Summary notes from inspection..."
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block font-semibold text-rose-800 mb-1">
              Corrective & Preventive Actions (CAPA) - if any issues identified
            </label>
            <textarea
              value={correctiveAction}
              onChange={(e) => setCorrectiveAction(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
              placeholder="Recommended actions for production floor supervisor..."
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-xs hover:shadow-md cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{mode === 'edit' ? 'Save Changes' : 'Save & Sign-Off Inspection'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
