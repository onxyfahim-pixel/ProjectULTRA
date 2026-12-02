import bcrypt from 'bcryptjs';
import { AppUser, Role } from '../types/erp';
import { DEMO_USERS } from './jwt';
import { erpStore } from '../db/store';

const USERS_MODULE_KEY = 'erp_users_list';
const BCRYPT_ROUNDS = 10;

export class UserStorageManager {
  public static isBcryptHash(value?: string): boolean {
    return Boolean(value && /^\$2[aby]\$\d{2}\$/.test(value));
  }

  public static hashPassword(plain: string): string {
    return bcrypt.hashSync(plain, BCRYPT_ROUNDS);
  }

  public static verifyPassword(plain: string, stored?: string): boolean {
    if (!plain || !stored) return false;
    if (this.isBcryptHash(stored)) {
      return bcrypt.compareSync(plain, stored);
    }
    return plain === stored;
  }

  public static sanitizeUser(user: AppUser): Omit<AppUser, 'password'> {
    const { password: _password, ...safe } = user;
    return safe;
  }

  public static sanitizeUsers(users: AppUser[]): Array<Omit<AppUser, 'password'>> {
    return users.map((u) => this.sanitizeUser(u));
  }

  // Get all users from store (MySQL or disk fallback)
  public static getUsers(): AppUser[] {
    const stored = erpStore.getModuleData<AppUser[]>(USERS_MODULE_KEY, []);
    if (!stored || stored.length === 0) {
      // Initialize with DEMO_USERS using bcrypt-hashed passwords
      const seeded = DEMO_USERS.map((u) => ({
        ...u,
        password: this.hashPassword(u.password || '123456'),
      }));
      erpStore.saveModuleData(USERS_MODULE_KEY, seeded);
      return seeded;
    }

    let mutated = false;

    // Ensure Super Admin exists in the list and matches standard profile
    const adminIndex = stored.findIndex(
      (u) => u.id === 'usr_admin' || u.isSuperAdmin === true || u.username === 'admin'
    );
    if (adminIndex === -1) {
      const hashedAdmin = {
        ...DEMO_USERS[0],
        password: this.hashPassword(DEMO_USERS[0].password || 'admin'),
      };
      const merged = [hashedAdmin, ...stored];
      erpStore.saveModuleData(USERS_MODULE_KEY, merged);
      return merged;
    } else {
      if (!stored[adminIndex].name) stored[adminIndex].name = 'Admin User';
      if (!stored[adminIndex].email) stored[adminIndex].email = 'admin@example.com';
      stored[adminIndex].role = 'Super Admin';
      stored[adminIndex].isSuperAdmin = true;
      if (!stored[adminIndex].password) {
        stored[adminIndex].password = this.hashPassword('admin');
        mutated = true;
      }
      if (!stored[adminIndex].avatarUrl) {
        stored[adminIndex].avatarUrl = DEMO_USERS[0].avatarUrl;
        mutated = true;
      }
    }

    // Ensure all users have a hashed password and avatarUrl (migrating legacy plaintext passwords)
    stored.forEach((u) => {
      if (!u.password) {
        const demo = DEMO_USERS.find((d) => d.username === u.username);
        u.password = this.hashPassword(demo?.password || '123456');
        mutated = true;
      } else if (!this.isBcryptHash(u.password)) {
        u.password = this.hashPassword(u.password);
        mutated = true;
      }
      if (!u.avatarUrl) {
        const demo = DEMO_USERS.find((d) => d.username === u.username);
        u.avatarUrl = demo?.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop&crop=face';
        mutated = true;
      }
    });

    // Normalize demo user roles
    const qaIndex = stored.findIndex((u) => u.username === 'tania.qa');
    if (qaIndex !== -1 && (stored[qaIndex].role === 'QA_MANAGER' || !stored[qaIndex].role)) {
      stored[qaIndex].role = 'QC Manager';
      mutated = true;
    }
    const inspIndex = stored.findIndex((u) => u.username === 'rafiq.wh');
    if (inspIndex !== -1 && (stored[inspIndex].role === 'WAREHOUSE_INSPECTOR' || !stored[inspIndex].role)) {
      stored[inspIndex].role = 'Inspector';
      mutated = true;
    }
    const opIndex = stored.findIndex((u) => u.username === 'shirin.op');
    if (opIndex !== -1 && (stored[opIndex].role === 'OPERATOR' || !stored[opIndex].role)) {
      stored[opIndex].role = 'Viewer';
      mutated = true;
    }

    if (mutated) {
      erpStore.saveModuleData(USERS_MODULE_KEY, stored);
    }

    return stored;
  }

  // Find user by username or email
  public static findByIdentifier(identifier: string): AppUser | undefined {
    const clean = identifier.trim().toLowerCase();
    const users = this.getUsers();
    return users.find(
      (u) =>
        (u.username && u.username.toLowerCase() === clean) ||
        (u.email && u.email.toLowerCase() === clean)
    );
  }

  // Find user by ID
  public static findById(id: string): AppUser | undefined {
    const users = this.getUsers();
    return users.find((u) => u.id === id);
  }

  // Authenticate user with username/email and password
  public static authenticate(identifier: string, password: string): { success: boolean; user?: AppUser; error?: string } {
    if (!identifier || !password) {
      return { success: false, error: 'Username/Email and Password are required.' };
    }

    const user = this.findByIdentifier(identifier);
    if (!user) {
      return { success: false, error: 'Invalid username or password.' };
    }

    if (user.isActive === false) {
      return { success: false, error: 'This account has been deactivated by the Super Administrator.' };
    }

    // Check password against bcrypt hash
    if (!this.verifyPassword(password, user.password)) {
      return { success: false, error: 'Invalid username or password.' };
    }

    // Update last login
    this.updateLastLogin(user.id);

    return { success: true, user };
  }

  private static updateLastLogin(id: string): void {
    const users = this.getUsers();
    const index = users.findIndex((u) => u.id === id);
    if (index !== -1) {
      const now = new Date().toISOString();
      users[index].lastLoginAt = now;
      users[index].lastActiveAt = now;
      erpStore.saveModuleData(USERS_MODULE_KEY, users);
    }
  }

  public static touchLastActive(id: string): void {
    const users = this.getUsers();
    const index = users.findIndex((u) => u.id === id);
    if (index === -1) return;
    const prev = users[index].lastActiveAt || users[index].lastLoginAt;
    if (prev && Date.now() - new Date(prev).getTime() < 60000) {
      return;
    }
    users[index].lastActiveAt = new Date().toISOString();
    erpStore.saveModuleData(USERS_MODULE_KEY, users);
  }

  // Create new user (Super Admin only)
  public static createUser(data: {
    username: string;
    name: string;
    email: string;
    password: string;
    role: Role;
    department: string;
    avatarUrl?: string;
    isSuperAdmin?: boolean;
  }): { success: boolean; user?: AppUser; error?: string } {
    const cleanUsername = data.username.trim().toLowerCase();
    const cleanEmail = data.email.trim().toLowerCase();

    if (!cleanUsername || !data.password || !data.name || !cleanEmail) {
      return { success: false, error: 'Username, password, name, and email are required.' };
    }

    const users = this.getUsers();

    if (users.some((u) => u.username && u.username.toLowerCase() === cleanUsername)) {
      return { success: false, error: `Username "${cleanUsername}" is already taken. Please choose another.` };
    }

    if (users.some((u) => u.email && u.email.toLowerCase() === cleanEmail)) {
      return { success: false, error: `Email "${cleanEmail}" is already registered.` };
    }

    const isSuper = data.isSuperAdmin !== undefined
      ? Boolean(data.isSuperAdmin)
      : (data.role === 'ADMIN' || data.role === 'Super Admin' || (data.role as string) === 'super_admin');

    const newUser: AppUser = {
      id: `usr_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      username: cleanUsername,
      name: data.name.trim(),
      email: cleanEmail,
      password: this.isBcryptHash(data.password) ? data.password : this.hashPassword(data.password),
      role: data.role,
      department: data.department || 'Operations',
      avatarUrl: data.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop&crop=face',
      isActive: true,
      isSuperAdmin: isSuper,
      createdAt: new Date().toISOString(),
    };

    const updated = [newUser, ...users];
    erpStore.saveModuleData(USERS_MODULE_KEY, updated);

    return { success: true, user: newUser };
  }

  // Update user
  public static updateUser(id: string, updates: Partial<AppUser>): { success: boolean; user?: AppUser; error?: string } {
    const users = this.getUsers();
    const index = users.findIndex((u) => u.id === id);
    if (index === -1) {
      return { success: false, error: 'User not found.' };
    }

    // Cannot change super admin username or deactivate super admin for the primary root account
    if (users[index].id === 'usr_admin') {
      if (updates.isActive === false) {
        return { success: false, error: 'Primary Super Admin account cannot be deactivated.' };
      }
      if (updates.role && updates.role !== 'ADMIN' && updates.role !== 'Super Admin') {
        return { success: false, error: 'Primary Super Admin role cannot be changed.' };
      }
    }

    // If username is being changed, verify uniqueness
    if (updates.username && updates.username.toLowerCase() !== users[index].username.toLowerCase()) {
      const cleanUsername = updates.username.trim().toLowerCase();
      if (users.some((u) => u.id !== id && u.username.toLowerCase() === cleanUsername)) {
        return { success: false, error: `Username "${cleanUsername}" is already taken.` };
      }
      updates.username = cleanUsername;
    }

    // If email is being changed, verify uniqueness
    if (updates.email && updates.email.trim().toLowerCase() !== (users[index].email || '').toLowerCase()) {
      const cleanEmail = updates.email.trim().toLowerCase();
      if (users.some((u) => u.id !== id && (u.email || '').toLowerCase() === cleanEmail)) {
        return { success: false, error: `Email "${cleanEmail}" is already registered.` };
      }
      updates.email = cleanEmail;
    }

    if (updates.role) {
      if (updates.role === 'ADMIN' || updates.role === 'Super Admin' || (updates.role as string) === 'super_admin') {
        updates.isSuperAdmin = true;
      }
    }

    if (updates.password) {
      updates.password = this.isBcryptHash(updates.password)
        ? updates.password
        : this.hashPassword(updates.password);
    }

    const updatedUser = {
      ...users[index],
      ...updates,
    };

    users[index] = updatedUser;
    erpStore.saveModuleData(USERS_MODULE_KEY, users);

    return { success: true, user: updatedUser };
  }

  // Delete user
  public static deleteUser(id: string): { success: boolean; error?: string } {
    if (id === 'usr_admin') {
      return { success: false, error: 'Super Admin account cannot be deleted.' };
    }

    const users = this.getUsers();
    const filtered = users.filter((u) => u.id !== id);

    if (filtered.length === users.length) {
      return { success: false, error: 'User not found.' };
    }

    erpStore.saveModuleData(USERS_MODULE_KEY, filtered);
    return { success: true };
  }

  public static initializeFreshSuperAdmin(data: {
    name: string;
    username: string;
    email: string;
    password: string;
    phone?: string;
    designation?: string;
    department?: string;
    employeeId?: string;
    factoryUnit?: string;
    avatarUrl?: string;
    timezone?: string;
    language?: string;
    bio?: string;
  }): AppUser {
    const nowIso = new Date().toISOString();
    const superAdmin: AppUser = {
      id: 'usr_admin',
      username: data.username.trim().toLowerCase(),
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      password: this.isBcryptHash(data.password) ? data.password : this.hashPassword(data.password),
      role: 'Super Admin',
      department: data.department?.trim() || 'Executive Operations & QMS',
      designation: data.designation?.trim() || 'System Administrator',
      phone: data.phone?.trim() || '',
      employeeId: data.employeeId?.trim() || 'ADMIN-001',
      factoryUnit: data.factoryUnit?.trim() || 'Main Plant',
      workShift: 'General Shift',
      timezone: data.timezone?.trim() || 'Asia/Dhaka (GMT+6)',
      language: data.language?.trim() || 'English (US)',
      bio: data.bio?.trim() || '',
      avatarUrl: data.avatarUrl || '',
      isActive: true,
      isSuperAdmin: true,
      createdAt: nowIso,
      passwordUpdatedAt: nowIso,
      profileUpdatedAt: nowIso,
    };

    erpStore.saveModuleData(USERS_MODULE_KEY, [superAdmin]);
    return superAdmin;
  }

  public static restoreDemoUsers(): AppUser[] {
    const seeded = DEMO_USERS.map((u) => ({
      ...u,
      password: this.hashPassword(u.password || '123456'),
    }));
    erpStore.saveModuleData(USERS_MODULE_KEY, seeded);
    return seeded;
  }

  /**
   * Verifies that the supplied password matches an active Super Admin account
   * (checking the requesting admin account first, then any active Super Admin).
   */
  public static verifySuperAdminPassword(
    password: string,
    requester?: { id?: string; username?: string; isSuperAdmin?: boolean; role?: string } | null
  ): { valid: boolean; error?: string } {
    if (typeof password !== 'string' || password.length === 0) {
      return { valid: false, error: 'Super Admin password is required.' };
    }

    const users = this.getUsers().filter((u) => u.isActive !== false);
    const superAdmins = users.filter(
      (u) =>
        u.isSuperAdmin === true ||
        u.id === 'usr_admin' ||
        u.role === 'Super Admin' ||
        u.role === 'ADMIN'
    );

    if (requester?.id || requester?.username) {
      const reqUser = superAdmins.find(
        (u) =>
          (requester.id && u.id === requester.id) ||
          (requester.username && u.username?.toLowerCase() === requester.username.toLowerCase())
      );
      if (reqUser && this.verifyPassword(password, reqUser.password)) {
        return { valid: true };
      }
    }

    const matchedAny = superAdmins.some((u) => this.verifyPassword(password, u.password));
    if (matchedAny) {
      return { valid: true };
    }

    return { valid: false, error: 'Invalid Super Admin password.' };
  }
}
