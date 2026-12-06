import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AdmissionsPage } from "@/features/admissions/AdmissionsPage";
import { AppointmentsPage } from "@/features/appointments/AppointmentsPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { ResetPasswordPage } from "@/features/auth/ResetPasswordPage";
import { RolesPage } from "@/features/auth/RolesPage";
import { UsersPage } from "@/features/auth/UsersPage";
import { BillingPage } from "@/features/billing/BillingPage";
import { ClinicalPage } from "@/features/clinical/ClinicalPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { SystemStatusPage } from "@/features/dashboard/SystemStatusPage";
import { DoctorsPage } from "@/features/doctors/DoctorsPage";
import { InventoryPage } from "@/features/inventory/InventoryPage";
import { LaboratoryPage } from "@/features/laboratory/LaboratoryPage";
import { PatientsPage } from "@/features/patients/PatientsPage";
import { PharmacyPage } from "@/features/pharmacy/PharmacyPage";
import { AuditLogsPage } from "@/features/reports/AuditLogsPage";
import { ReportsPage } from "@/features/reports/ReportsPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { MainLayout } from "@/layouts/MainLayout";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/system-health" element={<SystemStatusPage />} />

          <Route
            path="/patients"
            element={
              <ProtectedRoute requiredPermission="patients:read">
                <PatientsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctors"
            element={
              <ProtectedRoute requiredPermission="doctors:read">
                <DoctorsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/appointments"
            element={
              <ProtectedRoute requiredPermission="appointments:read">
                <AppointmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/clinical"
            element={
              <ProtectedRoute requiredPermission="clinical:read">
                <ClinicalPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admissions"
            element={
              <ProtectedRoute requiredPermission="admissions:read">
                <AdmissionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute requiredPermission="billing:read">
                <BillingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pharmacy"
            element={
              <ProtectedRoute requiredPermission="pharmacy:read">
                <PharmacyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/laboratory"
            element={
              <ProtectedRoute requiredPermission="laboratory:read">
                <LaboratoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/inventory"
            element={
              <ProtectedRoute requiredPermission="inventory:read">
                <InventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute requiredPermission="reports:read">
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <ProtectedRoute requiredPermission="audit:read">
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute requiredPermission="settings:read">
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/users"
            element={
              <ProtectedRoute requiredPermission="users:read">
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/roles"
            element={
              <ProtectedRoute requiredPermission="roles:read">
                <RolesPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
