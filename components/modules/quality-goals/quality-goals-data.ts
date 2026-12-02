import { QualityGoal } from '@/lib/types/modules';

export const INITIAL_QUALITY_GOALS: QualityGoal[] = [];

export const GOAL_PILLAR_CONFIG: Record<
  string,
  { label: string; badgeClass: string; tone: 'blue' | 'emerald' | 'amber' | 'indigo' | 'purple' | 'rose' }
> = {
  CUSTOMER_SATISFACTION: {
    label: 'Customer Satisfaction',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    tone: 'blue',
  },
  DEFECT_REDUCTION: {
    label: 'Defect Reduction',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    tone: 'emerald',
  },
  PROCESS_EFFICIENCY: {
    label: 'Process Efficiency',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    tone: 'purple',
  },
  COMPLIANCE_STANDARDS: {
    label: 'Compliance & Safety',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    tone: 'rose',
  },
  LAB_TESTING: {
    label: 'Lab & Testing Speed',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    tone: 'blue',
  },
  SUSTAINABILITY: {
    label: 'ESG & Sustainability',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    tone: 'indigo',
  },
};
