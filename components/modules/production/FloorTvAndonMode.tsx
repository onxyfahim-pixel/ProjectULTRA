'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Tv,
  X,
  Maximize2,
  Minimize2,
  RefreshCw,
  Factory,
  AlertTriangle,
  CheckCircle2,
  Activity,
  Gauge,
  Flame,
  Clock,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ProductionOrder } from '@/lib/types/erp';
import { calculateRecordCheckedQty } from '@/lib/db/production-records-store';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';

interface FloorTvAndonModeProps {
  orders: ProductionOrder[];
  onOrdersSynced?: (freshOrders: ProductionOrder[]) => void;
  onClose: () => void;
}

interface AggregatedLineCard {
  key: string;
  lineName: string;
  unit: string;
  section: string;
  buyer: string;
  style: string;
  supervisor: string;
  outputQty: number;
  targetQty: number;
  checkedQty: number;
  defectQty: number;
  rejectQty: number;
  dhu: number;
  efficiency: number;
  rft: number;
  achievementPct: number;
  andonStatus: 'GREEN' | 'AMBER' | 'RED';
  topDefectName: string;
  topDefectQty: number;
  recordsCount: number;
  latestDate: string;
}

const REFRESH_INTERVAL_SEC = 30;
const PAGE_SIZE = 8;

export function FloorTvAndonMode({
  orders: initialOrders,
  onOrdersSynced,
  onClose,
}: FloorTvAndonModeProps) {
  const [liveOrders, setLiveOrders] = useState<ProductionOrder[]>(initialOrders);
  const [now, setNow] = useState<Date>(() => new Date());
  const [secondsToRefresh, setSecondsToRefresh] = useState(REFRESH_INTERVAL_SEC);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [pageIdx, setPageIdx] = useState<number>(0);
  const [factoryBrand, setFactoryBrand] = useState<string>('GARMENTS QMS FLOOR ANDON');

  useEffect(() => {
    setLiveOrders(initialOrders);
  }, [initialOrders]);

  // Read live factory name from General Settings
  useEffect(() => {
    try {
      const raw = localStorage.getItem('garments_erp_general_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        const name = (parsed?.companyLegalName || parsed?.tradeName || parsed?.erpName || '').trim();
        if (name) setFactoryBrand(name);
      }
    } catch {}
  }, []);

  // Fetch latest production records directly from server/MySQL
  const syncFromServer = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/production-records', {
        cache: 'no-store',
        headers: getClientAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        const list = Array.isArray(data?.orders)
          ? data.orders
          : Array.isArray(data?.records)
          ? data.records
          : null;
        if (list) {
          const clean = list.filter((o: any) => o && o.id && !String(o.id).startsWith('po-rec-'));
          setLiveOrders(clean);
          onOrdersSynced?.(clean);
        }
      }
    } catch {
      // Retain current live snapshot on transient LAN drop
    } finally {
      setIsSyncing(false);
      setSecondsToRefresh(REFRESH_INTERVAL_SEC);
    }
  }, [onOrdersSynced]);

  // Live 1s clock + 30s auto-refresh countdown
  useEffect(() => {
    const tick = setInterval(() => {
      setNow(new Date());
      setSecondsToRefresh((prev) => {
        if (prev <= 1) {
          syncFromServer();
          return REFRESH_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [syncFromServer]);

  // ESC exits TV mode (or exits browser fullscreen)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, [onClose]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {}
  };

  // Distinct units & sections for pinning a TV to one building/floor
  const units = useMemo(() => {
    return Array.from(new Set(liveOrders.map((o) => o.unit).filter(Boolean) as string[])).sort();
  }, [liveOrders]);

  const sections = useMemo(() => {
    return Array.from(new Set(liveOrders.map((o) => o.section).filter(Boolean) as string[])).sort();
  }, [liveOrders]);

  const filteredOrders = useMemo(() => {
    return liveOrders.filter((o) => {
      if (unitFilter !== 'ALL' && o.unit !== unitFilter) return false;
      if (sectionFilter !== 'ALL' && o.section !== sectionFilter) return false;
      return true;
    });
  }, [liveOrders, unitFilter, sectionFilter]);

  // Aggregate line-by-line Andon cards
  const { lineCards, totals, topFloorDefects } = useMemo(() => {
    const lineMap = new Map<
      string,
      {
        lineName: string;
        unit: string;
        section: string;
        buyer: string;
        style: string;
        supervisor: string;
        outputQty: number;
        targetQty: number;
        checkedQty: number;
        defectQty: number;
        rejectQty: number;
        effSum: number;
        effCount: number;
        recordsCount: number;
        latestDate: string;
        defects: Map<string, number>;
      }
    >();

    const globalDefects = new Map<string, number>();

    filteredOrders.forEach((rec) => {
      const lineName = rec.sewingLine || rec.section || 'Unassigned Line';
      const unit = rec.unit || 'Main Plant';
      const section = rec.section || 'Sewing';
      const key = `${unit}__${lineName}`;

      const checked = calculateRecordCheckedQty(rec) || Number(rec.completedQuantity) || 0;
      const output = Number(rec.completedQuantity) || checked;
      const target = Number(rec.shiftTarget) || Number(rec.targetQuantity) || Math.max(output, 1);
      const defects = Number(rec.totalDefects) || 0;
      const rejects = Number(rec.rejectQuantity) || 0;

      const existing = lineMap.get(key) || {
        lineName,
        unit,
        section,
        buyer: rec.buyer || '—',
        style: rec.styleNumber || rec.styleName || '—',
        supervisor: rec.supervisorName || rec.qualityInspector || 'Floor QC',
        outputQty: 0,
        targetQty: 0,
        checkedQty: 0,
        defectQty: 0,
        rejectQty: 0,
        effSum: 0,
        effCount: 0,
        recordsCount: 0,
        latestDate: rec.recordDate || '',
        defects: new Map<string, number>(),
      };

      existing.outputQty += output;
      existing.targetQty += target;
      existing.checkedQty += checked;
      existing.defectQty += defects;
      existing.rejectQty += rejects;
      existing.recordsCount += 1;

      if (typeof rec.efficiencyPercent === 'number' && rec.efficiencyPercent > 0) {
        existing.effSum += rec.efficiencyPercent;
        existing.effCount += 1;
      }
      if ((rec.recordDate || '') >= existing.latestDate) {
        existing.latestDate = rec.recordDate || existing.latestDate;
        if (rec.buyer) existing.buyer = rec.buyer;
        if (rec.styleNumber || rec.styleName) existing.style = rec.styleNumber || rec.styleName;
      }

      // Collect defect names
      (rec.top3Defects || []).forEach((d) => {
        const dName = d.defectType || 'Defect';
        const dQty = Number(d.count) || 0;
        if (dQty > 0) {
          existing.defects.set(dName, (existing.defects.get(dName) || 0) + dQty);
          globalDefects.set(dName, (globalDefects.get(dName) || 0) + dQty);
        }
      });

      lineMap.set(key, existing);
    });

    const cards: AggregatedLineCard[] = Array.from(lineMap.entries()).map(([key, item]) => {
      const dhu = item.checkedQty > 0 ? (item.defectQty / item.checkedQty) * 100 : 0;
      const achievementPct = item.targetQty > 0 ? Math.min(150, (item.outputQty / item.targetQty) * 100) : 0;
      const efficiency =
        item.effCount > 0
          ? item.effSum / item.effCount
          : Math.min(100, achievementPct);
      const rft = item.checkedQty > 0 ? Math.max(0, ((item.checkedQty - item.defectQty) / item.checkedQty) * 100) : 100;

      // Garments Floor Andon Traffic Light Rule:
      // RED: DHU > 5.0% OR Efficiency < 50%
      // AMBER: DHU > 3.0% OR Efficiency < 70%
      // GREEN: DHU <= 3.0% AND Efficiency >= 70%
      const andonStatus: 'GREEN' | 'AMBER' | 'RED' =
        dhu > 5.0 || efficiency < 50
          ? 'RED'
          : dhu > 3.0 || efficiency < 70
          ? 'AMBER'
          : 'GREEN';

      let topDefectName = 'None';
      let topDefectQty = 0;
      item.defects.forEach((qty, name) => {
        if (qty > topDefectQty) {
          topDefectQty = qty;
          topDefectName = name;
        }
      });

      return {
        key,
        lineName: item.lineName,
        unit: item.unit,
        section: item.section,
        buyer: item.buyer,
        style: item.style,
        supervisor: item.supervisor,
        outputQty: item.outputQty,
        targetQty: item.targetQty,
        checkedQty: item.checkedQty,
        defectQty: item.defectQty,
        rejectQty: item.rejectQty,
        dhu,
        efficiency,
        rft,
        achievementPct,
        andonStatus,
        topDefectName,
        topDefectQty,
        recordsCount: item.recordsCount,
        latestDate: item.latestDate,
      };
    });

    // Sort RED alerts first, then AMBER, then GREEN so floor management spots problem lines immediately
    const priority = { RED: 0, AMBER: 1, GREEN: 2 };
    cards.sort((a, b) => priority[a.andonStatus] - priority[b.andonStatus] || b.dhu - a.dhu);

    const totalOutput = cards.reduce((s, c) => s + c.outputQty, 0);
    const totalTarget = cards.reduce((s, c) => s + c.targetQty, 0);
    const totalChecked = cards.reduce((s, c) => s + c.checkedQty, 0);
    const totalDefects = cards.reduce((s, c) => s + c.defectQty, 0);
    const totalRejects = cards.reduce((s, c) => s + c.rejectQty, 0);
    const plantDhu = totalChecked > 0 ? (totalDefects / totalChecked) * 100 : 0;
    const avgEfficiency =
      cards.length > 0 ? cards.reduce((s, c) => s + c.efficiency, 0) / cards.length : 0;
    const passRate = totalChecked > 0 ? Math.max(0, ((totalChecked - totalDefects) / totalChecked) * 100) : 100;

    const topDefects = Array.from(globalDefects.entries())
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      lineCards: cards,
      totals: {
        totalOutput,
        totalTarget,
        totalChecked,
        totalDefects,
        totalRejects,
        plantDhu,
        avgEfficiency,
        passRate,
        greenCount: cards.filter((c) => c.andonStatus === 'GREEN').length,
        amberCount: cards.filter((c) => c.andonStatus === 'AMBER').length,
        redCount: cards.filter((c) => c.andonStatus === 'RED').length,
      },
      topFloorDefects: topDefects,
    };
  }, [filteredOrders]);

  const totalPages = Math.max(1, Math.ceil(lineCards.length / PAGE_SIZE));
  const safePageIdx = pageIdx % totalPages;
  const visibleCards = lineCards.slice(safePageIdx * PAGE_SIZE, (safePageIdx + 1) * PAGE_SIZE);

  // Auto-rotate pages every 15s when >8 lines are active
  useEffect(() => {
    if (!autoRotate || totalPages <= 1) return;
    const timer = setInterval(() => {
      setPageIdx((p) => (p + 1) % totalPages);
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRotate, totalPages]);

  const timeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateStr = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-[80] bg-slate-950 text-slate-100 flex flex-col overflow-hidden select-none">
      {/* ─── TOP BROADCAST ANDON BAR ─────────────────────────────────────── */}
      <header className="shrink-0 px-4 sm:px-6 py-3 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/30 shrink-0">
            <Tv className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-base sm:text-xl font-black tracking-tight text-white uppercase truncate">
                {factoryBrand}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                LIVE FLOOR ANDON
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              Real-Time Sewing Line Output, Efficiency &amp; DHU Traffic Light Board
            </p>
          </div>
        </div>

        {/* Controls + Live Digital Clock */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <select
            aria-label="Filter TV Andon by Unit"
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value);
              setPageIdx(0);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Units ({units.length || 1})</option>
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter TV Andon by Section"
            value={sectionFilter}
            onChange={(e) => {
              setSectionFilter(e.target.value);
              setPageIdx(0);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Sections</option>
            {sections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={syncFromServer}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            title="Refresh live floor data now"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-400 ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="tabular-nums">{secondsToRefresh}s</span>
          </button>

          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 font-mono">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-sm font-black text-white tabular-nums">{timeStr}</span>
            <span className="text-[10px] text-slate-400">{dateStr}</span>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen TV Mode'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={async () => {
              if (document.fullscreenElement) {
                await document.exitFullscreen?.().catch(() => {});
              }
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Exit TV</span>
          </button>
        </div>
      </header>

      {/* ─── 4 GIANT EXECUTIVE FLOOR KPI TILES ───────────────────────────── */}
      <section className="shrink-0 px-4 sm:px-6 pt-4 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Total Output */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Total Floor Output</span>
            <Factory className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black text-white tabular-nums">
              {totals.totalOutput.toLocaleString()}
            </span>
            <span className="text-xs font-semibold text-slate-400">
              / {totals.totalTarget.toLocaleString()} pcs
            </span>
          </div>
          <div className="mt-2.5 w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-500 transition-all duration-500"
              style={{
                width: `${Math.min(100, totals.totalTarget > 0 ? (totals.totalOutput / totals.totalTarget) * 100 : 0)}%`,
              }}
            />
          </div>
        </div>

        {/* KPI 2: Avg Efficiency */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Plant Efficiency</span>
            <Gauge className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-3xl sm:text-4xl font-black tabular-nums ${
                totals.avgEfficiency >= 75
                  ? 'text-emerald-400'
                  : totals.avgEfficiency >= 55
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {totals.avgEfficiency.toFixed(1)}%
            </span>
            <span className="text-xs font-semibold text-slate-400">
              {lineCards.length} active lines
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 font-medium">
            Target Benchmark: <span className="text-slate-200 font-bold">≥ 75.0%</span>
          </div>
        </div>

        {/* KPI 3: Plant DHU */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Plant DHU %</span>
            <Activity className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span
              className={`text-3xl sm:text-4xl font-black tabular-nums ${
                totals.plantDhu <= 3.0
                  ? 'text-emerald-400'
                  : totals.plantDhu <= 5.0
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {totals.plantDhu.toFixed(2)}%
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                totals.plantDhu <= 3.0
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : totals.plantDhu <= 5.0
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
              }`}
            >
              {totals.plantDhu <= 3.0 ? 'ON TARGET' : totals.plantDhu <= 5.0 ? 'WATCH' : 'ACTION REQ'}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 font-medium">
            Defects Logged: <span className="text-rose-300 font-bold tabular-nums">{totals.totalDefects.toLocaleString()}</span>
          </div>
        </div>

        {/* KPI 4: First-Pass Yield & Traffic Light Summary */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Right First Time (RFT)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black text-emerald-400 tabular-nums">
              {totals.passRate.toFixed(1)}%
            </span>
            <span className="text-xs font-semibold text-slate-400">
              {totals.totalRejects} rejects
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              {totals.greenCount}
            </span>
            <span className="inline-flex items-center gap-1 text-amber-400">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              {totals.amberCount}
            </span>
            <span className="inline-flex items-center gap-1 text-rose-400">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              {totals.redCount}
            </span>
            <span className="text-slate-500 font-medium ml-1">Andon Lines</span>
          </div>
        </div>
      </section>

      {/* ─── LIVE SEWING LINE ANDON TRAFFIC-LIGHT GRID ───────────────────── */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 min-h-0">
        {visibleCards.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-2">
            <Factory className="w-12 h-12 opacity-40" />
            <p className="text-lg font-bold text-slate-300">No Active Production Lines Match Filter</p>
            <p className="text-xs">Select &ldquo;All Units&rdquo; or add a production floor record to start live Andon monitoring.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 h-full auto-rows-fr">
            {visibleCards.map((line) => {
              const borderStyle =
                line.andonStatus === 'RED'
                  ? 'border-rose-500/70 bg-gradient-to-b from-rose-950/40 to-slate-900 shadow-lg shadow-rose-950/30'
                  : line.andonStatus === 'AMBER'
                  ? 'border-amber-500/60 bg-gradient-to-b from-amber-950/30 to-slate-900'
                  : 'border-emerald-500/40 bg-gradient-to-b from-emerald-950/20 to-slate-900';

              const beaconColor =
                line.andonStatus === 'RED'
                  ? 'bg-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.85)] animate-pulse'
                  : line.andonStatus === 'AMBER'
                  ? 'bg-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.75)]'
                  : 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.65)]';

              const dhuText =
                line.dhu > 5.0
                  ? 'text-rose-400'
                  : line.dhu > 3.0
                  ? 'text-amber-400'
                  : 'text-emerald-400';

              return (
                <div
                  key={line.key}
                  className={`rounded-2xl border-2 p-4 flex flex-col justify-between transition-all ${borderStyle}`}
                >
                  {/* Card Top: Line Name + Traffic Light Beacon */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-black text-white truncate">
                        {line.lineName}
                      </h2>
                      <p className="text-[11px] font-semibold text-slate-400 truncate">
                        {line.unit} • {line.section}
                      </p>
                      <p className="text-xs font-bold text-blue-300 truncate mt-0.5">
                        {line.buyer} — {line.style}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`w-4 h-4 rounded-full ${beaconColor}`}
                        title={`Andon Status: ${line.andonStatus}`}
                      />
                      <span className="text-[9px] font-black tracking-wider uppercase text-slate-400">
                        {line.andonStatus === 'RED'
                          ? 'ALERT'
                          : line.andonStatus === 'AMBER'
                          ? 'WATCH'
                          : 'OK'}
                      </span>
                    </div>
                  </div>

                  {/* Card Middle: Giant Output & DHU Readout */}
                  <div className="my-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-slate-950/70 border border-slate-800/90 p-2.5">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Output</div>
                      <div className="text-2xl font-black text-white tabular-nums mt-0.5">
                        {line.outputQty.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        Target: {line.targetQty.toLocaleString()}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-950/70 border border-slate-800/90 p-2.5">
                      <div className="text-[10px] font-bold uppercase text-slate-400">DHU %</div>
                      <div className={`text-2xl font-black tabular-nums mt-0.5 ${dhuText}`}>
                        {line.dhu.toFixed(2)}%
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        Eff: <span className="text-slate-200 font-bold">{line.efficiency.toFixed(0)}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer: Achievement Progress + Top Line Defect */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-semibold">Target Progress</span>
                      <span className="font-black text-slate-200 tabular-nums">
                        {line.achievementPct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          line.andonStatus === 'RED'
                            ? 'bg-rose-500'
                            : line.andonStatus === 'AMBER'
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{ width: `${Math.min(100, line.achievementPct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] pt-1 text-slate-400 truncate">
                      <span className="truncate">
                        Top Defect:{' '}
                        <strong className={line.topDefectQty > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                          {line.topDefectQty > 0 ? `${line.topDefectName} (${line.topDefectQty})` : 'Zero'}
                        </strong>
                      </span>
                      <span className="tabular-nums shrink-0 ml-2">RFT {line.rft.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ─── BOTTOM LIVE DEFECT TICKER + PAGINATION ──────────────────────── */}
      <footer className="shrink-0 px-4 sm:px-6 py-2.5 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px] shrink-0">
            <Flame className="w-3.5 h-3.5" />
            TOP FLOOR DEFECTS
          </span>
          {topFloorDefects.length === 0 ? (
            <span className="text-emerald-400 font-semibold">No critical floor defects logged.</span>
          ) : (
            topFloorDefects.map((d, i) => (
              <span
                key={d.name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-[11px]"
              >
                <span className="text-rose-400 font-black">#{i + 1}</span>
                <span>{d.name}</span>
                <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-mono text-[10px] font-bold">
                  {d.qty}
                </span>
              </span>
            ))
          )}
        </div>

        {/* Page Controls (for large 12–40 line factories) */}
        <div className="flex items-center gap-2 shrink-0">
          {totalPages > 1 && (
            <>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
              >
                {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{autoRotate ? 'Auto-Rotate On' : 'Paused'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPageIdx((p) => (p - 1 + totalPages) % totalPages)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono font-bold text-slate-300 tabular-nums">
                Page {safePageIdx + 1} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPageIdx((p) => (p + 1) % totalPages)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <span className="text-[10px] text-slate-500 font-semibold hidden sm:inline">
            Press ESC to exit
          </span>
        </div>
      </footer>
    </div>
  );
}
