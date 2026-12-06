import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermission?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredPermission,
}) => {
  const location = useLocation();
  const { accessToken, user, hasPermission } = useAuthStore();

  if (!accessToken || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          Access Denied
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Your role ({user.role_display_name}) does not have the{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
            {requiredPermission}
          </code>{" "}
          permission required to view this page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
