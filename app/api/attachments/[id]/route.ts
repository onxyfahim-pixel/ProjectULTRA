import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { mysqlManager } from '@/lib/db/mysql-client';
import { requireAuth, hasModulePermissionForUser } from '@/lib/auth/server-auth';
import { ALL_MODULE_IDS, resolveRbacModuleId } from '@/lib/auth/rbac-rules';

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

    // Enforce module-level view RBAC on attachment download/retrieval (allow branding/profile assets for all logged-in users)
    const entityUpper = String(att.entityType || '').toUpperCase();
    const isSharedAsset =
      entityUpper === 'COMPANY_LOGO' ||
      entityUpper === 'BRAND_LOGO' ||
      entityUpper === 'USER_PROFILE' ||
      entityUpper === 'PDF_HEADER';
    if (!isSharedAsset && att.moduleKey) {
      const rbacMod = resolveRbacModuleId(att.moduleKey);
      if (ALL_MODULE_IDS.includes(rbacMod) && !hasModulePermissionForUser(auth.user, rbacMod, 'view')) {
        return NextResponse.json(
          { success: false, error: `RBAC Forbidden: Role "${auth.user.role}" cannot access attachments for "${rbacMod}".` },
          { status: 403 }
        );
      }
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
    const { id } = await params;
    const existingAtt = erpStore.getAttachment(id);
    const attModule = existingAtt?.moduleKey ? resolveRbacModuleId(existingAtt.moduleKey) : '';
    const canDeleteAtt =
      (attModule && ALL_MODULE_IDS.includes(attModule)
        ? hasModulePermissionForUser(user, attModule, ['delete', 'edit'])
        : ALL_MODULE_IDS.some((m) => hasModulePermissionForUser(user, m, 'delete'))) ||
      (existingAtt?.uploadedBy && existingAtt.uploadedBy === user.name);
    if (!canDeleteAtt) {
      return NextResponse.json(
        { success: false, error: `RBAC Forbidden: Role "${user.role}" cannot delete this attachment.` },
        { status: 403 }
      );
    }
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
