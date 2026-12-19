import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { greenBuddyApi } from '@/src/shared/api/greenBuddyApi';
import { hydrateAuthToken } from '@/src/shared/api/client';

interface UserPreferences {
  notifications: boolean;
  darkMode: boolean;
  theme: 'light' | 'dark';
}

interface UserStore {
  isLoggedIn: boolean;
  user: { name: string; email: string; image?: string; createdAt?: string } | null;
  preferences: UserPreferences;
  isAuthLoading: boolean;
  authError: string | null;
  isHydrating: boolean;
  clearAuthError: () => void;
  setLoggedIn: (logged: boolean) => void;
  setUser: (user: { name: string; email: string; image?: string; createdAt?: string } | null) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loadProfile: () => Promise<void>;
  logout: () => void;
  updateUser: (updates: Partial<{ name: string; email: string; image?: string }>) => Promise<void>;
  updatePreferences: (prefs: Partial<UserPreferences>) => void;
  hydrateSession: () => Promise<void>;
}

const SESSION_KEY = 'greenbuddy_session';

export const useUserStore = create<UserStore>((set, get) => ({
  isLoggedIn: false,
  user: null,
  isAuthLoading: false,
  isHydrating: true,
  authError: null,
  preferences: {
    notifications: true,
    darkMode: false,
    theme: 'light',
  },

  clearAuthError: () => {
    set({ authError: null });
  },

  setLoggedIn: (logged) => {
    set({ isLoggedIn: logged });
  },

  setUser: (user) => {
    set({ user });
  },

  login: async (email, password) => {
    set({ isAuthLoading: true, authError: null });
    try {
      const response = await greenBuddyApi.login(email, password);
      set({
        isLoggedIn: true,
        user: {
          name: response.user.name,
          email: response.user.email,
          image: response.user.image ?? undefined,
        },
        preferences: {
          notifications: true,
          darkMode: false,
          theme: 'light',
        },
        isAuthLoading: false,
      });
      get().updatePreferences({ darkMode: false, theme: 'light' });
    } catch (error) {
      set({
        isAuthLoading: false,
        authError: error instanceof Error ? error.message : 'Failed to login',
      });
      throw error;
    }
  },

  register: async (name, email, password) => {
    set({ isAuthLoading: true, authError: null });
    try {
      const response = await greenBuddyApi.register(name, email, password);
      set({
        isLoggedIn: true,
        user: {
          name: response.user.name,
          email: response.user.email,
          image: response.user.image ?? undefined,
        },
        preferences: {
          notifications: true,
          darkMode: false,
          theme: 'light',
        },
        isAuthLoading: false,
      });
      get().updatePreferences({ darkMode: false, theme: 'light' });
    } catch (error) {
      set({
        isAuthLoading: false,
        authError: error instanceof Error ? error.message : 'Failed to register',
      });
      throw error;
    }
  },

  loadProfile: async () => {
    try {
      const profile = await greenBuddyApi.getMyProfile();
      set((state) => ({
        user: {
          name: profile.name,
          email: profile.email,
          image: profile.image ?? undefined,
          createdAt: profile.created_at,
        },
        preferences: {
          ...state.preferences,
          ...profile.preferences,
          darkMode: state.preferences.darkMode,
          theme: state.preferences.theme,
        },
      }));
    } catch {
      // Keep existing auth user state if profile load fails.
    }
  },

  logout: () => {
    greenBuddyApi.logout();
    AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
    set({ isLoggedIn: false, user: null, authError: null });
  },

  updateUser: async (updates) => {
    const profile = await greenBuddyApi.updateMyProfile(updates);
    set((state) => ({
      user: {
        name: profile.name,
        email: profile.email,
        image: profile.image ?? undefined,
        createdAt: profile.created_at,
      },
      preferences: {
        ...state.preferences,
        ...profile.preferences,
      },
    }));
  },

  updatePreferences: (prefs) => {
    set((state) => {
      const newPreferences = { ...state.preferences, ...prefs };
      // Persist theme preference
      try {
        AsyncStorage.setItem(SESSION_KEY, JSON.stringify({
          preferences: newPreferences,
        })).catch(() => {});
      } catch {}
      return { preferences: newPreferences };
    });
  },

  hydrateSession: async () => {
    try {
      // 1. Restore auth token from storage
      const token = await hydrateAuthToken();
      if (!token) {
        set({ isHydrating: false });
        return;
      }

      // 2. Restore saved preferences
      let savedPrefs: Partial<UserPreferences> = {};
      try {
        const sessionJson = await AsyncStorage.getItem(SESSION_KEY);
        if (sessionJson) {
          const parsed = JSON.parse(sessionJson);
          if (parsed.preferences) {
            savedPrefs = parsed.preferences;
          }
        }
      } catch {}

      // 3. Validate token by fetching profile
      try {
        const profile = await greenBuddyApi.getMyProfile();
        set({
          isLoggedIn: true,
          user: {
            name: profile.name,
            email: profile.email,
            image: profile.image ?? undefined,
            createdAt: profile.created_at,
          },
          preferences: {
            notifications: savedPrefs.notifications ?? true,
            darkMode: savedPrefs.darkMode ?? false,
            theme: savedPrefs.theme ?? 'light',
          },
          isHydrating: false,
        });
      } catch {
        // Token is invalid/expired – clear it
        await greenBuddyApi.logout();
        AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
        set({ isLoggedIn: false, user: null, isHydrating: false });
      }
    } catch {
      set({ isHydrating: false });
    }
  },
}));
