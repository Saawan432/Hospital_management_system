import React, { useCallback, useEffect, useState } from "react";
import { Database, ExternalLink, RefreshCw, Server } from "lucide-react";
import { BACKEND_ORIGIN, NormalizedApiError } from "@/api/client";
import { fetchLiveness, fetchReadiness } from "@/api/health";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { HealthResponse, ReadinessResponse } from "@/types/api";

export const SystemStatusPage: React.FC = () => {
  const [liveness, setLiveness] = useState<HealthResponse | null>(null);
  const [readiness, setReadiness] = useState<ReadinessResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [liveData, readyData] = await Promise.all([
        fetchLiveness(),
        fetchReadiness(),
      ]);
      setLiveness(liveData);
      setReadiness(readyData);
    } catch (err) {
      if (err instanceof NormalizedApiError) {
        setError(`${err.code}: ${err.message}`);
      } else {
        setError("Failed to connect to the backend health endpoints.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Phase 1 — Foundation &amp; System Health
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Live verification of the React frontend, FastAPI backend, and
            PostgreSQL database connection.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <a
            href={`${BACKEND_ORIGIN}/docs`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            Swagger UI
            <ExternalLink className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={() => void checkHealth()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {loading && <LoadingSpinner label="Checking backend and database status..." />}

      {error && (
        <ErrorAlert
          title="Health Check Failed"
          message={error}
          onRetry={() => void checkHealth()}
        />
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Backend Liveness Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Server className="h-5 w-5 text-sky-600" />
              <h3 className="text-base font-semibold text-slate-900">
                FastAPI Backend
              </h3>
            </div>
            <StatusBadge
              variant={liveness?.status === "ok" ? "success" : "neutral"}
              label={liveness ? "Online" : "Checking"}
            />
          </div>

          {liveness ? (
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Service</dt>
                <dd className="font-medium text-slate-900">{liveness.service}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Version</dt>
                <dd className="font-mono text-slate-900">{liveness.version}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Environment</dt>
                <dd className="font-mono text-slate-900">{liveness.environment}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              Waiting for response from <code>/api/v1/health</code>.
            </p>
          )}
        </section>

        {/* PostgreSQL Readiness Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-emerald-600" />
              <h3 className="text-base font-semibold text-slate-900">
                PostgreSQL Database
              </h3>
            </div>
            <StatusBadge
              variant={
                readiness?.database === "connected" ? "success" : "error"
              }
              label={readiness?.database === "connected" ? "Connected" : "Disconnected"}
            />
          </div>

          {readiness ? (
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Readiness</dt>
                <dd className="font-medium text-slate-900">{readiness.status}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Database</dt>
                <dd className="font-mono text-slate-900">{readiness.database}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Checked At (UTC)</dt>
                <dd className="font-mono text-xs text-slate-700">
                  {new Date(readiness.timestamp).toISOString()}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              Waiting for response from <code>/api/v1/health/ready</code>.
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
