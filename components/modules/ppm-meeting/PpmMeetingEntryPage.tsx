'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Save,
  X,
  Plus,
  Trash2,
  Calendar,
  Clock,
  MapPin,
  Building2,
  Users,
  CheckSquare,
  FileText,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  UserCheck,
  Check,
  ShoppingBag,
  Layers,
  Image as ImageIcon,
  AlertTriangle,
  Upload,
  Link as LinkIcon,
  HelpCircle,
  FolderPlus,
  CheckCircle2,
} from 'lucide-react';
import {
  PpmMeetingItem,
  PpmCombinedOrderItem,
  PpmStatus,
  PpmChecklistItem,
  PpmAttendee,
  PpmActionItem,
  PpmPhotoAttachment,
  PpmChecklistCategory,
  PpmChecklistStatus,
  PpmActionPriority,
  PpmActionStatus,
  BuyerOrder,
} from '@/lib/types/modules';
import {
  PPM_CHECKLIST_CATEGORIES,
  DEFAULT_PPM_CHECKLIST_TEMPLATE,
  DEFAULT_PPM_ATTENDEES_TEMPLATE,
} from '@/lib/db/ppm-meetings-data';
import { trackEntityCreate, trackEntityUpdate } from '@/lib/services/audit-trail-service';
import { useErpAuth } from '@/hooks/use-erp-auth';
import { NotificationService } from '@/lib/notifications/notification-service';
import {
  collectPoNumbersFromPpm,
  collectOrderIdsFromPpm,
  filterEligibleOrdersForPpm,
  findPpmPassedMeetingForPo,
  getCachedPpmMeetingsSafe,
  isOrderPpmGatePassed,
} from '@/lib/utils/order-lifecycle-utils';
import { EntryPageStickyGuard } from '@/components/ui/EntryPageStickyGuard';

interface PpmMeetingEntryPageProps {
  initialMeeting?: PpmMeetingItem | null;
  orders?: BuyerOrder[];
  existingMeetings?: PpmMeetingItem[];
  onSave: (meeting: PpmMeetingItem) => void;
  onCancel: () => void;
  showToast: (msg: string) => void;
}

export function PpmMeetingEntryPage({
  initialMeeting,
  orders = [],
  existingMeetings,
  onSave,
  onCancel,
  showToast,
}: PpmMeetingEntryPageProps) {
  const isEditing = Boolean(initialMeeting);
  const { user } = useErpAuth();

  // Internal Orders loader if not provided from props
  const [availableOrders, setAvailableOrders] = useState<BuyerOrder[]>(orders);
  useEffect(() => {
    if (orders.length > 0) {
      setAvailableOrders(orders);
      return;
    }
    // Load from local store
    try {
      const raw = localStorage.getItem('erp_buyer_orders_v1') || localStorage.getItem('erp_buyer_orders');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAvailableOrders(parsed);
          return;
        }
      }
    } catch {}
    // Fetch from API
    const storedToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
    fetch('/api/buyer-orders', {
      headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.orders)) {
          setAvailableOrders(data.orders);
        }
      })
      .catch(() => {});
  }, [orders]);

  // Form State: Stable Meeting ID (prevents duplicate generation on double-click)
  const [meetingId] = useState<string>(
    () => initialMeeting?.id || `ppm-${Date.now()}-${Math.floor(Math.random() * 1000)}`
  );
  const saveLockRef = React.useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form State: Meeting Core Info
  const [meetingCode, setMeetingCode] = useState(
    initialMeeting?.meetingCode || `PPM-2026-${String(Math.floor(Math.random() * 900) + 100)}`
  );
  const [title, setTitle] = useState(initialMeeting?.title || '');
  const [meetingDate, setMeetingDate] = useState(
    initialMeeting?.meetingDate || new Date().toISOString().split('T')[0]
  );
  const [meetingTime, setMeetingTime] = useState(
    initialMeeting?.meetingTime || '10:00 AM - 12:30 PM'
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(
    initialMeeting?.durationMinutes || 120
  );
  const [venue, setVenue] = useState(
    initialMeeting?.venue || 'Executive QA Conference Room A (3rd Floor)'
  );
  const [chairperson, setChairperson] = useState(
    initialMeeting?.chairperson || (user ? `${user.name} (${user.role})` : 'Farhana Akhter (Quality Assurance Manager)')
  );
  const [scribeName, setScribeName] = useState(
    initialMeeting?.scribeName || 'Mizanur Rahman (Technical Documentation Specialist)'
  );
  const [status, setStatus] = useState<PpmStatus>(
    initialMeeting?.status || 'SCHEDULED'
  );
  const [riskLevel, setRiskLevel] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>(
    initialMeeting?.riskLevel || 'LOW'
  );

  // Form State: Linked Order Context (Single or Combined Multi-PO)
  const initialCombinedOrders: PpmCombinedOrderItem[] = useMemo(() => {
    if (initialMeeting?.combinedOrders && initialMeeting.combinedOrders.length > 0) {
      return initialMeeting.combinedOrders;
    }
    if (initialMeeting) {
      const pos = collectPoNumbersFromPpm(initialMeeting);
      if (pos.length > 1) {
        const avgQty = Math.round((initialMeeting.orderQuantity || 0) / pos.length);
        return pos.map((po, idx) => ({
          orderId: idx === 0 ? initialMeeting.orderId : undefined,
          poNumber: po,
          buyerName: initialMeeting.buyerName,
          brand: initialMeeting.brand,
          styleNumber: initialMeeting.styleNumber,
          productName: initialMeeting.productName,
          orderQuantity: avgQty,
          fobPrice: initialMeeting.fobPrice,
          shipDate: initialMeeting.shipDate,
          plannedProductionStartDate: initialMeeting.plannedProductionStartDate,
        }));
      }
      if (pos.length === 1) {
        return [
          {
            orderId: initialMeeting.orderId,
            poNumber: pos[0],
            buyerName: initialMeeting.buyerName,
            brand: initialMeeting.brand,
            styleNumber: initialMeeting.styleNumber,
            productName: initialMeeting.productName,
            orderQuantity: initialMeeting.orderQuantity || 0,
            fobPrice: initialMeeting.fobPrice,
            shipDate: initialMeeting.shipDate,
            plannedProductionStartDate: initialMeeting.plannedProductionStartDate,
          },
        ];
      }
    }
    return [];
  }, [initialMeeting]);

  const [isCombinedPpm, setIsCombinedPpm] = useState<boolean>(
    Boolean(initialMeeting?.isCombinedPpm || initialCombinedOrders.length > 1)
  );
  const [combinedOrders, setCombinedOrders] = useState<PpmCombinedOrderItem[]>(
    initialCombinedOrders
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialMeeting?.orderId || '');
  const [poNumber, setPoNumber] = useState(initialMeeting?.poNumber || '');
  const [buyerName, setBuyerName] = useState(initialMeeting?.buyerName || '');
  const [brand, setBrand] = useState(initialMeeting?.brand || '');
  const [styleNumber, setStyleNumber] = useState(initialMeeting?.styleNumber || '');
  const [productName, setProductName] = useState(initialMeeting?.productName || '');
  const [orderQuantity, setOrderQuantity] = useState<number>(initialMeeting?.orderQuantity || 0);
  const [fobPrice, setFobPrice] = useState<number>(initialMeeting?.fobPrice || 0);
  const [currency, setCurrency] = useState(initialMeeting?.currency || 'USD');
  const [plannedProductionStartDate, setPlannedProductionStartDate] = useState(
    initialMeeting?.plannedProductionStartDate || new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]
  );
  const [shipDate, setShipDate] = useState(initialMeeting?.shipDate || '');
  const [qualityStandard, setQualityStandard] = useState(
    initialMeeting?.qualityStandard || 'AQL 2.5 Major / 4.0 Minor (Zero Critical)'
  );
  const [productImage, setProductImage] = useState(
    initialMeeting?.productImage || ''
  );

  // All PPM meetings for PPM Gate Pass exclusion
  const allPpmMeetings = useMemo<PpmMeetingItem[]>(() => {
    if (Array.isArray(existingMeetings)) return existingMeetings;
    return getCachedPpmMeetingsSafe();
  }, [existingMeetings]);

  // Orders eligible for PPM Entry (automatically hides POs whose PPM Gate Status = PASSED in another meeting)
  const initialKeepOrderIds = useMemo(
    () => (isEditing ? collectOrderIdsFromPpm(initialMeeting) : []),
    [isEditing, initialMeeting]
  );
  const initialKeepPoNumbers = useMemo(
    () => (isEditing ? collectPoNumbersFromPpm(initialMeeting) : []),
    [isEditing, initialMeeting]
  );

  const eligibleOrders = useMemo<BuyerOrder[]>(() => {
    return filterEligibleOrdersForPpm(availableOrders, {
      meetings: allPpmMeetings,
      excludeMeetingId: isEditing ? meetingId : undefined,
      keepOrderIds: initialKeepOrderIds,
      keepPoNumbers: initialKeepPoNumbers,
    });
  }, [availableOrders, allPpmMeetings, isEditing, meetingId, initialKeepOrderIds, initialKeepPoNumbers]);

  const hiddenPpmPassedCount = useMemo(() => {
    return availableOrders.filter((o) =>
      isOrderPpmGatePassed(o, allPpmMeetings, isEditing ? meetingId : undefined)
    ).length;
  }, [availableOrders, allPpmMeetings, isEditing, meetingId]);

  // Form State: Attendance Roster
  const [attendance, setAttendance] = useState<PpmAttendee[]>(
    initialMeeting?.attendance && initialMeeting.attendance.length > 0
      ? initialMeeting.attendance
      : [...DEFAULT_PPM_ATTENDEES_TEMPLATE]
  );

  // Form State: Pre-Production 11 Checklist Categories
  const [checklist, setChecklist] = useState<PpmChecklistItem[]>(
    initialMeeting?.checklist && initialMeeting.checklist.length > 0
      ? initialMeeting.checklist
      : [...DEFAULT_PPM_CHECKLIST_TEMPLATE]
  );
  const [activeChecklistCategory, setActiveChecklistCategory] = useState<PpmChecklistCategory>('approved_samples');

  // Form State: Action Tracking & Minutes
  const [actionItems, setActionItems] = useState<PpmActionItem[]>(
    initialMeeting?.actionItems && initialMeeting.actionItems.length > 0
      ? initialMeeting.actionItems
      : [
          {
            id: `act-${Date.now()}-1`,
            discussionPoint: 'Check needle heating and yarn breakage on armhole double-needle overlock.',
            decision: 'Ensure silicone lubricant reservoir is filled and needle cooling air pipe is operational.',
            responsiblePerson: 'Engr. Saiful Islam',
            department: 'Maintenance & Engineering',
            deadline: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
            priority: 'HIGH',
            supportingEvidence: 'Tech Pack Rev 3.2 Section 4-B',
            status: 'PENDING',
          },
        ]
  );

  // Form State: Photos
  const [photos, setPhotos] = useState<PpmPhotoAttachment[]>(
    initialMeeting?.photos || []
  );

  // Form State: Summary & General Notes
  const [summaryDecision, setSummaryDecision] = useState(
    initialMeeting?.summaryDecision ||
      'All 11 technical checklist categories reviewed with buyer representative. Pilot run scheduled on Line 04 followed by bulk production sign-off.'
  );
  const [generalNotes, setGeneralNotes] = useState(
    initialMeeting?.generalNotes ||
      'Fabric lot passed 4-point inspection with 12.4 points. Laminated golden seal sample hung at workstation 01.'
  );
  const [trialRunRequired, setTrialRunRequired] = useState<boolean>(
    initialMeeting?.trialRunRequired ?? true
  );
  const [trialRunDate, setTrialRunDate] = useState<string>(
    initialMeeting?.trialRunDate || new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0]
  );

  // Active Tab in Entry Page
  const [entryTab, setEntryTab] = useState<'order' | 'attendance' | 'checklist' | 'actions' | 'photos'>('order');

  // New action modal or quick add state
  const [newActionPoint, setNewActionPoint] = useState('');
  const [newActionDecision, setNewActionDecision] = useState('');
  const [newActionPerson, setNewActionPerson] = useState('');
  const [newActionDept, setNewActionDept] = useState('Quality Assurance (QA)');
  const [newActionDeadline, setNewActionDeadline] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]
  );
  const [newActionPriority, setNewActionPriority] = useState<PpmActionPriority>('HIGH');
  const [newActionEvidence, setNewActionEvidence] = useState('');

  // Sync aggregate meeting fields whenever combined PO rows change
  const syncAggregatesFromCombinedOrders = (rows: PpmCombinedOrderItem[]) => {
    const valid = rows.filter((r) => r.poNumber.trim() !== '');
    if (valid.length === 0) {
      setSelectedOrderId('');
      setPoNumber('');
      setOrderQuantity(0);
      return;
    }

    const primary = valid[0];
    const poList = valid.map((r) => r.poNumber.trim());
    const uniqueBuyers = Array.from(new Set(valid.map((r) => (r.buyerName || '').trim()).filter(Boolean)));
    const uniqueBrands = Array.from(new Set(valid.map((r) => (r.brand || '').trim()).filter(Boolean)));
    const uniqueStyles = Array.from(new Set(valid.map((r) => (r.styleNumber || '').trim()).filter(Boolean)));
    const totalQty = valid.reduce((sum, r) => sum + (Number(r.orderQuantity) || 0), 0);

    const startDates = valid
      .map((r) => r.plannedProductionStartDate)
      .filter((d): d is string => Boolean(d && d.trim()))
      .sort();
    const shipDates = valid
      .map((r) => r.shipDate)
      .filter((d): d is string => Boolean(d && d.trim()))
      .sort();

    // Weighted average FOB when available
    const qtyWithFob = valid.filter((r) => (Number(r.fobPrice) || 0) > 0 && (Number(r.orderQuantity) || 0) > 0);
    const totalFobValue = qtyWithFob.reduce((s, r) => s + (Number(r.fobPrice) || 0) * (Number(r.orderQuantity) || 0), 0);
    const totalFobQty = qtyWithFob.reduce((s, r) => s + (Number(r.orderQuantity) || 0), 0);
    const avgFob = totalFobQty > 0 ? Number((totalFobValue / totalFobQty).toFixed(2)) : Number(primary.fobPrice) || 0;

    setSelectedOrderId(primary.orderId || '');
    setPoNumber(poList.join(', '));
    if (uniqueBuyers.length > 0) setBuyerName(uniqueBuyers.join(' / '));
    if (uniqueBrands.length > 0) setBrand(uniqueBrands.join(', '));
    if (uniqueStyles.length > 0) setStyleNumber(uniqueStyles.join(', '));
    setOrderQuantity(totalQty);
    if (avgFob > 0) setFobPrice(avgFob);
    if (startDates.length > 0) setPlannedProductionStartDate(startDates[0]);
    if (shipDates.length > 0) setShipDate(shipDates[0]);

    const firstMatchedOrder = availableOrders.find(
      (o) => o.id === primary.orderId || o.orderNumber.trim().toLowerCase() === primary.poNumber.trim().toLowerCase()
    );
    if (firstMatchedOrder?.qualityStandard) {
      setQualityStandard(firstMatchedOrder.qualityStandard);
    }
    if (firstMatchedOrder?.productImage && !productImage) {
      setProductImage(firstMatchedOrder.productImage);
    }
    if (firstMatchedOrder?.currency) {
      setCurrency(firstMatchedOrder.currency);
    }

    if (valid.length > 1) {
      setProductName(`Combined PPM (${valid.length} POs): ${poList.join(', ')}`);
      if (!title || title.includes('Pre-Production') || title.includes('Combined PPM')) {
        setTitle(`Combined Pre-Production Meeting (${valid.length} POs) — ${uniqueBuyers[0] || 'Multi-PO'} (${uniqueStyles.join(', ')})`);
      }
    } else {
      if (primary.productName) setProductName(primary.productName);
      if (!title || title.includes('Pre-Production') || title.includes('Combined PPM')) {
        setTitle(`Pre-Production Quality Meeting — ${primary.buyerName || buyerName} (${primary.styleNumber || styleNumber})`);
      }
    }
  };

  // Helper to convert BuyerOrder into PpmCombinedOrderItem
  const buyerOrderToPpmRow = (ord: BuyerOrder): PpmCombinedOrderItem => ({
    orderId: ord.id,
    poNumber: ord.orderNumber,
    buyerName: ord.buyerName,
    brand: ord.brand || '',
    styleNumber: ord.styleNumber,
    productName: ord.styleDescription || `${ord.styleNumber} Garment`,
    orderQuantity: Number(ord.orderQuantity) || 0,
    fobPrice: Number(ord.fobPrice) || 0,
    shipDate: ord.shipDate || '',
    plannedProductionStartDate: ord.cuttingStartDate || plannedProductionStartDate,
  });

  // Handle Single Order Selection from Buyer Orders Module
  const handleSelectOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    if (!orderId) {
      setCombinedOrders([]);
      setPoNumber('');
      setOrderQuantity(0);
      return;
    }
    const ord = eligibleOrders.find((o) => o.id === orderId || o.orderNumber === orderId);
    if (ord) {
      const row = buyerOrderToPpmRow(ord);
      setCombinedOrders([row]);
      setIsCombinedPpm(false);
      syncAggregatesFromCombinedOrders([row]);
      if (ord.productImage) setProductImage(ord.productImage);
      showToast(`Linked order ${ord.orderNumber} (${ord.styleNumber}) loaded!`);
    }
  };

  // Quick Add Active PO into Combined PPM
  const handleQuickAddOrderToCombined = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const orderId = e.target.value;
    if (!orderId) return;
    const ord = eligibleOrders.find((o) => o.id === orderId);
    if (!ord) return;

    const alreadyExists = combinedOrders.some(
      (r) =>
        (r.orderId && r.orderId === ord.id) ||
        r.poNumber.trim().toLowerCase() === ord.orderNumber.trim().toLowerCase()
    );
    if (alreadyExists) {
      showToast(`PO ${ord.orderNumber} is already added to this PPM.`);
      return;
    }

    const row = buyerOrderToPpmRow(ord);
    // Replace empty placeholder rows or append
    const cleaned = combinedOrders.filter((r) => r.poNumber.trim() !== '');
    const nextRows = [...cleaned, row];
    setCombinedOrders(nextRows);
    setIsCombinedPpm(nextRows.length > 1);
    syncAggregatesFromCombinedOrders(nextRows);
    if (ord.productImage && !productImage) setProductImage(ord.productImage);
    showToast(`Added PO ${ord.orderNumber} to PPM (${nextRows.length} PO${nextRows.length > 1 ? 's' : ''} combined)!`);
  };

  // Add blank PO row in Combined mode
  const handleAddCombinedPoRow = () => {
    const baseRows: PpmCombinedOrderItem[] =
      combinedOrders.length > 0
        ? combinedOrders
        : poNumber.trim()
        ? [
            {
              orderId: selectedOrderId || undefined,
              poNumber: poNumber.trim(),
              buyerName,
              brand,
              styleNumber,
              productName,
              orderQuantity: Number(orderQuantity) || 0,
              fobPrice: Number(fobPrice) || 0,
              shipDate,
              plannedProductionStartDate,
            },
          ]
        : [];

    const nextRows: PpmCombinedOrderItem[] = [
      ...baseRows,
      {
        poNumber: '',
        buyerName: baseRows[0]?.buyerName || buyerName || '',
        brand: baseRows[0]?.brand || brand || '',
        styleNumber: baseRows[0]?.styleNumber || styleNumber || '',
        productName: baseRows[0]?.productName || productName || '',
        orderQuantity: 0,
        fobPrice: baseRows[0]?.fobPrice || fobPrice || 0,
        shipDate: baseRows[0]?.shipDate || shipDate || '',
        plannedProductionStartDate: baseRows[0]?.plannedProductionStartDate || plannedProductionStartDate,
      },
    ];
    setIsCombinedPpm(true);
    setCombinedOrders(nextRows);
  };

  // Update a field inside a combined PO row (auto-hydrates if matching eligible BuyerOrder)
  const handleUpdateCombinedPoRow = (
    idx: number,
    field: keyof PpmCombinedOrderItem,
    value: string | number
  ) => {
    const nextRows = combinedOrders.map((row, i) => {
      if (i !== idx) return row;
      const updated: PpmCombinedOrderItem = { ...row, [field]: value };
      if (field === 'poNumber' && typeof value === 'string') {
        const trimmed = value.trim().toLowerCase();
        const matched = eligibleOrders.find(
          (o) => o.orderNumber.trim().toLowerCase() === trimmed || o.id === value
        );
        if (matched) {
          return buyerOrderToPpmRow(matched);
        }
      }
      return updated;
    });
    setCombinedOrders(nextRows);
    syncAggregatesFromCombinedOrders(nextRows);
  };

  // Remove a PO row from Combined mode
  const handleRemoveCombinedPoRow = (idx: number) => {
    const nextRows = combinedOrders.filter((_, i) => i !== idx);
    setCombinedOrders(nextRows);
    if (nextRows.length <= 1) {
      setIsCombinedPpm(false);
    }
    syncAggregatesFromCombinedOrders(nextRows);
  };

  // Checklist Item Status Change
  const handleChecklistStatusChange = (itemId: string, newStatus: PpmChecklistStatus) => {
    setChecklist((prev) =>
      prev.map((c) =>
        c.id === itemId
          ? {
              ...c,
              status: newStatus,
              verificationDate: new Date().toISOString().split('T')[0],
              verifiedBy: c.verifiedBy || (user ? `${user.name} (${user.role})` : 'QA Auditor'),
            }
          : c
      )
    );
  };

  const handleChecklistObservationChange = (itemId: string, obs: string) => {
    setChecklist((prev) =>
      prev.map((c) => (c.id === itemId ? { ...c, observations: obs } : c))
    );
  };

  const handleChecklistBuyerCommentChange = (itemId: string, comm: string) => {
    setChecklist((prev) =>
      prev.map((c) => (c.id === itemId ? { ...c, buyerComments: comm } : c))
    );
  };

  // Add Action Item
  const handleAddActionItem = () => {
    if (!newActionPoint.trim() || !newActionDecision.trim()) {
      showToast('Please enter both discussion point and agreed decision.');
      return;
    }

    const newItem: PpmActionItem = {
      id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      discussionPoint: newActionPoint.trim(),
      decision: newActionDecision.trim(),
      responsiblePerson: newActionPerson.trim() || 'Floor QA Supervisor',
      department: newActionDept,
      deadline: newActionDeadline,
      priority: newActionPriority,
      supportingEvidence: newActionEvidence.trim() || 'Pre-Production floor discussion notes',
      status: 'PENDING',
    };

    setActionItems((prev) => [newItem, ...prev]);
    setNewActionPoint('');
    setNewActionDecision('');
    setNewActionEvidence('');
    showToast('Action item added to tracker!');
  };

  const handleRemoveActionItem = (id: string) => {
    setActionItems((prev) => prev.filter((a) => a.id !== id));
  };

  const handleToggleActionStatus = (id: string) => {
    setActionItems((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const nextStatus: PpmActionStatus =
          a.status === 'COMPLETED' ? 'PENDING' : a.status === 'PENDING' ? 'IN_PROGRESS' : 'COMPLETED';
        return {
          ...a,
          status: nextStatus,
          completedDate: nextStatus === 'COMPLETED' ? new Date().toISOString().split('T')[0] : undefined,
          verifiedBy: nextStatus === 'COMPLETED' ? (user?.name || 'QA Auditor') : undefined,
        };
      })
    );
  };

  // Attendee state modifications
  const handleToggleAttendeePresence = (id: string) => {
    setAttendance((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const nextStatus = a.status === 'PRESENT' ? 'ABSENT' : a.status === 'ABSENT' ? 'EXCUSED' : 'PRESENT';
        return { ...a, status: nextStatus, signedOff: nextStatus === 'PRESENT' };
      })
    );
  };

  const handleToggleAttendeeSignOff = (id: string) => {
    setAttendance((prev) =>
      prev.map((a) => (a.id === id ? { ...a, signedOff: !a.signedOff } : a))
    );
  };

  // Photo Attachment Handler
  const [photoUploadTitle, setPhotoUploadTitle] = useState('');
  const [photoUploadCaption, setPhotoUploadCaption] = useState('');
  const [photoUploadCategory, setPhotoUploadCategory] = useState<PpmPhotoAttachment['category']>('GOLDEN_SAMPLE');
  const [photoUploadUrl, setPhotoUploadUrl] = useState('');

  const handleAddPhotoAttachment = () => {
    if (!photoUploadUrl.trim()) {
      showToast('Please upload or enter an image URL.');
      return;
    }
    const newPhoto: PpmPhotoAttachment = {
      id: `p-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: photoUploadTitle.trim() || 'Technical Photo Attachment',
      caption: photoUploadCaption.trim() || 'Verified during PPM review session.',
      category: photoUploadCategory,
      url: photoUploadUrl.trim(),
      uploadedBy: user?.name || 'Farhana Akhter',
      uploadedAt: new Date().toISOString(),
    };
    setPhotos((prev) => [...prev, newPhoto]);
    setPhotoUploadTitle('');
    setPhotoUploadCaption('');
    setPhotoUploadUrl('');
    showToast('Photo attachment added!');
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  // File upload input for photo
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (loadEvt) => {
        if (loadEvt.target?.result) {
          setPhotoUploadUrl(String(loadEvt.target.result));
          if (!photoUploadTitle) {
            setPhotoUploadTitle(file.name.replace(/\.[^/.]+$/, ''));
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Save PPM Meeting with duplicate prevention guard & PPM Gate Pass enforcement
  const handleSave = () => {
    if (saveLockRef.current || isSaving) return;

    // Normalize linked POs (Single or Combined)
    const normalizedCombinedRows: PpmCombinedOrderItem[] = isCombinedPpm
      ? combinedOrders.filter((r) => r.poNumber.trim() !== '')
      : combinedOrders.length === 1 && combinedOrders[0].poNumber.trim() !== ''
      ? [
          {
            ...combinedOrders[0],
            poNumber: poNumber.trim() || combinedOrders[0].poNumber.trim(),
            buyerName: buyerName.trim() || combinedOrders[0].buyerName,
            brand: brand.trim() || combinedOrders[0].brand,
            styleNumber: styleNumber.trim() || combinedOrders[0].styleNumber,
            productName: productName.trim() || combinedOrders[0].productName,
            orderQuantity: Number(orderQuantity) || combinedOrders[0].orderQuantity,
            fobPrice: Number(fobPrice) || combinedOrders[0].fobPrice,
            shipDate: shipDate || combinedOrders[0].shipDate,
            plannedProductionStartDate: plannedProductionStartDate || combinedOrders[0].plannedProductionStartDate,
          },
        ]
      : poNumber.trim()
      ? poNumber
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p, idx) => ({
            orderId: idx === 0 ? selectedOrderId || undefined : undefined,
            poNumber: p,
            buyerName: buyerName.trim(),
            brand: brand.trim(),
            styleNumber: styleNumber.trim(),
            productName: productName.trim(),
            orderQuantity: idx === 0 ? Number(orderQuantity) || 0 : 0,
            fobPrice: Number(fobPrice) || 0,
            shipDate: shipDate || undefined,
            plannedProductionStartDate,
          }))
      : [];

    const poNumbersList = Array.from(
      new Set(normalizedCombinedRows.map((r) => r.poNumber.trim()).filter(Boolean))
    );

    if (poNumbersList.length === 0 || !styleNumber.trim()) {
      showToast('Please select or enter at least one PO Number and Style Number.');
      setEntryTab('order');
      return;
    }

    // Hard check: block any PO that has already PASSED PPM Gate in another PPM meeting
    const blockedPos: string[] = [];
    poNumbersList.forEach((po) => {
      const passedInOther = findPpmPassedMeetingForPo(
        po,
        allPpmMeetings,
        isEditing ? meetingId : undefined
      );
      if (passedInOther) {
        blockedPos.push(`${po} (Passed in ${passedInOther.meetingCode})`);
      }
    });

    if (blockedPos.length > 0) {
      showToast(`Cannot include PO(s) that already passed PPM Gate: ${blockedPos.join(', ')}`);
      setEntryTab('order');
      return;
    }

    saveLockRef.current = true;
    setIsSaving(true);

    const isMultiPo = poNumbersList.length > 1;
    const finalTotalQty = isMultiPo
      ? normalizedCombinedRows.reduce((s, r) => s + (Number(r.orderQuantity) || 0), 0) || Number(orderQuantity) || 0
      : Number(orderQuantity) || 0;
    const joinedPoStr = poNumbersList.join(', ');

    const meetingPayload: PpmMeetingItem = {
      id: meetingId,
      meetingCode,
      title:
        title.trim() ||
        (isMultiPo
          ? `Combined Pre-Production Meeting (${poNumbersList.length} POs) — ${buyerName} (${styleNumber})`
          : `Pre-Production Meeting — ${buyerName} (${styleNumber})`),
      meetingDate,
      meetingTime,
      durationMinutes,
      venue,
      chairperson,
      scribeName,
      status,
      riskLevel,
      orderId: normalizedCombinedRows[0]?.orderId || selectedOrderId || undefined,
      poNumber: joinedPoStr,
      poNumbers: poNumbersList,
      isCombinedPpm: isMultiPo,
      combinedOrders: normalizedCombinedRows,
      buyerName: buyerName.trim(),
      brand: brand.trim(),
      styleNumber: styleNumber.trim(),
      productName: productName.trim(),
      orderQuantity: finalTotalQty,
      fobPrice: Number(fobPrice) || 0,
      currency,
      plannedProductionStartDate,
      shipDate: shipDate || undefined,
      qualityStandard,
      productImage: productImage || undefined,
      attendance,
      checklist,
      actionItems,
      photos,
      generalNotes,
      summaryDecision,
      trialRunRequired,
      trialRunDate,
      createdBy: initialMeeting?.createdBy || (user?.name || 'Farhana Akhter'),
      createdAt: initialMeeting?.createdAt || new Date().toISOString(),
      lastUpdatedBy: user?.name || 'Current User',
      lastUpdatedAt: new Date().toISOString(),
    };

    // Track Audit Log
    if (isEditing) {
      trackEntityUpdate({
        entity: 'PpmMeeting',
        entityId: meetingPayload.id,
        entityCode: meetingPayload.meetingCode,
        moduleName: 'Pre-Production Meeting (PPM)',
        oldRecord: initialMeeting || undefined,
        newRecord: meetingPayload,
        user: {
          id: user?.id,
          name: user?.name,
          role: user?.role,
          avatarUrl: user?.avatarUrl,
        },
        details: `Updated PPM ${meetingPayload.meetingCode} for style ${meetingPayload.styleNumber} (${meetingPayload.status})`,
      });
    } else {
      trackEntityCreate({
        entity: 'PpmMeeting',
        entityId: meetingPayload.id,
        entityCode: meetingPayload.meetingCode,
        moduleName: 'Pre-Production Meeting (PPM)',
        recordData: meetingPayload,
        user: {
          id: user?.id,
          name: user?.name,
          role: user?.role,
          avatarUrl: user?.avatarUrl,
        },
        details: `Conducted and scheduled Pre-Production Meeting ${meetingPayload.meetingCode} for Buyer ${meetingPayload.buyerName} (Style #${meetingPayload.styleNumber}, PO #${meetingPayload.poNumber})`,
      });

      // Dispatch real alert notification
      NotificationService.triggerAlert({
        alertTypeId: 'ppm_meeting_scheduled',
        title: `PPM Scheduled — ${meetingPayload.styleNumber}`,
        message: `Pre-Production Meeting ${meetingPayload.meetingCode} registered for Buyer ${meetingPayload.buyerName} PO ${meetingPayload.poNumber} (${meetingPayload.orderQuantity.toLocaleString()} pcs). Planned start: ${meetingPayload.plannedProductionStartDate}.`,
        module: 'ppm_meeting',
        severity: 'info',
        linkId: meetingPayload.id,
      });
    }

    // Check for any overdue actions and trigger alert
    const today = new Date().toISOString().split('T')[0];
    const overdueList = meetingPayload.actionItems.filter(
      (a) => a.status === 'OVERDUE' || (a.status !== 'COMPLETED' && a.deadline < today)
    );
    if (overdueList.length > 0) {
      NotificationService.triggerAlert({
        alertTypeId: 'ppm_action_overdue',
        title: `PPM Action Overdue — ${meetingPayload.styleNumber}`,
        message: `Action item "${overdueList[0].discussionPoint}" for ${overdueList[0].responsiblePerson} (${overdueList[0].department}) is overdue (Target: ${overdueList[0].deadline}).`,
        module: 'ppm_meeting',
        severity: 'urgent',
        linkId: meetingPayload.id,
      });
    }

    onSave(meetingPayload);
  };

  // Calculations for checklist category completion
  const activeCategoryItems = checklist.filter((c) => c.category === activeChecklistCategory);
  const totalApproved = checklist.filter((c) => c.status === 'APPROVED' || c.status === 'VERIFIED').length;
  const checklistPercent = checklist.length > 0 ? Math.round((totalApproved / checklist.length) * 100) : 0;

  return (
    <EntryPageStickyGuard onSafeExit={onCancel}>
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header & Save Actions - Exactly matching Buyer & Order module */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            title="Cancel and return to register"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/80 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                {meetingCode}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                ISO 9001:2026 Clause 8.5
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Checklist: <strong className="text-blue-600 dark:text-blue-400">{checklistPercent}%</strong>
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mt-1">
              {isEditing ? `Edit PPM — Style #${styleNumber}` : 'Log New Pre-Production Meeting (PPM)'}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-xs hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving PPM...' : isEditing ? 'Save Revisions' : 'Save & Schedule PPM'}</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs for Form Sections */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setEntryTab('order')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
            entryTab === 'order'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>1. Order &amp; Meeting Information</span>
        </button>

        <button
          type="button"
          onClick={() => setEntryTab('attendance')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
            entryTab === 'attendance'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>2. Meeting Attendance ({attendance.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setEntryTab('checklist')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
            entryTab === 'checklist'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>3. Pre-Production Checklist (11 Points)</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/20 text-white">
            {totalApproved}/{checklist.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setEntryTab('actions')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
            entryTab === 'actions'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>4. Minutes &amp; Action Tracking ({actionItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setEntryTab('photos')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
            entryTab === 'photos'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>5. Photos &amp; Mockups ({photos.length})</span>
        </button>
      </div>

      {/* SECTION 1: ORDER & MEETING INFORMATION */}
      {entryTab === 'order' && (
        <div className="space-y-6">
          {/* Linked Order Module Selector (Single PO or Combined Multi-PO) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-900/50 p-5 shadow-xs space-y-4 bg-gradient-to-br from-white to-blue-50/20 dark:from-slate-900 dark:to-blue-950/20">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 flex items-center justify-center font-bold shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Link to Buyer &amp; Order Module
                    </h3>
                    {isCombinedPpm && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        ⚡ Combined PPM ({combinedOrders.filter((r) => r.poNumber.trim()).length || combinedOrders.length} POs)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select one PO or combine multiple active POs into one PPM session. POs that already passed PPM Gate are automatically hidden.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Single vs Combined Mode Toggle */}
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCombinedPpm(false);
                      if (combinedOrders.length > 1) {
                        const first = [combinedOrders[0]];
                        setCombinedOrders(first);
                        syncAggregatesFromCombinedOrders(first);
                      }
                    }}
                    className={`px-3 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                      !isCombinedPpm
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Single PO
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCombinedPpm(true);
                      if (combinedOrders.length <= 1) {
                        handleAddCombinedPoRow();
                      }
                    }}
                    className={`px-3 py-1 rounded-md font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                      isCombinedPpm
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>Combine Multiple POs</span>
                    <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full">
                      {combinedOrders.filter((r) => r.poNumber.trim()).length || combinedOrders.length}
                    </span>
                  </button>
                </div>

                {/* Eligible / Hidden Passed Counter Badges */}
                <span className="text-[11px] font-mono text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950 px-2.5 py-1 rounded-lg">
                  {eligibleOrders.length} Eligible PO{eligibleOrders.length === 1 ? '' : 's'}
                </span>
                {hiddenPpmPassedCount > 0 && (
                  <span
                    className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-lg"
                    title="Orders with PPM Gate Status = PASSED are automatically excluded from new PPM entries"
                  >
                    ✓ {hiddenPpmPassedCount} PPM Passed (Hidden)
                  </span>
                )}
              </div>
            </div>

            {/* COMBINED MULTI-PO SECTION */}
            {isCombinedPpm ? (
              <div className="space-y-3 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 rounded-xl border border-indigo-200/80 dark:border-indigo-900/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h4 className="text-xs font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>Combined Purchase Orders in this PPM</span>
                    </h4>
                    <p className="text-[11px] text-indigo-700 dark:text-indigo-300/80 mt-0.5">
                      Add multiple active POs into a single Pre-Production Meeting. When this PPM Gate Status is set to <strong>PASSED</strong>, all linked POs below will be locked out of future PPM entries.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {eligibleOrders.length > 0 && (
                      <select
                        value=""
                        onChange={handleQuickAddOrderToCombined}
                        className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      >
                        <option value="">+ Quick Add Active PO...</option>
                        {eligibleOrders
                          .filter(
                            (o) =>
                              !combinedOrders.some(
                                (co) =>
                                  (co.orderId && co.orderId === o.id) ||
                                  co.poNumber.trim().toLowerCase() === o.orderNumber.trim().toLowerCase()
                              )
                          )
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              + {o.orderNumber} • {o.buyerName} — {o.styleNumber} ({o.orderQuantity.toLocaleString()} pcs)
                            </option>
                          ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={handleAddCombinedPoRow}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add PO Row</span>
                    </button>
                  </div>
                </div>

                {/* Combined POs Table */}
                <div className="overflow-x-auto bg-white dark:bg-slate-900 rounded-xl border border-indigo-200 dark:border-indigo-900 shadow-2xs">
                  <datalist id="ppm-eligible-po-datalist">
                    {eligibleOrders.map((o) => (
                      <option key={o.id} value={o.orderNumber}>
                        {o.buyerName} — {o.styleNumber} ({o.orderQuantity.toLocaleString()} pcs)
                      </option>
                    ))}
                  </datalist>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-indigo-50/70 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border-b border-indigo-200 dark:border-indigo-900 font-semibold">
                        <th className="py-2 px-3 w-9 text-center">#</th>
                        <th className="py-2 px-3 min-w-[155px]">Purchase Order (PO#)</th>
                        <th className="py-2 px-3 min-w-[130px]">Buyer</th>
                        <th className="py-2 px-3 min-w-[120px]">Style #</th>
                        <th className="py-2 px-3 w-28">Order Qty</th>
                        <th className="py-2 px-3 w-32">Planned Start</th>
                        <th className="py-2 px-3 w-32">Ship Date</th>
                        <th className="py-2 px-2 text-center w-12">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {combinedOrders.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2 px-3 font-bold text-slate-400 text-center">{idx + 1}</td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              list="ppm-eligible-po-datalist"
                              value={row.poNumber}
                              onChange={(e) => handleUpdateCombinedPoRow(idx, 'poNumber', e.target.value)}
                              placeholder="Select or type PO#..."
                              className="w-full px-2.5 py-1 text-xs font-mono font-bold text-indigo-700 dark:text-indigo-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:bg-white dark:focus:bg-slate-900 focus:ring-1 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.buyerName || ''}
                              onChange={(e) => handleUpdateCombinedPoRow(idx, 'buyerName', e.target.value)}
                              placeholder="Buyer"
                              className="w-full px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:bg-white dark:focus:bg-slate-900 focus:ring-1 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.styleNumber || ''}
                              onChange={(e) => handleUpdateCombinedPoRow(idx, 'styleNumber', e.target.value)}
                              placeholder="Style #"
                              className="w-full px-2.5 py-1 text-xs font-mono text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:bg-white dark:focus:bg-slate-900 focus:ring-1 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min="0"
                              value={row.orderQuantity}
                              onChange={(e) =>
                                handleUpdateCombinedPoRow(idx, 'orderQuantity', parseInt(e.target.value, 10) || 0)
                              }
                              className="w-full px-2.5 py-1 text-xs font-mono font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:bg-white dark:focus:bg-slate-900 focus:ring-1 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="date"
                              value={row.plannedProductionStartDate || ''}
                              onChange={(e) =>
                                handleUpdateCombinedPoRow(idx, 'plannedProductionStartDate', e.target.value)
                              }
                              className="w-full px-2 py-1 text-xs font-mono text-emerald-700 dark:text-emerald-400 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:bg-white dark:focus:bg-slate-900"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="date"
                              value={row.shipDate || ''}
                              onChange={(e) => handleUpdateCombinedPoRow(idx, 'shipDate', e.target.value)}
                              className="w-full px-2 py-1 text-xs font-mono text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:bg-white dark:focus:bg-slate-900"
                            />
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              disabled={combinedOrders.length <= 1}
                              onClick={() => handleRemoveCombinedPoRow(idx)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded disabled:opacity-30 cursor-pointer"
                              title="Remove PO from Combined PPM"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Combined Totals Footer */}
                  <div className="bg-indigo-50/50 dark:bg-indigo-950/40 px-4 py-2.5 border-t border-indigo-200 dark:border-indigo-900 flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                      Combined PPM Aggregate Summary ({combinedOrders.filter((r) => r.poNumber.trim()).length} Active POs):
                    </span>
                    <div className="flex items-center gap-4 font-mono font-bold text-indigo-950 dark:text-indigo-100">
                      <span>
                        Total Qty:{' '}
                        <span className="text-emerald-700 dark:text-emerald-400 text-sm">
                          {orderQuantity.toLocaleString()} pcs
                        </span>
                      </span>
                      {plannedProductionStartDate && (
                        <>
                          <span>•</span>
                          <span>
                            Earliest Bulk Start:{' '}
                            <span className="text-blue-700 dark:text-blue-300">{plannedProductionStartDate}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Risk Level selector alongside Combined mode */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Combined Product / Style Scope Description
                    </label>
                    <input
                      type="text"
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="e.g. Combined PPM for Spring Knitwear Program (3 POs)"
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Gate Risk Assessment Level
                    </label>
                    <select
                      value={riskLevel}
                      onChange={(e) => setRiskLevel(e.target.value as any)}
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:outline-none font-semibold cursor-pointer"
                    >
                      <option value="LOW">LOW RISK — Standard Basic Silhouette</option>
                      <option value="MEDIUM">MEDIUM RISK — Fabric Skew / Critical Seams</option>
                      <option value="HIGH">HIGH RISK — Complex Styling / Tight Tolerance</option>
                      <option value="CRITICAL">CRITICAL RISK — New Fabric / High Washing Shade Hazard</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                <div className="md:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Select Active Order / Style / PO from Order Module
                    </label>
                    {eligibleOrders.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCombinedPpm(true);
                          handleAddCombinedPoRow();
                        }}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        + Need multiple POs in this PPM?
                      </button>
                    )}
                  </div>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => handleSelectOrder(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:outline-none font-medium cursor-pointer"
                  >
                    <option value="">
                      {eligibleOrders.length > 0
                        ? '-- Choose Eligible PO to Auto-Fill & Link --'
                        : '-- All active POs have already passed PPM Gate --'}
                    </option>
                    {eligibleOrders.map((ord) => (
                      <option key={ord.id} value={ord.id}>
                        {ord.orderNumber} • {ord.buyerName} — {ord.styleNumber} ({ord.styleDescription || 'Garment'}, {ord.orderQuantity?.toLocaleString()} pcs)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Gate Risk Assessment Level
                  </label>
                  <select
                    value={riskLevel}
                    onChange={(e) => setRiskLevel(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:outline-none font-semibold cursor-pointer"
                  >
                    <option value="LOW">LOW RISK — Standard Basic Silhouette</option>
                    <option value="MEDIUM">MEDIUM RISK — Fabric Skew / Critical Seams</option>
                    <option value="HIGH">HIGH RISK — Complex Styling / Tight Tolerance</option>
                    <option value="CRITICAL">CRITICAL RISK — New Fabric / High Washing Shade Hazard</option>
                  </select>
                </div>
              </div>
            )}

            {/* Linked Data Preview Card */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Buyer</span>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  className="w-full font-bold text-slate-800 dark:text-slate-200 bg-transparent border-none p-0 focus:outline-none"
                />
              </div>

              <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Style No</span>
                <input
                  type="text"
                  value={styleNumber}
                  onChange={(e) => setStyleNumber(e.target.value)}
                  className="w-full font-mono font-bold text-blue-600 dark:text-blue-400 bg-transparent border-none p-0 focus:outline-none"
                />
              </div>

              <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">
                  {isCombinedPpm ? 'Combined POs' : 'PO Number'}
                </span>
                <input
                  type="text"
                  value={poNumber}
                  readOnly={isCombinedPpm}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="PO#"
                  title={poNumber}
                  className="w-full font-mono font-bold text-slate-800 dark:text-slate-200 bg-transparent border-none p-0 focus:outline-none truncate"
                />
              </div>

              <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">
                  {isCombinedPpm ? 'Total Combined Qty' : 'Order Qty (pcs)'}
                </span>
                <input
                  type="number"
                  value={orderQuantity}
                  readOnly={isCombinedPpm}
                  onChange={(e) => setOrderQuantity(Number(e.target.value))}
                  className="w-full font-bold text-slate-800 dark:text-slate-200 bg-transparent border-none p-0 focus:outline-none"
                />
              </div>

              <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Planned Bulk Start</span>
                <input
                  type="date"
                  value={plannedProductionStartDate}
                  onChange={(e) => setPlannedProductionStartDate(e.target.value)}
                  className="w-full font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-transparent border-none p-0 focus:outline-none"
                />
              </div>

              <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Quality Standard</span>
                <input
                  type="text"
                  value={qualityStandard}
                  onChange={(e) => setQualityStandard(e.target.value)}
                  className="w-full font-medium text-slate-700 dark:text-slate-300 bg-transparent border-none p-0 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Meeting Session Information */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              PPM Session Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Meeting Code / Register ID
                </label>
                <input
                  type="text"
                  value={meetingCode}
                  onChange={(e) => setMeetingCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  PPM Gate Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className={`w-full px-3 py-2 rounded-xl border font-bold ${
                    status === 'PASSED'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-800 dark:text-emerald-300'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                  }`}
                >
                  <option value="SCHEDULED">SCHEDULED — Awaiting Convening</option>
                  <option value="IN_PROGRESS">IN PROGRESS — In-Session Review</option>
                  <option value="PASSED">PASSED — Bulk Production Approved</option>
                  <option value="CONDITIONAL_PASS">CONDITIONAL PASS — Approved with Actions</option>
                  <option value="ACTIONS_PENDING">ACTIONS PENDING — Pending Critical Action</option>
                  <option value="REJECTED">REJECTED — Re-PPM Required</option>
                </select>
                {status === 'PASSED' && (
                  <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>All linked PO(s) will be hidden from future PPM entries once saved.</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Meeting Date
                </label>
                <input
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Time &amp; Duration
                </label>
                <input
                  type="text"
                  value={meetingTime}
                  onChange={(e) => setMeetingTime(e.target.value)}
                  placeholder="e.g. 10:00 AM - 12:30 PM"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Meeting Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Pre-Production Quality Meeting for H&M Organic Crewneck T-Shirt"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-medium text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Venue / Location
                </label>
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Meeting Chairperson
                </label>
                <input
                  type="text"
                  value={chairperson}
                  onChange={(e) => setChairperson(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Trial Run & Executive Decisions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Executive Committee Decision / Sign-off Summary
                </label>
                <textarea
                  rows={3}
                  value={summaryDecision}
                  onChange={(e) => setSummaryDecision(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  General Factory Remarks &amp; Defect Prevention Notes
                </label>
                <textarea
                  rows={3}
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: ATTENDANCE ROSTER */}
      {entryTab === 'attendance' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                Multi-Department Meeting Attendance Roster
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PPM mandates presence and sign-off from all factory operational disciplines and Buyer Technical QA.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const newAtt: PpmAttendee = {
                  id: `att-${Date.now()}`,
                  name: 'New Attendee',
                  department: 'Quality Assurance (QA)',
                  designation: 'Floor Quality Auditor',
                  status: 'PRESENT',
                  signedOff: true,
                  remarks: '',
                };
                setAttendance((prev) => [...prev, newAtt]);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Attendee
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
                  <th className="text-left py-2.5 px-3">Official Name</th>
                  <th className="text-left py-2.5 px-3">Department</th>
                  <th className="text-left py-2.5 px-3">Designation / Role</th>
                  <th className="text-center py-2.5 px-3">Attendance Status</th>
                  <th className="text-center py-2.5 px-3">Sign-off Status</th>
                  <th className="text-left py-2.5 px-3">Remarks / Comments</th>
                  <th className="text-center py-2.5 px-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attendance.map((att) => (
                  <tr key={att.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={att.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAttendance((prev) =>
                            prev.map((a) => (a.id === att.id ? { ...a, name: val } : a))
                          );
                        }}
                        className="w-full font-semibold text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={att.department}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAttendance((prev) =>
                            prev.map((a) => (a.id === att.id ? { ...a, department: val } : a))
                          );
                        }}
                        className="w-full bg-transparent text-slate-700 dark:text-slate-300 border-none p-0 focus:outline-none font-medium cursor-pointer"
                      >
                        <option value="Merchandising">Merchandising</option>
                        <option value="Quality Assurance (QA)">Quality Assurance (QA)</option>
                        <option value="Production Floor">Production Floor</option>
                        <option value="Technical & Pattern">Technical &amp; Pattern</option>
                        <option value="Industrial Engineering (IE)">Industrial Engineering (IE)</option>
                        <option value="Cutting Section">Cutting Section</option>
                        <option value="Finishing & Packing">Finishing &amp; Packing</option>
                        <option value="Maintenance & Engineering">Maintenance &amp; Engineering</option>
                        <option value="Buyer QA / Technical">Buyer QA / Technical</option>
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={att.designation}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAttendance((prev) =>
                            prev.map((a) => (a.id === att.id ? { ...a, designation: val } : a))
                          );
                        }}
                        className="w-full text-slate-600 dark:text-slate-400 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleAttendeePresence(att.id)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-[10px] cursor-pointer transition-colors ${
                          att.status === 'PRESENT'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : att.status === 'ABSENT'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {att.status}
                      </button>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleAttendeeSignOff(att.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                          att.signedOff
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {att.signedOff ? '✓ SIGNED' : 'PENDING'}
                      </button>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={att.remarks || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAttendance((prev) =>
                            prev.map((a) => (a.id === att.id ? { ...a, remarks: val } : a))
                          );
                        }}
                        placeholder="Add remarks or notes..."
                        className="w-full text-slate-500 dark:text-slate-400 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blue-500 focus:outline-none text-[11px]"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setAttendance((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                        title="Remove attendee"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 3: PRE-PRODUCTION 11 CHECKLIST CATEGORIES */}
      {entryTab === 'checklist' && (
        <div className="space-y-4">
          {/* Category Tabs Pill Bar */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {PPM_CHECKLIST_CATEGORIES.map((cat, idx) => {
                const count = checklist.filter((c) => c.category === cat.key).length;
                const approvedCount = checklist.filter(
                  (c) => c.category === cat.key && (c.status === 'APPROVED' || c.status === 'VERIFIED')
                ).length;
                const isCurrent = activeChecklistCategory === cat.key;

                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setActiveChecklistCategory(cat.key)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>
                      {idx + 1}. {cat.shortLabel}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isCurrent
                          ? 'bg-white/20 text-white'
                          : approvedCount === count
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {approvedCount}/{count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Category Header */}
          {(() => {
            const currentCatMeta = PPM_CHECKLIST_CATEGORIES.find((c) => c.key === activeChecklistCategory);
            return (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-600" />
                      {currentCatMeta?.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {currentCatMeta?.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const newChk: PpmChecklistItem = {
                        id: `chk-${activeChecklistCategory}-${Date.now()}`,
                        category: activeChecklistCategory,
                        categoryTitle: currentCatMeta?.title || 'Checklist Item',
                        itemTitle: 'Custom Technical Verification Item',
                        description: 'Detailed inspection requirement and operational specification.',
                        status: 'VERIFIED',
                        verifiedBy: user?.name || 'QA Auditor',
                        observations: 'Verified during floor walkthrough.',
                        isMandatory: false,
                      };
                      setChecklist((prev) => [...prev, newChk]);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Item to this Category
                  </button>
                </div>

                {/* Items in Active Category */}
                <div className="space-y-4">
                  {activeCategoryItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs text-slate-900 dark:text-white">
                              {item.itemTitle}
                            </span>
                            {item.isMandatory && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                                MANDATORY
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {item.description}
                          </p>
                        </div>

                        {/* Status Toggle Pills */}
                        <div className="flex items-center gap-1 shrink-0 flex-wrap">
                          {(['APPROVED', 'VERIFIED', 'PENDING', 'IN_PROGRESS', 'REJECTED'] as PpmChecklistStatus[]).map(
                            (st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleChecklistStatusChange(item.id, st)}
                                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-colors ${
                                  item.status === st
                                    ? st === 'APPROVED'
                                      ? 'bg-emerald-600 text-white'
                                      : st === 'VERIFIED'
                                      ? 'bg-sky-600 text-white'
                                      : st === 'REJECTED'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-amber-600 text-white'
                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {st}
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      {/* Observations and Buyer Comments */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Factory Observations / Floor Setup
                          </label>
                          <input
                            type="text"
                            value={item.observations || ''}
                            onChange={(e) => handleChecklistObservationChange(item.id, e.target.value)}
                            placeholder="e.g. Verified with 11 SPI; mockups ready on workstation."
                            className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Buyer QA Remarks / Specific Conditions
                          </label>
                          <input
                            type="text"
                            value={item.buyerComments || ''}
                            onChange={(e) => handleChecklistBuyerCommentChange(item.id, e.target.value)}
                            placeholder="e.g. Approved under strict in-line tension checking."
                            className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-blue-700 dark:text-blue-300 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* SECTION 4: MINUTES & ACTION TRACKING */}
      {entryTab === 'actions' && (
        <div className="space-y-6">
          {/* Action Item Creator Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-600" />
              Add Discussion Point &amp; Action Item
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Discussion Point / Issue Raised
                </label>
                <input
                  type="text"
                  value={newActionPoint}
                  onChange={(e) => setNewActionPoint(e.target.value)}
                  placeholder="e.g. Seam puckering observed at back neck rib during trial run."
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Agreed Decision &amp; Preventive Action Required
                </label>
                <textarea
                  rows={2}
                  value={newActionDecision}
                  onChange={(e) => setNewActionDecision(e.target.value)}
                  placeholder="e.g. Mount differential feed folder and change needle gauge from 14 to 11 with ballpoint SES."
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Responsible Person
                </label>
                <input
                  type="text"
                  value={newActionPerson}
                  onChange={(e) => setNewActionPerson(e.target.value)}
                  placeholder="e.g. Md. Delwar Hossain (Floor PM)"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Responsible Department
                </label>
                <select
                  value={newActionDept}
                  onChange={(e) => setNewActionDept(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="Production Floor">Production Floor</option>
                  <option value="Quality Assurance (QA)">Quality Assurance (QA)</option>
                  <option value="Technical & Pattern">Technical &amp; Pattern</option>
                  <option value="Maintenance & Engineering">Maintenance &amp; Engineering</option>
                  <option value="Industrial Engineering (IE)">Industrial Engineering (IE)</option>
                  <option value="Merchandising">Merchandising</option>
                  <option value="Cutting Section">Cutting Section</option>
                  <option value="Finishing & Packing">Finishing &amp; Packing</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Deadline Date
                </label>
                <input
                  type="date"
                  value={newActionDeadline}
                  onChange={(e) => setNewActionDeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Action Priority Level
                </label>
                <select
                  value={newActionPriority}
                  onChange={(e) => setNewActionPriority(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="CRITICAL">CRITICAL — Must Resolve Before Bulk Cut</option>
                  <option value="HIGH">HIGH — Complete Within 24 Hours</option>
                  <option value="MEDIUM">MEDIUM — In-Line Continuous Verification</option>
                  <option value="LOW">LOW — Routine Optimization</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Supporting Evidence &amp; Technical Reference
                </label>
                <input
                  type="text"
                  value={newActionEvidence}
                  onChange={(e) => setNewActionEvidence(e.target.value)}
                  placeholder="e.g. PP Sample Comment Sheet Page 2, Lab Dip #8821, Mockup #04"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleAddActionItem}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                Commit Action Item to Tracker
              </button>
            </div>
          </div>

          {/* Action Items List */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
              <span>Current Meeting Action Items ({actionItems.length})</span>
              <span className="text-xs font-normal text-slate-500">
                Click status pill to toggle PENDING ➔ IN PROGRESS ➔ COMPLETED
              </span>
            </h3>

            <div className="space-y-3">
              {actionItems.map((act) => {
                const today = new Date().toISOString().split('T')[0];
                const isOverdue = act.status !== 'COMPLETED' && act.deadline < today;

                return (
                  <div
                    key={act.id}
                    className={`p-4 rounded-xl border transition-all ${
                      isOverdue
                        ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20'
                        : act.status === 'COMPLETED'
                        ? 'border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/20 dark:bg-emerald-950/10'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleToggleActionStatus(act.id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold cursor-pointer transition-colors ${
                              act.status === 'COMPLETED'
                                ? 'bg-emerald-600 text-white'
                                : isOverdue
                                ? 'bg-rose-600 text-white animate-pulse'
                                : act.status === 'IN_PROGRESS'
                                ? 'bg-sky-600 text-white'
                                : 'bg-amber-600 text-white'
                            }`}
                          >
                            {isOverdue && act.status !== 'COMPLETED' ? 'OVERDUE' : act.status}
                          </button>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              act.priority === 'CRITICAL'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                : act.priority === 'HIGH'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {act.priority}
                          </span>

                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            Deadline: <strong>{act.deadline}</strong>
                          </span>
                        </div>

                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {act.discussionPoint}
                        </div>

                        <div className="text-xs font-bold text-blue-700 dark:text-blue-300">
                          Decision: {act.decision}
                        </div>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-3">
                          <span>
                            Responsible: <strong>{act.responsiblePerson}</strong> ({act.department})
                          </span>
                          {act.supportingEvidence && (
                            <span>• Evidence: <em>{act.supportingEvidence}</em></span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveActionItem(act.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer self-start"
                        title="Delete action item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: PHOTOS & MOCKUPS */}
      {entryTab === 'photos' && (
        <div className="space-y-6">
          {/* Photo Uploader Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-violet-600" />
              Attach Meeting Photos &amp; Technical Workmanship Mockups
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload stamped golden sample photos, defect prevention mockups, machine attachments, and attendee sign-off sheets.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Photo Title / Heading
                </label>
                <input
                  type="text"
                  value={photoUploadTitle}
                  onChange={(e) => setPhotoUploadTitle(e.target.value)}
                  placeholder="e.g. Stamped Golden Reference Sample"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Photo Category / Classification
                </label>
                <select
                  value={photoUploadCategory}
                  onChange={(e) => setPhotoUploadCategory(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white cursor-pointer font-medium"
                >
                  <option value="GOLDEN_SAMPLE">Golden Reference Sample (Buyer Stamped)</option>
                  <option value="WORKMANSHIP_MOCKUP">Workmanship Seam Mockup</option>
                  <option value="DEFECT_PREVENTION">Defect Prevention Protocol Mockup</option>
                  <option value="MACHINE_ATTACHMENT">Machine Attachment &amp; Folder Guide</option>
                  <option value="PACKING_SPEC">Packaging &amp; Barcode Layout Spec</option>
                  <option value="ATTENDANCE_MEETING">Meeting Session &amp; Attendance Photo</option>
                  <option value="GENERAL">General Technical Attachment</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Caption / Description &amp; Technical Observations
                </label>
                <input
                  type="text"
                  value={photoUploadCaption}
                  onChange={(e) => setPhotoUploadCaption(e.target.value)}
                  placeholder="e.g. Approved neck rib seam with 11 SPI and contrast thread tension verified."
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Upload Image File or Enter Web URL
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      value={photoUploadUrl}
                      onChange={(e) => setPhotoUploadUrl(e.target.value)}
                      placeholder="Paste image URL (https://... or data:image/...)"
                      className="w-full pl-3 pr-24 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                    />
                    <label className="absolute right-1 top-1 bottom-1 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-[11px] rounded-lg flex items-center gap-1 cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      Browse
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddPhotoAttachment}
                    className="flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    Attach Photo
                  </button>
                </div>
              </div>
            </div>

            {/* Photo preview thumbnail if URL entered */}
            {photoUploadUrl && (
              <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
                <img
                  src={photoUploadUrl}
                  alt="Preview"
                  className="w-20 h-20 object-cover rounded-lg border border-slate-300 dark:border-slate-700"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-900 dark:text-white block">Preview Loaded</span>
                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                    Click "Attach Photo" above to confirm into this meeting file.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Photos Gallery Grid */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
              <span>Attached Meeting Photos ({photos.length})</span>
            </h3>

            {photos.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-xs">No photos attached yet. Upload golden sample or mockup photos above.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {photos.map((p) => (
                  <div
                    key={p.id}
                    className="group relative rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 overflow-hidden flex flex-col"
                  >
                    <div className="aspect-video w-full bg-slate-100 dark:bg-slate-900 relative overflow-hidden">
                      <img
                        src={p.url}
                        alt={p.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(p.id)}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-rose-600/90 text-white hover:bg-rose-700 transition-colors shadow-xs cursor-pointer"
                        title="Delete photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-3 space-y-1 flex-1 flex flex-col justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {p.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {p.caption}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700/60 text-[10px] text-slate-400">
                        <span className="font-mono bg-slate-200 dark:bg-slate-700 px-1.5 py-0.2 rounded font-semibold text-slate-700 dark:text-slate-300">
                          {p.category.replace(/_/g, ' ')}
                        </span>
                        <span>{p.uploadedBy}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
    </EntryPageStickyGuard>
  );
}
