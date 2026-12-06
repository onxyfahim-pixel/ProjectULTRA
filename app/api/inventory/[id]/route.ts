import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireModulePermission } from '@/lib/auth/server-auth';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireModulePermission(req, 'inventory', 'edit');
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const { id } = await params;

    const body = await req.json();
    const updated = erpStore.updateInventoryItem(id, body, user);
    return NextResponse.json({ success: true, item: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireModulePermission(req, 'inventory', 'delete');
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const { id } = await params;

    const deleted = erpStore.deleteInventoryItem(id, user);
    return NextResponse.json({ success: true, deleted, id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
