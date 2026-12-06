import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  BedDouble,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Pill,
  Plus,
  Receipt,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { logout } from "@/api/auth";
import { useAuthStore } from "@/features/auth/authStore";
import { useLiveNotifications } from "@/hooks/useLiveNotifications";
import { useToastStore } from "@/hooks/useToast";
import { useUIStore } from "@/stores/uiStore";

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const MainLayout: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshToken, clearSession, hasPermission } = useAuthStore();
  const addToast = useToastStore((s) => s.addToast);
  const {
    sidebarCollapsed,
    mobileMenuOpen,
    wsStatus,
    liveSnapshot,
    notifications,
    toggleSidebarCollapsed,
    setMobileMenuOpen,
    markAllNotificationsRead,
    clearNotifications,
  } = useUIStore();

  useLiveNotifications();

  const [quickSearch, setQuickSearch] = useState("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout(refreshToken);
    } catch {
      // Clear local session even if server token already expired
    } finally {
      clearSession();
      addToast("info", "You have been signed out.");
      navigate("/login", { replace: true });
    }
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) return;
    navigate(`/patients?search=${encodeURIComponent(q)}`);
    setQuickSearch("");
  };

  const navGroups: NavGroup[] = [
    {
      title: "Overview",
      items: [
        { label: "Dashboard", to: "/", icon: LayoutDashboard },
        { label: "Reports & Analytics", to: "/reports", icon: BarChart3, permission: "reports:read" },
      ],
    },
    {
      title: "Clinical Care",
      items: [
        { label: "Patients", to: "/patients", icon: Users, permission: "patients:read" },
        { label: "Appointments", to: "/appointments", icon: Calendar, permission: "appointments:read" },
        { label: "Clinical / EMR", to: "/clinical", icon: ClipboardList, permission: "clinical:read" },
        { label: "Doctors & Schedules", to: "/doctors", icon: Stethoscope, permission: "doctors:read" },
      ],
    },
    {
      title: "Inpatient & Diagnostics",
      items: [
        { label: "Admissions & Beds", to: "/admissions", icon: BedDouble, permission: "admissions:read" },
        { label: "Laboratory", to: "/laboratory", icon: FlaskConical, permission: "laboratory:read" },
        { label: "Pharmacy", to: "/pharmacy", icon: Pill, permission: "pharmacy:read" },
      ],
    },
    {
      title: "Operations & Finance",
      items: [
        { label: "Billing & Payments", to: "/billing", icon: Receipt, permission: "billing:read" },
        { label: "Inventory & Vendors", to: "/inventory", icon: Package, permission: "inventory:read" },
      ],
    },
    {
      title: "Administration",
      items: [
        { label: "Staff & Users", to: "/users", icon: UserCog, permission: "users:read" },
        { label: "Roles & Permissions", to: "/roles", icon: Shield, permission: "roles:read" },
        { label: "Audit Logs", to: "/audit-logs", icon: ShieldCheck, permission: "audit:read" },
        { label: "Settings", to: "/settings", icon: Settings, permission: "settings:read" },
        { label: "System Health", to: "/system-health", icon: Activity },
      ],
    },
  ];

  const unreadCount = notifications.filter((n) => !n.read).length;
  const alertCount =
    unreadCount +
    liveSnapshot.low_stock_alerts +
    liveSnapshot.pending_lab_orders;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarCollapsed ? "lg:w-20" : "lg:w-64"
        } w-64 ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
              <HeartPulse className="h-5 w-5" />
            </div>
            {!sidebarCollapsed && (
              <div className="truncate">
                <span className="block text-sm font-bold tracking-tight text-slate-900">
                  MedCore HMS
                </span>
                <span className="block text-[11px] font-medium text-slate-500">
                  Enterprise Clinical Suite
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.permission || hasPermission(item.permission)
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title}>
                {!sidebarCollapsed && (
                  <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {group.title}
                  </p>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === "/"}
                        onClick={() => setMobileMenuOpen(false)}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                            isActive
                              ? "bg-sky-50 text-sky-700"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          } ${sidebarCollapsed ? "justify-center px-2" : ""}`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!sidebarCollapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 text-xs text-slate-500">
          <div
            className={`flex items-center gap-2 ${
              sidebarCollapsed ? "justify-center" : "px-2"
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                wsStatus === "connected"
                  ? "bg-emerald-500"
                  : wsStatus === "connecting"
                  ? "bg-amber-400 animate-pulse"
                  : "bg-slate-300"
              }`}
            />
            {!sidebarCollapsed && (
              <span>
                {wsStatus === "connected"
                  ? "Live Socket Connected"
                  : wsStatus === "connecting"
                  ? "Connecting Socket..."
                  : "Socket Offline"}
              </span>
            )}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form
              onSubmit={handleGlobalSearch}
              className="relative hidden w-full max-w-md sm:block"
            >
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search patients by name, MRN, or phone (Enter)..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Quick Actions */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-sky-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Quick Action</span>
              </button>
              {quickAddOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAddOpen(false);
                      navigate("/patients");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Users className="h-3.5 w-3.5 text-sky-600" />
                    Register New Patient
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAddOpen(false);
                      navigate("/appointments");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                    Schedule Appointment
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAddOpen(false);
                      navigate("/billing");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Receipt className="h-3.5 w-3.5 text-amber-600" />
                    Create Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAddOpen(false);
                      navigate("/laboratory");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <FlaskConical className="h-3.5 w-3.5 text-violet-600" />
                    Order Lab Test
                  </button>
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setQuickAddOpen(false);
                }}
                aria-label="Notifications"
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {alertCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {alertCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-900">
                      Live Notifications
                    </p>
                    <div className="flex items-center gap-2 text-[11px]">
                      {notifications.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="text-sky-600 hover:underline"
                          >
                            Mark read
                          </button>
                          <button
                            type="button"
                            onClick={clearNotifications}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            Clear
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 space-y-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/laboratory");
                      }}
                      className="flex w-full items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-left text-amber-900 hover:bg-amber-100"
                    >
                      <span>Pending Lab Orders</span>
                      <span className="font-bold">
                        {liveSnapshot.pending_lab_orders}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/pharmacy");
                      }}
                      className="flex w-full items-center justify-between rounded-lg bg-rose-50 px-3 py-2 text-left text-rose-900 hover:bg-rose-100"
                    >
                      <span>Low-Stock Alerts</span>
                      <span className="font-bold">
                        {liveSnapshot.low_stock_alerts}
                      </span>
                    </button>
                    {notifications.length > 0 && (
                      <div className="max-h-56 space-y-1.5 overflow-y-auto border-t border-slate-100 pt-2">
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`rounded-lg border px-2.5 py-2 ${
                              n.read
                                ? "border-slate-100 bg-white"
                                : "border-sky-200 bg-sky-50/50"
                            }`}
                          >
                            <p className="font-semibold text-slate-900">
                              {n.title}
                            </p>
                            <p className="text-slate-600">{n.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile */}
            {user && (
              <div className="flex items-center gap-3 border-l border-slate-200 pl-3">
                <div className="hidden text-right md:block">
                  <div className="text-xs font-semibold text-slate-900">
                    {user.full_name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {user.role_display_name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
