import { FactoryEventItem } from '@/lib/types/modules';

export const INITIAL_FACTORY_EVENTS: FactoryEventItem[] = [];

export const EVENT_TYPE_CONFIG: Record<
  string,
  { label: string; badgeClass: string; tone: 'blue' | 'emerald' | 'amber' | 'indigo' | 'purple' | 'rose' }
> = {
  BUYER_VISIT: {
    label: 'Buyer QA Delegation Visit',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    tone: 'blue',
  },
  PRE_PRODUCTION_MEETING: {
    label: 'PP Meeting & Pilot Run',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    tone: 'purple',
  },
  QUALITY_MONTH: {
    label: 'Quality Month & Campaign',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    tone: 'emerald',
  },
  AUDIT_INSPECTION: {
    label: 'Audit & Certification',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    tone: 'rose',
  },
  MAINTENANCE_SHUTDOWN: {
    label: 'Maintenance & Calibration',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    tone: 'amber',
  },
  TRAINING_SEMINAR: {
    label: 'Technical QMS Workshop',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    tone: 'blue',
  },
  MANAGEMENT_REVIEW: {
    label: 'ISO Management Review',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    tone: 'indigo',
  },
};
