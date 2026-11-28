import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { mysqlManager } from '@/lib/db/mysql-client';
import { requireAuth } from '@/lib/auth/server-auth';
import { normalizeRoleKey } from '@/lib/auth/jwt';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const { id } = await params;
    let att = mysqlManager.getConnectedStatus()
      ? await mysqlManager.getAttachment(id)
      : erpStore.getAttachment(id);

    if (att && att.fileData?.startsWith('__DISK_FILE__:')) {
      att = erpStore.getAttachment(id) || att;
    }

    if (!att) {
      return NextResponse.json({ success: false, error: 'Attachment not found' }, { status: 404 });
    }

    const url = new URL(req.url);
    const action = url.searchParams.get('action');
    if ((action === 'download' || action === 'inline') && att.fileData?.startsWith('data:')) {
      const matches = att.fileData.match(/^data:([A-Za-z0-9.+/-]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const contentType = matches[1];
        const buffer = Buffer.from(matches[2], 'base64');
        const disposition = action === 'inline' ? 'inline' : 'attachment';
        const safeFileName = (att.fileName || 'attachment').replace(/["\\\r\n]/g, '_');
        return new NextResponse(buffer, {
          headers: {
            'Content-Type': contentType,
            'Content-Disposition': `${disposition}; filename="${safeFileName}"`,
            'Cache-Control': 'private, max-age=3600',
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      attachment: att,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const normRole = normalizeRoleKey(user.role);
    if (normRole === 'VIEWER' || normRole === 'OPERATOR' || normRole === 'READ ONLY') {
      return NextResponse.json({ success: false, error: 'Forbidden: Read-only role cannot delete attachments.' }, { status: 403 });
    }
    const { id } = await params;
    const deleted = erpStore.deleteAttachment(id, user);

    return NextResponse.json({
      success: deleted,
      id,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
