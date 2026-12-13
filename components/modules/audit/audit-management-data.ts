import {
  AuditTypeDefinition,
  ManagedAuditQuestion,
  AuditChecklistItem,
  AuditCategory,
} from '@/lib/types/modules';
import { ISO_9001_DEFAULT_CHECKLIST } from './iso9001ChecklistData';

export const STORAGE_KEY_AUDIT_TYPES = 'erp_audit_types_v1';
export const STORAGE_KEY_AUDIT_QUESTIONS = 'erp_audit_questions_v1';
const MODULE_CACHE_AUDIT_TYPES = 'erp_module_audit_types';
const MODULE_CACHE_AUDIT_QUESTIONS = 'erp_module_audit_questions';

// ─── INITIAL AUDIT TYPES ──────────────────────────────────────────────────────
export const INITIAL_AUDIT_TYPES: AuditTypeDefinition[] = [];
export const INITIAL_AUDIT_QUESTIONS: ManagedAuditQuestion[] = [];

function notifyAuditManagementUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('erp_audit_management_updated'));
  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel('garments_erp_sync');
      bc.postMessage({ type: 'erp_audit_management_updated', timestamp: Date.now() });
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel unavailability
  }
}

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ─── STORAGE UTILITIES ────────────────────────────────────────────────────────
export function getStoredAuditTypes(): AuditTypeDefinition[] {
  if (typeof window === 'undefined') return INITIAL_AUDIT_TYPES;
  try {
    const raw =
      localStorage.getItem(MODULE_CACHE_AUDIT_TYPES) ??
      localStorage.getItem(STORAGE_KEY_AUDIT_TYPES);
    if (localStorage.getItem('erp_zero_state') === 'true') {
      if (!raw) return [];
      const parsedZero = JSON.parse(raw);
      return Array.isArray(parsedZero) ? parsedZero : [];
    }
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_AUDIT_TYPES, JSON.stringify(INITIAL_AUDIT_TYPES));
      return INITIAL_AUDIT_TYPES;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch (err) {
    console.warn('Failed to load audit types from localStorage:', err);
  }
  return INITIAL_AUDIT_TYPES;
}

export function saveStoredAuditTypes(types: AuditTypeDefinition[], syncToServer = true): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(types);
    localStorage.setItem(STORAGE_KEY_AUDIT_TYPES, serialized);
    localStorage.setItem(MODULE_CACHE_AUDIT_TYPES, serialized);
    notifyAuditManagementUpdated();
    if (syncToServer && localStorage.getItem('erp_token')) {
      fetch('/api/modules/audit_types', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ data: types }),
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Failed to save audit types:', err);
  }
}

export function getStoredAuditQuestions(): ManagedAuditQuestion[] {
  if (typeof window === 'undefined') return INITIAL_AUDIT_QUESTIONS;
  try {
    const raw =
      localStorage.getItem(MODULE_CACHE_AUDIT_QUESTIONS) ??
      localStorage.getItem(STORAGE_KEY_AUDIT_QUESTIONS);
    if (localStorage.getItem('erp_zero_state') === 'true') {
      if (!raw) return [];
      const parsedZero = JSON.parse(raw);
      return Array.isArray(parsedZero) ? parsedZero : [];
    }
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_AUDIT_QUESTIONS, JSON.stringify(INITIAL_AUDIT_QUESTIONS));
      return INITIAL_AUDIT_QUESTIONS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const existingIds = new Set(parsed.map((q) => q.id));
      const missing = INITIAL_AUDIT_QUESTIONS.filter((q) => !existingIds.has(q.id));
      if (missing.length > 0) {
        const merged = [...parsed, ...missing];
        localStorage.setItem(STORAGE_KEY_AUDIT_QUESTIONS, JSON.stringify(merged));
        return merged;
      }
      return parsed;
    }
  } catch (err) {
    console.warn('Failed to load audit questions from localStorage:', err);
  }
  return INITIAL_AUDIT_QUESTIONS;
}

export function saveStoredAuditQuestions(questions: ManagedAuditQuestion[], syncToServer = true): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(questions);
    localStorage.setItem(STORAGE_KEY_AUDIT_QUESTIONS, serialized);
    localStorage.setItem(MODULE_CACHE_AUDIT_QUESTIONS, serialized);
    notifyAuditManagementUpdated();
    if (syncToServer && localStorage.getItem('erp_token')) {
      fetch('/api/modules/audit_questions', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ data: questions }),
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Failed to save audit questions:', err);
  }
}

export async function syncAuditManagementFromServer(): Promise<{
  types: AuditTypeDefinition[];
  questions: ManagedAuditQuestion[];
}> {
  if (typeof window === 'undefined') {
    return { types: INITIAL_AUDIT_TYPES, questions: INITIAL_AUDIT_QUESTIONS };
  }
  const token = localStorage.getItem('erp_token');
  if (!token) {
    return { types: getStoredAuditTypes(), questions: getStoredAuditQuestions() };
  }
  try {
    const [typesRes, qsRes] = await Promise.all([
      fetch('/api/modules/audit_types', { cache: 'no-store', headers: getAuthHeaders() }),
      fetch('/api/modules/audit_questions', { cache: 'no-store', headers: getAuthHeaders() }),
    ]);

    let finalTypes = getStoredAuditTypes();
    if (typesRes.ok) {
      const tJson = await typesRes.json().catch(() => null);
      if (Array.isArray(tJson?.data)) {
        if (tJson.data.length > 0 || finalTypes.length === 0) {
          finalTypes = tJson.data;
          saveStoredAuditTypes(finalTypes, false);
        } else {
          // Migrate pre-existing browser-only audit types up to server
          saveStoredAuditTypes(finalTypes, true);
        }
      }
    }

    let finalQuestions = getStoredAuditQuestions();
    if (qsRes.ok) {
      const qJson = await qsRes.json().catch(() => null);
      if (Array.isArray(qJson?.data)) {
        if (qJson.data.length > 0 || finalQuestions.length === 0) {
          finalQuestions = qJson.data;
          saveStoredAuditQuestions(finalQuestions, false);
        } else {
          // Migrate pre-existing browser-only questions up to server
          saveStoredAuditQuestions(finalQuestions, true);
        }
      }
    }

    return { types: finalTypes, questions: finalQuestions };
  } catch {
    return { types: getStoredAuditTypes(), questions: getStoredAuditQuestions() };
  }
}

// Convert ManagedAuditQuestion into AuditChecklistItem for running/conducting audits
export function convertManagedQuestionToChecklistItem(
  q: ManagedAuditQuestion,
  index?: number
): AuditChecklistItem {
  const maxScore = q.maxMarks || 1;
  return {
    id: q.id || `chk-${Date.now()}-${index ?? Math.random().toString(36).slice(2, 6)}`,
    clause: q.clause,
    clauseNumber: q.clauseNumber,
    subClauseTitle: q.subClauseTitle || `Requirement ${q.clauseNumber}`,
    question: q.question,
    guidance: q.guidance,
    status: q.status || 'CONFORMITY',
    maxScore,
    score: maxScore,
    remark: 'Verified compliant as per operational standard.',
    evidencePhotos: [],
  };
}

// Calculate score for managed questions in management preview or auditing
export function calculateAuditTypeScore(
  questions: ManagedAuditQuestion[],
  typeDef: AuditTypeDefinition
) {
  const totalWeight = questions.reduce((sum, q) => sum + (q.maxMarks || 1), 0);
  const targetScale = typeDef.totalAvailableMarks || 100;
  return {
    totalQuestions: questions.length,
    totalWeight,
    targetScale,
    passMarksThreshold: typeDef.passMarksThreshold || 80,
    criticalFailRule: typeDef.criticalNcFailsAudit !== false,
  };
}
