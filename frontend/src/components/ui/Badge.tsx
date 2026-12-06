import React from "react";

export type BadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "purple"
  | "neutral";

const variantStyles: Record<BadgeVariant, string> = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  warning: "bg-amber-50 text-amber-700 ring-amber-600/20",
  danger: "bg-rose-50 text-rose-700 ring-rose-600/20",
  info: "bg-sky-50 text-sky-700 ring-sky-600/20",
  purple: "bg-violet-50 text-violet-700 ring-violet-600/20",
  neutral: "bg-slate-100 text-slate-700 ring-slate-600/15",
};

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  children,
  dot = false,
  className = "",
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${variantStyles[variant]} ${className}`}
  >
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
    {children}
  </span>
);

export function statusToBadgeVariant(status: string): BadgeVariant {
  const s = status.toLowerCase();
  if (
    ["paid", "completed", "available", "active", "dispensed", "confirmed"].includes(s)
  ) {
    return "success";
  }
  if (["scheduled", "ordered", "open", "issued", "routine", "info"].includes(s)) {
    return "info";
  }
  if (
    ["in_progress", "processing", "sample_collected", "partial", "urgent", "admitted", "transferred", "reserved", "pending"].includes(s)
  ) {
    return "warning";
  }
  if (["cancelled", "overdue", "stat", "occupied", "no_show", "maintenance"].includes(s)) {
    return "danger";
  }
  return "neutral";
}
