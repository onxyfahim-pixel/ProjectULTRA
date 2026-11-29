export interface DailyProductionReportRecord {
  id: string;
  date: string; // YYYY-MM-DD
  unit: string;
  section: string;
  line: string;
  buyer: string;
  style: string;
  styleNumber?: string;
  totalManpower: number;
  workingHour: number;
  target: number;
  production: number;
  shortExcess: number;
  achievePercent: number;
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
  // Quality & Floor context
  qualityStatus?: 'PASSED' | 'PENDING' | 'REJECTED' | 'IN_PROGRESS';
  qualityInspector?: string;
  supervisorName?: string;
  totalDefects?: number;
  dhuRate?: number;
  sourceOrderId?: string;
  sourceOrderNumber?: string;
  lastSyncedAt?: string;
}

export type SortField =
  | 'date'
  | 'sourceOrderNumber'
  | 'unit'
  | 'section'
  | 'line'
  | 'buyer'
  | 'style'
  | 'totalManpower'
  | 'workingHour'
  | 'target'
  | 'production'
  | 'shortExcess'
  | 'achievePercent'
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

export type SortDirection = 'asc' | 'desc';

export interface DailyProductionFilterState {
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  unit: string;
  section: string;
  line: string;
  buyer: string;
  statusFilter: 'all' | 'excess' | 'short' | 'achieved100';
}
