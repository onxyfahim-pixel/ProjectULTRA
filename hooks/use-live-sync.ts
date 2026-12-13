'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { RealTimeEvent } from '@/lib/types/erp';
import { clearBrowserErpDataCaches } from '@/lib/db/client-reset-utils';

export interface LiveSyncState {
  status: 'connected' | 'connecting' | 'fallback' | 'offline';
  latencyMs: number;
  activeUsers: number;
  lastEvent: RealTimeEvent | null;
  recentEvents: Array<RealTimeEvent & { id: string }>;
  simulateMultiUserActivity: () => void;
}

export function useLiveSync(onEventReceived?: (event: RealTimeEvent) => void): LiveSyncState {
  const [status, setStatus] = useState<'connected' | 'connecting' | 'fallback' | 'offline'>('connecting');
  const [latencyMs, setLatencyMs] = useState<number>(18);
  const [activeUsers, setActiveUsers] = useState<number>(4);
  const [lastEvent, setLastEvent] = useState<RealTimeEvent | null>(null);
  const [recentEvents, setRecentEvents] = useState<Array<RealTimeEvent & { id: string }>>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const pingStartRef = useRef<number>(0);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const isConnectedRef = useRef<boolean>(false);

  const handleIncomingEvent = useCallback(
    (event: RealTimeEvent) => {
      setLastEvent(event);
      setRecentEvents((prev) => [
        { ...event, id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}` },
        ...prev.slice(0, 14),
      ]);
      if ((event as any).type === 'MODULE_DATA_UPDATED') {
        const modEvent = event as any;
        if (modEvent.moduleKey && modEvent.data !== undefined) {
          try {
            localStorage.setItem(`erp_module_${modEvent.moduleKey}`, JSON.stringify(modEvent.data));
            window.dispatchEvent(
              new CustomEvent(`erp_module_${modEvent.moduleKey}_updated`, { detail: modEvent.data })
            );
            if (modEvent.moduleKey === 'production_records') {
              window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
            }
            if (modEvent.moduleKey === 'buyer_orders') {
              window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
            }
            if (modEvent.moduleKey === 'sub_suppliers') {
              window.dispatchEvent(new CustomEvent('erp_sub_suppliers_updated', { detail: modEvent.data }));
            }
            if (modEvent.moduleKey === 'production_defects' && Array.isArray(modEvent.data)) {
              localStorage.setItem('erp_production_defects', JSON.stringify(modEvent.data));
              window.dispatchEvent(new Event('erp_production_defects_updated'));
            }
            if (modEvent.moduleKey === 'system_settings' && modEvent.data && !Array.isArray(modEvent.data)) {
              localStorage.setItem('garments_erp_general_settings', JSON.stringify(modEvent.data));
              window.dispatchEvent(new CustomEvent('erp_general_settings_updated', { detail: modEvent.data }));
            }
            if (modEvent.moduleKey === 'pdf_header_settings' && modEvent.data && !Array.isArray(modEvent.data)) {
              localStorage.setItem('garments_erp_pdf_header_settings', JSON.stringify(modEvent.data));
              window.dispatchEvent(new CustomEvent('erp_pdf_header_updated', { detail: modEvent.data }));
            }
            if (modEvent.moduleKey === 'notification_config' && modEvent.data && !Array.isArray(modEvent.data)) {
              localStorage.setItem('garments_erp_notifications_config_v2', JSON.stringify(modEvent.data));
              window.dispatchEvent(new CustomEvent('erp_notification_config_updated', { detail: modEvent.data }));
            }
            if (modEvent.moduleKey === 'erp_notifications' && Array.isArray(modEvent.data)) {
              const prevRaw = localStorage.getItem('garments_erp_notifications_items_v2');
              let prevTopId: string | null = null;
              try {
                const prevArr = prevRaw ? JSON.parse(prevRaw) : [];
                if (Array.isArray(prevArr) && prevArr[0]?.id) prevTopId = prevArr[0].id;
              } catch {}
              localStorage.setItem('garments_erp_notifications_items_v2', JSON.stringify(modEvent.data));
              window.dispatchEvent(
                new CustomEvent('erp_notifications_updated', {
                  detail: {
                    items: modEvent.data,
                    remoteNewAlert: modEvent.data[0]?.id && modEvent.data[0].id !== prevTopId ? modEvent.data[0] : null,
                  },
                })
              );
            }
            if (modEvent.moduleKey === 'security_settings' && modEvent.data && !Array.isArray(modEvent.data)) {
              localStorage.setItem('garments_erp_security_settings', JSON.stringify(modEvent.data));
              window.dispatchEvent(new CustomEvent('erp_security_settings_updated', { detail: modEvent.data }));
            }
          } catch {}
        }
      } else if ((event as any).type === 'PRODUCTION_RECORD_UPSERTED' || (event as any).type === 'PRODUCTION_RECORD_DELETED') {
        try {
          window.dispatchEvent(new CustomEvent('erp_production_records_updated'));
        } catch {}
      } else if ((event as any).type === 'BUYER_ORDER_UPSERTED' || (event as any).type === 'BUYER_ORDER_DELETED') {
        try {
          window.dispatchEvent(new CustomEvent('erp_buyer_orders_updated'));
        } catch {}
      } else if (
        (event as any).type === 'USER_PROFILE_UPDATED' ||
        (event as any).type === 'USER_PASSWORD_CHANGED' ||
        (event as any).type === 'USER_SESSION_UPDATED'
      ) {
        try {
          window.dispatchEvent(new CustomEvent('erp_module_erp_users_list_updated', { detail: event }));
          window.dispatchEvent(new CustomEvent('erp_user_live_activity', { detail: event }));
        } catch {}
      } else if ((event as any).type === 'AUDIT_LOG_ADDED') {
        const log = (event as any).log;
        if (log && log.id && typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('erp_universal_audit_logs_v1');
            const current = raw ? JSON.parse(raw) : [];
            const list = Array.isArray(current) ? current : [];
            const existingIdx = list.findIndex((l: any) => l.id === log.id);
            if (existingIdx === -1) {
              const updated = [log, ...list].slice(0, 500);
              localStorage.setItem('erp_universal_audit_logs_v1', JSON.stringify(updated));
              window.dispatchEvent(new CustomEvent('erp_audit_logs_updated', { detail: updated }));
            } else if (!list[existingIdx]?.changes?.length && log.changes?.length) {
              const updated = list.map((l: any, idx: number) => (idx === existingIdx ? log : l));
              localStorage.setItem('erp_universal_audit_logs_v1', JSON.stringify(updated));
              window.dispatchEvent(new CustomEvent('erp_audit_logs_updated', { detail: updated }));
            }
          } catch {}
        }
      } else if ((event as any).type === 'ATTACHMENT_UPSERTED' || (event as any).type === 'ATTACHMENT_DELETED') {
        try {
          window.dispatchEvent(new CustomEvent('erp_attachments_updated', { detail: event }));
        } catch {}
      } else if ((event as any).type === 'SYSTEM_RESET') {
        const sysEvent = event as any;
        clearBrowserErpDataCaches(sysEvent.mode === 'defaults' ? 'defaults' : 'blank');
      }
      if (onEventReceived) {
        onEventReceived(event);
      }
    },
    [onEventReceived]
  );

  useEffect(() => {
    // 1. Cross-tab real-time communication via BroadcastChannel
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const channel = new BroadcastChannel('garments_erp_sync');
        broadcastChannelRef.current = channel;
        channel.onmessage = (msgEvent) => {
          if (msgEvent.data && msgEvent.data.type) {
            handleIncomingEvent(msgEvent.data);
          }
        };
      } catch {
        // ignore
      }
    }

    // 2. Try native WebSocket first
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsToken = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
    const wsUrl = wsToken
      ? `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(wsToken)}`
      : `${protocol}//${window.location.host}/ws`;

    let ws: WebSocket | null = null;
    let sseSource: EventSource | null = null;
    let pingInterval: any = null;

    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        isConnectedRef.current = true;
        setStatus('connected');
        pingStartRef.current = Date.now();
        ws?.send(JSON.stringify({ type: 'PING' }));
        try {
          window.dispatchEvent(new CustomEvent('erp_live_reconnected'));
        } catch {}

        // Send ping every 10 seconds to compute latency
        pingInterval = setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            pingStartRef.current = Date.now();
            ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 10000);
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          if (data.type === 'PONG') {
            const delta = Date.now() - pingStartRef.current;
            setLatencyMs(delta > 0 ? delta : 14);
            return;
          }
          if (data.type === 'CLIENTS_COUNT') {
            setActiveUsers(Math.max(data.count, 3));
            return;
          }
          if (data.type === 'WS_CONNECTED') {
            setActiveUsers(Math.max(data.activeClients || 3, 3));
            return;
          }

          // Real-time domain event
          handleIncomingEvent(data);
        } catch {
          // parse error
        }
      };

      ws.onerror = () => {
        // If native WS cannot connect through proxy, fall back to SSE
        if (!isConnectedRef.current) {
          initSseFallback();
        }
      };

      ws.onclose = () => {
        if (isConnectedRef.current) {
          isConnectedRef.current = false;
          initSseFallback();
        }
      };
    } catch {
      initSseFallback();
    }

    function initSseFallback() {
      try {
        sseSource = new EventSource('/api/live/stream');
        setStatus('fallback');
        setLatencyMs(24);

        sseSource.onmessage = (e) => {
          try {
            const data = JSON.parse(e.data);
            if (data.type === 'CONNECTED') {
              setStatus('fallback');
              return;
            }
            handleIncomingEvent(data);
          } catch {
            // ignore
          }
        };

        sseSource.onerror = () => {
          // If SSE is reconnecting, stay in fallback mode
        };
      } catch {
        setStatus('offline');
      }
    }

    return () => {
      if (pingInterval) clearInterval(pingInterval);
      if (ws) {
        ws.close();
      }
      if (sseSource) {
        sseSource.close();
      }
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
    };
  }, [handleIncomingEvent]);

  // Method to simulate concurrent user action (e.g. warehouse scanner updating inventory)
  const simulateMultiUserActivity = useCallback(() => {
    const locations = ['WH-R01-B04', 'WH-R02-B08', 'WH-R03-B02', 'WH-R04-B01'];
    const users = ['Automated RFID Gate #2', 'Jamal Uddin (Forklift 04)', 'Salma Begum (Inward QC)'];
    const selectedLocation = locations[Math.floor(Math.random() * locations.length)];
    const selectedUser = users[Math.floor(Math.random() * users.length)];

    const simEvent: RealTimeEvent = {
      type: 'WAREHOUSE_ACTIVITY',
      message: `Scanned & confirmed pallet weight: 24 rolls staged at ${selectedLocation}`,
      user: selectedUser,
      location: selectedLocation,
      timestamp: new Date().toISOString(),
    };

    handleIncomingEvent(simEvent);

    if (broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage(simEvent);
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'SIMULATE_WAREHOUSE_SYNC',
          user: selectedUser,
          location: selectedLocation,
          message: simEvent.message,
        })
      );
    }
  }, [handleIncomingEvent]);

  return {
    status,
    latencyMs,
    activeUsers,
    lastEvent,
    recentEvents,
    simulateMultiUserActivity,
  };
}
