import React, { useCallback, useEffect, useState } from "react";
import { Plus, Stethoscope } from "lucide-react";
import { doctorsApi, settingsApi } from "@/api/hms";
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
import type { Department, Doctor } from "@/types/hms";

export const DoctorsPage: React.FC = () => {
  const canWrite = useAuthStore((s) => s.hasPermission("doctors:write"));
  const addToast = useToastStore((s) => s.addToast);

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    department_id: "",
    specialization: "",
    qualification: "",
    license_number: "",
    consultation_fee: "150.00",
    available_days: "Mon,Tue,Wed,Thu,Fri",
    shift_start: "09:00",
    shift_end: "17:00",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docRes, deptRes] = await Promise.all([
        doctorsApi.list({
          search: search || undefined,
          department_id: deptFilter || undefined,
          page_size: 50,
        }),
        settingsApi.listDepartments(),
      ]);
      setDoctors(docRes.items);
      setDepartments(deptRes);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError ? err.message : "Failed to load doctors."
      );
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleAvailability = async (doc: Doctor) => {
    try {
      await doctorsApi.update(doc.id, { is_available: !doc.is_available });
      addToast(
        "success",
        `${doc.full_name} marked ${!doc.is_available ? "Available" : "Unavailable"}`
      );
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Update failed."
      );
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await doctorsApi.create({
        ...form,
        department_id: form.department_id || null,
      });
      addToast("success", `Added ${form.full_name} to medical staff`);
      setModalOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to add doctor."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Doctor>[] = [
    {
      key: "code",
      header: "Code",
      render: (d) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {d.employee_code}
        </span>
      ),
    },
    {
      key: "name",
      header: "Physician",
      sortable: true,
      sortValue: (d) => d.full_name,
      render: (d) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-50 text-sky-600">
            <Stethoscope className="h-4 w-4" />
          </div>
          <div>
            <div className="font-medium text-slate-900">{d.full_name}</div>
            <div className="text-xs text-slate-500">
              {d.qualification || d.specialization}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (d) => (
        <div>
          <div className="text-sm text-slate-800">
            {d.department_name || "General"}
          </div>
          <div className="text-xs text-slate-500">{d.specialization}</div>
        </div>
      ),
    },
    {
      key: "schedule",
      header: "Schedule",
      render: (d) => (
        <div className="text-xs text-slate-600">
          <div>{d.available_days}</div>
          <div className="text-slate-400">
            {d.shift_start} – {d.shift_end}
          </div>
        </div>
      ),
    },
    {
      key: "fee",
      header: "Consult Fee",
      render: (d) => (
        <span className="font-medium text-slate-900">
          ${Number(d.consultation_fee).toFixed(2)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Availability",
      render: (d) => (
        <Badge variant={d.is_available ? "success" : "warning"} dot>
          {d.is_available ? "Available" : "On Leave / Busy"}
        </Badge>
      ),
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: "Action",
            className: "text-right",
            render: (d: Doctor) => (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void toggleAvailability(d)}
              >
                {d.is_available ? "Set Busy" : "Set Available"}
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctors & Schedules"
        description="Manage physician profiles, clinical departments, consultation fees, and shift availability."
        actions={
          canWrite && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setModalOpen(true)}
            >
              Add Doctor
            </Button>
          )
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      <DataTable
        data={doctors}
        columns={columns}
        keyExtractor={(d) => d.id}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, code, or specialization..."
        filters={
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All Departments</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Physician Profile"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="doctor-form" loading={saving}>
              Save Doctor
            </Button>
          </>
        }
      >
        <form id="doctor-form" onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              required
              placeholder="Dr. John Doe"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label="Phone"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Select
              label="Department"
              value={form.department_id}
              onChange={(e) =>
                setForm({ ...form, department_id: e.target.value })
              }
            >
              <option value="">Select Department</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </Select>
            <Input
              label="Specialization"
              required
              value={form.specialization}
              onChange={(e) =>
                setForm({ ...form, specialization: e.target.value })
              }
            />
            <Input
              label="Qualification"
              placeholder="MD, FACC"
              value={form.qualification}
              onChange={(e) =>
                setForm({ ...form, qualification: e.target.value })
              }
            />
            <Input
              label="Consultation Fee ($)"
              type="number"
              step="0.01"
              required
              value={form.consultation_fee}
              onChange={(e) =>
                setForm({ ...form, consultation_fee: e.target.value })
              }
            />
            <Input
              label="Available Days"
              value={form.available_days}
              onChange={(e) =>
                setForm({ ...form, available_days: e.target.value })
              }
            />
            <Input
              label="Shift Start"
              type="time"
              value={form.shift_start}
              onChange={(e) =>
                setForm({ ...form, shift_start: e.target.value })
              }
            />
            <Input
              label="Shift End"
              type="time"
              value={form.shift_end}
              onChange={(e) => setForm({ ...form, shift_end: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
