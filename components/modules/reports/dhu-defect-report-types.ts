export type DhuSeverityStatus = 'EXCELLENT' | 'NORMAL' | 'WARNING' | 'CRITICAL';

export interface DhuDefectReportRecord {
  id: string;
  date: string; // YYYY-MM-DD
  poNumber: string;
  unit: string;
  floor: string;
  section: string;
  line: string;
  buyer: string;
  style: string;
  styleNumber?: string;
  shift: string;
  checkedQty: number;
  passedQty: number;
  totalDefects: number;
  repairedQty: number;
  unrecoveredDefects: number;
  rejectQty: number;
  dhuRate: number;
  rftRate: number;
  dhuStatus: DhuSeverityStatus;
  topDefectReason: string;
  hour1: number;
  hour2: number;
  hour3: number;
  hour4: number;
  hour5: number;
  hour6: number;
  hour7: number;
  hour8: number;
  hour9: number;
  hour10: number;
  hour11: number;
  hour12: number;
  hour13: number;
  hour14: number;
  hour15: number;
  workingHour: number;
  qualityStatus: 'PASSED' | 'PENDING' | 'REJECTED' | 'IN_PROGRESS';
  reviewStatus: 'REVIEWED' | 'PENDING';
  qualityInspector: string;
  supervisorName: string;
  remarks?: string;
  sourceOrderId?: string;
  lastSyncedAt?: string;
  defectBreakdownMap?: Record<string, number>;
}

export type DhuSortField =
  | 'date'
  | 'poNumber'
  | 'unit'
  | 'section'
  | 'line'
  | 'buyer'
  | 'style'
  | 'checkedQty'
  | 'passedQty'
  | 'totalDefects'
  | 'dhuRate'
  | 'rftRate'
  | 'repairedQty'
  | 'unrecoveredDefects'
  | 'rejectQty'
  | 'hour1'
  | 'hour2'
  | 'hour3'
  | 'hour4'
  | 'hour5'
  | 'hour6'
  | 'hour7'
  | 'hour8'
  | 'hour9'
  | 'hour10'
  | 'hour11'
  | 'hour12'
  | 'hour13'
  | 'hour14'
  | 'hour15';

export type DhuSortDirection = 'asc' | 'desc';

export interface DhuDefectFilterState {
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  unit: string;
  section: string;
  line: string;
  buyer: string;
  statusFilter: 'all' | 'has_defects' | 'critical' | 'warning' | 'normal' | 'excellent';
}
