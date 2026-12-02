import {
  AuditTypeDefinition,
  ManagedAuditQuestion,
  AuditChecklistItem,
  AuditCategory,
} from '@/lib/types/modules';
import { ISO_9001_DEFAULT_CHECKLIST } from './iso9001ChecklistData';

export const STORAGE_KEY_AUDIT_TYPES = 'erp_audit_types_v1';
export const STORAGE_KEY_AUDIT_QUESTIONS = 'erp_audit_questions_v1';

// ─── INITIAL AUDIT TYPES ──────────────────────────────────────────────────────
export const INITIAL_AUDIT_TYPES: AuditTypeDefinition[] = [];
export const INITIAL_AUDIT_QUESTIONS: ManagedAuditQuestion[] = [];

// ─── STORAGE UTILITIES ────────────────────────────────────────────────────────
export function getStoredAuditTypes(): AuditTypeDefinition[] {
  if (typeof window === 'undefined') return INITIAL_AUDIT_TYPES;
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      const rawZero = localStorage.getItem(STORAGE_KEY_AUDIT_TYPES);
      if (!rawZero) return [];
      const parsedZero = JSON.parse(rawZero);
      return Array.isArray(parsedZero) ? parsedZero : [];
    }
    const raw = localStorage.getItem(STORAGE_KEY_AUDIT_TYPES);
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

export function saveStoredAuditTypes(types: AuditTypeDefinition[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_AUDIT_TYPES, JSON.stringify(types));
  } catch (err) {
    console.error('Failed to save audit types to localStorage:', err);
  }
}

export function getStoredAuditQuestions(): ManagedAuditQuestion[] {
  if (typeof window === 'undefined') return INITIAL_AUDIT_QUESTIONS;
  try {
    if (localStorage.getItem('erp_zero_state') === 'true') {
      const rawZero = localStorage.getItem(STORAGE_KEY_AUDIT_QUESTIONS);
      if (!rawZero) return [];
      const parsedZero = JSON.parse(rawZero);
      return Array.isArray(parsedZero) ? parsedZero : [];
    }
    const raw = localStorage.getItem(STORAGE_KEY_AUDIT_QUESTIONS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_AUDIT_QUESTIONS, JSON.stringify(INITIAL_AUDIT_QUESTIONS));
      return INITIAL_AUDIT_QUESTIONS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Ensure any newly added initial questions (e.g. sub-supplier questions) are merged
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

export function saveStoredAuditQuestions(questions: ManagedAuditQuestion[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_AUDIT_QUESTIONS, JSON.stringify(questions));
  } catch (err) {
    console.error('Failed to save audit questions to localStorage:', err);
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
