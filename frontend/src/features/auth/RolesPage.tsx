import React, { useCallback, useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { listRoles } from "@/api/auth";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { RoleRecord } from "@/types/auth";

export const RolesPage: React.FC = () => {
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listRoles();
      setRoles(data);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load roles."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Roles &amp; Permissions</h2>
        <p className="mt-1 text-sm text-slate-600">
          Hospital RBAC roles and their backend-enforced capability sets.
        </p>
      </div>

      {error && (
        <ErrorAlert
          title="Unable to Load Roles"
          message={error}
          onRetry={() => void loadRoles()}
        />
      )}

      {loading ? (
        <LoadingSpinner label="Loading roles and permissions..." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {roles.map((role) => (
            <section
              key={role.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-sky-600" />
                    <h3 className="text-base font-semibold text-slate-900">
                      {role.display_name}
                    </h3>
                  </div>
                  <StatusBadge variant="neutral" label={role.name} />
                </div>
                {role.description && (
                  <p className="mt-2 text-xs text-slate-600">{role.description}</p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                {role.permissions.map((perm) => (
                  <span
                    key={perm.id}
                    className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                    title={perm.description || perm.code}
                  >
                    {perm.code}
                  </span>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
