'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  FileDown,
  FileSpreadsheet,
  Search,
  Package,
  DollarSign,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import { useModulePermission } from '@/hooks/use-module-permission';
import {
  useExtendedReportData,
  exportGenericReportPdf,
  exportGenericReportExcel,
  formatMoneyUsd,
} from './extended-reports-sync';

interface InventoryValuationMovementReportPageProps {
  onBack: () => void;
}

export function InventoryValuationMovementReportPage({ onBack }: InventoryValuationMovementReportPageProps) {
  const { canExport } = useModulePermission('report_analysis');
  const { data, isSyncing, lastSyncTime, refreshFromServer } = useExtendedReportData(
    ['inventory', 'receiveRecords', 'issueRecords'],
    onBack
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(500);

  const { rows, categories, kpis } = useMemo(() => {
    const grnBySku = new Map<string, number>();
    const sivBySku = new Map<string, number>();

    for (const r of data.receiveRecords) {
      const k = String(r.sku || r.itemId || '').toLowerCase();
      grnBySku.set(k, (grnBySku.get(k) || 0) + Number(r.receivedQty || r.quantity || 0));
    }
    for (const i of data.issueRecords) {
      const k = String(i.sku || i.itemId || '').toLowerCase();
      sivBySku.set(k, (sivBySku.get(k) || 0) + Number(i.issuedQty || i.quantity || 0));
    }

    const list = data.inventory.map((item) => {
      const qty = Number(item.quantityMeters ?? item.currentStock ?? item.quantity ?? 0);
      const min = Number(item.minStockLevel ?? item.reorderLevel ?? 0);
      const rollCount = Number(item.rollCount ?? 999);
      const unitCost = Number(item.unitCost ?? item.rate ?? 0);
      const valuation = Number((qty * unitCost).toFixed(2));
      const key = String(item.sku || item.id || '').toLowerCase();
      const status = String(item.status || (qty <= 0 ? 'OUT_OF_STOCK' : 'IN_STOCK')).toUpperCase();
      const isLowStock =
        status.includes('LOW') ||
        status.includes('OUT') ||
        qty <= 0 ||
        (min > 0 ? qty <= min : qty <= lowStockThreshold) ||
        (rollCount > 0 && rollCount <= 1);
      return {
        id: item.id,
        sku: item.sku || item.id,
        name: item.fabricType || item.itemName || item.name || 'Material',
        category: item.category || 'Fabric',
        color: item.color || '—',
        location: item.warehouseLocation || item.location || '—',
        qty,
        unit: item.unit || 'meters',
        unitCost,
        valuation,
        status,
        isLowStock,
        grnQty: grnBySku.get(key) || 0,
        sivQty: sivBySku.get(key) || 0,
      };
    });

    const cats = Array.from(new Set(list.map((r) => r.category))).sort();
    const totalValuation = list.reduce((s, r) => s + r.valuation, 0);
    const lowStockCount = list.filter((r) => r.isLowStock).length;
    const totalGrnCount = data.receiveRecords.length;
    const totalSivCount = data.issueRecords.length;

    return {
      rows: list.sort((a, b) => b.valuation - a.valuation),
      categories: cats,
      kpis: { totalSkus: list.length, totalValuation, lowStockCount, totalGrnCount, totalSivCount },
    };
  }, [data, lowStockThreshold]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (statusFilter === 'LOW' && !r.isLowStock) return false;
      if (statusFilter === 'IN_STOCK' && !r.status.includes('IN_STOCK')) return false;
      if (q && !`${r.sku} ${r.name} ${r.category} ${r.color} ${r.location}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, categoryFilter, statusFilter, searchQuery]);

  const handleExportPdf = () => {
    exportGenericReportPdf({
      title: 'INVENTORY VALUATION & STOCK MOVEMENT (GRN / SIV) REPORT',
      docCode: 'RPT-INV-14',
      department: 'Warehouse & Store Control',
      scopeLabel: categoryFilter === 'ALL' ? 'All Warehouse Categories' : categoryFilter,
      kpis: [
        { label: 'Total Stock Value', value: formatMoneyUsd(kpis.totalValuation), color: '#059669' },
        { label: 'Active SKUs', value: String(kpis.totalSkus), color: '#2563eb' },
        { label: 'Low / Out of Stock', value: String(kpis.lowStockCount), color: '#dc2626' },
        { label: 'Total GRN Receipts', value: String(kpis.totalGrnCount), color: '#4f46e5' },
        { label: 'Total SIV Issues', value: String(kpis.totalSivCount), color: '#d97706' },
      ],
      columns: [
        { label: 'SKU' },
        { label: 'Material & Color' },
        { label: 'Category' },
        { label: 'Location' },
        { label: 'On-Hand', align: 'right' },
        { label: 'GRN In', align: 'right' },
        { label: 'SIV Out', align: 'right' },
        { label: 'Unit Cost', align: 'right' },
        { label: 'Valuation', align: 'right' },
      ],
      rows: filtered.map((r) => [
        r.sku,
        `${r.name} (${r.color})`,
        r.category,
        r.location,
        `${r.qty.toLocaleString()} ${r.unit}`,
        r.grnQty.toLocaleString(),
        r.sivQty.toLocaleString(),
        `$${r.unitCost.toFixed(2)}`,
        `$${r.valuation.toLocaleString()}`,
      ]),
    });
  };

  const handleExportExcel = () => {
    exportGenericReportExcel({
      fileName: 'Inventory_Valuation_GRN_SIV_Report',
      sheetTitle: 'Inventory Valuation & Stock Movement',
      scopeLabel: categoryFilter === 'ALL' ? 'All Categories' : categoryFilter,
      columns: ['SKU', 'Material', 'Category', 'Color', 'Location', 'On-Hand Qty', 'Unit', 'GRN Received', 'SIV Issued', 'Unit Cost ($)', 'Valuation ($)', 'Status'],
      rows: filtered.map((r) => [
        r.sku,
        r.name,
        r.category,
        r.color,
        r.location,
        r.qty,
        r.unit,
        r.grnQty,
        r.sivQty,
        r.unitCost,
        r.valuation,
        r.status,
      ]),
    });
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200 pb-10">
      <div className="sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              Inventory Valuation &amp; Stock Movement (GRN / SIV)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Live warehouse valuation, low-stock exposure &amp; GRN receive vs. SIV issue flow {lastSyncTime ? `• Synced ${lastSyncTime}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={refreshFromServer}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {canExport && (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-600">
            <span>Total Valuation</span>
            <DollarSign className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">
            {formatMoneyUsd(kpis.totalValuation)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Live on-hand inventory value</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-blue-600">
            <span>Total SKUs</span>
            <Package className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.totalSkus}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{categories.length} material categories</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-rose-600">
            <span>Low / Out Stock</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.lowStockCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Reorder attention required</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold text-indigo-600">
            <span>GRN Receipts</span>
            <ArrowDownLeft className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.totalGrnCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Goods received notes logged</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-bold text-amber-600">
            <span>SIV Issues</span>
            <ArrowUpRight className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{kpis.totalSivCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Store issue vouchers logged</div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search SKU, fabric, color, or bin location..."
            className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold"
        >
          <option value="ALL">All Stock Statuses</option>
          <option value="IN_STOCK">In Stock Only</option>
          <option value="LOW">Low / Out of Stock</option>
        </select>

        <div className="flex items-center gap-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 h-9">
          <span className="text-slate-500 font-semibold whitespace-nowrap">Low Stock &le;</span>
          <input
            type="number"
            min="0"
            step="50"
            value={lowStockThreshold}
            onChange={(e) => setLowStockThreshold(Math.max(0, Number(e.target.value) || 0))}
            className="w-16 bg-transparent font-mono font-bold text-slate-900 dark:text-white outline-none text-right"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">SKU &amp; Material</th>
                <th className="px-3 py-3 font-bold">Category</th>
                <th className="px-3 py-3 font-bold">Location</th>
                <th className="px-3 py-3 font-bold text-right">On-Hand</th>
                <th className="px-3 py-3 font-bold text-right">GRN In</th>
                <th className="px-3 py-3 font-bold text-right">SIV Out</th>
                <th className="px-3 py-3 font-bold text-right">Unit Cost</th>
                <th className="px-4 py-3 font-bold text-right">Valuation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    No inventory records match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-blue-700 dark:text-blue-400">{r.sku}</div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        {r.name} &bull; {r.color}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-500">{r.category}</td>
                    <td className="px-3 py-3 font-mono text-slate-500">{r.location}</td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      <div>
                        {r.qty.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">{r.unit}</span>
                      </div>
                      {r.isLowStock && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-rose-50 text-rose-700 border border-rose-200">
                          Low Stock
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-emerald-600">{r.grnQty.toLocaleString()}</td>
                    <td className="px-3 py-3 text-right font-mono text-amber-600">{r.sivQty.toLocaleString()}</td>
                    <td className="px-3 py-3 text-right font-mono text-slate-500">${r.unitCost.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono font-black text-emerald-700 dark:text-emerald-400">
                      ${r.valuation.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
