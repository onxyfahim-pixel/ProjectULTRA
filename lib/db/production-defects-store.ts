import { ProductionDefectItem } from '@/lib/types/production-management';

export const INITIAL_PRODUCTION_DEFECTS: ProductionDefectItem[] = [];

const STORAGE_KEY = 'erp_production_defects';

export function getProductionDefects(): ProductionDefectItem[] {
  if (typeof window === 'undefined') return INITIAL_PRODUCTION_DEFECTS;
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      const rawZero = localStorage.getItem(STORAGE_KEY);
      if (!rawZero) return [];
      const parsedZero = JSON.parse(rawZero);
      return Array.isArray(parsedZero) ? parsedZero : [];
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_PRODUCTION_DEFECTS));
      return INITIAL_PRODUCTION_DEFECTS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PRODUCTION_DEFECTS;
  } catch (err) {
    console.error('Failed to load production defects from storage', err);
    return INITIAL_PRODUCTION_DEFECTS;
  }
}

export function getCommonProductionDefects(): ProductionDefectItem[] {
  return getProductionDefects().filter((d) => d.isCommon);
}

export function saveProductionDefects(defects: ProductionDefectItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defects));
    window.dispatchEvent(new Event('erp_production_defects_updated'));
    const storedToken = localStorage.getItem('erp_token');
    fetch('/api/modules/production_defects', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
      },
      body: JSON.stringify({ data: defects }),
    }).catch(() => {});
  } catch (err) {
    console.error('Failed to save production defects to storage', err);
  }
}

export async function syncProductionDefectsFromServer(): Promise<ProductionDefectItem[]> {
  if (typeof window === 'undefined') return INITIAL_PRODUCTION_DEFECTS;
  try {
    const storedToken = localStorage.getItem('erp_token');
    const res = await fetch('/api/modules/production_defects', {
      headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : {},
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.success) {
        const authoritative = Array.isArray(json.data) ? json.data : [];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(authoritative));
        window.dispatchEvent(new Event('erp_production_defects_updated'));
        return authoritative;
      }
    }
  } catch {
    // Keep existing cache when server is temporarily unreachable
  }
  return getProductionDefects();
}

export function addProductionDefect(
  defect: Omit<ProductionDefectItem, 'id' | 'code'> & { id?: string; code?: string }
): ProductionDefectItem {
  const current = getProductionDefects();
  const newDefect: ProductionDefectItem = {
    id: defect.id || `def-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    code: defect.code || `DEF-${defect.category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
    name: defect.name.trim(),
    category: defect.category,
    severity: defect.severity,
    isCommon: defect.isCommon ?? true,
    description: defect.description?.trim() || '',
    standardReworkTimeSec: defect.standardReworkTimeSec || 60,
    department: defect.department || 'Production & Quality',
  };

  const updated = [newDefect, ...current];
  saveProductionDefects(updated);
  return newDefect;
}

export function updateProductionDefect(
  id: string,
  updates: Partial<ProductionDefectItem>
): ProductionDefectItem[] {
  const current = getProductionDefects();
  const next = current.map((d) => (d.id === id ? ({ ...d, ...updates } as ProductionDefectItem) : d));
  saveProductionDefects(next);
  return next;
}

export function deleteProductionDefect(id: string): ProductionDefectItem[] {
  const current = getProductionDefects();
  const next = current.filter((d) => d.id !== id);
  saveProductionDefects(next);
  return next;
}

export function toggleCommonProductionDefect(id: string): ProductionDefectItem[] {
  const current = getProductionDefects();
  const next = current.map((d) => (d.id === id ? { ...d, isCommon: !d.isCommon } : d));
  saveProductionDefects(next);
  return next;
}

export function resetProductionDefectsToDefault(): ProductionDefectItem[] {
  saveProductionDefects(INITIAL_PRODUCTION_DEFECTS);
  return INITIAL_PRODUCTION_DEFECTS;
}
