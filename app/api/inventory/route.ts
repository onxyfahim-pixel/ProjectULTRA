import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { hasPermission } from '@/lib/auth/jwt';
import { requireAuth } from '@/lib/auth/server-auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  await erpStore.waitForReady();
  const items = erpStore.getInventory();
  return NextResponse.json({ success: true, items });
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    if (!hasPermission(user.role, ['ADMIN', 'QA_MANAGER', 'WAREHOUSE_INSPECTOR'])) {
      return NextResponse.json(
        { error: `Role ${user.role} cannot add inventory items.` },
        { status: 403 }
      );
    }

    const body = await req.json();
    const created = erpStore.addInventoryItem(body, user);
    return NextResponse.json({ success: true, item: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
