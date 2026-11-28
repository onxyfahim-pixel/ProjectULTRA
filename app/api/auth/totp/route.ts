import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { requireAdmin } from '@/lib/auth/server-auth';
import { getOrCreateTotpSecret, getSecurityPolicy, verifyConfiguredTotp } from '@/lib/auth/security-policy';
import { buildOtpAuthUri } from '@/lib/auth/totp';
import { erpStore } from '@/lib/db/store';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const secret = getOrCreateTotpSecret();
    const policy = getSecurityPolicy();
    const otpauthUri = buildOtpAuthUri(auth.user.email || auth.user.username || 'admin', 'Garments QMS ERP', secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 180, margin: 1 });

    return NextResponse.json({
      success: true,
      secret,
      otpauthUri,
      qrDataUrl,
      is2FaEnabled: Boolean(policy.is2FaEnabled),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const code = String(body.code || '').trim();
    if (!verifyConfiguredTotp(code)) {
      return NextResponse.json(
        { success: false, error: 'Invalid 6-digit authenticator code. Please check your device clock and try again.' },
        { status: 400 }
      );
    }

    const current = getSecurityPolicy();
    const updated = { ...current, is2FaEnabled: true, updatedAt: new Date().toISOString() };
    erpStore.saveModuleData('security_settings', updated, auth.user);

    erpStore.addAuditLog({
      action: '2FA_ENABLED',
      entity: 'UserSecurity',
      entityId: auth.user.id,
      performedBy: auth.user.name,
      userRole: auth.user.role,
      details: 'Two-Factor Authentication (TOTP) verified and enforced across login policy.',
    });

    return NextResponse.json({ success: true, is2FaEnabled: true, policy: updated });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
