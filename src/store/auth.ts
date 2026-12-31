import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Role, User } from '../types';
import { useERP } from './erp';
import { apiLogin, ApiError, logoutTokens, setApiErrorHandler } from '../lib/api';

export interface LoginResult {
  ok: boolean;
  error?: string;
  user?: User;
}

interface AuthState {
  user: User | null;
  /** True after the school data was loaded from the SQLite backend for this session. */
  hydrated: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  hydrate: () => Promise<boolean>;
  loginAs: (userId: string) => Promise<LoginResult>;
  updateProfile: (patch: Partial<Pick<User, 'name' | 'phone' | 'avatar'>>) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      hydrated: false,
      login: async (email, password) => {
        const normalised = email.trim().toLowerCase();
        if (!normalised || !password) return { ok: false, error: 'Enter your email and password.' };
        try {
          await apiLogin(normalised, password);
        } catch (err) {
          const message = err instanceof ApiError
            ? (err.status === 401 ? 'Incorrect email or password.'
              : err.status === 429 ? 'Too many sign-in attempts. Wait a minute and try again.'
              : err.message)
            : 'Unable to sign in. Try again.';
          return { ok: false, error: message };
        }
        const ok = await get().hydrate();
        if (!ok) {
          logoutTokens();
          set({ user: null, hydrated: false });
          return { ok: false, error: 'Signed in, but your school data could not load. Try again.' };
        }
        return { ok: true, user: get().user ?? undefined };
      },
      hydrate: async () => {
        try {
          const me = await useERP.getState().hydrate();
          if (!me) {
            logoutTokens();
            set({ user: null, hydrated: false });
            return false;
          }
          set({ user: me, hydrated: true });
          return true;
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            logoutTokens();
            set({ user: null, hydrated: false });
          }
          return false;
        }
      },
      loginAs: async () => ({ ok: false, error: 'Quick sign-in is disabled. Sign in with your email and password.' }),
      updateProfile: (patch) => {
        const current = get().user;
        if (!current) return;
        set({ user: { ...current, ...patch } });
        // Keep the stored account, student photo and teacher photo in sync (saved to SQLite).
        useERP.getState().updateUserProfile(current.id, patch);
      },
      logout: () => {
        logoutTokens();
        useERP.getState().resetLocal();
        set({ user: null, hydrated: false });
      },
    }),
    {
      name: 'edusphere-auth-v2',
      partialize: (s) => ({ user: s.user }),
    },
  ),
);

// A failed background save shows a toast and reloads the records from SQLite, so the
// screen never keeps a change that the database did not accept.
setApiErrorHandler((message) => {
  useERP.getState().toast('Change not saved', 'error', message);
  void useAuth.getState().hydrate();
});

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
