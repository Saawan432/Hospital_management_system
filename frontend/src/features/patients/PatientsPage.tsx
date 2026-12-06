import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Edit2, Eye, Plus, Trash2 } from "lucide-react";
import { patientsApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import type { Patient } from "@/types/hms";

const EMPTY_FORM = {
  first_name: "",
  last_name: "",
  date_of_birth: "",
  gender: "male" as "male" | "female" | "other",
  blood_group: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  allergies: "",
  medical_history: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
  emergency_contact_relation: "",
  insurance_provider: "",
  insurance_number: "",
};

export const PatientsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canWrite = hasPermission("patients:write");
  const addToast = useToastStore((s) => s.addToast);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [genderFilter, setGenderFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [viewing, setViewing] = useState<Patient | null>(null);
  const [deleting, setDeleting] = useState<Patient | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await patientsApi.list({
        search: search || undefined,
        gender: genderFilter || undefined,
        page,
        page_size: 15,
      });
      setPatients(res.items);
      setTotalPages(res.total_pages);
      setTotalItems(res.total);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError ? err.message : "Failed to load patients."
      );
    } finally {
      setLoading(false);
    }
  }, [search, genderFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p: Patient) => {
    setEditing(p);
    setForm({
      first_name: p.first_name,
      last_name: p.last_name,
      date_of_birth: p.date_of_birth ?? "",
      gender: p.gender,
      blood_group: p.blood_group ?? "",
      phone: p.phone,
      email: p.email ?? "",
      address: p.address ?? "",
      city: p.city ?? "",
      allergies: p.allergies ?? "",
      medical_history: p.medical_history ?? "",
      emergency_contact_name: p.emergency_contact_name ?? "",
      emergency_contact_phone: p.emergency_contact_phone ?? "",
      emergency_contact_relation: p.emergency_contact_relation ?? "",
      insurance_provider: p.insurance_provider ?? "",
      insurance_number: p.insurance_number ?? "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        date_of_birth: form.date_of_birth || null,
        email: form.email || null,
        blood_group: form.blood_group || null,
      };
      if (editing) {
        await patientsApi.update(editing.id, payload);
        addToast("success", `Updated patient ${editing.mrn}`);
      } else {
        const created = await patientsApi.create(payload);
        addToast("success", `Registered patient ${created.mrn}`);
      }
      setModalOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to save patient."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await patientsApi.remove(deleting.id);
      addToast("success", `Archived patient ${deleting.mrn}`);
      setDeleting(null);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to archive patient."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Patient>[] = [
    {
      key: "mrn",
      header: "MRN",
      sortable: true,
      sortValue: (p) => p.mrn,
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {p.mrn}
        </span>
      ),
    },
    {
      key: "name",
      header: "Patient",
      sortable: true,
      sortValue: (p) => `${p.first_name} ${p.last_name}`,
      render: (p) => (
        <div>
          <div className="font-medium text-slate-900">
            {p.first_name} {p.last_name}
          </div>
          <div className="text-xs text-slate-500">
            {p.email || "No email"} · {p.phone}
          </div>
        </div>
      ),
    },
    {
      key: "demographics",
      header: "Demographics",
      render: (p) => (
        <div className="flex items-center gap-1.5">
          <Badge variant="neutral">{p.gender}</Badge>
          {p.blood_group && <Badge variant="danger">{p.blood_group}</Badge>}
        </div>
      ),
    },
    {
      key: "allergies",
      header: "Allergies",
      render: (p) => (
        <span className="text-xs text-slate-600">
          {p.allergies || "None reported"}
        </span>
      ),
    },
    {
      key: "insurance",
      header: "Insurance",
      render: (p) =>
        p.insurance_provider ? (
          <div className="text-xs">
            <div className="font-medium text-slate-800">
              {p.insurance_provider}
            </div>
            <div className="text-slate-500">{p.insurance_number}</div>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Self-Pay</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (p) => (
        <div
          className="inline-flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewing(p)}
            aria-label="View patient"
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canWrite && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openEdit(p)}
                aria-label="Edit patient"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleting(p)}
                aria-label="Archive patient"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patient Management"
        description="Register patients, manage Medical Record Numbers (MRN), allergies, and insurance details."
        actions={
          canWrite && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Register Patient
            </Button>
          )
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      <DataTable
        data={patients}
        columns={columns}
        keyExtractor={(p) => p.id}
        loading={loading}
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by MRN, name, phone, or email..."
        filters={
          <select
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All Genders</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        }
        page={page}
        totalPages={totalPages}
        totalItems={totalItems}
        onPageChange={setPage}
        onRowClick={setViewing}
      />

      {/* Register / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Patient (${editing.mrn})` : "Register New Patient"}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="patient-form" loading={saving}>
              {editing ? "Save Changes" : "Register Patient"}
            </Button>
          </>
        }
      >
        <form id="patient-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="First Name"
              required
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
            />
            <Input
              label="Last Name"
              required
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
            />
            <Input
              label="Date of Birth"
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
            />
            <Select
              label="Gender"
              value={form.gender}
              onChange={(e) =>
                setForm({
                  ...form,
                  gender: e.target.value as "male" | "female" | "other",
                })
              }
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
            <Select
              label="Blood Group"
              value={form.blood_group}
              onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
            >
              <option value="">Unknown</option>
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </Select>
            <Input
              label="Phone"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>

          <Input
            label="Street Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Textarea
              label="Known Allergies"
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
            />
            <Textarea
              label="Medical History"
              value={form.medical_history}
              onChange={(e) =>
                setForm({ ...form, medical_history: e.target.value })
              }
            />
          </div>

          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <Input
              label="Emergency Contact Name"
              value={form.emergency_contact_name}
              onChange={(e) =>
                setForm({ ...form, emergency_contact_name: e.target.value })
              }
            />
            <Input
              label="Emergency Phone"
              value={form.emergency_contact_phone}
              onChange={(e) =>
                setForm({ ...form, emergency_contact_phone: e.target.value })
              }
            />
            <Input
              label="Relationship"
              value={form.emergency_contact_relation}
              onChange={(e) =>
                setForm({ ...form, emergency_contact_relation: e.target.value })
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Insurance Provider"
              value={form.insurance_provider}
              onChange={(e) =>
                setForm({ ...form, insurance_provider: e.target.value })
              }
            />
            <Input
              label="Insurance Policy Number"
              value={form.insurance_number}
              onChange={(e) =>
                setForm({ ...form, insurance_number: e.target.value })
              }
            />
          </div>
        </form>
      </Modal>

      {/* Patient 360 View Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={
          viewing
            ? `${viewing.first_name} ${viewing.last_name} (${viewing.mrn})`
            : ""
        }
        description="Patient Clinical & Demographic Summary"
        size="lg"
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">Phone</p>
                <p className="font-medium text-slate-900">{viewing.phone}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Gender / Blood Group</p>
                <p className="font-medium text-slate-900">
                  {viewing.gender} · {viewing.blood_group || "N/A"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Date of Birth</p>
                <p className="font-medium text-slate-900">
                  {viewing.date_of_birth || "Not specified"}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5">
                <p className="text-xs font-semibold uppercase text-rose-700">
                  Allergies
                </p>
                <p className="mt-1 text-slate-800">
                  {viewing.allergies || "No known allergies"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Medical History
                </p>
                <p className="mt-1 text-slate-800">
                  {viewing.medical_history || "No prior history recorded"}
                </p>
              </div>
            </div>

            <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Emergency Contact
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {viewing.emergency_contact_name || "—"} (
                  {viewing.emergency_contact_relation || "—"})
                </p>
                <p className="text-xs text-slate-600">
                  {viewing.emergency_contact_phone || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Insurance
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {viewing.insurance_provider || "Self-Pay"}
                </p>
                <p className="text-xs text-slate-600">
                  {viewing.insurance_number || "—"}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Archive Patient Record"
        description={`Are you sure you want to archive ${deleting?.first_name} ${deleting?.last_name} (${deleting?.mrn})? Medical audit history will be preserved.`}
        confirmLabel="Archive"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};
