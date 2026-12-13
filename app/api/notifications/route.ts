import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireAuth } from '@/lib/auth/server-auth';

const MODULE_KEY = 'erp_notifications';
const MAX_NOTIFICATIONS = 100;

export interface StoredNotification {
  id: string;
  alertTypeId: string;
  title: string;
  message: string;
  module: string;
  severity: 'urgent' | 'warning' | 'info' | 'success';
  createdAt: string;
  timestamp: string;
  read?: boolean;
  readBy: string[];
  dismissedBy: string[];
  targetRoles?: string[];
  targetUserId?: string;
  linkId?: string;
  dedupeKey?: string;
  triggeredBy?: string;
  metadata?: Record<string, any>;
}

function normalizeList(raw: any): StoredNotification[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object' && item.id)
    .map((item) => ({
      ...item,
      createdAt: item.createdAt || new Date().toISOString(),
      timestamp: item.timestamp || item.createdAt || new Date().toISOString(),
      readBy: Array.isArray(item.readBy) ? item.readBy : [],
      dismissedBy: Array.isArray(item.dismissedBy) ? item.dismissedBy : [],
    }));
}

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    await erpStore.waitForReady();

    const list = normalizeList(erpStore.getModuleData(MODULE_KEY, []));
    return NextResponse.json(
      { success: true, data: list },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    await erpStore.waitForReady();

    const body = await req.json();
    const action = String(body?.action || 'push');
    const current = normalizeList(erpStore.getModuleData(MODULE_KEY, []));
    const userId = String(user.id || user.email || user.name || 'unknown');

    if (action === 'push') {
      const item = body?.notification;
      if (!item || !item.title || !item.alertTypeId) {
        return NextResponse.json(
          { success: false, error: 'Missing required notification fields.' },
          { status: 400 }
        );
      }

      // Server-side deduplication (prevents multi-PC duplicate scans within 24h)
      if (item.dedupeKey) {
        const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
        const alreadyExists = current.some((existing) => {
          if (existing.dedupeKey !== item.dedupeKey) return false;
          const ts = Date.parse(existing.createdAt || '');
          return Number.isNaN(ts) || ts >= cutoffMs;
        });
        if (alreadyExists) {
          return NextResponse.json({ success: true, deduplicated: true, data: current });
        }
      }

      const nowIso = item.createdAt || new Date().toISOString();
      const newEntry: StoredNotification = {
        id: item.id || `alert-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        alertTypeId: String(item.alertTypeId),
        title: String(item.title).slice(0, 220),
        message: String(item.message || '').slice(0, 800),
        module: String(item.module || 'dashboard'),
        severity: ['urgent', 'warning', 'info', 'success'].includes(item.severity)
          ? item.severity
          : 'info',
        createdAt: nowIso,
        timestamp: nowIso,
        read: false,
        readBy: [],
        dismissedBy: [],
        targetRoles: Array.isArray(item.targetRoles) ? item.targetRoles : undefined,
        targetUserId: item.targetUserId ? String(item.targetUserId) : undefined,
        linkId: item.linkId ? String(item.linkId) : undefined,
        dedupeKey: item.dedupeKey ? String(item.dedupeKey) : undefined,
        triggeredBy: user.name || user.email || userId,
        metadata: item.metadata && typeof item.metadata === 'object' ? item.metadata : undefined,
      };

      const updated = [newEntry, ...current].slice(0, MAX_NOTIFICATIONS);
      await erpStore.saveModuleData(MODULE_KEY, updated);
      return NextResponse.json({ success: true, notification: newEntry, data: updated });
    }

    if (action === 'mark_read') {
      const id = String(body?.id || '');
      if (!id) {
        return NextResponse.json({ success: false, error: 'Notification id required.' }, { status: 400 });
      }
      const updated = current.map((n) => {
        if (n.id !== id) return n;
        const readBy = n.readBy.includes(userId) ? n.readBy : [...n.readBy, userId];
        return { ...n, readBy };
      });
      await erpStore.saveModuleData(MODULE_KEY, updated);
      return NextResponse.json({ success: true, data: updated });
    }

    if (action === 'mark_all_read') {
      const ids: string[] | null = Array.isArray(body?.ids) ? body.ids.map(String) : null;
      const idSet = ids ? new Set(ids) : null;
      const updated = current.map((n) => {
        if (idSet && !idSet.has(n.id)) return n;
        if (n.readBy.includes(userId)) return n;
        return { ...n, readBy: [...n.readBy, userId] };
      });
      await erpStore.saveModuleData(MODULE_KEY, updated);
      return NextResponse.json({ success: true, data: updated });
    }

    if (action === 'dismiss') {
      const id = String(body?.id || '');
      if (!id) {
        return NextResponse.json({ success: false, error: 'Notification id required.' }, { status: 400 });
      }
      const updated = current.map((n) => {
        if (n.id !== id) return n;
        const dismissedBy = n.dismissedBy.includes(userId) ? n.dismissedBy : [...n.dismissedBy, userId];
        return { ...n, dismissedBy };
      });
      await erpStore.saveModuleData(MODULE_KEY, updated);
      return NextResponse.json({ success: true, data: updated });
    }

    if (action === 'clear_all') {
      const ids: string[] | null = Array.isArray(body?.ids) ? body.ids.map(String) : null;
      const idSet = ids ? new Set(ids) : null;
      const updated = current.map((n) => {
        if (idSet && !idSet.has(n.id)) return n;
        if (n.dismissedBy.includes(userId)) return n;
        return { ...n, dismissedBy: [...n.dismissedBy, userId] };
      });
      await erpStore.saveModuleData(MODULE_KEY, updated);
      return NextResponse.json({ success: true, data: updated });
    }

    return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
