import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { mysqlManager } from '@/lib/db/mysql-client';
import { requireAuth, requireModulePermission, scopeRecordsForBuyerRep } from '@/lib/auth/server-auth';
import { BuyerOrder } from '@/lib/types/modules';

// GET: Load all buyer orders from MySQL (with cache fallback)
export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    await erpStore.waitForReady();
    if (erpStore.isZeroState()) {
      return NextResponse.json({
        success: true,
        orders: [],
        isMysqlConnected: mysqlManager.getConnectedStatus(),
        count: 0,
      });
    }

    let orders: BuyerOrder[] = [];
    if (mysqlManager.getConnectedStatus()) {
      orders = await mysqlManager.loadBuyerOrders();
    }
    if (!orders || orders.length === 0) {
      orders = erpStore.getBuyerOrders();
    }

    const scopedOrders = scopeRecordsForBuyerRep(auth.user, orders);

    return NextResponse.json({
      success: true,
      orders: scopedOrders,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
      count: scopedOrders.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// POST: Create or Update Buyer Order (single OR batch bulk import with 9-Stage WIP Records)
export async function POST(req: NextRequest) {
  try {
    const auth = requireModulePermission(req, 'buyer_order', ['create', 'edit']);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const body = await req.json();

    // Batch Bulk Import Mode: { orders: BuyerOrder[], duplicateMode?: 'skip' | 'update' }
    if (Array.isArray(body?.orders)) {
      const incomingOrders: BuyerOrder[] = body.orders;
      if (incomingOrders.length === 0) {
        return NextResponse.json(
          { success: false, error: 'At least one valid purchase order is required for bulk import.' },
          { status: 400 }
        );
      }
      if (incomingOrders.length > 2000) {
        return NextResponse.json(
          { success: false, error: 'Maximum 2,000 POs per batch upload. Please split larger files into batches.' },
          { status: 400 }
        );
      }

      const duplicateMode: 'skip' | 'update' =
        body.duplicateMode === 'update' ? 'update' : 'skip';

      const result = erpStore.upsertBuyerOrdersBatch(incomingOrders, user, duplicateMode);

      return NextResponse.json({
        success: true,
        ...result,
        isMysqlConnected: mysqlManager.getConnectedStatus(),
        message: `Imported ${result.created.length} new POs${result.updated.length > 0 ? `, updated ${result.updated.length}` : ''}${result.skipped.length > 0 ? `, skipped ${result.skipped.length} duplicates` : ''}.`,
      });
    }

    // Single Order Upsert Mode
    const orderData: BuyerOrder = body.order || body;

    if (!orderData.orderNumber || !orderData.buyerName) {
      return NextResponse.json(
        { success: false, error: 'Order Number and Buyer Name are required' },
        { status: 400 }
      );
    }

    const saved = erpStore.upsertBuyerOrder(orderData, user);

    return NextResponse.json({
      success: true,
      order: saved,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
      message: `Order ${saved.orderNumber} persisted to database with WIP Record.`,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}

// DELETE: Remove Buyer Order
export async function DELETE(req: NextRequest) {
  try {
    const auth = requireModulePermission(req, 'buyer_order', 'delete');
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const url = new URL(req.url);
    const id = url.searchParams.get('id') || '';

    if (!id) {
      return NextResponse.json({ success: false, error: 'Order ID is required' }, { status: 400 });
    }

    const deleted = erpStore.deleteBuyerOrder(id, user);

    return NextResponse.json({
      success: deleted,
      message: deleted ? `Order ${id} removed successfully.` : `Order ${id} not found.`,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
