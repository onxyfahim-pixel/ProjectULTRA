import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireModulePermission } from '@/lib/auth/server-auth';

export async function POST(req: NextRequest) {
  try {
    const auth = requireModulePermission(
      req,
      'inventory',
      'approve',
      'RBAC Violation: Only roles with Inventory Approve permission can batch-modify fabric quality grades.'
    );
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;

    const { ids, grade } = await req.json();
    if (!ids || !Array.isArray(ids) || !grade) {
      return NextResponse.json({ error: 'ids array and grade are required' }, { status: 400 });
    }

    const updated = erpStore.batchUpdateGrade(ids, grade, user);
    return NextResponse.json({ success: true, count: updated.length, items: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
