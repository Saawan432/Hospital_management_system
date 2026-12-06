import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import * as healthApi from "@/api/health";
import { dashboardApi } from "@/api/hms";
import { useAuthStore } from "@/features/auth/authStore";

describe("MedCore HMS Application", () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
    window.history.pushState({}, "", "/");
  });

  it("redirects unauthenticated users to the login page", async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Sign in to MedCore HMS/i)).toBeInTheDocument();
    });
  });

  it("renders enterprise operations dashboard when authenticated", async () => {
    useAuthStore.getState().setSession({
      access_token: "test-access",
      refresh_token: "test-refresh",
      token_type: "bearer",
      expires_in_seconds: 1800,
      user: {
        id: "user-1",
        email: "admin@medcore-hms.local",
        full_name: "System Super Admin",
        is_active: true,
        role_name: "super_admin",
        role_display_name: "Super Admin",
        permissions: ["users:read", "roles:read", "patients:read"],
      },
    });

    vi.spyOn(dashboardApi, "summary").mockResolvedValue({
      total_patients: 12,
      total_doctors: 5,
      appointments_today: 3,
      active_admissions: 2,
      total_beds: 14,
      occupied_beds: 2,
      bed_occupancy_rate: 14.3,
      total_revenue: "1250.00",
      outstanding_balance: "300.00",
      pending_lab_orders: 2,
      low_stock_alerts: 1,
      appointments_by_status: { scheduled: 2, completed: 1 },
      revenue_by_category: [{ label: "Consultation", value: 500 }],
      ward_occupancy: [{ label: "General Medical Ward", value: 25 }],
      recent_activities: [],
    });

    render(<App />);

    expect(
      screen.getByText(/Hospital Operations Dashboard/i)
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Registered Patients")).toBeInTheDocument();
      expect(screen.getByText("12")).toBeInTheDocument();
    });
  });

  it("renders system health page at /system-health", async () => {
    useAuthStore.getState().setSession({
      access_token: "test-access",
      refresh_token: "test-refresh",
      token_type: "bearer",
      expires_in_seconds: 1800,
      user: {
        id: "user-1",
        email: "admin@medcore-hms.local",
        full_name: "System Super Admin",
        is_active: true,
        role_name: "super_admin",
        role_display_name: "Super Admin",
        permissions: ["users:read"],
      },
    });

    vi.spyOn(dashboardApi, "summary").mockResolvedValue({
      total_patients: 0,
      total_doctors: 0,
      appointments_today: 0,
      active_admissions: 0,
      total_beds: 0,
      occupied_beds: 0,
      bed_occupancy_rate: 0,
      total_revenue: "0",
      outstanding_balance: "0",
      pending_lab_orders: 0,
      low_stock_alerts: 0,
      appointments_by_status: {},
      revenue_by_category: [],
      ward_occupancy: [],
      recent_activities: [],
    });

    vi.spyOn(healthApi, "fetchLiveness").mockResolvedValue({
      status: "ok",
      service: "Enterprise Hospital Management System",
      version: "0.1.0",
      environment: "testing",
      timestamp: "2026-12-06T07:00:00Z",
    });
    vi.spyOn(healthApi, "fetchReadiness").mockResolvedValue({
      status: "ready",
      database: "connected",
      timestamp: "2026-12-06T07:00:00Z",
    });

    window.history.pushState({}, "", "/system-health");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Online")).toBeInTheDocument();
      expect(screen.getByText("Connected")).toBeInTheDocument();
    });
  });

  it("blocks access to protected route when permission is missing", async () => {
    useAuthStore.getState().setSession({
      access_token: "test-access",
      refresh_token: "test-refresh",
      token_type: "bearer",
      expires_in_seconds: 1800,
      user: {
        id: "user-2",
        email: "doctor@medcore-hms.local",
        full_name: "Dr. Alice Smith",
        is_active: true,
        role_name: "doctor",
        role_display_name: "Doctor",
        permissions: ["patients:read"],
      },
    });

    window.history.pushState({}, "", "/users");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Access Denied/i)).toBeInTheDocument();
    });
  });
});
