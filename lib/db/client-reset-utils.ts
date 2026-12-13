'use client';

const PROTECTED_BROWSER_KEYS = new Set([
  'erp_token',
  'erp_user_profile',
  'erp_zero_state',
  'erp_setup_mode',
  'settings_active_tab',
  'garments_qms_ultra_appearance_v4',
  'garments_qms_ultra_appearance_v5',
  'garments_erp_general_settings',
  'garments_erp_pdf_header_settings',
  'garments_erp_notifications_config_v2',
  'garments_erp_security_settings',
]);

/**
 * Safely clears browser localStorage data caches for all ERP modules while keeping
 * user login session (`erp_token`, `erp_user_profile`), UI appearance preferences,
 * and company/system settings intact.
 */
export function clearBrowserErpDataCaches(mode: 'blank' | 'defaults'): void {
  if (typeof window === 'undefined') return;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || PROTECTED_BROWSER_KEYS.has(k)) continue;
      if (
        k.startsWith('erp_') ||
        k.startsWith('buyer_orders') ||
        k.startsWith('production_') ||
        k.startsWith('garments_erp_cloud_') ||
        k === 'garments_erp_notifications_items_v2'
      ) {
        if (k !== 'garments_erp_cloud_config_v1') {
          keysToRemove.push(k);
        }
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));

    if (mode === 'blank') {
      localStorage.setItem('erp_zero_state', 'true');
      localStorage.setItem('erp_production_orders_v1', '[]');
      localStorage.setItem('erp_production_orders', '[]');
      localStorage.setItem('erp_buyer_orders_v1', '[]');
      localStorage.setItem('erp_buyer_orders', '[]');
      localStorage.setItem('erp_inspections_v1', '[]');
      localStorage.setItem('erp_inspections', '[]');
      localStorage.setItem('erp_inventory_v1', '[]');
      localStorage.setItem('erp_inventory', '[]');
      localStorage.setItem('erp_inventory_receive_records', '[]');
      localStorage.setItem('erp_inventory_issue_records', '[]');
      localStorage.setItem('erp_wip_records_v1', '[]');
      localStorage.setItem('erp_wip_records', '[]');
      localStorage.setItem('erp_universal_audit_logs_v1', '[]');
    } else {
      localStorage.removeItem('erp_zero_state');
    }
  } catch (err) {
    console.warn('[ERP Reset] Browser cache cleanup warning:', err);
  }
}
