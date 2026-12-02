import { NextResponse } from 'next/server';
import { getSetupStatus } from '@/lib/services/setup-wizard-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const status = await getSetupStatus();
    return NextResponse.json(status);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to read setup status' },
      { status: 500 }
    );
  }
}
