import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { dashboardApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { HorizontalBarChart } from "@/components/ui/Charts";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import type { DashboardSummary } from "@/types/hms";

export const ReportsPage: React.FC = () => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await dashboardApi.summary());
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load analytics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const apptChart = data
    ? Object.entries(data.appointments_by_status).map(([label, value]) => ({
        label: label.replace("_", " ").toUpperCase(),
        value,
      }))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Executive summaries across patient volume, appointment throughput, bed occupancy, and revenue."
        actions={
          <Button
            variant="outline"
            icon={<RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />}
            onClick={() => void load()}
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Patients"
              value={data.total_patients}
              icon={<BarChart3 className="h-5 w-5" />}
              accent="sky"
            />
            <StatCard
              label="Collected Revenue"
              value={`$${Number(data.total_revenue).toLocaleString()}`}
              icon={<BarChart3 className="h-5 w-5" />}
              accent="emerald"
            />
            <StatCard
              label="Outstanding AR"
              value={`$${Number(data.outstanding_balance).toLocaleString()}`}
              icon={<BarChart3 className="h-5 w-5" />}
              accent="amber"
            />
            <StatCard
              label="Low-Stock Alerts"
              value={data.low_stock_alerts}
              icon={<BarChart3 className="h-5 w-5" />}
              accent="rose"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader title="Revenue by Category" />
              <CardContent>
                <HorizontalBarChart
                  data={data.revenue_by_category}
                  valuePrefix="$"
                  barColor="bg-emerald-600"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader title="Ward Occupancy (%)" />
              <CardContent>
                <HorizontalBarChart
                  data={data.ward_occupancy}
                  valueSuffix="%"
                  barColor="bg-sky-600"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader title="Appointments by Status" />
              <CardContent>
                <HorizontalBarChart
                  data={apptChart}
                  barColor="bg-violet-600"
                />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
