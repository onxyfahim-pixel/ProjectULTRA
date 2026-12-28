import {
  MetaMessageMode,
  shouldDispatchWhatsAppSeverity,
  WhatsAppProvider,
  WhatsAppSeverityFilter,
} from './whatsapp-provider';

export type AlertSeverity = 'urgent' | 'warning' | 'info' | 'success';

export interface ModuleAlertDefinition {
  id: string;
  name: string;
  module: string;
  category: 'BUYER_ORDERS' | 'PRODUCTION_IE' | 'QUALITY_QC' | 'COMPLIANCE_AUDIT' | 'INVENTORY_WH' | 'GENERAL_HR';
  description: string;
  defaultSeverity: AlertSeverity;
  defaultRoles: string[]; // Role names allowed by default
}

export interface ErpNotificationItem {
  id: string;
  alertTypeId: string;
  title: string;
  message: string;
  module: string;
  severity: AlertSeverity;
  createdAt?: string; // ISO-8601 timestamp
  timestamp: string; // ISO-8601 or legacy display string
  read: boolean; // Legacy fallback when readBy is absent
  readBy?: string[]; // Per-user read state (multi-PC safe)
  dismissedBy?: string[]; // Per-user dismissal state (multi-PC safe)
  targetRoles?: string[]; // Specific roles; if empty/undefined, all roles with view permission for module receive it
  targetUserId?: string; // Optional specific user
  linkId?: string;
  dedupeKey?: string; // Prevents duplicate alerts across multi-PC automated scans
  triggeredBy?: string;
  metadata?: Record<string, any>;
}

export interface RoleNotificationRule {
  alertTypeId: string;
  enabled: boolean;
  allowedRoles: string[];
}

export interface NotificationConfig {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  webhookEnabled: boolean;
  soundAlerts: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  emailRecipients: string;
  smtpHost: string;
  webhookUrl: string;
  webhookChannel: string;
  // WhatsApp Real-Time Alerts (Meta Cloud API, CallMeBot, Twilio, or Custom Gateway)
  whatsappEnabled: boolean;
  whatsappProvider: WhatsAppProvider;
  whatsappRecipients: string;
  whatsappSeverityFilter: WhatsAppSeverityFilter;
  whatsappMetaPhoneNumberId: string;
  whatsappMetaAccessToken: string;
  whatsappMetaMessageMode: MetaMessageMode;
  whatsappMetaTemplateName: string;
  whatsappMetaTemplateLanguage: string;
  whatsappMetaTemplateIncludeParams: boolean;
  whatsappCallmebotApiKey: string;
  whatsappTwilioAccountSid: string;
  whatsappTwilioAuthToken: string;
  whatsappTwilioFromNumber: string;
  whatsappCustomGatewayUrl: string;
  whatsappCustomGatewayToken: string;
  // Threshold values
  dhuThresholdPercent: number; // default: 3.0%
  nearbyCrdDays: number; // default: 10 days
  targetDeficitPercent: number; // default: 15%
  lineReportDelayMinutes: number; // default: 60 mins
  // Alert rules by alertTypeId
  alertRules: Record<string, RoleNotificationRule>;
}

// Comprehensive catalog of all alert types from all ERP modules
export const MODULE_ALERT_CATALOG: ModuleAlertDefinition[] = [
  // 1. BUYER & ORDERS MODULE
  {
    id: 'new_order_added',
    name: 'New Buyer Order Added',
    module: 'buyer_order',
    category: 'BUYER_ORDERS',
    description: 'Triggered instantly when a new buyer purchase order (PO) or style is registered in the system.',
    defaultSeverity: 'info',
    defaultRoles: ['Super Admin', 'QC Manager', 'Viewer'],
  },
  {
    id: 'nearby_crd_order',
    name: 'Nearby CRD Delivery Date Alert',
    module: 'buyer_order',
    category: 'BUYER_ORDERS',
    description: 'Triggered when an active buyer order delivery date (CRD) is approaching within the configured threshold days.',
    defaultSeverity: 'warning',
    defaultRoles: ['Super Admin', 'QC Manager', 'Viewer'],
  },
  {
    id: 'shipment_delay_risk',
    name: 'Shipment Milestone Delay Risk',
    module: 'buyer_order',
    category: 'BUYER_ORDERS',
    description: 'Triggered when production pace indicates critical risk of missing the planned ex-factory shipment milestone.',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager'],
  },
  {
    id: 'sample_approval_pending',
    name: 'Sample Fit Approval Pending',
    module: 'buyer_order',
    category: 'BUYER_ORDERS',
    description: 'Notification when Fit sample, Size Set, or PP sample review is awaiting buyer comments or sign-off.',
    defaultSeverity: 'info',
    defaultRoles: ['Super Admin', 'QC Manager'],
  },

  // 2. PRODUCTION & PLANNING IE MODULE
  {
    id: 'target_alert',
    name: 'Production Hourly Target Shortfall',
    module: 'production',
    category: 'PRODUCTION_IE',
    description: 'Triggered when hourly line output is lower than target threshold (e.g. > 15% below target SMV rate).',
    defaultSeverity: 'warning',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'line_report_not_submitted',
    name: 'Line Report Not Submitted Alert',
    module: 'production',
    category: 'PRODUCTION_IE',
    description: 'Triggered when a sewing/finishing line hourly quality or production report is missing past schedule.',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'dhu_alert',
    name: 'DHU Quality Spike Alert',
    module: 'production',
    category: 'PRODUCTION_IE',
    description: 'Triggered immediately when line DHU (Defects per Hundred Units) exceeds the upper control limit (> 3.0%).',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'machine_breakdown_alert',
    name: 'Critical Sewing Machine Breakdown',
    module: 'machine_maintenance',
    category: 'PRODUCTION_IE',
    description: 'Notifies floor supervisors and maintenance when a key workstation machine experiences downtime.',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },

  // 3. QUALITY ASSURANCE & INSPECTIONS MODULE
  {
    id: 'aql_critical_failure',
    name: 'AQL Final Inspection Rejection',
    module: 'inspections',
    category: 'QUALITY_QC',
    description: 'Alert dispatched immediately when an export shipment FRI audit fails AQL 1.5/2.5 acceptance criteria.',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'incoming_quarantine_alert',
    name: 'Raw Material Fabric Quarantine (ASTM D5430 > 28 pts)',
    module: 'incoming_qc',
    category: 'QUALITY_QC',
    description: 'Triggered when incoming raw fabric roll exceeds 4-point penalty score and is placed in quarantine.',
    defaultSeverity: 'warning',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'critical_defect_spike',
    name: 'Critical Defect Cluster Outbreak',
    module: 'defects_library',
    category: 'QUALITY_QC',
    description: 'Alert when recurring critical defects (e.g. broken needle, oil stain, skipped stitch) cluster on a line.',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'lab_test_failure',
    name: 'Lab Fastness & Shrinkage Test Failure',
    module: 'testing',
    category: 'QUALITY_QC',
    description: 'Alert when fabric wash fastness, rub fastness, or dimensional stability test fails buyer spec.',
    defaultSeverity: 'warning',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'calibration_overdue',
    name: 'Equipment Calibration Due / Overdue',
    module: 'calibration',
    category: 'QUALITY_QC',
    description: 'Dispatches notice when QA testing instruments (GSM balance, Tensile tester) reach ISO 17025 verification date.',
    defaultSeverity: 'warning',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },

  // 4. CAPA, ROOT CAUSE & COMPLIANCE AUDITS
  {
    id: 'capa_overdue',
    name: 'CAPA 8D Resolution Overdue',
    module: 'capa',
    category: 'COMPLIANCE_AUDIT',
    description: 'Daily reminder when 8D corrective & preventive action plan exceeds the agreed implementation deadline.',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager'],
  },
  {
    id: 'customer_claim_alert',
    name: 'Buyer Customer Complaint / Claim Logged',
    module: 'customer_complaint',
    category: 'COMPLIANCE_AUDIT',
    description: 'Alert dispatched when a buyer logs an official defect claim, debit note, or store return complaint.',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager', 'Viewer'],
  },
  {
    id: 'upcoming_audit_alert',
    name: 'ISO 9001 / WRAP / BSCI Factory Audit Due',
    module: 'audit',
    category: 'COMPLIANCE_AUDIT',
    description: 'Broadcast reminders 14 days and 3 days prior to external third-party or buyer technical compliance audits.',
    defaultSeverity: 'info',
    defaultRoles: ['Super Admin', 'QC Manager', 'Viewer'],
  },
  {
    id: 'high_risk_fmea_alert',
    name: 'High FMEA Risk Index Detected (RPN > 150)',
    module: 'risk_assessment',
    category: 'COMPLIANCE_AUDIT',
    description: 'Alert when manufacturing risk assessment scores severe occurrence or failure severity in style analysis.',
    defaultSeverity: 'warning',
    defaultRoles: ['Super Admin', 'QC Manager'],
  },

  // 5. INVENTORY, SUB-SUPPLIERS & DOCUMENTATION
  {
    id: 'low_stock_warning',
    name: 'Raw Material Low Stock Warning',
    module: 'inventory',
    category: 'INVENTORY_WH',
    description: 'Triggered when allocated fabric rolls, sewing thread spools, or trims drop below safety buffer stock.',
    defaultSeverity: 'warning',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector', 'Viewer'],
  },
  {
    id: 'sub_supplier_rating_alert',
    name: 'Tier-2 Sub-Supplier Quality Downgrade',
    module: 'sub_supplier',
    category: 'INVENTORY_WH',
    description: 'Alert when a washing plant, printing mill, or dye house delivery rating falls below acceptable tier grade.',
    defaultSeverity: 'info',
    defaultRoles: ['Super Admin', 'QC Manager'],
  },
  {
    id: 'sop_review_due',
    name: 'SOP & Quality Manual Periodic Review Due',
    module: 'sop_management',
    category: 'GENERAL_HR',
    description: 'Reminder when factory Standard Operating Procedures reach annual compliance review deadline.',
    defaultSeverity: 'info',
    defaultRoles: ['Super Admin', 'QC Manager'],
  },
  {
    id: 'training_matrix_due',
    name: 'Operator Skill Training Recertification Due',
    module: 'training',
    category: 'GENERAL_HR',
    description: 'Alert when sewing operators or end-line QC auditors are due for periodic eye test or skill recertification.',
    defaultSeverity: 'info',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'floor_notice_broadcast',
    name: 'Factory Floor Emergency Notice Broadcast',
    module: 'communication',
    category: 'GENERAL_HR',
    description: 'Broadcasted to all personnel when plant management releases an urgent quality or operational bulletin.',
    defaultSeverity: 'info',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector', 'Viewer'],
  },
  {
    id: 'ppm_action_overdue',
    name: 'PPM Action Item Overdue Alert',
    module: 'ppm_meeting',
    category: 'QUALITY_QC',
    description: 'Triggered when a Pre-Production Meeting corrective action item passes its committed target deadline without completion.',
    defaultSeverity: 'urgent',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector'],
  },
  {
    id: 'ppm_meeting_scheduled',
    name: 'New Pre-Production (PPM) Meeting Scheduled',
    module: 'ppm_meeting',
    category: 'QUALITY_QC',
    description: 'Notifies merchandising, QA, production, and IE floor teams when a PPM is convened for an upcoming bulk order.',
    defaultSeverity: 'info',
    defaultRoles: ['Super Admin', 'QC Manager', 'Inspector', 'Viewer'],
  },
  {
    id: 'ppm_checklist_pending',
    name: 'PPM Pre-Production Checklist Pending Sign-off',
    module: 'ppm_meeting',
    category: 'QUALITY_QC',
    description: 'Alert when critical checklist items (fit sample, tech pack, lab test) remain pending within 48 hours of planned cutting start.',
    defaultSeverity: 'warning',
    defaultRoles: ['Super Admin', 'QC Manager'],
  },
];

export const INITIAL_ERP_NOTIFICATIONS: ErpNotificationItem[] = [];

// Helper to construct clean initial default notification rules (no fake placeholder URLs/emails)
export function buildDefaultNotificationConfig(): NotificationConfig {
  const alertRules: Record<string, RoleNotificationRule> = {};

  MODULE_ALERT_CATALOG.forEach((def) => {
    alertRules[def.id] = {
      alertTypeId: def.id,
      enabled: true,
      allowedRoles: [...def.defaultRoles],
    };
  });

  return {
    inAppEnabled: true,
    emailEnabled: false,
    smsEnabled: false,
    webhookEnabled: false,
    soundAlerts: true,
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '06:00',
    emailRecipients: '',
    smtpHost: '',
    webhookUrl: '',
    webhookChannel: '',
    whatsappEnabled: false,
    whatsappProvider: 'meta_cloud',
    whatsappRecipients: '',
    whatsappSeverityFilter: 'warning_and_urgent',
    whatsappMetaPhoneNumberId: '',
    whatsappMetaAccessToken: '',
    whatsappMetaMessageMode: 'text',
    whatsappMetaTemplateName: 'hello_world',
    whatsappMetaTemplateLanguage: 'en_US',
    whatsappMetaTemplateIncludeParams: false,
    whatsappCallmebotApiKey: '',
    whatsappTwilioAccountSid: '',
    whatsappTwilioAuthToken: '',
    whatsappTwilioFromNumber: '',
    whatsappCustomGatewayUrl: '',
    whatsappCustomGatewayToken: '',
    dhuThresholdPercent: 3.0,
    nearbyCrdDays: 10,
    targetDeficitPercent: 15,
    lineReportDelayMinutes: 60,
    alertRules,
  };
}

/**
 * Formats an ISO-8601 timestamp into a crisp relative label ("Just now", "4m ago", "2h ago", "Yesterday", "Dec 12").
 * Gracefully preserves legacy non-ISO strings if encountered.
 */
export function formatRelativeTimestamp(isoOrLabel?: string, nowMs: number = Date.now()): string {
  if (!isoOrLabel) return 'Just now';
  const parsed = Date.parse(isoOrLabel);
  if (Number.isNaN(parsed)) {
    return isoOrLabel;
  }
  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Checks whether the current local time falls inside configured Quiet Hours (supports overnight spans like 22:00 -> 06:00).
 */
export function isWithinQuietHours(config: NotificationConfig, now: Date = new Date()): boolean {
  if (!config.quietHoursEnabled) return false;
  const parseMins = (hhmm: string): number | null => {
    const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  };
  const start = parseMins(config.quietHoursStart);
  const end = parseMins(config.quietHoursEnd);
  if (start === null || end === null || start === end) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  if (start < end) {
    return current >= start && current < end;
  }
  // Overnight quiet window (e.g., 22:00 to 06:00)
  return current >= start || current < end;
}

export function isNotificationReadForUser(notif: ErpNotificationItem, userId?: string): boolean {
  if (Array.isArray(notif.readBy)) {
    if (!userId) return notif.readBy.length > 0 || Boolean(notif.read);
    return notif.readBy.includes(userId) || Boolean(notif.read);
  }
  return Boolean(notif.read);
}

export function isNotificationDismissedForUser(notif: ErpNotificationItem, userId?: string): boolean {
  if (!userId || !Array.isArray(notif.dismissedBy)) return false;
  return notif.dismissedBy.includes(userId);
}

const STORAGE_KEY_NOTIFS = 'garments_erp_notifications_items_v2';
const STORAGE_KEY_CONFIG = 'garments_erp_notifications_config_v2';

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

let sharedAudioCtx: AudioContext | null = null;

// Browser-safe, Multi-PC Server-Synced Central Notification Manager
export class NotificationService {
  public static getNotifications(): ErpNotificationItem[] {
    if (typeof window === 'undefined') return INITIAL_ERP_NOTIFICATIONS;
    try {
      const stored = localStorage.getItem(STORAGE_KEY_NOTIFS);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    localStorage.setItem(STORAGE_KEY_NOTIFS, JSON.stringify(INITIAL_ERP_NOTIFICATIONS));
    return [...INITIAL_ERP_NOTIFICATIONS];
  }

  public static saveNotifications(items: ErpNotificationItem[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY_NOTIFS, JSON.stringify(items));
      window.dispatchEvent(new CustomEvent('erp_notifications_updated', { detail: { items } }));
    } catch {}
  }

  /**
   * Pulls the shared notification feed from Server/MySQL so all PCs stay in sync.
   */
  public static async syncFromServer(): Promise<ErpNotificationItem[]> {
    if (typeof window === 'undefined') return INITIAL_ERP_NOTIFICATIONS;
    try {
      const res = await fetch('/api/notifications', {
        headers: getAuthHeaders(),
        cache: 'no-store',
      });
      if (!res.ok) return this.getNotifications();
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        this.saveNotifications(json.data);
        return json.data;
      }
    } catch {}
    return this.getNotifications();
  }

  public static getConfig(): NotificationConfig {
    const defaults = buildDefaultNotificationConfig();
    if (typeof window === 'undefined') return defaults;
    try {
      const stored = localStorage.getItem(STORAGE_KEY_CONFIG);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Clean up legacy fake placeholder values if still sitting in old localStorage
        const cleanedWebhookUrl =
          parsed.webhookUrl === 'https://hooks.slack.com/services/T00/B00/XXXXX' ? '' : parsed.webhookUrl;
        const cleanedEmailRecipients =
          parsed.emailRecipients === 'qa.director@valiantgarments.com, factory.gm@valiantgarments.com'
            ? ''
            : parsed.emailRecipients;
        const cleanedSmtpHost = parsed.smtpHost === 'smtp.mailgun.org' && !cleanedEmailRecipients ? '' : parsed.smtpHost;

        return {
          ...defaults,
          ...parsed,
          webhookUrl: cleanedWebhookUrl ?? defaults.webhookUrl,
          emailRecipients: cleanedEmailRecipients ?? defaults.emailRecipients,
          smtpHost: cleanedSmtpHost ?? defaults.smtpHost,
          webhookEnabled: cleanedWebhookUrl ? Boolean(parsed.webhookEnabled) : false,
          alertRules: { ...defaults.alertRules, ...(parsed.alertRules || {}) },
        };
      }
    } catch {}
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(defaults));
    return defaults;
  }

  public static saveConfig(cfg: NotificationConfig): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(cfg));
      window.dispatchEvent(new CustomEvent('erp_notification_config_updated', { detail: cfg }));
    } catch {}

    // Persist to shared server store so all users receive Super Admin notification rules
    fetch('/api/modules/notification_config', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ data: cfg }),
    }).catch(() => {});
  }

  /**
   * Filter notifications strictly based on inAppEnabled, per-user dismissal, role, and module permissions.
   */
  public static filterForUser(
    notifications: ErpNotificationItem[],
    user: { id?: string; email?: string; name?: string; role?: string; isSuperAdmin?: boolean } | null,
    can: (moduleKey: string, action: 'view' | 'create' | 'edit' | 'delete' | 'export') => boolean,
    config: NotificationConfig = this.getConfig()
  ): ErpNotificationItem[] {
    if (!user) return [];
    if (config.inAppEnabled === false) return [];

    const userId = String(user.id || user.email || user.name || '');
    const isSuper = Boolean(
      user.isSuperAdmin ||
      user.role === 'ADMIN' ||
      user.role === 'Super Admin' ||
      (user.role as string) === 'super_admin'
    );

    return notifications.filter((notif) => {
      // 0. Exclude notifications dismissed by this user
      if (isNotificationDismissedForUser(notif, userId)) {
        return false;
      }

      // 1. Alert Rule check: is this alert type enabled in config?
      const rule = config.alertRules[notif.alertTypeId];
      if (rule && rule.enabled === false) {
        return false;
      }

      // 2. Direct user targeting
      if (notif.targetUserId && user.id && notif.targetUserId !== user.id) {
        return false;
      }

      // Super Admin receives all enabled alerts
      if (isSuper) return true;

      // 3. Module permission gate: user MUST have view permission for the alert's module!
      if (notif.module && !can(notif.module, 'view')) {
        return false;
      }

      // 4. Role configuration check: is user's role allowed to receive this alert?
      if (rule && rule.allowedRoles && rule.allowedRoles.length > 0) {
        const userRole = (user.role || '').trim();
        const userRoleClean = userRole.toLowerCase().replace(/[\s_-]+/g, '');
        const roleAllowed = rule.allowedRoles.some(
          (r) =>
            r.toLowerCase() === userRole.toLowerCase() ||
            r.toLowerCase().replace(/[\s_-]+/g, '') === userRoleClean ||
            r === 'All'
        );
        if (!roleAllowed) {
          return false;
        }
      }

      return true;
    });
  }

  public static playChime(severity: AlertSeverity = 'info'): void {
    if (typeof window === 'undefined') return;
    const cfg = this.getConfig();
    if (!cfg.inAppEnabled || !cfg.soundAlerts || isWithinQuietHours(cfg)) return;
    if (!('AudioContext' in window || 'webkitAudioContext' in window)) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
        sharedAudioCtx = new AudioCtx();
      }
      if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
      }
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.frequency.value = severity === 'urgent' ? 987.77 : severity === 'warning' ? 783.99 : 659.25;
      gain.gain.setValueAtTime(0.07, sharedAudioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + 0.22);
      osc.start();
      osc.stop(sharedAudioCtx.currentTime + 0.22);
    } catch {}
  }

  // Per-user read & dismiss actions (optimistic local update + atomic server sync)
  public static markRead(id: string, userId?: string): void {
    const uid = userId || 'local';
    const updated = this.getNotifications().map((n) => {
      if (n.id !== id) return n;
      const readBy = Array.isArray(n.readBy) ? (n.readBy.includes(uid) ? n.readBy : [...n.readBy, uid]) : [uid];
      return { ...n, readBy };
    });
    this.saveNotifications(updated);

    if (typeof window !== 'undefined') {
      fetch('/api/notifications', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'mark_read', id }),
      }).catch(() => {});
    }
  }

  public static markAllRead(ids: string[], userId?: string): void {
    const uid = userId || 'local';
    const idSet = new Set(ids);
    const updated = this.getNotifications().map((n) => {
      if (!idSet.has(n.id)) return n;
      const readBy = Array.isArray(n.readBy) ? (n.readBy.includes(uid) ? n.readBy : [...n.readBy, uid]) : [uid];
      return { ...n, readBy };
    });
    this.saveNotifications(updated);

    if (typeof window !== 'undefined') {
      fetch('/api/notifications', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'mark_all_read', ids }),
      }).catch(() => {});
    }
  }

  public static dismiss(id: string, userId?: string): void {
    const uid = userId || 'local';
    const updated = this.getNotifications().map((n) => {
      if (n.id !== id) return n;
      const dismissedBy = Array.isArray(n.dismissedBy)
        ? n.dismissedBy.includes(uid)
          ? n.dismissedBy
          : [...n.dismissedBy, uid]
        : [uid];
      return { ...n, dismissedBy };
    });
    this.saveNotifications(updated);

    if (typeof window !== 'undefined') {
      fetch('/api/notifications', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'dismiss', id }),
      }).catch(() => {});
    }
  }

  public static clearAll(ids: string[], userId?: string): void {
    const uid = userId || 'local';
    const idSet = new Set(ids);
    const updated = this.getNotifications().map((n) => {
      if (!idSet.has(n.id)) return n;
      const dismissedBy = Array.isArray(n.dismissedBy)
        ? n.dismissedBy.includes(uid)
          ? n.dismissedBy
          : [...n.dismissedBy, uid]
        : [uid];
      return { ...n, dismissedBy };
    });
    this.saveNotifications(updated);

    if (typeof window !== 'undefined') {
      fetch('/api/notifications', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'clear_all', ids }),
      }).catch(() => {});
    }
  }

  // Dispatch a new alert (multi-PC synced via server + optional live webhook)
  public static triggerAlert(payload: {
    alertTypeId: string;
    title: string;
    message: string;
    module?: string;
    severity?: AlertSeverity;
    targetRoles?: string[];
    targetUserId?: string;
    linkId?: string;
    dedupeKey?: string;
    silent?: boolean;
    skipWebhook?: boolean;
    metadata?: Record<string, any>;
  }): ErpNotificationItem | null {
    const cfg = this.getConfig();
    const rule = cfg.alertRules[payload.alertTypeId];
    if (rule && rule.enabled === false) {
      return null;
    }

    const current = this.getNotifications();
    // Local 24h deduplication check before pushing
    if (payload.dedupeKey) {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      const dup = current.some((n) => {
        if (n.dedupeKey !== payload.dedupeKey) return false;
        const ts = Date.parse(n.createdAt || n.timestamp || '');
        return Number.isNaN(ts) || ts >= cutoff;
      });
      if (dup) return null;
    }

    const catalogItem = MODULE_ALERT_CATALOG.find((m) => m.id === payload.alertTypeId);
    const mod = payload.module || catalogItem?.module || 'dashboard';
    const sev = payload.severity || catalogItem?.defaultSeverity || 'info';
    const nowIso = new Date().toISOString();

    const newAlert: ErpNotificationItem = {
      id: `alert-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      alertTypeId: payload.alertTypeId,
      title: payload.title,
      message: payload.message,
      module: mod,
      severity: sev,
      createdAt: nowIso,
      timestamp: nowIso,
      read: false,
      readBy: [],
      dismissedBy: [],
      targetRoles: payload.targetRoles || catalogItem?.defaultRoles,
      targetUserId: payload.targetUserId,
      linkId: payload.linkId,
      dedupeKey: payload.dedupeKey,
      metadata: payload.metadata,
    };

    const updated = [newAlert, ...current].slice(0, 100);
    this.saveNotifications(updated);

    // Persist to Server/MySQL & broadcast live to all connected PCs
    if (typeof window !== 'undefined') {
      fetch('/api/notifications', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'push', notification: newAlert }),
      }).catch(() => {});
    }

    // Play subtle audio chime if enabled & outside Quiet Hours
    if (!payload.silent) {
      this.playChime(sev);
    }

    // Live Slack / Teams / Discord Webhook dispatch (server reads Super Admin webhookUrl from notification_config)
    if (
      !payload.skipWebhook &&
      cfg.webhookEnabled &&
      !isWithinQuietHours(cfg) &&
      typeof window !== 'undefined'
    ) {
      fetch('/api/notifications/webhook', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          title: newAlert.title,
          message: newAlert.message,
          module: newAlert.module,
          severity: newAlert.severity,
        }),
      }).catch(() => {});
    }

    // Live WhatsApp dispatch (server reads Super Admin WhatsApp credentials & recipients from notification_config)
    if (
      !payload.skipWebhook &&
      cfg.whatsappEnabled &&
      shouldDispatchWhatsAppSeverity(sev, cfg.whatsappSeverityFilter || 'warning_and_urgent') &&
      !isWithinQuietHours(cfg) &&
      typeof window !== 'undefined'
    ) {
      fetch('/api/notifications/whatsapp', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          title: newAlert.title,
          message: newAlert.message,
          module: newAlert.module,
          severity: newAlert.severity,
        }),
      }).catch(() => {});
    }

    return newAlert;
  }

  /**
   * Deduplicated automated scanner: checks existing records once per day per record
   * for nearby CRDs, overdue CAPAs, overdue Calibrations, low stock, and upcoming Audits.
   */
  public static runAutomatedScan(sources: {
    buyerOrders?: any[];
    inventory?: any[];
    capas?: any[];
    calibrations?: any[];
    audits?: any[];
  }): number {
    if (typeof window === 'undefined') return 0;
    const cfg = this.getConfig();
    if (!cfg.inAppEnabled) return 0;

    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    let fired = 0;

    // 1. Nearby CRD Buyer Orders
    if (Array.isArray(sources.buyerOrders)) {
      const maxDays = cfg.nearbyCrdDays || 10;
      for (const order of sources.buyerOrders) {
        const status = String(order.status || '').toUpperCase();
        if (['SHIPPED', 'COMPLETED', 'CANCELLED', 'FINAL_AUDIT_PASS'].includes(status)) continue;
        const crdStr = order.shipDate || order.crdDate || order.shipmentDate || order.deliveryDate;
        if (!crdStr) continue;
        const crdTime = Date.parse(crdStr);
        if (Number.isNaN(crdTime)) continue;
        const daysLeft = Math.ceil((crdTime - now.getTime()) / (1000 * 60 * 60 * 24));
        if (daysLeft >= 0 && daysLeft <= maxDays) {
          const orderRef = order.orderNumber || order.poNumber || order.styleNumber || order.id;
          const styleRef = order.styleNumber || order.styleNo || '';
          const res = this.triggerAlert({
            alertTypeId: 'nearby_crd_order',
            title: `Nearby CRD (${daysLeft}d left) — ${orderRef}`,
            message: `${order.buyerName || 'Buyer'} ${styleRef ? `style ${styleRef} ` : ''}has CRD on ${crdStr} (${daysLeft === 0 ? 'due today' : `${daysLeft} days remaining`}).`,
            module: 'buyer_order',
            severity: daysLeft <= 3 ? 'urgent' : 'warning',
            linkId: order.id,
            dedupeKey: `scan:nearby_crd:${order.id}:${todayKey}`,
            silent: true,
            skipWebhook: true,
          });
          if (res) fired++;
        }
      }
    }

    // 2. Low Stock Inventory
    if (Array.isArray(sources.inventory)) {
      const DEFAULT_LOW_STOCK_QTY = 500;
      for (const item of sources.inventory) {
        const qty = Number(item.quantityMeters ?? item.currentStock ?? item.quantity ?? 0);
        const min = Number(item.minStockLevel ?? item.reorderLevel ?? 0);
        const status = String(item.status || '').toUpperCase();
        const rollCount = Number(item.rollCount ?? 999);
        const belowDefaultFloor = min <= 0 && qty <= DEFAULT_LOW_STOCK_QTY;
        const isLow =
          (min > 0 && qty <= min) ||
          belowDefaultFloor ||
          status.includes('LOW') ||
          status.includes('OUT') ||
          qty <= 0 ||
          (rollCount > 0 && rollCount <= 1);
        if (isLow) {
          const itemLabel = item.fabricType || item.itemName || item.name || item.sku || item.itemCode || item.id;
          const reason =
            qty <= 0
              ? 'out of stock (0 remaining)'
              : min > 0 && qty <= min
                ? `at or below safety threshold (${min} ${item.unit || 'units'})`
                : status.includes('LOW') || status.includes('OUT')
                  ? `flagged as ${status}`
                  : belowDefaultFloor
                    ? `below default reorder threshold (${DEFAULT_LOW_STOCK_QTY} ${item.unit || 'units'})`
                    : `down to ${rollCount} roll remaining`;
          const res = this.triggerAlert({
            alertTypeId: 'low_stock_warning',
            title: `Low Stock Warning — ${itemLabel}`,
            message: `Current stock (${qty} ${item.unit || 'units'}) is ${reason}.`,
            module: 'inventory',
            severity: qty <= 0 || status.includes('OUT') ? 'urgent' : 'warning',
            linkId: item.id,
            dedupeKey: `scan:low_stock:${item.id}:${todayKey}`,
            silent: true,
            skipWebhook: true,
          });
          if (res) fired++;
        }
      }
    }

    // 3. Overdue CAPAs
    if (Array.isArray(sources.capas)) {
      for (const capa of sources.capas) {
        const st = String(capa.status || '').toUpperCase();
        if (['CLOSED', 'VERIFIED', 'COMPLETED'].includes(st)) continue;
        const due = capa.targetCompletionDate || capa.dueDate || capa.targetDate;
        if (!due) continue;
        const dueMs = Date.parse(due);
        if (!Number.isNaN(dueMs) && dueMs < now.getTime()) {
          const daysOver = Math.max(1, Math.floor((now.getTime() - dueMs) / (1000 * 60 * 60 * 24)));
          const res = this.triggerAlert({
            alertTypeId: 'capa_overdue',
            title: `CAPA Overdue (${daysOver}d) — ${capa.capaNumber || capa.title || capa.id}`,
            message: `8D CAPA "${capa.title || capa.problemStatement || capa.id}" passed its target date (${due}).`,
            module: 'capa',
            severity: 'urgent',
            linkId: capa.id,
            dedupeKey: `scan:capa_overdue:${capa.id}:${todayKey}`,
            silent: true,
            skipWebhook: true,
          });
          if (res) fired++;
        }
      }
    }

    // 4. Overdue / Due-Soon Equipment Calibrations
    if (Array.isArray(sources.calibrations)) {
      for (const cal of sources.calibrations) {
        const nextDue = cal.nextDueDate || cal.nextCalibrationDate || cal.dueDate;
        if (!nextDue) continue;
        const dueMs = Date.parse(nextDue);
        if (Number.isNaN(dueMs)) continue;
        const daysLeft = Math.ceil((dueMs - now.getTime()) / (1000 * 60 * 60 * 24));
        if (daysLeft <= 7) {
          const calName = cal.deviceName || cal.equipmentName || cal.instrumentName || cal.id;
          const calTag = cal.deviceTag || cal.equipmentId || cal.serialNumber || '';
          const res = this.triggerAlert({
            alertTypeId: 'calibration_overdue',
            title: `${daysLeft < 0 ? 'Calibration Overdue' : 'Calibration Due Soon'} — ${calName}`,
            message: `Instrument ${calTag} ISO 17025 calibration ${daysLeft < 0 ? `is overdue by ${Math.abs(daysLeft)} day(s)` : `is due in ${daysLeft} day(s)`} (${nextDue}).`,
            module: 'calibration',
            severity: daysLeft < 0 ? 'urgent' : 'warning',
            linkId: cal.id,
            dedupeKey: `scan:calibration:${cal.id}:${todayKey}`,
            silent: true,
            skipWebhook: true,
          });
          if (res) fired++;
        }
      }
    }

    // 5. Upcoming Audits (within 14 days)
    if (Array.isArray(sources.audits)) {
      for (const aud of sources.audits) {
        const st = String(aud.status || '').toUpperCase();
        if (['COMPLETED', 'CLOSED', 'PASSED'].includes(st)) continue;
        const dateStr = aud.auditDate || aud.scheduledDate;
        if (!dateStr) continue;
        const audMs = Date.parse(dateStr);
        if (Number.isNaN(audMs)) continue;
        const daysLeft = Math.ceil((audMs - now.getTime()) / (1000 * 60 * 60 * 24));
        if (daysLeft >= 0 && daysLeft <= 14) {
          const res = this.triggerAlert({
            alertTypeId: 'upcoming_audit_alert',
            title: `Upcoming Audit (${daysLeft}d) — ${aud.auditTitle || aud.auditType || aud.id}`,
            message: `Scheduled compliance audit on ${dateStr} (${daysLeft === 0 ? 'today' : `in ${daysLeft} days`}).`,
            module: 'audit',
            severity: daysLeft <= 3 ? 'warning' : 'info',
            linkId: aud.id,
            dedupeKey: `scan:audit:${aud.id}:${todayKey}`,
            silent: true,
            skipWebhook: true,
          });
          if (res) fired++;
        }
      }
    }

    return fired;
  }
}
