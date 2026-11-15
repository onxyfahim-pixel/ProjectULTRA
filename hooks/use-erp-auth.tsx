'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { UserSession, Role, ROLE_PERMISSIONS, RolePermissions } from '@/lib/types/erp';
import { DEMO_USERS } from '@/lib/auth/jwt';
import { RoleDefinition, DEFAULT_SYSTEM_ROLES, resolveCanonicalRoleId } from '@/lib/auth/rbac-rules';

export interface AuthContextType {
  user: UserSession;
  token: string | null;
  isAuthenticated: boolean;
  permissions: RolePermissions;
  roles: RoleDefinition[];
  can: (moduleKey: string, action: 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve' | 'review') => boolean;
  login: (identifier: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  switchRole: (role: Role) => Promise<void>;
  switchUser: (userId: string) => Promise<void>;
  updateUserProfile: (updates: Partial<UserSession>) => void;
  refreshRoles: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function ErpAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('erp_user_profile');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          return { ...DEMO_USERS[0], ...parsed };
        } catch (e) {}
      }
    }
    return DEMO_USERS[0];
  });
  const [token, setToken] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [roles, setRoles] = useState<RoleDefinition[]>(DEFAULT_SYSTEM_ROLES);

  // Authenticate session on initial mount
  useEffect(() => {
    let isMounted = true;
    async function checkSession() {
      try {
        const storedToken = localStorage.getItem('erp_token');
        if (!storedToken) {
          if (isMounted) {
            setIsAuthenticated(false);
            setIsLoading(false);
          }
          return;
        }

        const res = await fetch('/api/auth/me', {
          headers: {
            Authorization: `Bearer ${storedToken}`,
          },
        });

        if (res.ok) {
          const data = await res.json();
          if (isMounted && data.success && data.user) {
            let finalUser = data.user;
            const savedProfile = localStorage.getItem('erp_user_profile');
            if (savedProfile) {
              try {
                const parsed = JSON.parse(savedProfile);
                if (parsed.id === finalUser.id) {
                  // Never trust client-cached privilege fields over verified JWT claims
                  const { role: _ignoredRole, isSuperAdmin: _ignoredSuper, ...safeProfile } = parsed;
                  finalUser = { ...finalUser, ...safeProfile };
                }
              } catch (e) {}
            }
            setUser(finalUser);
            setToken(storedToken);
            setIsAuthenticated(true);
            if (typeof document !== 'undefined' && !document.cookie.includes('erp_token=')) {
              document.cookie = `erp_token=${storedToken}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
            }
          } else {
            localStorage.removeItem('erp_token');
            localStorage.removeItem('erp_user_profile');
            if (isMounted) setIsAuthenticated(false);
          }
        } else {
          localStorage.removeItem('erp_token');
          localStorage.removeItem('erp_user_profile');
          if (isMounted) setIsAuthenticated(false);
        }
      } catch {
        if (isMounted) setIsAuthenticated(false);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    checkSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.user && data.token) {
        const finalUser = data.user;
        setUser(finalUser);
        setToken(data.token);
        setIsAuthenticated(true);
        localStorage.setItem('erp_token', data.token);
        localStorage.setItem('erp_user_profile', JSON.stringify(finalUser));
        return { success: true };
      } else {
        return { success: false, error: data.error || 'Invalid username or password' };
      }
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error connecting to Host PC.' };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('erp_token');
    localStorage.removeItem('erp_user_profile');
    document.cookie = 'erp_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    setToken(null);
    setIsAuthenticated(false);
    setUser(DEMO_USERS[0]);
  }, []);

  // Fetch roles list on mount and listen to live updates
  const refreshRoles = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/roles');
      if (res.ok) {
        const data = await res.json();
        if (data.roles && Array.isArray(data.roles)) {
          setRoles(data.roles);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    refreshRoles();

    const handleRolesUpdate = (e: any) => {
      if (e.detail && Array.isArray(e.detail)) {
        setRoles(e.detail);
      } else {
        refreshRoles();
      }
    };

    window.addEventListener('erp_module_erp_roles_matrix_updated', handleRolesUpdate);
    return () => {
      window.removeEventListener('erp_module_erp_roles_matrix_updated', handleRolesUpdate);
    };
  }, [refreshRoles]);

  const can = useCallback(
    (moduleKey: string, action: 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve' | 'review'): boolean => {
      if (!user) return false;
      // Super Admin has full unrestricted access across all modules
      if (
        user.isSuperAdmin ||
        user.role === 'ADMIN' ||
        user.role === 'Super Admin' ||
        user.role === 'super_admin'
      ) {
        return true;
      }

      const rawLower = (user.role || '').trim().toLowerCase();
      const userRoleClean = rawLower.replace(/[\s_-]+/g, '');
      const canonicalRoleId = resolveCanonicalRoleId(user.role || '').toLowerCase();
      const matchRole = (r: RoleDefinition) =>
        r.id.toLowerCase() === rawLower ||
        r.name.toLowerCase() === rawLower ||
        r.id.toLowerCase() === canonicalRoleId ||
        r.id.toLowerCase().replace(/[\s_-]+/g, '') === userRoleClean ||
        r.name.toLowerCase().replace(/[\s_-]+/g, '') === userRoleClean;

      const roleDef = roles.find(matchRole) || DEFAULT_SYSTEM_ROLES.find(matchRole);

      if (!roleDef) {
        return false;
      }

      if (roleDef.isSystemRole || roleDef.id === 'super_admin') {
        return true;
      }

      const mod = roleDef.permissions?.[moduleKey];
      if (!mod) {
        return false;
      }

      if (action === 'review') {
        return Boolean(mod.review || mod.approve || false);
      }

      return Boolean(mod[action]);
    },
    [user, roles]
  );

  const switchUser = useCallback(async (userId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user && data.token) {
          setUser(data.user);
          setToken(data.token);
          setIsAuthenticated(true);
          if (typeof window !== 'undefined') {
            localStorage.setItem('erp_token', data.token);
            localStorage.setItem('erp_user_profile', JSON.stringify(data.user));
          }
        }
      }
    } catch (err) {
      console.warn('Switch user error:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const switchRole = useCallback(async (role: Role) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, userId: user?.id }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user && data.token) {
          setUser(data.user);
          setToken(data.token);
          setIsAuthenticated(true);
          if (typeof window !== 'undefined') {
            localStorage.setItem('erp_token', data.token);
            localStorage.setItem('erp_user_profile', JSON.stringify(data.user));
          }
        }
      }
    } catch (err) {
      console.error('Role switch failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const updateUserProfile = useCallback((updates: Partial<UserSession>) => {
    setUser((prev) => {
      const updated = { ...prev, ...updates };
      if (typeof window !== 'undefined') {
        localStorage.setItem('erp_user_profile', JSON.stringify(updated));
      }
      return updated;
    });
  }, []);

  const permissions = user ? (ROLE_PERMISSIONS[user.role as any] || ROLE_PERMISSIONS.OPERATOR) : ROLE_PERMISSIONS.OPERATOR;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        permissions,
        roles,
        can,
        login,
        logout,
        switchRole,
        switchUser,
        updateUserProfile,
        refreshRoles,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useErpAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useErpAuth must be used within an ErpAuthProvider');
  }
  return context;
}
