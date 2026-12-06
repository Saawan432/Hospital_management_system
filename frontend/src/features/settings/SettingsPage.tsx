import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { settingsApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import type { Department, HospitalProfile, HospitalService } from "@/types/hms";

export const SettingsPage: React.FC = () => {
  const canManage = useAuthStore((s) => s.hasPermission("settings:manage"));
  const addToast = useToastStore((s) => s.addToast);

  const [hospital, setHospital] = useState<HospitalProfile | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [services, setServices] = useState<HospitalService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deptOpen, setDeptOpen] = useState(false);
  const [svcOpen, setSvcOpen] = useState(false);

  const [deptForm, setDeptForm] = useState({
    code: "",
    name: "",
    head_name: "",
    location: "",
  });
  const [svcForm, setSvcForm] = useState({
    code: "",
    name: "",
    category: "consultation",
    unit_price: "100.00",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, d, s] = await Promise.all([
        settingsApi.getHospital(),
        settingsApi.listDepartments(),
        settingsApi.listServices(),
      ]);
      setHospital(h);
      setDepartments(d);
      setServices(s);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load hospital settings."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveHospital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hospital) return;
    setSaving(true);
    try {
      const updated = await settingsApi.updateHospital({
        name: hospital.name,
        email: hospital.email,
        phone: hospital.phone,
        address: hospital.address,
      });
      setHospital(updated);
      addToast("success", "Updated hospital profile");
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Update failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await settingsApi.createDepartment(deptForm);
      addToast("success", `Created department ${deptForm.name}`);
      setDeptOpen(false);
      setDeptForm({ code: "", name: "", head_name: "", location: "" });
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Create failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await settingsApi.createService({
        ...svcForm,
        unit_price: Number(svcForm.unit_price),
      });
      addToast("success", `Added service ${svcForm.name}`);
      setSvcOpen(false);
      setSvcForm({ code: "", name: "", category: "consultation", unit_price: "100.00" });
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Create failed."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hospital Settings & Master Data"
        description="Configure hospital facility details, clinical departments, and billable service catalog."
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      {hospital && (
        <Card>
          <CardHeader
            title="Hospital Facility Profile"
            description={`Facility Code: ${hospital.code}`}
          />
          <CardContent>
            <form onSubmit={handleSaveHospital} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Hospital Name"
                  disabled={!canManage}
                  value={hospital.name}
                  onChange={(e) =>
                    setHospital({ ...hospital, name: e.target.value })
                  }
                />
                <Input
                  label="Contact Email"
                  type="email"
                  disabled={!canManage}
                  value={hospital.email ?? ""}
                  onChange={(e) =>
                    setHospital({ ...hospital, email: e.target.value })
                  }
                />
                <Input
                  label="Phone"
                  disabled={!canManage}
                  value={hospital.phone ?? ""}
                  onChange={(e) =>
                    setHospital({ ...hospital, phone: e.target.value })
                  }
                />
                <Input
                  label="Address"
                  disabled={!canManage}
                  value={hospital.address ?? ""}
                  onChange={(e) =>
                    setHospital({ ...hospital, address: e.target.value })
                  }
                />
              </div>
              {canManage && (
                <div className="flex justify-end">
                  <Button type="submit" loading={saving}>
                    Save Profile
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Clinical Departments"
            description={`${departments.length} configured`}
            action={
              canManage && (
                <Button
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => setDeptOpen(true)}
                >
                  Add Department
                </Button>
              )
            }
          />
          <CardContent className="divide-y divide-slate-100 p-0">
            {!loading &&
              departments.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between px-5 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {d.name}{" "}
                      <span className="font-mono text-xs text-slate-400">
                        ({d.code})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {d.head_name || "No head assigned"} ·{" "}
                      {d.location || "Main"}
                    </p>
                  </div>
                  <Badge variant={d.is_active ? "success" : "neutral"}>
                    {d.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
              ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Master Service Catalog"
            description={`${services.length} billable services`}
            action={
              canManage && (
                <Button
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => setSvcOpen(true)}
                >
                  Add Service
                </Button>
              )
            }
          />
          <CardContent className="divide-y divide-slate-100 p-0">
            {!loading &&
              services.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between px-5 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {s.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {s.code} · {s.category}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    ${Number(s.unit_price).toFixed(2)}
                  </span>
                </div>
              ))}
          </CardContent>
        </Card>
      </div>

      <Modal
        open={deptOpen}
        onClose={() => setDeptOpen(false)}
        title="Add Clinical Department"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeptOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="dept-form" loading={saving}>
              Create
            </Button>
          </>
        }
      >
        <form id="dept-form" onSubmit={handleCreateDept} className="space-y-4">
          <Input
            label="Department Code"
            required
            placeholder="DERM"
            value={deptForm.code}
            onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
          />
          <Input
            label="Department Name"
            required
            placeholder="Dermatology"
            value={deptForm.name}
            onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
          />
          <Input
            label="Head of Department"
            value={deptForm.head_name}
            onChange={(e) =>
              setDeptForm({ ...deptForm, head_name: e.target.value })
            }
          />
          <Input
            label="Location"
            value={deptForm.location}
            onChange={(e) =>
              setDeptForm({ ...deptForm, location: e.target.value })
            }
          />
        </form>
      </Modal>

      <Modal
        open={svcOpen}
        onClose={() => setSvcOpen(false)}
        title="Add Master Service"
        footer={
          <>
            <Button variant="outline" onClick={() => setSvcOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="svc-form" loading={saving}>
              Add Service
            </Button>
          </>
        }
      >
        <form id="svc-form" onSubmit={handleCreateService} className="space-y-4">
          <Input
            label="Service Code"
            required
            placeholder="SRV-ECHO"
            value={svcForm.code}
            onChange={(e) => setSvcForm({ ...svcForm, code: e.target.value })}
          />
          <Input
            label="Service Name"
            required
            placeholder="Echocardiogram"
            value={svcForm.name}
            onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })}
          />
          <Input
            label="Category"
            required
            value={svcForm.category}
            onChange={(e) =>
              setSvcForm({ ...svcForm, category: e.target.value })
            }
          />
          <Input
            label="Standard Price ($)"
            type="number"
            step="0.01"
            required
            value={svcForm.unit_price}
            onChange={(e) =>
              setSvcForm({ ...svcForm, unit_price: e.target.value })
            }
          />
        </form>
      </Modal>
    </div>
  );
};
