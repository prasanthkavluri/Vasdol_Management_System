import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Role, User } from '../types';
import { USERS } from '../data/seed';
import { useERP } from './erp';

export interface LoginResult {
  ok: boolean;
  error?: string;
  user?: User;
}

interface AuthState {
  user: User | null;
  login: (email: string, password: string) => LoginResult;
  loginAs: (userId: string) => LoginResult;
  updateProfile: (patch: Partial<Pick<User, 'name' | 'phone' | 'avatar'>>) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      login: (email, password) => {
        const normalised = email.trim().toLowerCase();
        const erp = useERP.getState();
        const school = erp.schools.find((c) => c.adminEmail.toLowerCase() === normalised);
        const user = erp.users.find((u) => u.email.toLowerCase() === normalised) ?? USERS.find((u) => u.email.toLowerCase() === normalised);
        if (user) {
          const expected = user.password ?? (user.role === 'admin' ? school?.adminPassword : undefined);
          if (!expected || password !== expected) {
            return { ok: false, error: `Incorrect password for ${user.email}.` };
          }
          set({ user });
          return { ok: true, user };
        }
        if (!school) return { ok: false, error: 'No EduSphere account uses this email address.' };
        if (!school.adminPassword || password !== school.adminPassword) {
          return { ok: false, error: `Incorrect password for ${school.adminEmail}. Use the administrator password set by the Super Admin.` };
        }
        const admin: User = {
          id: `admin-${school.id}`,
          role: 'admin',
          name: school.adminName,
          email: school.adminEmail,
          tenantId: school.id,
          title: 'School Administrator',
          password: school.adminPassword,
        };
        set({ user: admin });
        return { ok: true, user: admin };
      },
      loginAs: () => ({ ok: false, error: 'Demo quick sign-in is disabled. Sign in with your email and password.' }),
      updateProfile: (patch) => {
        const current = get().user;
        if (!current) return;
        set({ user: { ...current, ...patch } });
        // Keep the stored account, student photo and teacher photo in sync.
        useERP.getState().updateUserProfile(current.id, patch);
      },
      logout: () => set({ user: null }),
    }),
    { name: 'edusphere-auth-v2' },
  ),
);

export const PORTAL_HOME: Record<Role, string> = {
  superadmin: '/app/super/overview',
  admin: '/app/admin/overview',
  principal: '/app/principal/overview',
  teacher: '/app/teacher/overview',
  student: '/app/student/overview',
  parent: '/app/parent/overview',
  driver: '/app/driver/overview',
  hod: '/app/hod/overview',
  accountant: '/app/accountant/overview',
};

export function getPortalRole(portal: string | undefined): Role | null {
  const map: Record<string, Role> = { super: 'superadmin', admin: 'admin', principal: 'principal', teacher: 'teacher', student: 'student', parent: 'parent', driver: 'driver', hod: 'hod', accountant: 'accountant' };
  return portal ? map[portal] ?? null : null;
}
