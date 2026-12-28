import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { isAdminRole } from '@/lib/auth/jwt';
import { requireAuth } from '@/lib/auth/server-auth';
import {
  dispatchWhatsAppAlert,
  shouldDispatchWhatsAppSeverity,
  WhatsAppDispatchConfig,
  WhatsAppProvider,
  WhatsAppSeverityFilter,
} from '@/lib/notifications/whatsapp-provider';

export const dynamic = 'force-dynamic';

function buildConfigFromSource(src: any): WhatsAppDispatchConfig {
  const providerRaw = String(src?.whatsappProvider || src?.provider || 'meta_cloud').trim();
  const validProviders: WhatsAppProvider[] = ['meta_cloud', 'callmebot', 'twilio', 'custom_gateway'];
  const provider: WhatsAppProvider = validProviders.includes(providerRaw as WhatsAppProvider)
    ? (providerRaw as WhatsAppProvider)
    : 'meta_cloud';

  const sevRaw = String(src?.whatsappSeverityFilter || src?.severityFilter || 'warning_and_urgent').trim();
  const severityFilter: WhatsAppSeverityFilter =
    sevRaw === 'urgent_only' || sevRaw === 'all' ? sevRaw : 'warning_and_urgent';

  return {
    provider,
    recipients: String(src?.whatsappRecipients ?? src?.recipients ?? '').trim(),
    severityFilter,
    metaPhoneNumberId: String(src?.whatsappMetaPhoneNumberId ?? src?.metaPhoneNumberId ?? '').trim(),
    metaAccessToken: String(src?.whatsappMetaAccessToken ?? src?.metaAccessToken ?? '').trim(),
    metaMessageMode:
      (src?.whatsappMetaMessageMode ?? src?.metaMessageMode) === 'template' ? 'template' : 'text',
    metaTemplateName: String(src?.whatsappMetaTemplateName ?? src?.metaTemplateName ?? 'hello_world').trim(),
    metaTemplateLanguage: String(src?.whatsappMetaTemplateLanguage ?? src?.metaTemplateLanguage ?? 'en_US').trim(),
    metaTemplateIncludeParams: Boolean(
      src?.whatsappMetaTemplateIncludeParams ?? src?.metaTemplateIncludeParams ?? false
    ),
    callmebotApiKey: String(src?.whatsappCallmebotApiKey ?? src?.callmebotApiKey ?? '').trim(),
    twilioAccountSid: String(src?.whatsappTwilioAccountSid ?? src?.twilioAccountSid ?? '').trim(),
    twilioAuthToken: String(src?.whatsappTwilioAuthToken ?? src?.twilioAuthToken ?? '').trim(),
    twilioFromNumber: String(src?.whatsappTwilioFromNumber ?? src?.twilioFromNumber ?? '').trim(),
    customGatewayUrl: String(src?.whatsappCustomGatewayUrl ?? src?.customGatewayUrl ?? '').trim(),
    customGatewayToken: String(src?.whatsappCustomGatewayToken ?? src?.customGatewayToken ?? '').trim(),
  };
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    await erpStore.waitForReady();

    const body = await req.json();
    const isTest = Boolean(body?.isTest);
    const savedConfig = erpStore.getModuleData<any>('notification_config', null);
    const sysSettings = erpStore.getModuleData<any>('system_settings', null);

    let waConfig: WhatsAppDispatchConfig;

    if (isTest) {
      // Only Super Admin / Admin can send ad-hoc test WhatsApp payloads with unsaved credentials
      if (!isAdminRole(user.role) && !user.isSuperAdmin) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Only Super Admin can test WhatsApp credentials.' },
          { status: 403 }
        );
      }
      waConfig = buildConfigFromSource({
        ...(savedConfig || {}),
        ...(body?.config || body || {}),
      });
    } else {
      // Operational alerts ALWAYS use server-saved Super Admin config
      if (!savedConfig || !savedConfig.whatsappEnabled) {
        return NextResponse.json(
          { success: false, error: 'WhatsApp dispatch is disabled or not configured by Super Admin.' },
          { status: 400 }
        );
      }
      waConfig = buildConfigFromSource(savedConfig);
      if (!shouldDispatchWhatsAppSeverity(String(body?.severity || 'info'), waConfig.severityFilter)) {
        return NextResponse.json({
          success: true,
          skipped: true,
          reason: `Alert severity filtered by WhatsApp rule (${waConfig.severityFilter}).`,
        });
      }
    }

    const title = String(body?.title || 'Garments ERP Alert').trim().slice(0, 220);
    const message = String(body?.message || '').trim().slice(0, 800);
    const moduleName = String(body?.module || 'system').trim();
    const severity = String(body?.severity || 'info').trim();
    const companyName =
      (typeof sysSettings?.companyLegalName === 'string' && sysSettings.companyLegalName.trim()) ||
      (typeof sysSettings?.tradeName === 'string' && sysSettings.tradeName.trim()) ||
      undefined;

    const dispatchResult = await dispatchWhatsAppAlert(
      { title, message, module: moduleName, severity, companyName },
      waConfig
    );

    if (!dispatchResult.success) {
      return NextResponse.json(
        {
          ...dispatchResult,
          success: false,
          error: dispatchResult.error || 'WhatsApp delivery failed.',
        },
        { status: dispatchResult.totalAttempted === 0 ? 400 : 502 }
      );
    }

    return NextResponse.json({
      ...dispatchResult,
      success: true,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal error' }, { status: 500 });
  }
}
