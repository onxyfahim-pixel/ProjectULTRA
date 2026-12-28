import { NextRequest, NextResponse } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { mysqlManager } from '@/lib/db/mysql-client';
import { CentralStorageManager } from '@/lib/db/central-storage';
import { requireAdmin } from '@/lib/auth/server-auth';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const body = await req.json();

    if (!body || (!body.inventory && !body.inspections && !body.modulesData && !body.attachments)) {
      return NextResponse.json(
        { success: false, error: 'Invalid backup file: Missing ERP entities.' },
        { status: 400 }
      );
    }

    const inventory = Array.isArray(body.inventory) ? body.inventory : [];
    const inspections = Array.isArray(body.inspections) ? body.inspections : [];
    const productionOrders = Array.isArray(body.productionOrders) ? body.productionOrders : [];
    const productionRecords = Array.isArray(body.productionRecords) ? body.productionRecords : [];
    const buyerOrders = Array.isArray(body.buyerOrders) ? body.buyerOrders : [];
    const auditLogs = Array.isArray(body.auditLogs) ? body.auditLogs : [];
    const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
    const modulesData = body.modulesData && typeof body.modulesData === 'object' ? { ...body.modulesData } : {};

    if (buyerOrders.length > 0) modulesData.buyer_orders = buyerOrders;
    if (productionRecords.length > 0) modulesData.production_records = productionRecords;

    const diskPreparedAttachments = erpStore.prepareRestoredAttachmentsForDisk(rawAttachments);

    // 1. Save to local central storage (with disk-offloaded attachment files hydrated into data/uploads/)
    CentralStorageManager.saveCentralData({
      version: 2,
      lastSavedAt: new Date().toISOString(),
      hostSystem: 'Garments ERP Host Center (Restored)',
      inventory,
      inspections,
      productionOrders,
      auditLogs,
      modulesData,
      attachments: diskPreparedAttachments,
    });

    // 2. Reload erpStore cache
    erpStore.loadFromDisk();

    // 3. Sync to MySQL if active (persist full raw base64 payloads into MySQL attachments table)
    if (erpStore.isMysqlActive()) {
      for (const item of inventory) {
        await mysqlManager.upsertInventoryItem(item);
      }
      for (const insp of inspections) {
        await mysqlManager.insertInspection(insp);
      }
      for (const pr of productionRecords) {
        await mysqlManager.upsertProductionRecord(pr);
      }
      for (const bo of buyerOrders) {
        await mysqlManager.upsertBuyerOrder(bo);
      }
      for (const att of rawAttachments) {
        await mysqlManager.upsertAttachment(att);
      }
      for (const [key, data] of Object.entries(modulesData)) {
        await mysqlManager.saveModuleData(key, data);
      }
    }

    // Log the restore
    erpStore.addAuditLog({
      action: 'DATABASE_BACKUP_RESTORED',
      entity: 'SystemBackup',
      entityId: 'backup_restore',
      performedBy: auth.user.name,
      userRole: auth.user.role,
      details: `Restored ${inventory.length} inventory items, ${inspections.length} inspections, ${buyerOrders.length} orders, ${rawAttachments.length} attachments, and ${Object.keys(modulesData).length} modules.`,
    });

    return NextResponse.json({
      success: true,
      message: 'Database backup successfully restored!',
      restoredInventoryCount: inventory.length,
      restoredInspectionsCount: inspections.length,
      restoredOrdersCount: buyerOrders.length,
      restoredAttachmentsCount: rawAttachments.length,
      restoredModulesCount: Object.keys(modulesData).length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
