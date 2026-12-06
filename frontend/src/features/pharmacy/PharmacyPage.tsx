import React, { useCallback, useEffect, useState } from "react";
import { PackageCheck, Plus } from "lucide-react";
import { patientsApi, pharmacyApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import type { DispenseRecord, Medicine, Patient } from "@/types/hms";

export const PharmacyPage: React.FC = () => {
  const canWrite = useAuthStore((s) => s.hasPermission("pharmacy:write"));
  const addToast = useToastStore((s) => s.addToast);

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [dispenses, setDispenses] = useState<DispenseRecord[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [tab, setTab] = useState<"stock" | "history">("stock");

  const [addOpen, setAddOpen] = useState(false);
  const [dispenseTarget, setDispenseTarget] = useState<Medicine | null>(null);
  const [saving, setSaving] = useState(false);

  const [medForm, setMedForm] = useState({
    name: "",
    generic_name: "",
    category: "Antibiotic",
    manufacturer: "",
    batch_number: "",
    expiry_date: "",
    unit: "tablet",
    stock_quantity: 100,
    reorder_level: 50,
    unit_price: "1.50",
  });
  const [dispenseForm, setDispenseForm] = useState({
    patient_id: "",
    quantity: 10,
    notes: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [medRes, dispRes, patRes] = await Promise.all([
        pharmacyApi.listMedicines({
          search: search || undefined,
          low_stock_only: lowStockOnly,
          page_size: 50,
        }),
        pharmacyApi.listDispenses({ page_size: 50 }),
        patientsApi.list({ page_size: 100 }),
      ]);
      setMedicines(medRes.items);
      setDispenses(dispRes.items);
      setPatients(patRes.items);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load pharmacy data."
      );
    } finally {
      setLoading(false);
    }
  }, [search, lowStockOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await pharmacyApi.createMedicine({
        ...medForm,
        unit_price: Number(medForm.unit_price),
      });
      addToast("success", `Added ${created.name} (${created.sku})`);
      setAddOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to add medicine."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDispense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispenseTarget) return;
    setSaving(true);
    try {
      await pharmacyApi.dispense(dispenseTarget.id, dispenseForm);
      addToast(
        "success",
        `Dispensed ${dispenseForm.quantity} ${dispenseTarget.unit}(s) of ${dispenseTarget.name}`
      );
      setDispenseTarget(null);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Dispense failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const medColumns: Column<Medicine>[] = [
    {
      key: "sku",
      header: "SKU",
      render: (m) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {m.sku}
        </span>
      ),
    },
    {
      key: "name",
      header: "Medicine",
      sortable: true,
      sortValue: (m) => m.name,
      render: (m) => (
        <div>
          <div className="font-medium text-slate-900">{m.name}</div>
          <div className="text-xs text-slate-500">
            {m.generic_name || m.category} · Batch {m.batch_number}
          </div>
        </div>
      ),
    },
    {
      key: "expiry",
      header: "Expiry",
      render: (m) => {
        const daysLeft = Math.ceil(
          (new Date(m.expiry_date).getTime() - Date.now()) / 86400000
        );
        return (
          <div className="flex items-center gap-1.5 text-xs">
            <span>{m.expiry_date}</span>
            {daysLeft <= 30 && <Badge variant="warning">Expiring</Badge>}
          </div>
        );
      },
    },
    {
      key: "stock",
      header: "Stock",
      render: (m) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">
            {m.stock_quantity} {m.unit}s
          </span>
          {m.is_low_stock && <Badge variant="danger">Low Stock</Badge>}
        </div>
      ),
    },
    {
      key: "price",
      header: "Unit Price",
      render: (m) => <span>${Number(m.unit_price).toFixed(2)}</span>,
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: "Action",
            className: "text-right",
            render: (m: Medicine) => (
              <Button
                variant="outline"
                size="sm"
                icon={<PackageCheck className="h-3.5 w-3.5" />}
                onClick={() => {
                  setDispenseTarget(m);
                  setDispenseForm({ patient_id: "", quantity: 10, notes: "" });
                }}
              >
                Dispense
              </Button>
            ),
          },
        ]
      : []),
  ];

  const dispenseColumns: Column<DispenseRecord>[] = [
    { key: "med", header: "Medicine", render: (r) => r.medicine_name },
    { key: "pat", header: "Patient", render: (r) => r.patient_name },
    { key: "qty", header: "Qty", render: (r) => r.quantity },
    {
      key: "total",
      header: "Total",
      render: (r) => `$${Number(r.total_price).toFixed(2)}`,
    },
    {
      key: "date",
      header: "Dispensed At",
      render: (r) => new Date(r.dispensed_at).toLocaleString(),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy & Dispensing"
        description="Monitor medicine inventory, expiry alerts, reorder thresholds, and patient dispensing."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setTab("stock")}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  tab === "stock" ? "bg-sky-50 text-sky-700" : "text-slate-600"
                }`}
              >
                Medicines
              </button>
              <button
                type="button"
                onClick={() => setTab("history")}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  tab === "history"
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-600"
                }`}
              >
                Dispense History
              </button>
            </div>
            {canWrite && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setAddOpen(true)}
              >
                Add Medicine
              </Button>
            )}
          </div>
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      {tab === "stock" ? (
        <DataTable
          data={medicines}
          columns={medColumns}
          keyExtractor={(m) => m.id}
          loading={loading}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search medicine, SKU, or batch..."
          filters={
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="rounded border-slate-300 text-sky-600"
              />
              Low Stock Only
            </label>
          }
        />
      ) : (
        <DataTable
          data={dispenses}
          columns={dispenseColumns}
          keyExtractor={(d) => d.id}
          loading={loading}
        />
      )}

      {/* Add Medicine Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Medicine to Pharmacy"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="med-form" loading={saving}>
              Save Medicine
            </Button>
          </>
        }
      >
        <form id="med-form" onSubmit={handleAddMedicine} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Medicine Name"
              required
              value={medForm.name}
              onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
            />
            <Input
              label="Generic Name"
              value={medForm.generic_name}
              onChange={(e) =>
                setMedForm({ ...medForm, generic_name: e.target.value })
              }
            />
            <Input
              label="Category"
              required
              value={medForm.category}
              onChange={(e) =>
                setMedForm({ ...medForm, category: e.target.value })
              }
            />
            <Input
              label="Batch Number"
              required
              value={medForm.batch_number}
              onChange={(e) =>
                setMedForm({ ...medForm, batch_number: e.target.value })
              }
            />
            <Input
              label="Expiry Date"
              type="date"
              required
              value={medForm.expiry_date}
              onChange={(e) =>
                setMedForm({ ...medForm, expiry_date: e.target.value })
              }
            />
            <Input
              label="Unit Price ($)"
              type="number"
              step="0.01"
              required
              value={medForm.unit_price}
              onChange={(e) =>
                setMedForm({ ...medForm, unit_price: e.target.value })
              }
            />
            <Input
              label="Initial Stock"
              type="number"
              required
              value={medForm.stock_quantity}
              onChange={(e) =>
                setMedForm({
                  ...medForm,
                  stock_quantity: Number(e.target.value),
                })
              }
            />
            <Input
              label="Reorder Level"
              type="number"
              required
              value={medForm.reorder_level}
              onChange={(e) =>
                setMedForm({
                  ...medForm,
                  reorder_level: Number(e.target.value),
                })
              }
            />
          </div>
        </form>
      </Modal>

      {/* Dispense Modal */}
      <Modal
        open={Boolean(dispenseTarget)}
        onClose={() => setDispenseTarget(null)}
        title={`Dispense ${dispenseTarget?.name ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setDispenseTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="dispense-form" loading={saving}>
              Dispense
            </Button>
          </>
        }
      >
        <form id="dispense-form" onSubmit={handleDispense} className="space-y-4">
          <Select
            label="Patient"
            required
            value={dispenseForm.patient_id}
            onChange={(e) =>
              setDispenseForm({ ...dispenseForm, patient_id: e.target.value })
            }
          >
            <option value="">Select Patient...</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.mrn} — {p.first_name} {p.last_name}
              </option>
            ))}
          </Select>
          <Input
            label="Quantity"
            type="number"
            min={1}
            required
            value={dispenseForm.quantity}
            onChange={(e) =>
              setDispenseForm({
                ...dispenseForm,
                quantity: Number(e.target.value),
              })
            }
          />
          <Input
            label="Notes"
            value={dispenseForm.notes}
            onChange={(e) =>
              setDispenseForm({ ...dispenseForm, notes: e.target.value })
            }
          />
        </form>
      </Modal>
    </div>
  );
};
