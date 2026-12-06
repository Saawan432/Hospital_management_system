import React, { useCallback, useEffect, useState } from "react";
import { CreditCard, Eye, Plus, Trash2 } from "lucide-react";
import { billingApi, patientsApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { loadRazorpayScript } from "@/utils/razorpay";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge, statusToBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import type { Invoice, Patient } from "@/types/hms";

interface LineDraft {
  description: string;
  category: string;
  quantity: number;
  unit_price: string;
}

export const BillingPage: React.FC = () => {
  const canWrite = useAuthStore((s) => s.hasPermission("billing:write"));
  const addToast = useToastStore((s) => s.addToast);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [viewing, setViewing] = useState<Invoice | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [saving, setSaving] = useState(false);

  const [patientId, setPatientId] = useState("");
  const [discount, setDiscount] = useState("0.00");
  const [items, setItems] = useState<LineDraft[]>([
    { description: "Outpatient Consultation", category: "consultation", quantity: 1, unit_price: "100.00" },
  ]);

  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("card");
  const [payRef, setPayRef] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [invRes, patRes] = await Promise.all([
        billingApi.listInvoices({
          status: statusFilter || undefined,
          page_size: 50,
        }),
        patientsApi.list({ page_size: 100 }),
      ]);
      setInvoices(invRes.items);
      setPatients(patRes.items);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError ? err.message : "Failed to load billing."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await billingApi.createInvoice({
        patient_id: patientId,
        discount_amount: Number(discount || 0),
        items: items.map((i) => ({
          ...i,
          unit_price: Number(i.unit_price),
        })),
      });
      addToast("success", `Issued invoice ${created.invoice_number}`);
      setCreateOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to issue invoice."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRazorpayCheckout = async () => {
    if (!payTarget) return;
    setSaving(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        addToast("error", "Unable to load Razorpay Checkout SDK.");
        setSaving(false);
        return;
      }

      const numericAmount = Number(payAmount);
      const order = await billingApi.createRazorpayOrder(
        payTarget.id,
        numericAmount,
        "INR"
      );

      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: "MedCore HMS",
        description: `Payment for ${order.invoice_number}`,
        order_id: order.order_id,
        prefill: {
          name: payTarget.patient_name,
        },
        theme: { color: "#0284c7" },
        handler: async (response) => {
          try {
            const receipt = await billingApi.verifyRazorpayPayment(payTarget.id, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              amount: numericAmount,
            });
            addToast(
              "success",
              `Razorpay payment verified (Receipt ${receipt.receipt_number})`
            );
            setPayTarget(null);
            void load();
          } catch (err) {
            addToast(
              "error",
              err instanceof NormalizedApiError
                ? err.message
                : "Razorpay signature verification failed."
            );
          } finally {
            setSaving(false);
          }
        },
        modal: {
          ondismiss: () => setSaving(false),
        },
      });
      rzp.open();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError
          ? err.message
          : "Unable to initiate Razorpay checkout."
      );
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    try {
      const receipt = await billingApi.recordPayment(payTarget.id, {
        amount: Number(payAmount),
        payment_method: payMethod,
        reference_number: payRef || null,
      });
      addToast("success", `Payment recorded (Receipt ${receipt.receipt_number})`);
      setPayTarget(null);
      setPayRef("");
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Payment failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Invoice>[] = [
    {
      key: "number",
      header: "Invoice #",
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {inv.invoice_number}
        </span>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      render: (inv) => (
        <div>
          <div className="font-medium text-slate-900">{inv.patient_name}</div>
          <div className="text-xs text-slate-500">{inv.patient_mrn}</div>
        </div>
      ),
    },
    {
      key: "dates",
      header: "Issued / Due",
      render: (inv) => (
        <div className="text-xs">
          <div>{inv.issue_date}</div>
          <div className="text-slate-400">Due {inv.due_date}</div>
        </div>
      ),
    },
    {
      key: "total",
      header: "Total",
      render: (inv) => (
        <span className="font-semibold text-slate-900">
          ${Number(inv.total_amount).toFixed(2)}
        </span>
      ),
    },
    {
      key: "balance",
      header: "Balance Due",
      render: (inv) => (
        <span
          className={`font-semibold ${
            Number(inv.balance_due) > 0 ? "text-rose-600" : "text-emerald-600"
          }`}
        >
          ${Number(inv.balance_due).toFixed(2)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (inv) => (
        <Badge variant={statusToBadgeVariant(inv.status)} dot>
          {inv.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (inv) => (
        <div
          className="inline-flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button variant="ghost" size="sm" onClick={() => setViewing(inv)}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canWrite && Number(inv.balance_due) > 0 && (
            <Button
              variant="outline"
              size="sm"
              icon={<CreditCard className="h-3.5 w-3.5" />}
              onClick={() => {
                setPayTarget(inv);
                setPayAmount(inv.balance_due);
              }}
            >
              Pay
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing & Payments"
        description="Generate itemized invoices, track outstanding balances, and issue payment receipts."
        actions={
          canWrite && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              Create Invoice
            </Button>
          )
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      <DataTable
        data={invoices}
        columns={columns}
        keyExtractor={(i) => i.id}
        loading={loading}
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="issued">Issued</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </select>
        }
        onRowClick={setViewing}
      />

      {/* Create Invoice Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Patient Invoice"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="inv-form" loading={saving}>
              Issue Invoice
            </Button>
          </>
        }
      >
        <form id="inv-form" onSubmit={handleCreateInvoice} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Patient"
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
            >
              <option value="">Select Patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.mrn} — {p.first_name} {p.last_name}
                </option>
              ))}
            </Select>
            <Input
              label="Discount ($)"
              type="number"
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase text-slate-600">
                Line Items
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    {
                      description: "",
                      category: "procedure",
                      quantity: 1,
                      unit_price: "50.00",
                    },
                  ])
                }
              >
                Add Line
              </Button>
            </div>
            {items.map((item, idx) => (
              <div
                key={idx}
                className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-5"
              >
                <Input
                  placeholder="Description"
                  required
                  value={item.description}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx].description = e.target.value;
                    setItems(copy);
                  }}
                />
                <Select
                  value={item.category}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx].category = e.target.value;
                    setItems(copy);
                  }}
                >
                  <option value="consultation">Consultation</option>
                  <option value="bed">Bed Charge</option>
                  <option value="pharmacy">Pharmacy</option>
                  <option value="lab">Laboratory</option>
                  <option value="procedure">Procedure</option>
                  <option value="other">Other</option>
                </Select>
                <Input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx].quantity = Number(e.target.value);
                    setItems(copy);
                  }}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={item.unit_price}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx].unit_price = e.target.value;
                    setItems(copy);
                  }}
                />
                <div className="flex items-center justify-end">
                  {items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Record Payment — ${payTarget?.invoice_number ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              loading={saving}
              onClick={() => void handleRazorpayCheckout()}
            >
              Pay with Razorpay
            </Button>
            <Button type="submit" form="pay-form" loading={saving}>
              Confirm Manual Payment
            </Button>
          </>
        }
      >
        <form id="pay-form" onSubmit={handleRecordPayment} className="space-y-4">
          <Input
            label="Amount ($)"
            type="number"
            step="0.01"
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <Select
            label="Payment Method"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value)}
          >
            <option value="card">Card</option>
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="insurance">Insurance Claim</option>
            <option value="upi">UPI</option>
          </Select>
          <Input
            label="Reference / Transaction #"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
          />
        </form>
      </Modal>

      {/* Invoice & Receipt Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={`Invoice ${viewing?.invoice_number ?? ""}`}
        description={
          viewing ? `${viewing.patient_name} (${viewing.patient_mrn})` : ""
        }
        size="lg"
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {viewing.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between px-4 py-2.5"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.quantity} × ${Number(item.unit_price).toFixed(2)} (
                      {item.category})
                    </p>
                  </div>
                  <span className="font-semibold">
                    ${Number(item.total_price).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <div className="w-64 space-y-1 text-right text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total:</span>
                  <span className="font-semibold text-slate-900">
                    ${Number(viewing.total_amount).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Paid:</span>
                  <span className="font-semibold text-emerald-600">
                    ${Number(viewing.paid_amount).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1 text-sm font-bold">
                  <span>Balance Due:</span>
                  <span>${Number(viewing.balance_due).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {viewing.payments.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Payment Receipts
                </p>
                <div className="mt-2 space-y-1.5">
                  {viewing.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-3 py-2 text-xs"
                    >
                      <span className="font-mono font-semibold text-emerald-800">
                        {p.receipt_number} ({p.payment_method})
                      </span>
                      <span className="font-semibold text-emerald-900">
                        ${Number(p.amount).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
