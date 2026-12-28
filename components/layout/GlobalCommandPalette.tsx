'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  ShoppingBag,
  Layers,
  Building2,
  AlertOctagon,
  LayoutGrid,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
  Command,
} from 'lucide-react';
import { BuyerOrder, DefectDefinition } from '@/lib/types/modules';
import { InspectionRecord, InventoryItem } from '@/lib/types/erp';
import { MOCK_DEFECTS_LIBRARY } from '@/lib/db/modules-mock-data';
import { SEARCHABLE_MODULES } from './ErpHeader';
import { OPEN_COMMAND_PALETTE_EVENT } from './command-palette-events';

type PaletteCategory = 'ALL' | 'ORDERS' | 'STYLES' | 'BUYERS' | 'DEFECTS' | 'MODULES';

interface PaletteResultItem {
  id: string;
  category: Exclude<PaletteCategory, 'ALL'>;
  title: string;
  subtitle: string;
  badge?: string;
  badgeTone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
  targetTab: string;
}

interface GlobalCommandPaletteProps {
  orders: BuyerOrder[];
  inspections: InspectionRecord[];
  inventory: InventoryItem[];
  onNavigateTab: (tab: any) => void;
  can: (
    module: string,
    action: 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve' | 'review'
  ) => boolean;
}

const CATEGORY_TABS: { id: PaletteCategory; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'ORDERS', label: 'POs' },
  { id: 'STYLES', label: 'Styles' },
  { id: 'BUYERS', label: 'Buyers' },
  { id: 'DEFECTS', label: 'Defect Codes' },
  { id: 'MODULES', label: 'Modules' },
];

const BADGE_CLASSES: Record<NonNullable<PaletteResultItem['badgeTone']>, string> = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  emerald:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  amber:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  rose: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

function getCategoryMeta(cat: Exclude<PaletteCategory, 'ALL'>) {
  switch (cat) {
    case 'ORDERS':
      return {
        label: 'Purchase Order',
        Icon: ShoppingBag,
        iconBox: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
      };
    case 'STYLES':
      return {
        label: 'Style',
        Icon: Layers,
        iconBox: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400',
      };
    case 'BUYERS':
      return {
        label: 'Buyer',
        Icon: Building2,
        iconBox: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
      };
    case 'DEFECTS':
      return {
        label: 'Defect Code',
        Icon: AlertOctagon,
        iconBox: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
      };
    case 'MODULES':
    default:
      return {
        label: 'Module',
        Icon: LayoutGrid,
        iconBox: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      };
  }
}

function readDefectsFromStorage(): DefectDefinition[] {
  if (typeof window === 'undefined') return [];
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      return [];
    }
    const saved =
      localStorage.getItem('erp_module_defects_library') ||
      localStorage.getItem('erp_defects_library_v1');
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {}
  return MOCK_DEFECTS_LIBRARY;
}

export function GlobalCommandPalette({
  orders,
  inspections,
  inventory,
  onNavigateTab,
  can,
}: GlobalCommandPaletteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<PaletteCategory>('ALL');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [defects, setDefects] = useState<DefectDefinition[]>(() => readDefectsFromStorage());

  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const syncDefects = useCallback(() => {
    setDefects(readDefectsFromStorage());
  }, []);

  // Refresh live defect library when palette opens
  useEffect(() => {
    if (!isOpen) return;
    syncDefects();
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, [isOpen, syncDefects]);

  // Keep defects synced on blank reset and module updates
  useEffect(() => {
    const handleResetBlank = () => {
      setDefects([]);
    };
    const handleDefectsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (Array.isArray(customEvent.detail)) {
        setDefects(customEvent.detail);
      } else {
        syncDefects();
      }
    };

    window.addEventListener('erp_system_reset_blank', handleResetBlank);
    window.addEventListener('erp_module_defects_library_updated', handleDefectsUpdated);
    return () => {
      window.removeEventListener('erp_system_reset_blank', handleResetBlank);
      window.removeEventListener('erp_module_defects_library_updated', handleDefectsUpdated);
    };
  }, [syncDefects]);

  // Register global Ctrl+K / Cmd+K and click triggers
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        setIsOpen(false);
      }
    };

    const handleOpenEvent = () => {
      setIsOpen(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, handleOpenEvent);
    };
  }, [isOpen]);

  const canViewOrders = can('buyer_order', 'view');
  const canViewInspections = can('inspections', 'view');
  const canViewInventory = can('inventory', 'view');
  const canViewDefects = can('defects_library', 'view');
  const canViewStyles = canViewOrders || canViewInspections || canViewInventory;

  const visibleCategoryTabs = useMemo(() => {
    return CATEGORY_TABS.filter((tab) => {
      if (tab.id === 'ALL' || tab.id === 'MODULES') return true;
      if (tab.id === 'ORDERS' || tab.id === 'BUYERS') return canViewOrders;
      if (tab.id === 'STYLES') return canViewStyles;
      if (tab.id === 'DEFECTS') return canViewDefects;
      return false;
    });
  }, [canViewOrders, canViewStyles, canViewDefects]);

  useEffect(() => {
    if (!visibleCategoryTabs.some((t) => t.id === activeCategory)) {
      setActiveCategory('ALL');
    }
  }, [visibleCategoryTabs, activeCategory]);

  const searchPlaceholderText = useMemo(() => {
    const parts: string[] = [];
    if (canViewOrders) parts.push('POs', 'Buyers');
    if (canViewStyles) parts.push('Styles');
    if (canViewDefects) parts.push('Defect Codes');
    parts.push('Modules');
    return `Search ${parts.join(', ')}...`;
  }, [canViewOrders, canViewStyles, canViewDefects]);

  const allItems = useMemo<PaletteResultItem[]>(() => {
    const results: PaletteResultItem[] = [];

    // 1. Modules (strictly RBAC-filtered; non-admin roles see personal Profile & Appearance instead of System Settings)
    for (const mod of SEARCHABLE_MODULES) {
      const hasSettingsView = can('settings', 'view');
      const allowed = mod.id === 'settings' ? true : can(mod.id, 'view');
      if (!allowed) continue;
      const isPersonalSettingsOnly = mod.id === 'settings' && !hasSettingsView;
      results.push({
        id: `mod-${mod.id}`,
        category: 'MODULES',
        title: isPersonalSettingsOnly ? 'User Profile & Appearance' : mod.label,
        subtitle: isPersonalSettingsOnly ? 'ACCOUNT' : mod.category,
        badge: isPersonalSettingsOnly ? 'Account' : 'Module',
        badgeTone: 'slate',
        targetTab: mod.id,
      });
    }

    // 2. Purchase Orders (POs) — only if user can view buyer_order
    if (canViewOrders) {
      for (const ord of orders) {
        results.push({
          id: `po-${ord.id}`,
          category: 'ORDERS',
          title: ord.orderNumber,
          subtitle: `${ord.buyerName}${ord.styleNumber ? ` · ${ord.styleNumber}` : ''} · ${(ord.orderQuantity || 0).toLocaleString()} pcs${ord.shipDate ? ` · CRD ${ord.shipDate}` : ''}`,
          badge: ord.status || 'PLANNED',
          badgeTone:
            ord.status === 'SHIPPED'
              ? 'emerald'
              : ord.status === 'READY_AUDIT'
                ? 'blue'
                : 'amber',
          targetTab: 'buyer_order',
        });
      }
    }

    // 3. Unique Styles — each data source strictly gated by its own module permission
    if (canViewStyles) {
      const styleMap = new Map<
        string,
        { styleNumber: string; desc: string; buyers: Set<string>; poCount: number; targetTab: string }
      >();
      if (canViewOrders) {
        orders.forEach((o) => {
          const key = (o.styleNumber || '').trim();
          if (!key) return;
          const existing = styleMap.get(key) || {
            styleNumber: key,
            desc: o.styleDescription || '',
            buyers: new Set<string>(),
            poCount: 0,
            targetTab: 'buyer_order',
          };
          if (o.buyerName) existing.buyers.add(o.buyerName);
          existing.poCount += 1;
          if (!existing.desc && o.styleDescription) existing.desc = o.styleDescription;
          styleMap.set(key, existing);
        });
      }
      if (canViewInspections) {
        inspections.forEach((insp) => {
          const key = (insp.styleNumber || '').trim();
          if (!key || styleMap.has(key)) return;
          const buyers = new Set<string>();
          if (insp.buyer) buyers.add(insp.buyer);
          styleMap.set(key, {
            styleNumber: key,
            desc: insp.styleDescription || 'Inspected Style',
            buyers,
            poCount: insp.poNumbers?.length || (insp.orderNumber ? 1 : 0),
            targetTab: 'inspections',
          });
        });
      }
      if (canViewInventory) {
        inventory.forEach((inv) => {
          const key = (inv.styleNumber || '').trim();
          if (!key || styleMap.has(key)) return;
          const buyers = new Set<string>();
          if (inv.buyerName) buyers.add(inv.buyerName);
          styleMap.set(key, {
            styleNumber: key,
            desc: inv.fabricType || 'Warehouse Stock Style',
            buyers,
            poCount: 0,
            targetTab: 'inventory',
          });
        });
      }

      styleMap.forEach((st) => {
        const buyerList = Array.from(st.buyers).slice(0, 2).join(', ');
        results.push({
          id: `style-${st.styleNumber}`,
          category: 'STYLES',
          title: st.styleNumber,
          subtitle: `${st.desc || 'Apparel Style'}${buyerList ? ` · ${buyerList}` : ''}${st.poCount > 0 ? ` · ${st.poCount} PO(s)` : ''}`,
          badge: 'Style',
          badgeTone: 'blue',
          targetTab: st.targetTab,
        });
      });
    }

    // 4. Unique Buyers — only if user can view buyer_order
    if (canViewOrders) {
      const buyerMap = new Map<
        string,
        { name: string; brand: string; orderCount: number; units: number }
      >();
      orders.forEach((o) => {
        const name = (o.buyerName || '').trim();
        if (!name) return;
        const cur = buyerMap.get(name) || { name, brand: o.brand || '', orderCount: 0, units: 0 };
        cur.orderCount += 1;
        cur.units += o.orderQuantity || 0;
        if (!cur.brand && o.brand) cur.brand = o.brand;
        buyerMap.set(name, cur);
      });

      buyerMap.forEach((b) => {
        results.push({
          id: `buyer-${b.name}`,
          category: 'BUYERS',
          title: b.name,
          subtitle: `${b.brand ? `${b.brand} · ` : ''}${b.orderCount} order(s) · ${b.units.toLocaleString()} total pcs`,
          badge: 'Buyer',
          badgeTone: 'emerald',
          targetTab: 'buyer_order',
        });
      });
    }

    // 5. Defect Codes — strictly gated by defects_library view permission
    if (canViewDefects) {
      for (const def of defects) {
        results.push({
          id: `def-${def.id}`,
          category: 'DEFECTS',
          title: `${def.defectCode} — ${def.name}`,
          subtitle: `${def.category} · ${def.isoStandard || def.zone}${def.description ? ` · ${def.description}` : ''}`,
          badge: def.severity,
          badgeTone:
            def.severity === 'CRITICAL' ? 'rose' : def.severity === 'MAJOR' ? 'amber' : 'slate',
          targetTab: 'defects_library',
        });
      }
    }

    return results;
  }, [
    orders,
    inspections,
    inventory,
    defects,
    can,
    canViewOrders,
    canViewInspections,
    canViewInventory,
    canViewStyles,
    canViewDefects,
  ]);

  const queryFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show quick mix of recent records & key modules when empty
      const poTop = allItems.filter((i) => i.category === 'ORDERS').slice(0, 4);
      const defTop = allItems.filter((i) => i.category === 'DEFECTS').slice(0, 3);
      const modTop = allItems.filter((i) => i.category === 'MODULES').slice(0, 8);
      return [...poTop, ...defTop, ...modTop];
    }
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.badge && item.badge.toLowerCase().includes(q))
    );
  }, [allItems, query]);

  const categoryCounts = useMemo(() => {
    const counts: Record<PaletteCategory, number> = {
      ALL: queryFiltered.length,
      ORDERS: 0,
      STYLES: 0,
      BUYERS: 0,
      DEFECTS: 0,
      MODULES: 0,
    };
    queryFiltered.forEach((item) => {
      counts[item.category] += 1;
    });
    return counts;
  }, [queryFiltered]);

  const visibleItems = useMemo(() => {
    const base =
      activeCategory === 'ALL'
        ? queryFiltered
        : queryFiltered.filter((i) => i.category === activeCategory);
    return base.slice(0, 40);
  }, [queryFiltered, activeCategory]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, activeCategory, isOpen]);

  useEffect(() => {
    const el = itemRefs.current[selectedIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  const handleSelectItem = (item: PaletteResultItem) => {
    onNavigateTab(item.targetTab);
    setIsOpen(false);
    setQuery('');
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (visibleItems.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % visibleItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + visibleItems.length) % visibleItems.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = visibleItems[selectedIndex];
      if (target) handleSelectItem(target);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9990] flex items-start justify-center pt-3 sm:pt-[10vh] px-2.5 sm:px-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[84dvh] sm:max-h-[78vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={searchPlaceholderText}
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Clear query"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Esc
          </button>
        </div>

        {/* Category Filter Tabs (Only permitted categories shown) */}
        <div className="flex items-center gap-1.5 px-3 sm:px-4 py-2 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/60 overflow-x-auto no-scrollbar">
          {visibleCategoryTabs.map((tab) => {
            const active = activeCategory === tab.id;
            const count = categoryCounts[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {visibleItems.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <Command className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No matching records or modules
              </p>
              <p className="text-xs text-slate-400">
                Try another keyword within your permitted modules and records.
              </p>
            </div>
          ) : (
            visibleItems.map((item, idx) => {
              const meta = getCategoryMeta(item.category);
              const Icon = meta.Icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => handleSelectItem(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-950/50 ring-1 ring-blue-200 dark:ring-blue-800'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${meta.iconBox}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400 shrink-0">
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                        BADGE_CLASSES[item.badgeTone || 'slate']
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {isSelected && (
                    <CornerDownLeft className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Keyboard Navigation Footer */}
        <div className="hidden sm:flex px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <ArrowUp className="w-3 h-3" />
              <ArrowDown className="w-3 h-3" />
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" />
              Open
            </span>
          </div>
          <span className="font-mono text-[10px]">Ctrl+K / Cmd+K</span>
        </div>
      </div>
    </div>
  );
}
