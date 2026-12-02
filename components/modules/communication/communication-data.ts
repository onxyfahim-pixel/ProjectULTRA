import {
  CommunicationNotice,
  NoticeCategory,
  NoticeUrgency,
  NoticeStatus,
} from '@/lib/types/modules';

export const NOTICE_CATEGORY_CONFIG: Record<
  NoticeCategory,
  { label: string; bg: string; text: string; border: string; desc: string }
> = {
  QUALITY_FLASH: {
    label: 'Quality Flash Alert',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    desc: 'Immediate floor defect containment or process stop',
  },
  BUYER_ADVISORY: {
    label: 'Buyer Advisory',
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    border: 'border-indigo-200',
    desc: 'Official technical pack, tolerance, or wash standard update',
  },
  OPERATIONAL_CIRCULAR: {
    label: 'Operational Circular',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    desc: 'Internal factory procedures, shift handovers & calibration cycles',
  },
  COMPLIANCE_SAFETY: {
    label: 'Compliance & Safety',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    desc: 'WRAP, ISO 9001, needle policy & chemical regulatory mandates',
  },
  COMMENDATION: {
    label: 'Commendation & Award',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    desc: 'Floor quality milestones, DHU incentives & audit excellence',
  },
};

export const NOTICE_URGENCY_CONFIG: Record<
  NoticeUrgency,
  { label: string; badgeVariant: 'rose' | 'amber' | 'emerald' | 'blue' }
> = {
  HIGH_PRIORITY: { label: 'High Priority (Urgent)', badgeVariant: 'rose' },
  STANDARD: { label: 'Standard Notice', badgeVariant: 'blue' },
  INFO: { label: 'Informational', badgeVariant: 'emerald' },
};

export const FACTORY_DEPARTMENTS = [
  'All Factory Divisions',
  'Cutting Department',
  'Sewing Lines (All 12 Lines)',
  'Finishing & Packing',
  'In-House QA / QC Lab',
  'Denim Washing & Wet Processing',
  'Embroidery & Print Units',
  'Merchandising & Sourcing',
  'Maintenance & Engineering',
];

export const INITIAL_NOTICES: CommunicationNotice[] = [];
