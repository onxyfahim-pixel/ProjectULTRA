import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { mysqlManager } from '@/lib/db/mysql-client';
import { requireAuth, hasModulePermissionForUser } from '@/lib/auth/server-auth';
import { isAdminRole } from '@/lib/auth/jwt';
import { ALL_MODULE_IDS, resolveRbacModuleId } from '@/lib/auth/rbac-rules';
import { validateAttachmentUploadPayload } from '@/lib/auth/live-event-guard';

const PUBLIC_BRANDING_ENTITIES = new Set(['COMPANY_LOGO', 'BRAND_LOGO', 'USER_PROFILE', 'PDF_HEADER']);

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const isAdmin = Boolean(user.isSuperAdmin || isAdminRole(user.role));

    const url = new URL(req.url);
    const entityType = url.searchParams.get('entityType') || undefined;
    const entityId = url.searchParams.get('entityId') || undefined;
    const moduleKey = url.searchParams.get('moduleKey') || undefined;
    const includeData = url.searchParams.get('includeData') === 'true';

    if (!isAdmin && moduleKey) {
      const rbacMod = resolveRbacModuleId(moduleKey);
      if (ALL_MODULE_IDS.includes(rbacMod) && !hasModulePermissionForUser(user, rbacMod, 'view')) {
        return NextResponse.json(
          { success: false, error: `RBAC Forbidden: Role "${user.role}" cannot view attachments for "${rbacMod}".` },
          { status: 403 }
        );
      }
    }

    let items = mysqlManager.getConnectedStatus()
      ? await mysqlManager.loadAttachments({ entityType, entityId, moduleKey, includeData })
      : [];

    if (!items || items.length === 0) {
      items = erpStore.getAttachments({ entityType, entityId, moduleKey });
    }

    if (!isAdmin) {
      items = items.filter((att) => {
        if (att.entityType && PUBLIC_BRANDING_ENTITIES.has(att.entityType.toUpperCase())) return true;
        if (!att.moduleKey) return true;
        const rbacMod = resolveRbacModuleId(att.moduleKey);
        return !ALL_MODULE_IDS.includes(rbacMod) || hasModulePermissionForUser(user, rbacMod, 'view');
      });
    }

    return NextResponse.json({
      success: true,
      attachments: items,
      count: items.length,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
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
    const body = await req.json();
    const att = body.attachment || body;

    const isSelfProfileUpload =
      String(att.entityType || '').toUpperCase() === 'USER_PROFILE' &&
      (!att.entityId || att.entityId === user.id);

    if (!isSelfProfileUpload && !user.isSuperAdmin && !isAdminRole(user.role)) {
      const rbacMod = att.moduleKey ? resolveRbacModuleId(att.moduleKey) : '';
      const allowed =
        rbacMod && ALL_MODULE_IDS.includes(rbacMod)
          ? hasModulePermissionForUser(user, rbacMod, ['create', 'edit'])
          : ALL_MODULE_IDS.some((m) => hasModulePermissionForUser(user, m, ['create', 'edit']));
      if (!allowed) {
        return NextResponse.json(
          { success: false, error: `RBAC Forbidden: Role "${user.role}" cannot upload attachments${rbacMod ? ` to "${rbacMod}"` : ''}.` },
          { status: 403 }
        );
      }
    }

    if (!att.fileName || !att.fileData) {
      return NextResponse.json(
        { success: false, error: 'fileName and fileData are required for attachment upload.' },
        { status: 400 }
      );
    }

    const payloadCheck = validateAttachmentUploadPayload(att.fileData);
    if (!payloadCheck.valid) {
      return NextResponse.json(
        { success: false, error: payloadCheck.error || 'Invalid attachment payload.' },
        { status: 413 }
      );
    }

    const saved = erpStore.upsertAttachment(
      {
        id: att.id,
        entityType: att.entityType || 'GENERAL',
        entityId: att.entityId || 'general',
        moduleKey: att.moduleKey || '',
        fileName: att.fileName,
        fileType: att.fileType || 'document',
        fileSize: att.fileSize || Math.round((att.fileData.length || 0) * 0.75),
        mimeType: att.mimeType || att.fileType || '',
        category: att.category || 'GENERAL_ATTACHMENT',
        fileData: att.fileData,
        uploadedBy: user?.name || att.uploadedBy || 'Current User',
        notes: att.notes,
      },
      user
    );

    return NextResponse.json({
      success: true,
      attachment: saved,
      isMysqlConnected: mysqlManager.getConnectedStatus(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
