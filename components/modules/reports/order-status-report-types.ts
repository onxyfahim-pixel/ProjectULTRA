export type OrderStageType =
  | 'PLANNED'
  | 'CUTTING'
  | 'SEWING'
  | 'PACKING'
  | 'READY_AUDIT'
  | 'SHIPPED';

export type OrderDeliveryHealth = 'SHIPPED' | 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE';

export interface OrderStatusReportRecord {
  id: string;
  poNumber: string;
  buyer: string;
  brand: string;
  styleNumber: string;
  styleDescription: string;
  season: string;
  factoryUnit: string;
  merchandiser: string;
  qualityStandard: string;
  orderQty: number;
  fobPrice: number;
  currency: string;
  orderValue: number;
  cuttingStartDate: string;
  shipDate: string;
  daysToShip: number | null;
  deliveryHealth: OrderDeliveryHealth;
  stageStatus: OrderStageType;
  progressPercent: number;
  cuttingPlanned: number;
  cuttingActual: number;
  sewingInput: number;
  sewingComplete: number;
  washApplicable: boolean;
  washSent: number;
  washReceived: number;
  finishingQty: number;
  packedQty: number;
  inspectedQty: number;
  shippedQty: number;
  balanceToShip: number;
  bomTotalItems: number;
  bomReceivedItems: number;
  bomProgressPercent: number;
  shippingTerms: string;
  customsStatus: string;
  lastUpdatedAt: string;
}

export type OrderSortField =
  | 'poNumber'
  | 'buyer'
  | 'styleNumber'
  | 'season'
  | 'factoryUnit'
  | 'orderQty'
  | 'fobPrice'
  | 'orderValue'
  | 'cuttingStartDate'
  | 'shipDate'
  | 'daysToShip'
  | 'progressPercent'
  | 'cuttingActual'
  | 'sewingComplete'
  | 'washReceived'
  | 'finishingQty'
  | 'packedQty'
  | 'inspectedQty'
  | 'shippedQty'
  | 'balanceToShip'
  | 'bomProgressPercent';

export type OrderSortDirection = 'asc' | 'desc';

export interface OrderStatusFilterState {
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  unit: string;
  buyer: string;
  season: string;
  stage: string;
  deliveryFilter: 'all' | 'active' | 'shipped' | 'overdue' | 'due_soon' | 'completed100';
}
