import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireAuth } from '@/lib/auth/server-auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const stats = erpStore.getDashboardStats();
  const productionOrders = erpStore.getProductionOrders();
  const auditLogs = erpStore.getAuditLogs();
  return NextResponse.json({
    ...stats,
    productionOrders,
    recentAuditLogs: auditLogs.slice(0, 5),
  });
}
