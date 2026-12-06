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
  can: (moduleKey: string, action: 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve' | 'review' | 'startInspection') => boolean;
  login: (
    identifier: string,
    password: string,
    totpCode?: string
  ) => Promise<{ success: boolean; requires2Fa?: boolean; error?: string }>;
  completeSessionLogin: (user: UserSession, token: string) => void;
  logout: () => void;
  switchRole: (role: Role) => Promise<{ success: boolean; error?: string }>;
  switchUser: (userId: string) => Promise<{ success: boolean; error?: string }>;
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
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${storedToken}`,
          },
        });

        if (res.ok) {
          const data = await res.json();
          if (isMounted && data.success && data.user) {
            // Server profile from /api/auth/me is authoritative so profile photo & edits
            // made on another device are never overwritten by stale localStorage cache.
            const finalUser: UserSession = data.user;
            setUser(finalUser);
            setToken(storedToken);
            setIsAuthenticated(true);
            try {
              localStorage.setItem('erp_user_profile', JSON.stringify(finalUser));
            } catch {}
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

  const login = useCallback(async (identifier: string, password: string, totpCode?: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, ...(totpCode ? { totpCode } : {}) }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.user && data.token) {
        const finalUser = data.user;
        setUser(finalUser);
        setToken(data.token);
        setIsAuthenticated(true);
        localStorage.setItem('erp_token', data.token);
        localStorage.setItem('erp_user_profile', JSON.stringify(finalUser));
        if (typeof document !== 'undefined') {
          document.cookie = `erp_token=${data.token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
        }
        return { success: true };
      } else {
        return {
          success: false,
          requires2Fa: Boolean(data.requires2Fa),
          error: data.error || 'Invalid username or password',
        };
      }
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error connecting to Host PC.' };
    }
  }, []);

  const completeSessionLogin = useCallback((sessionUser: UserSession, sessionToken: string) => {
    setUser(sessionUser);
    setToken(sessionToken);
    setIsAuthenticated(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem('erp_token', sessionToken);
      localStorage.setItem('erp_user_profile', JSON.stringify(sessionUser));
    }
    if (typeof document !== 'undefined') {
      document.cookie = `erp_token=${sessionToken}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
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

  // Enforce Terminal Idle Lockout Timeout from Super Admin Security Policy
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const getTimeoutMs = (): number => {
      try {
        const raw = localStorage.getItem('garments_erp_security_settings');
        if (raw) {
          const parsed = JSON.parse(raw);
          const mins = Number(parsed?.inactivityTimeout);
          if (Number.isFinite(mins)) {
            return mins > 0 ? mins * 60_000 : 0;
          }
        }
      } catch {}
      return 30 * 60_000;
    };

    const resetIdleTimer = () => {
      if (timer) clearTimeout(timer);
      const ms = getTimeoutMs();
      if (ms > 0) {
        timer = setTimeout(() => {
          logout();
        }, ms);
      }
    };

    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetIdleTimer, { passive: true }));
    window.addEventListener('erp_security_settings_updated', resetIdleTimer);
    resetIdleTimer();

    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer));
      window.removeEventListener('erp_security_settings_updated', resetIdleTimer);
    };
  }, [isAuthenticated, logout]);

  // Fetch roles list when authenticated and listen to live updates
  const refreshRoles = useCallback(async () => {
    try {
      const storedToken = token || (typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null);
      if (!storedToken) return;
      const res = await fetch('/api/auth/roles', {
        headers: { Authorization: `Bearer ${storedToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.roles && Array.isArray(data.roles)) {
          setRoles(data.roles);
        }
      }
    } catch {}
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshRoles();
    }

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
    (moduleKey: string, action: 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve' | 'review' | 'startInspection'): boolean => {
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

  const switchUser = useCallback(async (userId: string): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    try {
      const activeToken = token || (typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.user && data.token) {
        setUser(data.user);
        setToken(data.token);
        setIsAuthenticated(true);
        if (typeof window !== 'undefined') {
          localStorage.setItem('erp_token', data.token);
          localStorage.setItem('erp_user_profile', JSON.stringify(data.user));
        }
        if (typeof document !== 'undefined') {
          document.cookie = `erp_token=${data.token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
        }
        return { success: true };
      }
      return { success: false, error: data.error || 'Unable to switch user session.' };
    } catch (err: any) {
      console.warn('Switch user error:', err);
      return { success: false, error: err?.message || 'Network error switching user.' };
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  const switchRole = useCallback(async (role: Role): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    try {
      const activeToken = token || (typeof window !== 'undefined' ? localStorage.getItem('erp_token') : null);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        },
        body: JSON.stringify({ role, userId: user?.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.user && data.token) {
        setUser(data.user);
        setToken(data.token);
        setIsAuthenticated(true);
        if (typeof window !== 'undefined') {
          localStorage.setItem('erp_token', data.token);
          localStorage.setItem('erp_user_profile', JSON.stringify(data.user));
        }
        if (typeof document !== 'undefined') {
          document.cookie = `erp_token=${data.token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
        }
        return { success: true };
      }
      return { success: false, error: data.error || 'Unable to switch role.' };
    } catch (err: any) {
      console.error('Role switch failed:', err);
      return { success: false, error: err?.message || 'Network error switching role.' };
    } finally {
      setIsLoading(false);
    }
  }, [user, token]);

  const updateUserProfile = useCallback((updates: Partial<UserSession>) => {
    setUser((prev) => {
      const updated = { ...prev, ...updates };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('erp_user_profile', JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });
  }, []);

  // Real-time cross-device profile sync (profile photo, name, username, etc.)
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return;

    let lastFetchAt = 0;

    const refreshCurrentUser = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastFetchAt < 5000) return;
      lastFetchAt = now;
      try {
        const storedToken = token || localStorage.getItem('erp_token');
        if (!storedToken) return;
        const res = await fetch('/api/auth/me', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${storedToken}` },
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (data?.success && data.user) {
          setUser(data.user);
          try {
            localStorage.setItem('erp_user_profile', JSON.stringify(data.user));
          } catch {}
        }
      } catch {}
    };

    const applyIncomingUser = (incoming: any) => {
      if (!incoming || typeof incoming !== 'object' || !incoming.id) return;
      const { password: _ignoredPassword, ...safeUser } = incoming;
      setUser((prev) => {
        if (!prev || prev.id !== safeUser.id) return prev;
        const merged = { ...prev, ...safeUser };
        try {
          localStorage.setItem('erp_user_profile', JSON.stringify(merged));
        } catch {}
        return merged;
      });
    };

    const handleLiveUserActivity = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.type === 'USER_PROFILE_UPDATED' && detail.user) {
        applyIncomingUser(detail.user);
      }
    };

    const handleUsersListUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (Array.isArray(detail)) {
        const matched = detail.find((u: any) => u && u.id === user.id);
        if (matched) {
          applyIncomingUser(matched);
          return;
        }
      } else if (detail?.type === 'USER_PROFILE_UPDATED' && detail.user) {
        applyIncomingUser(detail.user);
        return;
      }
      refreshCurrentUser(true);
    };

    const handleReconnected = () => {
      refreshCurrentUser(true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshCurrentUser(false);
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'erp_user_profile' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          applyIncomingUser(parsed);
        } catch {}
      }
    };

    window.addEventListener('erp_user_live_activity', handleLiveUserActivity);
    window.addEventListener('erp_module_erp_users_list_updated', handleUsersListUpdated);
    window.addEventListener('erp_live_reconnected', handleReconnected);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('erp_user_live_activity', handleLiveUserActivity);
      window.removeEventListener('erp_module_erp_users_list_updated', handleUsersListUpdated);
      window.removeEventListener('erp_live_reconnected', handleReconnected);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [isAuthenticated, token, user.id]);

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
        completeSessionLogin,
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
