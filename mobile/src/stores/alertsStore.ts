import { create } from 'zustand';
import type { Alert } from '@/src/features/alerts/data/alerts.mock';
import { greenBuddyApi } from '@/src/shared/api/greenBuddyApi';

interface AlertsStore {
  alerts: Alert[];
  isLoading: boolean;
  error: string | null;
  loadAlerts: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  dismissAlert: (id: string) => Promise<void>;
  getUnreadCount: () => number;
}

export const useAlertsStore = create<AlertsStore>((set, get) => ({
  alerts: [],
  isLoading: false,
  error: null,

  loadAlerts: async () => {
    set({ isLoading: true, error: null });
    try {
      const alerts = await greenBuddyApi.getAlerts();
      set({ alerts, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load alerts',
      });
    }
  },

  markAsRead: async (id) => {
    const updated = await greenBuddyApi.markAlertAsRead(id);
    set((state) => ({
      alerts: state.alerts.map((alert) => (alert.id === id ? updated : alert)),
    }));
  },

  dismissAlert: async (id) => {
    await greenBuddyApi.dismissAlert(id);
    set((state) => ({ alerts: state.alerts.filter((alert) => alert.id !== id) }));
  },

  markAllAsRead: async () => {
    await greenBuddyApi.markAllAlertsAsRead();
    set((state) => ({
      alerts: state.alerts.map((alert) => ({ ...alert, isRead: true })),
    }));
  },

  getUnreadCount: () => {
    return get().alerts.filter((alert) => !alert.isRead).length;
  },
}));
