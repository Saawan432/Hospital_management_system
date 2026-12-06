import React, { useCallback, useEffect, useState } from "react";
import { FlaskConical, Plus } from "lucide-react";
import { doctorsApi, laboratoryApi, patientsApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge, statusToBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import type { Doctor, LabOrder, Patient } from "@/types/hms";

export const LaboratoryPage: React.FC = () => {
  const canWrite = useAuthStore((s) => s.hasPermission("laboratory:write"));
  const addToast = useToastStore((s) => s.addToast);

  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [resultTarget, setResultTarget] = useState<LabOrder | null>(null);
  const [saving, setSaving] = useState(false);

  const [orderForm, setOrderForm] = useState({
    patient_id: "",
    doctor_id: "",
    test_name: "",
    test_category: "Hematology",
    sample_type: "Blood",
    priority: "routine",
    notes: "",
  });

  const [resultForm, setResultForm] = useState({
    status: "completed",
    sample_id: "",
    result_value: "",
    reference_range: "",
    result_summary: "",
    is_abnormal: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordRes, patRes, docRes] = await Promise.all([
        laboratoryApi.listOrders({
          status: statusFilter || undefined,
          page_size: 50,
        }),
        patientsApi.list({ page_size: 100 }),
        doctorsApi.list({ page_size: 100 }),
      ]);
      setOrders(ordRes.items);
      setPatients(patRes.items);
      setDoctors(docRes.items);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load lab orders."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await laboratoryApi.createOrder({
        ...orderForm,
        doctor_id: orderForm.doctor_id || null,
      });
      addToast("success", `Created lab order ${created.order_number}`);
      setCreateOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Order failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultTarget) return;
    setSaving(true);
    try {
      await laboratoryApi.updateOrder(resultTarget.id, resultForm);
      addToast("success", `Updated ${resultTarget.order_number}`);
      setResultTarget(null);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to save result."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<LabOrder>[] = [
    {
      key: "number",
      header: "Order #",
      render: (o) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {o.order_number}
        </span>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      render: (o) => (
        <div>
          <div className="font-medium text-slate-900">{o.patient_name}</div>
          <div className="text-xs text-slate-500">{o.patient_mrn}</div>
        </div>
      ),
    },
    {
      key: "test",
      header: "Diagnostic Test",
      render: (o) => (
        <div>
          <div className="font-medium text-slate-900">{o.test_name}</div>
          <div className="text-xs text-slate-500">
            {o.test_category} · {o.sample_type}
            {o.sample_id ? ` (${o.sample_id})` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      render: (o) => (
        <Badge variant={statusToBadgeVariant(o.priority)}>
          {o.priority.toUpperCase()}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (o) => (
        <Badge variant={statusToBadgeVariant(o.status)} dot>
          {o.status.replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "result",
      header: "Result",
      render: (o) =>
        o.result_value ? (
          <div className="text-xs">
            <span
              className={`font-semibold ${
                o.is_abnormal ? "text-rose-600" : "text-slate-900"
              }`}
            >
              {o.result_value}
            </span>
            {o.is_abnormal && (
              <Badge variant="danger" className="ml-1.5">
                Abnormal
              </Badge>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400">Pending</span>
        ),
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: "Action",
            className: "text-right",
            render: (o: LabOrder) => (
              <Button
                variant="outline"
                size="sm"
                icon={<FlaskConical className="h-3.5 w-3.5" />}
                onClick={() => {
                  setResultTarget(o);
                  setResultForm({
                    status: o.status === "ordered" ? "sample_collected" : "completed",
                    sample_id: o.sample_id ?? `SMP-${Math.floor(1000 + Math.random() * 9000)}`,
                    result_value: o.result_value ?? "",
                    reference_range: o.reference_range ?? "",
                    result_summary: o.result_summary ?? "",
                    is_abnormal: o.is_abnormal,
                  });
                }}
              >
                Update / Result
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laboratory & Diagnostics"
        description="Manage diagnostic test orders, specimen sample tracking, and verified lab reports."
        actions={
          canWrite && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              Order Lab Test
            </Button>
          )
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      <DataTable
        data={orders}
        columns={columns}
        keyExtractor={(o) => o.id}
        loading={loading}
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="ordered">Ordered</option>
            <option value="sample_collected">Sample Collected</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
          </select>
        }
      />

      {/* Order Lab Test Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Order Diagnostic Lab Test"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="lab-form" loading={saving}>
              Submit Order
            </Button>
          </>
        }
      >
        <form id="lab-form" onSubmit={handleCreateOrder} className="space-y-4">
          <Select
            label="Patient"
            required
            value={orderForm.patient_id}
            onChange={(e) =>
              setOrderForm({ ...orderForm, patient_id: e.target.value })
            }
          >
            <option value="">Select Patient...</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.mrn} — {p.first_name} {p.last_name}
              </option>
            ))}
          </Select>
          <Select
            label="Ordering Physician"
            value={orderForm.doctor_id}
            onChange={(e) =>
              setOrderForm({ ...orderForm, doctor_id: e.target.value })
            }
          >
            <option value="">Optional...</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name}
              </option>
            ))}
          </Select>
          <Input
            label="Test Name"
            required
            placeholder="e.g. Complete Blood Count (CBC)"
            value={orderForm.test_name}
            onChange={(e) =>
              setOrderForm({ ...orderForm, test_name: e.target.value })
            }
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Category"
              value={orderForm.test_category}
              onChange={(e) =>
                setOrderForm({ ...orderForm, test_category: e.target.value })
              }
            />
            <Input
              label="Sample Type"
              value={orderForm.sample_type}
              onChange={(e) =>
                setOrderForm({ ...orderForm, sample_type: e.target.value })
              }
            />
            <Select
              label="Priority"
              value={orderForm.priority}
              onChange={(e) =>
                setOrderForm({ ...orderForm, priority: e.target.value })
              }
            >
              <option value="routine">Routine</option>
              <option value="urgent">Urgent</option>
              <option value="stat">STAT</option>
            </Select>
          </div>
        </form>
      </Modal>

      {/* Update / Result Modal */}
      <Modal
        open={Boolean(resultTarget)}
        onClose={() => setResultTarget(null)}
        title={`Lab Workflow — ${resultTarget?.order_number ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setResultTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="result-form" loading={saving}>
              Save &amp; Verify
            </Button>
          </>
        }
      >
        <form id="result-form" onSubmit={handleSaveResult} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Order Status"
              value={resultForm.status}
              onChange={(e) =>
                setResultForm({ ...resultForm, status: e.target.value })
              }
            >
              <option value="ordered">Ordered</option>
              <option value="sample_collected">Sample Collected</option>
              <option value="processing">Processing</option>
              <option value="completed">Completed (Verified)</option>
              <option value="cancelled">Cancelled</option>
            </Select>
            <Input
              label="Sample Barcode / ID"
              value={resultForm.sample_id}
              onChange={(e) =>
                setResultForm({ ...resultForm, sample_id: e.target.value })
              }
            />
          </div>
          <Input
            label="Result Value"
            placeholder="e.g. WBC 7.4 x10^9/L"
            value={resultForm.result_value}
            onChange={(e) =>
              setResultForm({ ...resultForm, result_value: e.target.value })
            }
          />
          <Input
            label="Reference Range"
            placeholder="e.g. 4.5 - 11.0 x10^9/L"
            value={resultForm.reference_range}
            onChange={(e) =>
              setResultForm({ ...resultForm, reference_range: e.target.value })
            }
          />
          <Textarea
            label="Interpretation / Summary"
            value={resultForm.result_summary}
            onChange={(e) =>
              setResultForm({ ...resultForm, result_summary: e.target.value })
            }
          />
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={resultForm.is_abnormal}
              onChange={(e) =>
                setResultForm({ ...resultForm, is_abnormal: e.target.checked })
              }
              className="rounded border-slate-300 text-rose-600"
            />
            Flag result as Abnormal / Critical
          </label>
        </form>
      </Modal>
    </div>
  );
};
