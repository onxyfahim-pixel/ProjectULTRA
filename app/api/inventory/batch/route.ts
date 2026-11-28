import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { hasPermission } from '@/lib/auth/jwt';
import { requireAuth } from '@/lib/auth/server-auth';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    // RBAC: Only QA_MANAGER and ADMIN can batch approve / reclassify quality grades
    if (!hasPermission(user.role, ['ADMIN', 'QA_MANAGER'])) {
      return NextResponse.json(
        { error: `RBAC Violation: Only QA Managers and Admins can batch-modify fabric quality grades. Current role: ${user.role}` },
        { status: 403 }
      );
    }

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
