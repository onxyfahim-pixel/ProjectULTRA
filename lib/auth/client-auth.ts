'use client';

/**
 * Builds request headers including the active Bearer JWT from localStorage.
 */
export function getClientAuthHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (typeof window !== 'undefined') {
    try {
      const token = localStorage.getItem('erp_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    } catch {
      // ignore storage access errors
    }
  }
  return headers;
}
