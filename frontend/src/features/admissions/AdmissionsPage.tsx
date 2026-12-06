import React, { useCallback, useEffect, useState } from "react";
import { ArrowRightLeft, BedDouble, LogOut, Plus } from "lucide-react";
import { admissionsApi, doctorsApi, patientsApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge, statusToBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import type { Admission, Bed, Doctor, Patient, Ward } from "@/types/hms";

export const AdmissionsPage: React.FC = () => {
  const canWrite = useAuthStore((s) => s.hasPermission("admissions:write"));
  const addToast = useToastStore((s) => s.addToast);

  const [wards, setWards] = useState<Ward[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"admissions" | "beds">("admissions");

  const [admitOpen, setAdmitOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState<Admission | null>(null);
  const [dischargeTarget, setDischargeTarget] = useState<Admission | null>(null);
  const [saving, setSaving] = useState(false);

  const [admitForm, setAdmitForm] = useState({
    patient_id: "",
    doctor_id: "",
    bed_id: "",
    admission_reason: "",
    diagnosis_on_admission: "",
  });
  const [newBedId, setNewBedId] = useState("");
  const [dischargeSummary, setDischargeSummary] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [wRes, admRes, patRes, docRes] = await Promise.all([
        admissionsApi.listWards(),
        admissionsApi.listAdmissions({ page_size: 50 }),
        patientsApi.list({ page_size: 100 }),
        doctorsApi.list({ page_size: 100 }),
      ]);
      setWards(wRes);
      setAdmissions(admRes.items);
      setPatients(patRes.items);
      setDoctors(docRes.items);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load admissions and bed data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const availableBeds: Array<Bed & { wardName: string }> = wards.flatMap((w) =>
    w.beds
      .filter((b) => b.status === "available")
      .map((b) => ({ ...b, wardName: w.name }))
  );

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await admissionsApi.admit(admitForm);
      addToast("success", `Admitted patient (${created.admission_number})`);
      setAdmitOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Admission failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget) return;
    setSaving(true);
    try {
      await admissionsApi.transfer(transferTarget.id, { new_bed_id: newBedId });
      addToast("success", `Transferred ${transferTarget.patient_name}`);
      setTransferTarget(null);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Transfer failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDischarge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dischargeTarget) return;
    setSaving(true);
    try {
      await admissionsApi.discharge(dischargeTarget.id, {
        discharge_summary: dischargeSummary,
      });
      addToast("success", `Discharged ${dischargeTarget.patient_name}`);
      setDischargeTarget(null);
      setDischargeSummary("");
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Discharge failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Admission>[] = [
    {
      key: "number",
      header: "Admission #",
      render: (a) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {a.admission_number}
        </span>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      render: (a) => (
        <div>
          <div className="font-medium text-slate-900">{a.patient_name}</div>
          <div className="text-xs text-slate-500">{a.patient_mrn}</div>
        </div>
      ),
    },
    {
      key: "bed",
      header: "Ward & Bed",
      render: (a) => (
        <div>
          <div className="font-medium text-slate-900">{a.ward_name}</div>
          <div className="text-xs text-slate-500">Bed {a.bed_number}</div>
        </div>
      ),
    },
    {
      key: "doctor",
      header: "Attending Doctor",
      render: (a) => <span className="text-sm">{a.doctor_name}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (a) => (
        <Badge variant={statusToBadgeVariant(a.status)} dot>
          {a.status}
        </Badge>
      ),
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: "Actions",
            className: "text-right",
            render: (a: Admission) =>
              a.status !== "discharged" ? (
                <div className="inline-flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<ArrowRightLeft className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setTransferTarget(a);
                      setNewBedId("");
                    }}
                  >
                    Transfer
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<LogOut className="h-3.5 w-3.5" />}
                    onClick={() => setDischargeTarget(a)}
                  >
                    Discharge
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-slate-400">Discharged</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions, Wards & Bed Management"
        description="Manage inpatient admissions, live bed occupancy across wards, transfers, and discharges."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setTab("admissions")}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  tab === "admissions"
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-600"
                }`}
              >
                Admissions
              </button>
              <button
                type="button"
                onClick={() => setTab("beds")}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  tab === "beds" ? "bg-sky-50 text-sky-700" : "text-slate-600"
                }`}
              >
                Ward &amp; Bed Board
              </button>
            </div>
            {canWrite && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setAdmitOpen(true)}
              >
                Admit Patient
              </Button>
            )}
          </div>
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      {tab === "admissions" ? (
        <DataTable
          data={admissions}
          columns={columns}
          keyExtractor={(a) => a.id}
          loading={loading}
        />
      ) : (
        <div className="grid gap-6">
          {wards.map((ward) => {
            const occ = ward.beds.filter((b) => b.status === "occupied").length;
            return (
              <Card key={ward.id}>
                <CardHeader
                  title={`${ward.name} (${ward.code})`}
                  description={`${ward.floor || "Main"} · $${Number(
                    ward.daily_rate
                  ).toFixed(2)}/day · ${occ}/${ward.beds.length} occupied`}
                  action={<Badge variant="info">{ward.ward_type.toUpperCase()}</Badge>}
                />
                <CardContent>
                  <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {ward.beds.map((bed) => (
                      <div
                        key={bed.id}
                        className={`rounded-xl border p-3 ${
                          bed.status === "available"
                            ? "border-emerald-200 bg-emerald-50/50"
                            : bed.status === "occupied"
                            ? "border-rose-200 bg-rose-50/50"
                            : "border-amber-200 bg-amber-50/50"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                            <BedDouble className="h-3.5 w-3.5" />
                            {bed.bed_number}
                          </span>
                          <Badge variant={statusToBadgeVariant(bed.status)}>
                            {bed.status}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Room {bed.room_number || "—"}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Admit Modal */}
      <Modal
        open={admitOpen}
        onClose={() => setAdmitOpen(false)}
        title="Admit Inpatient"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdmitOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="admit-form" loading={saving}>
              Confirm Admission
            </Button>
          </>
        }
      >
        <form id="admit-form" onSubmit={handleAdmit} className="space-y-4">
          <Select
            label="Patient"
            required
            value={admitForm.patient_id}
            onChange={(e) =>
              setAdmitForm({ ...admitForm, patient_id: e.target.value })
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
            label="Attending Doctor"
            required
            value={admitForm.doctor_id}
            onChange={(e) =>
              setAdmitForm({ ...admitForm, doctor_id: e.target.value })
            }
          >
            <option value="">Select Doctor...</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name}
              </option>
            ))}
          </Select>
          <Select
            label="Available Bed"
            required
            value={admitForm.bed_id}
            onChange={(e) =>
              setAdmitForm({ ...admitForm, bed_id: e.target.value })
            }
          >
            <option value="">Select Bed...</option>
            {availableBeds.map((b) => (
              <option key={b.id} value={b.id}>
                {b.wardName} — Bed {b.bed_number}
              </option>
            ))}
          </Select>
          <Input
            label="Admission Reason"
            required
            value={admitForm.admission_reason}
            onChange={(e) =>
              setAdmitForm({ ...admitForm, admission_reason: e.target.value })
            }
          />
          <Textarea
            label="Initial Diagnosis"
            value={admitForm.diagnosis_on_admission}
            onChange={(e) =>
              setAdmitForm({
                ...admitForm,
                diagnosis_on_admission: e.target.value,
              })
            }
          />
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        open={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        title={`Transfer ${transferTarget?.patient_name ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setTransferTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="transfer-form" loading={saving}>
              Transfer Bed
            </Button>
          </>
        }
      >
        <form id="transfer-form" onSubmit={handleTransfer} className="space-y-4">
          <Select
            label="Target Available Bed"
            required
            value={newBedId}
            onChange={(e) => setNewBedId(e.target.value)}
          >
            <option value="">Select Bed...</option>
            {availableBeds.map((b) => (
              <option key={b.id} value={b.id}>
                {b.wardName} — Bed {b.bed_number}
              </option>
            ))}
          </Select>
        </form>
      </Modal>

      {/* Discharge Modal */}
      <Modal
        open={Boolean(dischargeTarget)}
        onClose={() => setDischargeTarget(null)}
        title={`Discharge ${dischargeTarget?.patient_name ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setDischargeTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="discharge-form" loading={saving}>
              Complete Discharge
            </Button>
          </>
        }
      >
        <form id="discharge-form" onSubmit={handleDischarge} className="space-y-4">
          <Textarea
            label="Discharge Summary & Follow-up Instructions"
            required
            value={dischargeSummary}
            onChange={(e) => setDischargeSummary(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
};
