export type RejectSeverityStatus = 'ZERO_REJECT' | 'NORMAL' | 'WARNING' | 'CRITICAL';

export interface RejectStatusReportRecord {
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
  rejectQty: number;
  totalDefects: number;
  repairedQty: number;
  unrecoveredDefects: number;
  rejectPercent: number;
  dhuRate: number;
  rftRate: number;
  rejectStatus: RejectSeverityStatus;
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

export type RejectSortField =
  | 'date'
  | 'poNumber'
  | 'unit'
  | 'section'
  | 'line'
  | 'buyer'
  | 'style'
  | 'checkedQty'
  | 'passedQty'
  | 'rejectQty'
  | 'rejectPercent'
  | 'totalDefects'
  | 'dhuRate'
  | 'repairedQty'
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

export type RejectSortDirection = 'asc' | 'desc';

export interface RejectStatusFilterState {
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  unit: string;
  section: string;
  line: string;
  buyer: string;
  statusFilter: 'all' | 'has_rejects' | 'critical' | 'warning' | 'normal' | 'zero_reject';
}
