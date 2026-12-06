import React, { useCallback, useEffect, useState } from "react";
import { Calendar as CalendarIcon, List, Plus } from "lucide-react";
import { appointmentsApi, doctorsApi, patientsApi } from "@/api/hms";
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
import type { Appointment, Doctor, Patient } from "@/types/hms";

export const AppointmentsPage: React.FC = () => {
  const canWrite = useAuthStore((s) => s.hasPermission("appointments:write"));
  const addToast = useToastStore((s) => s.addToast);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "agenda">("table");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    patient_id: "",
    doctor_id: "",
    scheduled_date: new Date().toISOString().slice(0, 10),
    scheduled_time: "09:30",
    appointment_type: "consultation",
    reason: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [aptRes, patRes, docRes] = await Promise.all([
        appointmentsApi.list({
          status: statusFilter || undefined,
          scheduled_date: dateFilter || undefined,
          page,
          page_size: 20,
        }),
        patientsApi.list({ page_size: 100 }),
        doctorsApi.list({ page_size: 100 }),
      ]);
      setAppointments(aptRes.items);
      setTotalPages(aptRes.total_pages);
      setPatients(patRes.items);
      setDoctors(docRes.items);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load appointments."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await appointmentsApi.create(form);
      addToast("success", `Booked appointment ${created.appointment_number}`);
      setModalOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Booking failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (apt: Appointment, status: string) => {
    try {
      await appointmentsApi.update(apt.id, { status });
      addToast("success", `${apt.appointment_number} marked ${status}`);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Status update failed."
      );
    }
  };

  const columns: Column<Appointment>[] = [
    {
      key: "number",
      header: "Appt #",
      render: (a) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {a.appointment_number}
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
      key: "doctor",
      header: "Physician",
      render: (a) => (
        <div>
          <div className="font-medium text-slate-900">{a.doctor_name}</div>
          <div className="text-xs text-slate-500">
            {a.department_name || "General"}
          </div>
        </div>
      ),
    },
    {
      key: "datetime",
      header: "Date & Time",
      sortable: true,
      sortValue: (a) => `${a.scheduled_date} ${a.scheduled_time}`,
      render: (a) => (
        <div className="text-xs">
          <div className="font-medium text-slate-900">{a.scheduled_date}</div>
          <div className="text-slate-500">
            {a.scheduled_time} ({a.duration_minutes}m)
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (a) => (
        <Badge variant="neutral">{a.appointment_type.replace("_", " ")}</Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (a) => (
        <Badge variant={statusToBadgeVariant(a.status)} dot>
          {a.status.replace("_", " ")}
        </Badge>
      ),
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: "Workflow",
            className: "text-right",
            render: (a: Appointment) => (
              <select
                value={a.status}
                onChange={(e) => void updateStatus(a, e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                aria-label={`Change status for ${a.appointment_number}`}
              >
                <option value="scheduled">Scheduled</option>
                <option value="confirmed">Confirmed</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="no_show">No Show</option>
              </select>
            ),
          },
        ]
      : []),
  ];

  // Group by date for Agenda View
  const groupedByDate = appointments.reduce<Record<string, Appointment[]>>(
    (acc, apt) => {
      (acc[apt.scheduled_date] ??= []).push(apt);
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointments & Scheduling"
        description="Book consultations, prevent double-booking conflicts, and track outpatient visit workflows."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === "table"
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode("agenda")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === "agenda"
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                Agenda
              </button>
            </div>
            {canWrite && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setModalOpen(true)}
              >
                Book Appointment
              </Button>
            )}
          </div>
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      {viewMode === "table" ? (
        <DataTable
          data={appointments}
          columns={columns}
          keyExtractor={(a) => a.id}
          loading={loading}
          filters={
            <>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
              />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="">All Statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="confirmed">Confirmed</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </>
          }
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      ) : (
        <div className="space-y-4">
          {Object.entries(groupedByDate)
            .sort(([d1], [d2]) => d2.localeCompare(d1))
            .map(([day, items]) => (
              <Card key={day}>
                <CardHeader
                  title={day}
                  description={`${items.length} appointment(s)`}
                />
                <CardContent className="divide-y divide-slate-100 p-0">
                  {items.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-xs font-semibold text-sky-700">
                          {a.scheduled_time}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {a.patient_name}{" "}
                            <span className="text-xs text-slate-400">
                              ({a.patient_mrn})
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {a.doctor_name} · {a.reason || "General visit"}
                          </p>
                        </div>
                      </div>
                      <Badge variant={statusToBadgeVariant(a.status)} dot>
                        {a.status.replace("_", " ")}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Appointment"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="appt-form" loading={saving}>
              Confirm Booking
            </Button>
          </>
        }
      >
        <form id="appt-form" onSubmit={handleBook} className="space-y-4">
          <Select
            label="Patient"
            required
            value={form.patient_id}
            onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
          >
            <option value="">Select Patient...</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.mrn} — {p.first_name} {p.last_name}
              </option>
            ))}
          </Select>

          <Select
            label="Physician"
            required
            value={form.doctor_id}
            onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}
          >
            <option value="">Select Doctor...</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name} ({d.specialization})
              </option>
            ))}
          </Select>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Date"
              type="date"
              required
              value={form.scheduled_date}
              onChange={(e) =>
                setForm({ ...form, scheduled_date: e.target.value })
              }
            />
            <Input
              label="Time"
              type="time"
              required
              value={form.scheduled_time}
              onChange={(e) =>
                setForm({ ...form, scheduled_time: e.target.value })
              }
            />
            <Select
              label="Visit Type"
              value={form.appointment_type}
              onChange={(e) =>
                setForm({ ...form, appointment_type: e.target.value })
              }
            >
              <option value="consultation">Consultation</option>
              <option value="follow_up">Follow-Up</option>
              <option value="emergency">Emergency</option>
              <option value="procedure">Procedure</option>
            </Select>
          </div>

          <Textarea
            label="Reason for Visit"
            placeholder="Brief description of symptoms or reason..."
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
};
