import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { clinicalApi, doctorsApi, patientsApi } from "@/api/hms";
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
import type { Doctor, Encounter, Patient } from "@/types/hms";

interface RxDraft {
  medication_name: string;
  dosage: string;
  frequency: string;
  duration_days: number;
  instructions: string;
}

export const ClinicalPage: React.FC = () => {
  const canWrite = useAuthStore((s) => s.hasPermission("clinical:write"));
  const addToast = useToastStore((s) => s.addToast);

  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Encounter | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    patient_id: "",
    doctor_id: "",
    chief_complaint: "",
    blood_pressure: "",
    heart_rate: "",
    temperature_c: "",
    spo2: "",
    diagnosis: "",
    clinical_notes: "",
    treatment_plan: "",
    status: "open",
  });
  const [rxList, setRxList] = useState<RxDraft[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [encRes, patRes, docRes] = await Promise.all([
        clinicalApi.listEncounters({ page_size: 50 }),
        patientsApi.list({ page_size: 100 }),
        doctorsApi.list({ page_size: 100 }),
      ]);
      setEncounters(encRes.items);
      setPatients(patRes.items);
      setDoctors(docRes.items);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load clinical records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addRxRow = () =>
    setRxList((prev) => [
      ...prev,
      {
        medication_name: "",
        dosage: "",
        frequency: "Twice daily",
        duration_days: 5,
        instructions: "",
      },
    ]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await clinicalApi.createEncounter({
        patient_id: form.patient_id,
        doctor_id: form.doctor_id,
        chief_complaint: form.chief_complaint,
        blood_pressure: form.blood_pressure || null,
        heart_rate: form.heart_rate ? Number(form.heart_rate) : null,
        temperature_c: form.temperature_c || null,
        spo2: form.spo2 ? Number(form.spo2) : null,
        diagnosis: form.diagnosis || null,
        clinical_notes: form.clinical_notes || null,
        treatment_plan: form.treatment_plan || null,
        status: form.status,
        prescriptions: rxList.filter((r) => r.medication_name.trim()),
      });
      addToast("success", `Recorded encounter ${created.encounter_number}`);
      setModalOpen(false);
      setRxList([]);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to save encounter."
      );
    } finally {
      setSaving(false);
    }
  };

  const markCompleted = async (enc: Encounter) => {
    try {
      await clinicalApi.updateEncounter(enc.id, { status: "completed" });
      addToast("success", `Encounter ${enc.encounter_number} completed`);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Update failed."
      );
    }
  };

  const columns: Column<Encounter>[] = [
    {
      key: "number",
      header: "Encounter #",
      render: (e) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {e.encounter_number}
        </span>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      render: (e) => (
        <div>
          <div className="font-medium text-slate-900">{e.patient_name}</div>
          <div className="text-xs text-slate-500">{e.patient_mrn}</div>
        </div>
      ),
    },
    {
      key: "doctor",
      header: "Attending Doctor",
      render: (e) => <span className="text-sm">{e.doctor_name}</span>,
    },
    {
      key: "complaint",
      header: "Chief Complaint & Diagnosis",
      render: (e) => (
        <div className="max-w-xs">
          <div className="truncate font-medium text-slate-800">
            {e.chief_complaint}
          </div>
          <div className="truncate text-xs text-slate-500">
            {e.diagnosis || "Diagnosis pending"}
          </div>
        </div>
      ),
    },
    {
      key: "rx",
      header: "Rx",
      render: (e) => (
        <Badge variant="info">{e.prescriptions.length} medication(s)</Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (e) => (
        <Badge variant={statusToBadgeVariant(e.status)} dot>
          {e.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (e) => (
        <div
          className="inline-flex items-center gap-1.5"
          onClick={(ev) => ev.stopPropagation()}
        >
          <Button variant="outline" size="sm" onClick={() => setViewing(e)}>
            View EMR
          </Button>
          {canWrite && e.status === "open" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void markCompleted(e)}
              title="Mark Completed"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Electronic Medical Records (EMR)"
        description="Record clinical consultations, vitals, diagnoses, treatment plans, and electronic prescriptions."
        actions={
          canWrite && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setModalOpen(true)}
            >
              New Clinical Encounter
            </Button>
          )
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      <DataTable
        data={encounters}
        columns={columns}
        keyExtractor={(e) => e.id}
        loading={loading}
        onRowClick={setViewing}
      />

      {/* New Encounter Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Clinical Encounter"
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="emr-form" loading={saving}>
              Save Clinical Record
            </Button>
          </>
        }
      >
        <form id="emr-form" onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Patient"
              required
              value={form.patient_id}
              onChange={(e) =>
                setForm({ ...form, patient_id: e.target.value })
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
              label="Attending Physician"
              required
              value={form.doctor_id}
              onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}
            >
              <option value="">Select Doctor...</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label="Chief Complaint"
            required
            value={form.chief_complaint}
            onChange={(e) =>
              setForm({ ...form, chief_complaint: e.target.value })
            }
          />

          <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-4">
            <Input
              label="Blood Pressure"
              placeholder="120/80"
              value={form.blood_pressure}
              onChange={(e) =>
                setForm({ ...form, blood_pressure: e.target.value })
              }
            />
            <Input
              label="Heart Rate (bpm)"
              type="number"
              value={form.heart_rate}
              onChange={(e) =>
                setForm({ ...form, heart_rate: e.target.value })
              }
            />
            <Input
              label="Temp (°C)"
              placeholder="36.8"
              value={form.temperature_c}
              onChange={(e) =>
                setForm({ ...form, temperature_c: e.target.value })
              }
            />
            <Input
              label="SpO2 (%)"
              type="number"
              value={form.spo2}
              onChange={(e) => setForm({ ...form, spo2: e.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Textarea
              label="Diagnosis"
              value={form.diagnosis}
              onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
            />
            <Textarea
              label="Treatment Plan"
              value={form.treatment_plan}
              onChange={(e) =>
                setForm({ ...form, treatment_plan: e.target.value })
              }
            />
          </div>

          <Textarea
            label="Clinical Notes"
            value={form.clinical_notes}
            onChange={(e) =>
              setForm({ ...form, clinical_notes: e.target.value })
            }
          />

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase text-slate-600">
                Prescriptions
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={addRxRow}
              >
                Add Medication
              </Button>
            </div>
            {rxList.map((rx, idx) => (
              <div
                key={idx}
                className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-5"
              >
                <Input
                  placeholder="Medication"
                  value={rx.medication_name}
                  onChange={(e) => {
                    const copy = [...rxList];
                    copy[idx].medication_name = e.target.value;
                    setRxList(copy);
                  }}
                />
                <Input
                  placeholder="Dosage (e.g. 500mg)"
                  value={rx.dosage}
                  onChange={(e) => {
                    const copy = [...rxList];
                    copy[idx].dosage = e.target.value;
                    setRxList(copy);
                  }}
                />
                <Input
                  placeholder="Frequency"
                  value={rx.frequency}
                  onChange={(e) => {
                    const copy = [...rxList];
                    copy[idx].frequency = e.target.value;
                    setRxList(copy);
                  }}
                />
                <Input
                  type="number"
                  placeholder="Days"
                  value={rx.duration_days}
                  onChange={(e) => {
                    const copy = [...rxList];
                    copy[idx].duration_days = Number(e.target.value);
                    setRxList(copy);
                  }}
                />
                <div className="flex items-center justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setRxList((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </form>
      </Modal>

      {/* View EMR Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={
          viewing
            ? `EMR ${viewing.encounter_number} — ${viewing.patient_name}`
            : ""
        }
        size="lg"
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">BP</p>
                <p className="font-semibold">{viewing.blood_pressure || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Heart Rate</p>
                <p className="font-semibold">
                  {viewing.heart_rate ? `${viewing.heart_rate} bpm` : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Temp</p>
                <p className="font-semibold">
                  {viewing.temperature_c ? `${viewing.temperature_c} °C` : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">SpO2</p>
                <p className="font-semibold">
                  {viewing.spo2 ? `${viewing.spo2}%` : "—"}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">
                Diagnosis
              </p>
              <p className="mt-1 text-slate-900">
                {viewing.diagnosis || "Pending"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">
                Treatment Plan
              </p>
              <p className="mt-1 text-slate-800">
                {viewing.treatment_plan || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">
                Prescriptions ({viewing.prescriptions.length})
              </p>
              <div className="mt-2 space-y-2">
                {viewing.prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {rx.medication_name} ({rx.dosage})
                      </p>
                      <p className="text-xs text-slate-500">
                        {rx.frequency} for {rx.duration_days} days
                      </p>
                    </div>
                    <Badge variant={statusToBadgeVariant(rx.status)}>
                      {rx.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
