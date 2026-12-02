import { ProcedureItem, ControlledDocument } from '@/lib/types/modules';
import { MOCK_CONTROLLED_DOCS } from '@/lib/db/modules-mock-data';

// Helper to fetch documents from Document Control Module
export function getAvailableControlledDocuments(): ControlledDocument[] {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('erp_controlled_documents_v1');
      if (stored) {
        const parsed = JSON.parse(stored);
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

export const INITIAL_PROCEDURES_LIBRARY: ProcedureItem[] = [];
