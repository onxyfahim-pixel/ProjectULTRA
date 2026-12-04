import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { mysqlManager } from '@/lib/db/mysql-client';
import { requireAuth } from '@/lib/auth/server-auth';
import { normalizeRoleKey } from '@/lib/auth/jwt';
import { ProductionOrder } from '@/lib/types/erp';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    await erpStore.waitForReady();
    if (erpStore.isZeroState()) {
      return NextResponse.json({
        success: true,
        records: [],
        isMysqlConnected: mysqlManager.getConnectedStatus(),
        count: 0,
      });
    }

    let records: ProductionOrder[] = [];
    if (mysqlManager.getConnectedStatus()) {
      records = await mysqlManager.loadProductionRecords();
    }
    if (!records || records.length === 0) {
      records = erpStore.getProductionRecords();
    }

    return NextResponse.json({
      success: true,
      records,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
      count: records.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const normRole = normalizeRoleKey(user.role);
    if (normRole === 'VIEWER' || normRole === 'OPERATOR' || normRole === 'READ ONLY') {
      return NextResponse.json({ success: false, error: 'Forbidden: Read-only role cannot modify production records.' }, { status: 403 });
    }
    const body = await req.json();
    const recordData: ProductionOrder = body.record || body;

    const saved = erpStore.upsertProductionRecord(recordData, user);

    return NextResponse.json({
      success: true,
      record: saved,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const normRole = normalizeRoleKey(user.role);
    if (normRole === 'VIEWER' || normRole === 'OPERATOR' || normRole === 'READ ONLY') {
      return NextResponse.json({ success: false, error: 'Forbidden: Read-only role cannot delete production records.' }, { status: 403 });
    }
    const url = new URL(req.url);
    const id = url.searchParams.get('id') || '';

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Record ID is required for deletion.' },
        { status: 400 }
      );
    }

    const deleted = erpStore.deleteProductionRecord(id, user);

    return NextResponse.json({
      success: deleted,
      id,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
