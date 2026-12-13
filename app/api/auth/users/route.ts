import { NextRequest, NextResponse } from 'next/server';
import { UserStorageManager } from '@/lib/auth/user-storage';
import { erpStore } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth/server-auth';
import { isAdminRole } from '@/lib/auth/jwt';
import { validatePasswordComplexity } from '@/lib/auth/security-policy';
import { Role } from '@/lib/types/erp';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const users = UserStorageManager.getUsers();
    return NextResponse.json({ success: true, users: UserStorageManager.sanitizeUsers(users) });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const requester = auth.user;

    const body = await req.json();
    const { username, name, email, password, role, department, avatarUrl, isSuperAdmin } = body;

    if (!username || !password || !name || !email || !role) {
      return NextResponse.json(
        { success: false, error: 'Username, password, name, email, and role are required.' },
        { status: 400 }
      );
    }

    const passCheck = validatePasswordComplexity(password);
    if (!passCheck.valid) {
      return NextResponse.json({ success: false, error: passCheck.error }, { status: 400 });
    }

    const isSuper = Boolean(
      isSuperAdmin ||
      role === 'ADMIN' ||
      role === 'Super Admin' ||
      (role as string) === 'super_admin'
    );

    const result = UserStorageManager.createUser({
      username,
      name,
      email,
      password,
      role: role as Role,
      department: department || 'Operations',
      avatarUrl,
      isSuperAdmin: isSuper,
    });

    if (!result.success || !result.user) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    erpStore.addAuditLog({
      action: 'USER_CREATED',
      entity: 'UserManagement',
      entityId: result.user.id,
      performedBy: requester.name,
      userRole: requester.role,
      details: `Created user @${result.user.username} (${result.user.name}) with role ${result.user.role}`,
    });

    return NextResponse.json({ success: true, user: UserStorageManager.sanitizeUser(result.user) }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const requester = auth.user;

    const body = await req.json();
    const { id, username, email, password, role, department, isActive, name, avatarUrl, isSuperAdmin } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'User ID is required.' }, { status: 400 });
    }

    if (password) {
      const passCheck = validatePasswordComplexity(password);
      if (!passCheck.valid) {
        return NextResponse.json({ success: false, error: passCheck.error }, { status: 400 });
      }
    }

    const isSuper =
      role !== undefined
        ? Boolean(isAdminRole(role))
        : isSuperAdmin !== undefined
        ? Boolean(isSuperAdmin)
        : undefined;

    const result = UserStorageManager.updateUser(id, {
      ...(username && { username }),
      ...(email && { email }),
      ...(password && { password }),
      ...(role && { role: role as Role }),
      ...(department && { department }),
      ...(isActive !== undefined && { isActive }),
      ...(name && { name }),
      ...(avatarUrl !== undefined && { avatarUrl }),
      ...(isSuper !== undefined && { isSuperAdmin: isSuper }),
    });

    if (!result.success || !result.user) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    const sanitizedUser = UserStorageManager.sanitizeUser(result.user);

    erpStore.addAuditLog({
      action: 'USER_UPDATED',
      entity: 'UserManagement',
      entityId: id,
      performedBy: requester.name,
      userRole: requester.role,
      details: `Updated attributes for user @${result.user.username} (${result.user.name})`,
    });

    erpStore.broadcast({
      type: 'USER_PROFILE_UPDATED',
      user: sanitizedUser,
      updatedBy: requester.name,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, user: sanitizedUser });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const requester = auth.user;

    const url = new URL(req.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'User ID is required.' }, { status: 400 });
    }

    const result = UserStorageManager.deleteUser(id);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    erpStore.addAuditLog({
      action: 'USER_DELETED',
      entity: 'UserManagement',
      entityId: id,
      performedBy: requester.name,
      userRole: requester.role,
      details: `Deleted user ${id}`,
    });

    return NextResponse.json({ success: true, message: 'User deleted successfully.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
