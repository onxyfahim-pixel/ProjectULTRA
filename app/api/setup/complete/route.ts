import { NextRequest, NextResponse } from 'next/server';
import { extractClientIp, getVerifiedRequester } from '@/lib/auth/server-auth';
import { completeInitialSetup, SetupCompletePayload } from '@/lib/services/setup-wizard-service';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SetupCompletePayload;
    const requester = getVerifiedRequester(req);
    const clientIp = extractClientIp(req);
    const userAgent = req.headers.get('user-agent');

    const result = await completeInitialSetup(body, requester, clientIp, userAgent);
    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.status }
      );
    }

    const response = NextResponse.json({
      success: true,
      mode: result.mode,
      token: result.token,
      user: result.user,
      setupState: result.setupState,
      generalSettings: 'generalSettings' in result ? result.generalSettings : undefined,
      pdfHeaderSettings: 'pdfHeaderSettings' in result ? result.pdfHeaderSettings : undefined,
      securitySettings: 'securitySettings' in result ? result.securitySettings : undefined,
      appearanceSettings: 'appearanceSettings' in result ? result.appearanceSettings : undefined,
    });

    response.cookies.set('erp_token', result.token, {
      httpOnly: false,
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
      sameSite: 'lax',
    });

    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to complete initial setup' },
      { status: 500 }
    );
  }
}
