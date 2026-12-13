'use client';

import React from 'react';
import { useErpAuth } from '@/hooks/use-erp-auth';

export interface ModulePermissionsResult {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  canManage: boolean;
  canApprove: boolean;
  canReview: boolean;
  canStartInspection: boolean;
  isSuperAdmin: boolean;
}

/**
 * Reusable hook to evaluate active user permissions for a given ERP module.
 * Returns boolean flags: canView, canCreate, canEdit, canDelete, canExport, canManage, canApprove, canReview, canStartInspection, isSuperAdmin.
 */
export function useModulePermission(moduleKey: string): ModulePermissionsResult {
  const { can, user } = useErpAuth();

  const isSuperAdmin = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'ADMIN' ||
    user?.role === 'Super Admin' ||
    user?.role === 'super_admin'
  );

  return {
    canView: can(moduleKey, 'view'),
    canCreate: can(moduleKey, 'create'),
    canEdit: can(moduleKey, 'edit'),
    canDelete: can(moduleKey, 'delete'),
    canExport: can(moduleKey, 'export'),
    canManage: can(moduleKey, 'manage'),
    canApprove: can(moduleKey, 'approve'),
    canReview: can(moduleKey, 'review') || can(moduleKey, 'approve'),
    canStartInspection: can(moduleKey, 'startInspection'),
    isSuperAdmin,
  };
}

/**
 * Conditional permission guards for rendering UI elements
 */
export function CanCreate({ module, children }: { module: string; children: React.ReactNode }) {
  const { canCreate } = useModulePermission(module);
  if (!canCreate) return null;
  return <>{children}</>;
}

export function CanEdit({ module, children }: { module: string; children: React.ReactNode }) {
  const { canEdit } = useModulePermission(module);
  if (!canEdit) return null;
  return <>{children}</>;
}

export function CanDelete({ module, children }: { module: string; children: React.ReactNode }) {
  const { canDelete } = useModulePermission(module);
  if (!canDelete) return null;
  return <>{children}</>;
}

export function CanExport({ module, children }: { module: string; children: React.ReactNode }) {
  const { canExport } = useModulePermission(module);
  if (!canExport) return null;
  return <>{children}</>;
}

export function CanApprove({ module, children }: { module: string; children: React.ReactNode }) {
  const { canApprove } = useModulePermission(module);
  if (!canApprove) return null;
  return <>{children}</>;
}

export function CanReview({ module, children }: { module: string; children: React.ReactNode }) {
  const { canReview } = useModulePermission(module);
  if (!canReview) return null;
  return <>{children}</>;
}

export function CanManage({ module, children }: { module: string; children: React.ReactNode }) {
  const { canManage } = useModulePermission(module);
  if (!canManage) return null;
  return <>{children}</>;
}
