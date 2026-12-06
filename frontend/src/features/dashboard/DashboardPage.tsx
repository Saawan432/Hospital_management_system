import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BedDouble,
  Calendar,
  DollarSign,
  FlaskConical,
  RefreshCw,
  Stethoscope,
  Users,
} from "lucide-react";
import { dashboardApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge, statusToBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { HorizontalBarChart } from "@/components/ui/Charts";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import type { DashboardSummary } from "@/types/hms";

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await dashboardApi.summary();
      setData(summary);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Unable to load hospital dashboard metrics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hospital Operations Dashboard"
        description="Real-time clinical, inpatient, diagnostic, and financial overview across MedCore HMS."
        actions={
          <Button
            variant="outline"
            icon={<RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />}
            onClick={() => void load()}
            disabled={loading}
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <ErrorAlert
          title="Dashboard Unavailable"
          message={error}
          onRetry={() => void load()}
        />
      )}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : (
        data && (
          <>
            {/* Primary KPI Row */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Registered Patients"
                value={data.total_patients}
                subtitle={`${data.total_doctors} active physicians`}
                icon={<Users className="h-5 w-5" />}
                accent="sky"
                onClick={() => navigate("/patients")}
              />
              <StatCard
                label="Appointments Today"
                value={data.appointments_today}
                subtitle="Outpatient & follow-ups"
                icon={<Calendar className="h-5 w-5" />}
                accent="violet"
                onClick={() => navigate("/appointments")}
              />
              <StatCard
                label="Bed Occupancy"
                value={`${data.bed_occupancy_rate}%`}
                subtitle={`${data.occupied_beds} / ${data.total_beds} beds occupied (${data.active_admissions} active)`}
                icon={<BedDouble className="h-5 w-5" />}
                accent="amber"
                onClick={() => navigate("/admissions")}
              />
              <StatCard
                label="Collected Revenue"
                value={`$${Number(data.total_revenue).toLocaleString()}`}
                subtitle={`$${Number(data.outstanding_balance).toLocaleString()} outstanding`}
                icon={<DollarSign className="h-5 w-5" />}
                accent="emerald"
                onClick={() => navigate("/billing")}
              />
            </div>

            {/* Operational Alert Strip */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                      <FlaskConical className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Pending Lab Orders
                      </p>
                      <p className="text-lg font-bold text-slate-900">
                        {data.pending_lab_orders}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/laboratory")}
                  >
                    Open Lab
                  </Button>
                </div>
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Low-Stock Alerts
                      </p>
                      <p className="text-lg font-bold text-slate-900">
                        {data.low_stock_alerts}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/pharmacy")}
                  >
                    Review Stock
                  </Button>
                </div>
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                      <Stethoscope className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Active Doctors
                      </p>
                      <p className="text-lg font-bold text-slate-900">
                        {data.total_doctors}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/doctors")}
                  >
                    View Roster
                  </Button>
                </div>
              </Card>
            </div>

            {/* Charts & Activity */}
            <div className="grid gap-6 lg:grid-cols-3">
              <Card>
                <CardHeader
                  title="Revenue by Service Category"
                  description="Billed distribution across hospital departments"
                />
                <CardContent>
                  <HorizontalBarChart
                    data={data.revenue_by_category}
                    valuePrefix="$"
                    barColor="bg-emerald-600"
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader
                  title="Ward Occupancy Rate"
                  description="Live inpatient bed utilization per ward"
                />
                <CardContent>
                  <HorizontalBarChart
                    data={data.ward_occupancy}
                    valueSuffix="%"
                    barColor="bg-sky-600"
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader
                  title="Appointment Pipeline"
                  description="Breakdown of scheduled vs completed visits"
                />
                <CardContent>
                  <div className="space-y-2.5">
                    {Object.entries(data.appointments_by_status).length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">
                        No appointments recorded yet.
                      </p>
                    ) : (
                      Object.entries(data.appointments_by_status).map(
                        ([status, count]) => (
                          <div
                            key={status}
                            className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                          >
                            <Badge variant={statusToBadgeVariant(status)} dot>
                              {status.replace("_", " ")}
                            </Badge>
                            <span className="text-sm font-semibold text-slate-900">
                              {count}
                            </span>
                          </div>
                        )
                      )
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Audit / Operational Activity */}
            <Card>
              <CardHeader
                title="Recent Hospital Activity"
                description="Latest audited clinical and administrative events"
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate("/audit-logs")}
                  >
                    View All Logs
                  </Button>
                }
              />
              <CardContent className="divide-y divide-slate-100 p-0">
                {data.recent_activities.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500">
                    No recent activity recorded.
                  </p>
                ) : (
                  data.recent_activities.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                          <Activity className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400">
                        {new Date(item.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </>
        )
      )}
    </div>
  );
};
