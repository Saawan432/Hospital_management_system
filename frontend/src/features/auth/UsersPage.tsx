import React, { useCallback, useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, UserCheck, UserX } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  activateUser,
  createUser,
  deactivateUser,
  listRoles,
  listUsers,
} from "@/api/auth";
import { NormalizedApiError } from "@/api/client";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import type { RoleRecord, UserRecord } from "@/types/auth";

const createUserSchema = z.object({
  full_name: z.string().min(2, "Full name is required."),
  email: z.string().email("Valid email is required."),
  phone: z.string().optional(),
  password: z.string().min(8, "Password must be at least 8 characters."),
  role_id: z.string().min(1, "Please select a role."),
});

type CreateUserValues = z.infer<typeof createUserSchema>;

export const UsersPage: React.FC = () => {
  const { user: currentUser, hasPermission } = useAuthStore();
  const addToast = useToastStore((s) => s.addToast);

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<UserRecord | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const canCreate = hasPermission("users:create");
  const canDeactivate = hasPermission("users:deactivate");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isActiveParam =
        statusFilter === "all"
          ? undefined
          : statusFilter === "active";

      const [usersRes, rolesRes] = await Promise.all([
        listUsers({
          search: search.trim() || undefined,
          is_active: isActiveParam,
          page,
          page_size: 10,
        }),
        hasPermission("roles:read") ? listRoles() : Promise.resolve([]),
      ]);

      setUsers(usersRes.items);
      setTotal(usersRes.total);
      setTotalPages(usersRes.total_pages);
      if (rolesRes.length > 0) setRoles(rolesRes);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load user records."
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, hasPermission]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
  });

  const handleCreateUser = async (values: CreateUserValues) => {
    try {
      await createUser({
        email: values.email,
        full_name: values.full_name,
        phone: values.phone || undefined,
        password: values.password,
        role_id: values.role_id,
      });
      addToast("success", `User ${values.full_name} created.`);
      reset();
      setShowCreateModal(false);
      await loadData();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to create user."
      );
    }
  };

  const handleToggleActive = async () => {
    if (!confirmTarget) return;
    setActionLoading(true);
    try {
      if (confirmTarget.is_active) {
        await deactivateUser(confirmTarget.id);
        addToast("info", `${confirmTarget.full_name} has been deactivated.`);
      } else {
        await activateUser(confirmTarget.id);
        addToast("success", `${confirmTarget.full_name} has been reactivated.`);
      }
      setConfirmTarget(null);
      await loadData();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Action failed."
      );
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">User Management</h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage hospital staff accounts, role assignments, and active status.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" />
            New User
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name or email..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Deactivated Only</option>
        </select>
      </div>

      {error && (
        <ErrorAlert
          title="Unable to Load Users"
          message={error}
          onRetry={() => void loadData()}
        />
      )}

      {loading ? (
        <LoadingSpinner label="Loading user accounts..." />
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No users match your current search or filter criteria.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  {canDeactivate && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{u.full_name}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {u.role.display_name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {u.phone || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        variant={u.is_active ? "success" : "error"}
                        label={u.is_active ? "Active" : "Deactivated"}
                      />
                    </td>
                    {canDeactivate && (
                      <td className="px-4 py-3 text-right">
                        {u.id !== currentUser?.id ? (
                          <button
                            type="button"
                            onClick={() => setConfirmTarget(u)}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                              u.is_active
                                ? "text-rose-700 hover:bg-rose-50"
                                : "text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {u.is_active ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                Activate
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Current user</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>
              Showing page {page} of {totalPages} ({total} total users)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border border-slate-300 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-300 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">
              Create Staff Account
            </h3>
            <form
              onSubmit={handleSubmit(handleCreateUser)}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  type="text"
                  {...register("full_name")}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.full_name && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.full_name.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Email
                </label>
                <input
                  type="email"
                  {...register("email")}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Phone (Optional)
                </label>
                <input
                  type="text"
                  {...register("phone")}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Role
                </label>
                <select
                  {...register("role_id")}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select a role...</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.display_name}
                    </option>
                  ))}
                </select>
                {errors.role_id && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.role_id.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Initial Password
                </label>
                <input
                  type="password"
                  {...register("password")}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {isSubmitting ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Activate/Deactivate Dialog */}
      <ConfirmDialog
        open={confirmTarget !== null}
        title={
          confirmTarget?.is_active ? "Deactivate User Account" : "Activate User Account"
        }
        description={
          confirmTarget?.is_active
            ? `Are you sure you want to deactivate ${confirmTarget?.full_name}? All active sessions will be revoked immediately.`
            : `Reactivate ${confirmTarget?.full_name} so they can sign in again?`
        }
        confirmLabel={confirmTarget?.is_active ? "Deactivate" : "Activate"}
        destructive={Boolean(confirmTarget?.is_active)}
        loading={actionLoading}
        onConfirm={() => void handleToggleActive()}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
};
