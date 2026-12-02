import { MeetingMinutesItem } from '@/lib/types/modules';

export const INITIAL_MEETING_MINUTES: MeetingMinutesItem[] = [];

export const MEETING_TYPE_LABELS: Record<string, { label: string; badgeClass: string }> = {
  PRE_PRODUCTION: {
    label: 'Pre-Production (PP)',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  BUYER_QUALITY_REVIEW: {
    label: 'Buyer Quality Review',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  WEEKLY_QMS: {
    label: 'Weekly QA / DHU Review',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  NEEDLE_SAFETY: {
    label: 'Needle & Metal Detection',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  CUSTOMER_CLAIM_CAPA: {
    label: 'Claim & CAPA Review',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  MANAGEMENT_REVIEW: {
    label: 'ISO Management Review',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  INTERNAL_AUDIT: {
    label: 'Internal Audit Review',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
};
