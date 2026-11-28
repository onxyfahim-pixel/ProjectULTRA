'use client';

import React, { useState, useEffect } from 'react';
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

interface PpmMeetingEntryPageProps {
  initialMeeting?: PpmMeetingItem | null;
  orders?: BuyerOrder[];
  onSave: (meeting: PpmMeetingItem) => void;
  onCancel: () => void;
  showToast: (msg: string) => void;
}

export function PpmMeetingEntryPage({
  initialMeeting,
  orders = [],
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

  // Form State: Linked Order Context
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialMeeting?.orderId || '');
  const [poNumber, setPoNumber] = useState(initialMeeting?.poNumber || 'PO-9842');
  const [buyerName, setBuyerName] = useState(initialMeeting?.buyerName || 'H&M Hennes & Mauritz');
  const [brand, setBrand] = useState(initialMeeting?.brand || 'H&M Basic Essentials');
  const [styleNumber, setStyleNumber] = useState(initialMeeting?.styleNumber || 'HM-TS-2026');
  const [productName, setProductName] = useState(
    initialMeeting?.productName || 'Organic Combed Cotton Crewneck T-Shirt (180 GSM)'
  );
  const [orderQuantity, setOrderQuantity] = useState<number>(initialMeeting?.orderQuantity || 25000);
  const [fobPrice, setFobPrice] = useState<number>(initialMeeting?.fobPrice || 4.85);
  const [currency, setCurrency] = useState(initialMeeting?.currency || 'USD');
  const [plannedProductionStartDate, setPlannedProductionStartDate] = useState(
    initialMeeting?.plannedProductionStartDate || new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]
  );
  const [shipDate, setShipDate] = useState(initialMeeting?.shipDate || '');
  const [qualityStandard, setQualityStandard] = useState(
    initialMeeting?.qualityStandard || 'AQL 2.5 Major / 4.0 Minor (Zero Critical)'
  );
  const [productImage, setProductImage] = useState(
    initialMeeting?.productImage || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop&q=60'
  );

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

  // Handle Order Selection from Buyer Orders Module
  const handleSelectOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    const ord = availableOrders.find((o) => o.id === orderId || o.orderNumber === orderId);
    if (ord) {
      setPoNumber(ord.orderNumber);
      setBuyerName(ord.buyerName);
      setBrand(ord.brand || '');
      setStyleNumber(ord.styleNumber);
      setProductName(ord.styleDescription || `${ord.styleNumber} Garment`);
      setOrderQuantity(ord.orderQuantity || 0);
      setFobPrice(ord.fobPrice || 0);
      setCurrency(ord.currency || 'USD');
      if (ord.cuttingStartDate) {
        setPlannedProductionStartDate(ord.cuttingStartDate);
      }
      if (ord.shipDate) {
        setShipDate(ord.shipDate);
      }
      if (ord.qualityStandard) {
        setQualityStandard(ord.qualityStandard);
      }
      if (ord.productImage) {
        setProductImage(ord.productImage);
      }
      if (!title || title.includes('Pre-Production')) {
        setTitle(`Pre-Production Quality Meeting — ${ord.buyerName} (${ord.styleNumber})`);
      }
      showToast(`Linked order ${ord.orderNumber} (${ord.styleNumber}) loaded!`);
    }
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

  // Save PPM Meeting with duplicate prevention guard
  const handleSave = () => {
    if (saveLockRef.current || isSaving) return;

    if (!poNumber.trim() || !styleNumber.trim()) {
      showToast('Please specify Style Number and PO Number.');
      setEntryTab('order');
      return;
    }

    saveLockRef.current = true;
    setIsSaving(true);

    const meetingPayload: PpmMeetingItem = {
      id: meetingId,
      meetingCode,
      title: title.trim() || `Pre-Production Meeting — ${buyerName} (${styleNumber})`,
      meetingDate,
      meetingTime,
      durationMinutes,
      venue,
      chairperson,
      scribeName,
      status,
      riskLevel,
      orderId: selectedOrderId || undefined,
      poNumber: poNumber.trim(),
      buyerName: buyerName.trim(),
      brand: brand.trim(),
      styleNumber: styleNumber.trim(),
      productName: productName.trim(),
      orderQuantity: Number(orderQuantity) || 0,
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
        moduleName: 'PPM Meeting Management',
        oldRecord: initialMeeting || undefined,
        newRecord: meetingPayload,
        user: {
          id: user?.id,
          name: user?.name,
          role: user?.role,
          avatarUrl: user?.avatarUrl,
        },
        details: `Updated PPM meeting ${meetingPayload.meetingCode} for style ${meetingPayload.styleNumber} (${meetingPayload.status})`,
      });
    } else {
      trackEntityCreate({
        entity: 'PpmMeeting',
        entityId: meetingPayload.id,
        entityCode: meetingPayload.meetingCode,
        moduleName: 'PPM Meeting Management',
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
        title: `PPM Meeting Scheduled — ${meetingPayload.styleNumber}`,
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
                ISO 9001:2015 Clause 8.5
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Checklist: <strong className="text-blue-600 dark:text-blue-400">{checklistPercent}%</strong>
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mt-1">
              {isEditing ? `Edit PPM Meeting — Style #${styleNumber}` : 'Log New Pre-Production Quality Meeting (PPM)'}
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
          {/* Linked Order Module Selector */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-900/50 p-5 shadow-xs space-y-4 bg-gradient-to-br from-white to-blue-50/20 dark:from-slate-900 dark:to-blue-950/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 flex items-center justify-center font-bold">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Link to Buyer &amp; Order Module
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select an active style or PO to automatically link Buyer, Style, Product, Qty, and Planned Bulk Start Date.
                  </p>
                </div>
              </div>

              {availableOrders.length > 0 && (
                <span className="text-[11px] font-mono text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950 px-2.5 py-1 rounded-lg">
                  {availableOrders.length} Orders Available in Database
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Select Order / Style / PO from Order Module
                </label>
                <select
                  value={selectedOrderId}
                  onChange={(e) => handleSelectOrder(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:outline-none font-medium cursor-pointer"
                >
                  <option value="">-- Choose Order to Auto-Fill &amp; Link --</option>
                  {availableOrders.map((ord) => (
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
                <span className="text-[10px] text-slate-400 uppercase font-bold block">PO Number</span>
                <input
                  type="text"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  className="w-full font-mono font-bold text-slate-800 dark:text-slate-200 bg-transparent border-none p-0 focus:outline-none"
                />
              </div>

              <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Order Qty (pcs)</span>
                <input
                  type="number"
                  value={orderQuantity}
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
              PPM Meeting Session Details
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
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white"
                >
                  <option value="SCHEDULED">SCHEDULED — Awaiting Convening</option>
                  <option value="IN_PROGRESS">IN PROGRESS — In-Session Review</option>
                  <option value="PASSED">PASSED — Bulk Production Approved</option>
                  <option value="CONDITIONAL_PASS">CONDITIONAL PASS — Approved with Actions</option>
                  <option value="ACTIONS_PENDING">ACTIONS PENDING — Pending Critical Action</option>
                  <option value="REJECTED">REJECTED — Re-PPM Required</option>
                </select>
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
  );
}
