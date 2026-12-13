import { ProcedureItem, ControlledDocument } from '@/lib/types/modules';
import { MOCK_CONTROLLED_DOCS } from '@/lib/db/modules-mock-data';
import { getClientAuthHeaders } from '@/lib/auth/client-auth';

// Helper to fetch documents from Document Control Module (prefers server-synced module cache)
export function getAvailableControlledDocuments(): ControlledDocument[] {
  if (typeof window !== 'undefined') {
    try {
      const raw =
        localStorage.getItem('erp_module_controlled_documents') ??
        localStorage.getItem('erp_controlled_documents_v1');
      if (localStorage.getItem('erp_zero_state') === 'true') {
        if (!raw) return [];
        const parsedZero = JSON.parse(raw);
        return Array.isArray(parsedZero) ? parsedZero : [];
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed loading controlled documents from storage:', e);
    }
  }
  return MOCK_CONTROLLED_DOCS;
}

export async function syncAvailableControlledDocuments(): Promise<ControlledDocument[]> {
  if (typeof window === 'undefined' || !localStorage.getItem('erp_token')) {
    return getAvailableControlledDocuments();
  }
  try {
    const res = await fetch('/api/modules/controlled_documents', {
      cache: 'no-store',
      headers: getClientAuthHeaders(),
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (Array.isArray(json?.data)) {
        try {
          localStorage.setItem('erp_module_controlled_documents', JSON.stringify(json.data));
          localStorage.setItem('erp_controlled_documents_v1', JSON.stringify(json.data));
        } catch {}
        return json.data;
      }
    }
  } catch {
    // Fallback to cached docs
  }
  return getAvailableControlledDocuments();
}

export const INITIAL_PROCEDURES_LIBRARY: ProcedureItem[] = [];
