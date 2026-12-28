'use client';

import { useState, useEffect, useCallback } from 'react';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';
import {
  exportGenericReportPdf,
  exportGenericReportExcel,
  loadLocalReportDatasets,
  fetchLiveReportDatasetsFromServer,
} from './advanced-reports-sync';

export { exportGenericReportPdf, exportGenericReportExcel };

export interface ExtendedReportDatasets {
  buyerOrders: any[];
  productionOrders: any[];
  inspections: any[];
  inventory: any[];
  receiveRecords: any[];
  issueRecords: any[];
  incomingQcLots: any[];
  subSuppliers: any[];
  capaRecords: any[];
  customerComplaints: any[];
  auditRecords: any[];
  riskAssessments: any[];
  machines: any[];
  breakdowns: any[];
  preventiveMaint: any[];
  testingRecords: any[];
  calibrationDevices: any[];
  ppmMeetings: any[];
}

export type ExtendedDatasetKey = keyof ExtendedReportDatasets;

const MODULE_KEY_MAP: Partial<Record<ExtendedDatasetKey, { api: string; lsKeys: string[] }>> = {
  inventory: {
    api: '/api/inventory',
    lsKeys: ['erp_inventory_v1', 'erp_inventory_items_v1', 'erp_module_inventory'],
  },
  receiveRecords: {
    api: '/api/modules/inventory_receive_records',
    lsKeys: ['erp_module_inventory_receive_records', 'erp_inventory_receive_records_v1'],
  },
  issueRecords: {
    api: '/api/modules/inventory_issue_records',
    lsKeys: ['erp_module_inventory_issue_records', 'erp_inventory_issue_records_v1'],
  },
  incomingQcLots: {
    api: '/api/modules/incoming_qc_lots',
    lsKeys: ['erp_module_incoming_qc_lots', 'erp_incoming_qc_lots_v1'],
  },
  subSuppliers: {
    api: '/api/modules/sub_suppliers',
    lsKeys: ['erp_module_sub_suppliers', 'erp_sub_suppliers_v1'],
  },
  capaRecords: {
    api: '/api/modules/capa_records',
    lsKeys: ['erp_module_capa_records', 'erp_capa_records_v1'],
  },
  customerComplaints: {
    api: '/api/modules/customer_complaints',
    lsKeys: ['erp_module_customer_complaints', 'erp_customer_complaints_v1'],
  },
  auditRecords: {
    api: '/api/modules/audit_records',
    lsKeys: ['erp_module_audit_records', 'erp_audit_records_v1'],
  },
  riskAssessments: {
    api: '/api/modules/risk_assessment',
    lsKeys: ['erp_module_risk_assessment', 'project_ultra_risk_assessments_v2'],
  },
  machines: {
    api: '/api/modules/machine_master',
    lsKeys: ['erp_module_machine_master', 'erp_machine_master_v1'],
  },
  breakdowns: {
    api: '/api/modules/breakdown_repairs',
    lsKeys: ['erp_module_breakdown_repairs', 'erp_breakdown_repairs_v1'],
  },
  preventiveMaint: {
    api: '/api/modules/preventive_maintenance',
    lsKeys: ['erp_module_preventive_maintenance', 'erp_preventive_maintenance_v1'],
  },
  testingRecords: {
    api: '/api/modules/testing_records',
    lsKeys: ['erp_module_testing_records', 'erp_testing_records_v1'],
  },
  calibrationDevices: {
    api: '/api/modules/calibration_devices',
    lsKeys: ['erp_module_calibration_devices', 'erp_calibration_devices_v1'],
  },
  ppmMeetings: {
    api: '/api/modules/ppm_meetings',
    lsKeys: ['erp_module_ppm_meetings', 'erp_ppm_meetings_v1'],
  },
};

function emptyDatasets(): ExtendedReportDatasets {
  return {
    buyerOrders: [],
    productionOrders: [],
    inspections: [],
    inventory: [],
    receiveRecords: [],
    issueRecords: [],
    incomingQcLots: [],
    subSuppliers: [],
    capaRecords: [],
    customerComplaints: [],
    auditRecords: [],
    riskAssessments: [],
    machines: [],
    breakdowns: [],
    preventiveMaint: [],
    testingRecords: [],
    calibrationDevices: [],
    ppmMeetings: [],
  };
}

function readLocalArr(lsKeys: string[]): any[] {
  if (typeof window === 'undefined' || localStorage.getItem('erp_zero_state') === 'true') return [];
  for (const k of lsKeys) {
    try {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
  }
  return [];
}

function loadLocalSubset(keys: ExtendedDatasetKey[]): ExtendedReportDatasets {
  const out = emptyDatasets();
  if (typeof window === 'undefined' || localStorage.getItem('erp_zero_state') === 'true') return out;

  const needCore =
    keys.includes('buyerOrders') || keys.includes('productionOrders') || keys.includes('inspections');
  if (needCore) {
    const core = loadLocalReportDatasets();
    out.buyerOrders = core.buyerOrders;
    out.productionOrders = core.productionOrders;
    out.inspections = core.inspections;
  }

  for (const key of keys) {
    const meta = MODULE_KEY_MAP[key];
    if (meta) {
      out[key] = readLocalArr(meta.lsKeys);
    }
  }
  return out;
}

export function useExtendedReportData(
  keys: ExtendedDatasetKey[],
  onEscapeBack?: () => void
) {
  const keysSignature = keys.join(',');
  const [data, setData] = useState<ExtendedReportDatasets>(() => loadLocalSubset(keys));
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');

  const refreshFromServer = useCallback(async () => {
    if (typeof window === 'undefined') return;
    setIsSyncing(true);
    try {
      const activeKeys = keysSignature.split(',').filter(Boolean) as ExtendedDatasetKey[];
      const next = loadLocalSubset(activeKeys);
      const headers = getClientAuthHeaders();

      const needCore =
        activeKeys.includes('buyerOrders') ||
        activeKeys.includes('productionOrders') ||
        activeKeys.includes('inspections');

      const tasks: Promise<void>[] = [];

      if (needCore) {
        tasks.push(
          fetchLiveReportDatasetsFromServer().then((core) => {
            next.buyerOrders = core.buyerOrders;
            next.productionOrders = core.productionOrders;
            next.inspections = core.inspections;
          })
        );
      }

      for (const key of activeKeys) {
        const meta = MODULE_KEY_MAP[key];
        if (!meta) continue;
        tasks.push(
          fetch(meta.api, { cache: 'no-store', headers })
            .then(async (res) => {
              if (!res.ok) return;
              const json = await res.json().catch(() => null);
              const list = Array.isArray(json?.data)
                ? json.data
                : Array.isArray(json?.items)
                ? json.items
                : Array.isArray(json?.records)
                ? json.records
                : Array.isArray(json)
                ? json
                : null;
              if (list) {
                next[key] = list;
                try {
                  localStorage.setItem(meta.lsKeys[0], JSON.stringify(list));
                } catch {}
              }
            })
            .catch(() => {})
        );
      }

      await Promise.allSettled(tasks);
      setData({ ...next });
      setLastSyncTime(
        new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } finally {
      setIsSyncing(false);
    }
  }, [keysSignature]);

  useEffect(() => {
    refreshFromServer();
  }, [refreshFromServer]);

  useEffect(() => {
    if (!onEscapeBack) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEscapeBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEscapeBack]);

  return { data, isSyncing, lastSyncTime, refreshFromServer };
}

export function formatMoneyUsd(val: number): string {
  const num = Number(val) || 0;
  if (Math.abs(num) >= 1_000_000) return `$${(num / 1_000_000).toFixed(2)}M`;
  if (Math.abs(num) >= 10_000) return `$${(num / 1_000).toFixed(1)}k`;
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}
