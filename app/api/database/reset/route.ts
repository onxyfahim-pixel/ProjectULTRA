import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth/server-auth';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;

    const body = await req.json().catch(() => ({}));
    const mode = (body.mode || 'blank') as 'blank' | 'defaults';

    const result = await erpStore.resetDatabase(mode, user);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.message }, { status: 403 });
    }

    return NextResponse.json({
      success: result.success,
      message: result.message,
      mode,
      isMysqlConnected: erpStore.isMysqlActive(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
