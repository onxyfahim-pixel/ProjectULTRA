import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { isAdminRole } from '@/lib/auth/jwt';
import { requireAuth } from '@/lib/auth/server-auth';
import { UserStorageManager } from '@/lib/auth/user-storage';

async function handleProfileUpdate(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const requester = auth.user;

    const body = await req.json();
    const {
      id,
      username,
      name,
      email,
      phone,
      designation,
      department,
      employeeId,
      factoryUnit,
      workShift,
      emergencyContact,
      timezone,
      language,
      bio,
      avatarUrl,
    } = body;

    const targetId = id || requester.id;
    const isAdmin = isAdminRole(requester.role) || Boolean(requester.isSuperAdmin);
    if (targetId !== requester.id && !isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You can only update your own profile.' },
        { status: 403 }
      );
    }

    if (username !== undefined) {
      const cleanU = String(username).trim().toLowerCase();
      if (cleanU.length < 3 || !/^[a-z0-9._-]+$/.test(cleanU)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Username must be at least 3 characters and contain only letters, numbers, dots, underscores, or hyphens.',
          },
          { status: 400 }
        );
      }
    }

    const updates: Record<string, any> = {
      profileUpdatedAt: new Date().toISOString(),
    };
    if (username !== undefined) updates.username = String(username).trim().toLowerCase();
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = email;
    if (phone !== undefined) updates.phone = phone;
    if (designation !== undefined) updates.designation = designation;
    if (department !== undefined) updates.department = department;
    if (employeeId !== undefined) updates.employeeId = employeeId;
    if (factoryUnit !== undefined) updates.factoryUnit = factoryUnit;
    if (workShift !== undefined) updates.workShift = workShift;
    if (emergencyContact !== undefined) updates.emergencyContact = emergencyContact;
    if (timezone !== undefined) updates.timezone = timezone;
    if (language !== undefined) updates.language = language;
    if (bio !== undefined) updates.bio = bio;
    if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;

    const updateRes = UserStorageManager.updateUser(targetId, updates);
    if (!updateRes.success || !updateRes.user) {
      return NextResponse.json(
        { success: false, error: updateRes.error || 'User not found.' },
        { status: updateRes.error === 'User not found.' ? 404 : 400 }
      );
    }

    const sanitizedUser = UserStorageManager.sanitizeUser(updateRes.user);

    erpStore.addAuditLog({
      action: 'PROFILE_UPDATED',
      entity: 'UserProfile',
      entityId: targetId,
      performedBy: requester.name,
      userRole: requester.role,
      details: `Profile updated for @${updateRes.user.username} (${updateRes.user.name})`,
    });

    erpStore.broadcast({
      type: 'USER_PROFILE_UPDATED',
      user: sanitizedUser,
      updatedBy: requester.name,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully!',
      user: sanitizedUser,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  return handleProfileUpdate(req);
}

export async function POST(req: NextRequest) {
  return handleProfileUpdate(req);
}
