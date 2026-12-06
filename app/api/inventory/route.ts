import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireAuth, requireModulePermission } from '@/lib/auth/server-auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  await erpStore.waitForReady();
  const items = erpStore.getInventory();
  return NextResponse.json({ success: true, items });
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireModulePermission(req, 'inventory', ['create', 'edit']);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;

    const body = await req.json();
    const created = erpStore.addInventoryItem(body, user);
    return NextResponse.json({ success: true, item: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
