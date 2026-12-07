import { create } from 'zustand';
import type { Alert, AlertSeverity } from '@/types/schemas';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  timestamp: string;
  read: boolean;
  alertId?: string;
}

export interface AlertState {
  alerts: Alert[];
  notifications: AppNotification[];
  loading: boolean;
  error: string | null;
  lastUpdatedAt: string | null;

  setAlerts: (alerts: Alert[]) => void;
  upsertAlert: (alert: Alert, notify?: boolean) => void;
  pushNotification: (notification: Omit<AppNotification, 'id' | 'read'>) => void;
  markAlertAcknowledged: (alertId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const MAX_ALERTS = 500;
const MAX_NOTIFICATIONS = 100;
let notifSeq = 0;

export const useAlertStore = create<AlertState>((set) => ({
  alerts: [],
  notifications: [],
  loading: false,
  error: null,
  lastUpdatedAt: null,

  setAlerts: (alerts) =>
    set({
      alerts: alerts.slice(0, MAX_ALERTS),
      lastUpdatedAt: new Date().toISOString(),
      error: null,
    }),

  upsertAlert: (alert, notify = true) =>
    set((state) => {
      const exists = state.alerts.some((a) => a.id === alert.id);
      const nextAlerts = exists
        ? state.alerts.map((a) => (a.id === alert.id ? alert : a))
        : [alert, ...state.alerts].slice(0, MAX_ALERTS);

      let nextNotifications = state.notifications;
      if (notify && !exists && alert.status === 'new') {
        const notif: AppNotification = {
          id: `notif-${alert.id}-${Date.now()}`,
          title: `${alert.category.toUpperCase()} (${alert.severity})`,
          message: alert.description,
          severity: alert.severity,
          timestamp: alert.timestamp,
          read: false,
          alertId: alert.id,
        };
        nextNotifications = [notif, ...state.notifications].slice(0, MAX_NOTIFICATIONS);
      }

      return {
        alerts: nextAlerts,
        notifications: nextNotifications,
        lastUpdatedAt: new Date().toISOString(),
      };
    }),

  pushNotification: (notification) =>
    set((state) => ({
      notifications: [
        {
          ...notification,
          id: `notif-${Date.now()}-${++notifSeq}`,
          read: false,
        },
        ...state.notifications,
      ].slice(0, MAX_NOTIFICATIONS),
    })),

  markAlertAcknowledged: (alertId) =>
    set((state) => ({
      alerts: state.alerts.map((a) =>
        a.id === alertId ? { ...a, status: 'acknowledged' } : a
      ),
    })),

  markNotificationRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    })),

  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),

  clearNotifications: () => set({ notifications: [] }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
}));
