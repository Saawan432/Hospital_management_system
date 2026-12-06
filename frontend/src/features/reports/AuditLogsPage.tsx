import React, { useCallback, useEffect, useState } from "react";
import { dashboardApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge } from "@/components/ui/Badge";
import { Column, DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import type { AuditLog } from "@/types/hms";

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardApi.auditLogs({ page, page_size: 25 });
      setLogs(res.items);
      setTotalPages(res.total_pages);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load audit logs."
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: Column<AuditLog>[] = [
    {
      key: "time",
      header: "Timestamp",
      render: (l) => (
        <span className="text-xs text-slate-600">
          {new Date(l.created_at).toLocaleString()}
        </span>
      ),
    },
    {
      key: "user",
      header: "Actor",
      render: (l) => (
        <span className="text-xs font-medium text-slate-900">
          {l.user_email || "System"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      render: (l) => <Badge variant="info">{l.action}</Badge>,
    },
    {
      key: "resource",
      header: "Resource",
      render: (l) => (
        <span className="font-mono text-xs text-slate-700">
          {l.resource_type}
          {l.resource_id ? ` (${l.resource_id})` : ""}
        </span>
      ),
    },
    {
      key: "details",
      header: "Details",
      render: (l) => (
        <span className="text-xs text-slate-600">{l.details || "—"}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Clinical Audit Logs"
        description="Immutable ledger of user actions, clinical updates, billing transactions, and configuration changes."
      />
      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}
      <DataTable
        data={logs}
        columns={columns}
        keyExtractor={(l) => l.id}
        loading={loading}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
};
