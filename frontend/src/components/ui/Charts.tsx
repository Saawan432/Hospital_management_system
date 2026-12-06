import React from "react";
import type { ChartPoint } from "@/types/hms";

export const HorizontalBarChart: React.FC<{
  data: ChartPoint[];
  valuePrefix?: string;
  valueSuffix?: string;
  barColor?: string;
}> = ({ data, valuePrefix = "", valueSuffix = "", barColor = "bg-sky-600" }) => {
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-slate-500">
        No chart data available yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((item) => {
        const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">{item.label}</span>
              <span className="font-semibold text-slate-900">
                {valuePrefix}
                {item.value.toLocaleString()}
                {valueSuffix}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
