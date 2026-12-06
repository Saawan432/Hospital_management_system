import { create } from "zustand";

export interface LiveNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: "info" | "success" | "warning" | "danger";
  timestamp: string;
  read: boolean;
}

export interface LiveSnapshot {
  pending_lab_orders: number;
  low_stock_alerts: number;
  active_admissions: number;
}

export type WsStatus = "connecting" | "connected" | "disconnected";

interface UIState {
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  globalSearch: string;
  wsStatus: WsStatus;
  liveSnapshot: LiveSnapshot;
  notifications: LiveNotification[];
  toggleSidebarCollapsed: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setGlobalSearch: (q: string) => void;
  setWsStatus: (status: WsStatus) => void;
  setLiveSnapshot: (snap: LiveSnapshot) => void;
  addNotification: (notif: Omit<LiveNotification, "id" | "read">) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  globalSearch: "",
  wsStatus: "disconnected",
  liveSnapshot: {
    pending_lab_orders: 0,
    low_stock_alerts: 0,
    active_admissions: 0,
  },
  notifications: [],
  toggleSidebarCollapsed: () =>
    set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  setGlobalSearch: (q) => set({ globalSearch: q }),
  setWsStatus: (wsStatus) => set({ wsStatus }),
  setLiveSnapshot: (liveSnapshot) => set({ liveSnapshot }),
  addNotification: (notif) =>
    set((s) => ({
      notifications: [
        {
          ...notif,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          read: false,
        },
        ...s.notifications,
      ].slice(0, 30),
    })),
  markAllNotificationsRead: () =>
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    })),
  clearNotifications: () => set({ notifications: [] }),
}));
