'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Writes module cache safely to localStorage, stripping oversized inline base64
 * data URIs (>32 KB) if browser QuotaExceededError occurs so large attachments never
 * crash floor tablet sessions.
 */
function safeCacheToLocalStorage(storageKey: string, value: any): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    try {
      const stripped = JSON.stringify(value, (_key, val) => {
        if (typeof val === 'string' && val.startsWith('data:') && val.length > 32768) {
          return '';
        }
        return val;
      });
      localStorage.setItem(storageKey, stripped);
    } catch {
      // Skip localStorage caching cleanly when browser storage is completely full
    }
  }
}

function computeCollectionDelta(
  prev: any,
  next: any
): { isDelta: boolean; upserts: any[]; deletes: string[] } {
  if (!Array.isArray(prev) || !Array.isArray(next)) {
    return { isDelta: false, upserts: [], deletes: [] };
  }

  const allHaveIds = (arr: any[]) =>
    arr.every((item) => item && typeof item === 'object' && item.id !== undefined && item.id !== null);

  if (!allHaveIds(prev) || !allHaveIds(next)) {
    return { isDelta: false, upserts: [], deletes: [] };
  }

  const prevById = new Map<string, any>();
  for (const item of prev) {
    prevById.set(String(item.id), item);
  }

  const nextIds = new Set<string>();
  const upserts: any[] = [];
  for (const item of next) {
    const idStr = String(item.id);
    nextIds.add(idStr);
    const existing = prevById.get(idStr);
    if (!existing || JSON.stringify(existing) !== JSON.stringify(item)) {
      upserts.push(item);
    }
  }

  const deletes: string[] = [];
  for (const idStr of prevById.keys()) {
    if (!nextIds.has(idStr)) {
      deletes.push(idStr);
    }
  }

  return { isDelta: true, upserts, deletes };
}

/**
 * Universal Hook for 100% Live, Real-Time Synchronized ERP Module Data.
 * 
 * Guarantees:
 * 1. Instant local rendering without blank flicker (uses cached storage).
 * 2. Live fetch from Central Host Server (/api/modules/:key) backed by MySQL.
 * 3. On update/delete/add:
 *    - Updates local state immediately.
 *    - Saves to local cache.
 *    - Broadcasts to all tabs on current device via BroadcastChannel.
 *    - Posts to Host Central Server (/api/modules/:key) to commit to MySQL.
 *    - Server broadcasts MODULE_DATA_UPDATED over WebSocket to all mobile devices and PCs on Wi-Fi!
 * 4. Listens for live WebSocket & Broadcast updates from other devices and updates screen automatically!
 */
export function useLiveModuleData<T>(
  moduleKey: string,
  initialFallback: T,
  legacyKey?: string
): [T, (updatedOrUpdater: T | ((prev: T) => T)) => void, boolean] {
  const [data, setDataState] = useState<T>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(`erp_module_${moduleKey}`);
        if (cached !== null) {
          const parsed = JSON.parse(cached);
          return parsed;
        }
        if (legacyKey) {
          const legacyCached = localStorage.getItem(legacyKey);
          if (legacyCached !== null) {
            const parsed = JSON.parse(legacyCached);
            return parsed;
          }
        }
      } catch (err) {
        console.warn(`[useLiveModuleData] Cache parse error for ${moduleKey}:`, err);
      }
    }
    return initialFallback;
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const dataRef = useRef<T>(data);
  dataRef.current = data;

  // 1. Initial live fetch from Central Host Server / MySQL
  useEffect(() => {
    let isMounted = true;
    async function fetchServerData() {
      try {
        const res = await fetch(`/api/modules/${moduleKey}`);
        if (res.ok) {
          const json = await res.json();
          if (isMounted) {
            if (json.data !== null && json.data !== undefined) {
              dataRef.current = json.data;
              setDataState(json.data);
              safeCacheToLocalStorage(`erp_module_${moduleKey}`, json.data);
            } else if (json.isZeroState) {
              const emptyVal = Array.isArray(initialFallback) ? ([] as unknown as T) : ({} as unknown as T);
              dataRef.current = emptyVal;
              setDataState(emptyVal);
              safeCacheToLocalStorage(`erp_module_${moduleKey}`, emptyVal);
            }
          }
        }
      } catch (err) {
        console.warn(`[useLiveModuleData] Network fetch failed for ${moduleKey}:`, err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    fetchServerData();

    return () => {
      isMounted = false;
    };
  }, [moduleKey, initialFallback]);

  // 2. Real-time Cross-Device & Cross-Tab synchronization listener
  useEffect(() => {
    const handleModuleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail !== undefined) {
        dataRef.current = customEvent.detail;
        setDataState(customEvent.detail);
      }
    };

    const handleSystemResetBlank = () => {
      const emptyVal = Array.isArray(initialFallback) ? ([] as unknown as T) : ({} as unknown as T);
      dataRef.current = emptyVal;
      setDataState(emptyVal);
      try {
        localStorage.removeItem(`erp_module_${moduleKey}`);
        if (legacyKey) localStorage.removeItem(legacyKey);
      } catch {}
    };

    const eventName = `erp_module_${moduleKey}_updated`;
    window.addEventListener(eventName, handleModuleUpdate);
    window.addEventListener('erp_system_reset_blank', handleSystemResetBlank);

    return () => {
      window.removeEventListener(eventName, handleModuleUpdate);
      window.removeEventListener('erp_system_reset_blank', handleSystemResetBlank);
    };
  }, [moduleKey, legacyKey, initialFallback]);

  // 3. Update mutator with item-level concurrent delta sync
  const updateData = useCallback(
    (updatedOrUpdater: T | ((prev: T) => T)) => {
      const prev = dataRef.current;
      const next =
        typeof updatedOrUpdater === 'function'
          ? (updatedOrUpdater as (prev: T) => T)(prev)
          : updatedOrUpdater;

      dataRef.current = next;
      setDataState(next);

      // A. Persist locally with QuotaExceededError protection
      safeCacheToLocalStorage(`erp_module_${moduleKey}`, next);
      if (legacyKey) {
        safeCacheToLocalStorage(legacyKey, next);
      }
      try {
        window.dispatchEvent(
          new CustomEvent(`erp_module_${moduleKey}_updated`, { detail: next })
        );
      } catch {}

      // B. Broadcast to other browser tabs
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        try {
          const bc = new BroadcastChannel('garments_erp_sync');
          bc.postMessage({
            type: 'MODULE_DATA_UPDATED',
            moduleKey,
            data: next,
            timestamp: new Date().toISOString(),
          });
          bc.close();
        } catch {}
      }

      // C. Compute delta & asynchronously persist to Central Host Server & MySQL
      const delta = computeCollectionDelta(prev, next);
      if (delta.isDelta) {
        if (delta.upserts.length === 0 && delta.deletes.length === 0) {
          return;
        }
        fetch(`/api/modules/${moduleKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'DELTA',
            upserts: delta.upserts,
            deletes: delta.deletes,
          }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((json) => {
            if (
              json?.success &&
              Array.isArray(json.data) &&
              Array.isArray(next) &&
              json.data.length > next.length
            ) {
              dataRef.current = json.data as unknown as T;
              setDataState(json.data as unknown as T);
              safeCacheToLocalStorage(`erp_module_${moduleKey}`, json.data);
            }
          })
          .catch((err) =>
            console.warn(`[useLiveModuleData] Server delta persist error for ${moduleKey}:`, err)
          );
      } else {
        fetch(`/api/modules/${moduleKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: next }),
        }).catch((err) =>
          console.warn(`[useLiveModuleData] Server persist error for ${moduleKey}:`, err)
        );
      }
    },
    [moduleKey, legacyKey]
  );

  return [data, updateData, isLoading];
}
