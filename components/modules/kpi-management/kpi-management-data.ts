import { KpiMetric } from '@/lib/types/modules';

export const INITIAL_KPIS: KpiMetric[] = [];

export const KPI_CATEGORY_CONFIG: Record<
  string,
  { label: string; badgeClass: string; tone: 'blue' | 'emerald' | 'amber' | 'indigo' | 'purple' | 'rose' }
> = {
  QUALITY: {
    label: 'Quality Assurance',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    tone: 'blue',
  },
  PRODUCTIVITY: {
    label: 'Plant Productivity',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    tone: 'emerald',
  },
  DELIVERY: {
    label: 'Supply Chain & Delivery',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    tone: 'purple',
  },
  COST: {
    label: 'Cost & Efficiency',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    tone: 'amber',
  },
  SAFETY: {
    label: 'Product Safety & Metal',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    tone: 'rose',
  },
  COMPLIANCE: {
    label: 'Social & ESG Compliance',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    tone: 'indigo',
  },
};
