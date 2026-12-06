import React, { useCallback, useEffect, useState } from "react";
import { ArrowDownUp, Plus } from "lucide-react";
import { inventoryApi } from "@/api/hms";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Badge, statusToBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import type { InventoryItem, StockMovement, Vendor } from "@/types/hms";

export const InventoryPage: React.FC = () => {
  const canWrite = useAuthStore((s) => s.hasPermission("inventory:write"));
  const addToast = useToastStore((s) => s.addToast);

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"items" | "vendors" | "movements">("items");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [itemOpen, setItemOpen] = useState(false);
  const [vendorOpen, setVendorOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<InventoryItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [itemForm, setItemForm] = useState({
    name: "",
    category: "Consumables",
    vendor_id: "",
    unit: "box",
    stock_quantity: 50,
    reorder_level: 20,
    unit_cost: "15.00",
    location: "Central Store",
  });

  const [vendorForm, setVendorForm] = useState({
    name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
  });

  const [moveForm, setMoveForm] = useState({
    movement_type: "in",
    quantity: 10,
    reference: "",
    notes: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [itRes, vRes, mRes] = await Promise.all([
        inventoryApi.listItems({ low_stock_only: lowStockOnly, page_size: 50 }),
        inventoryApi.listVendors(),
        inventoryApi.listMovements({ page_size: 50 }),
      ]);
      setItems(itRes.items);
      setVendors(vRes);
      setMovements(mRes.items);
    } catch (err) {
      setError(
        err instanceof NormalizedApiError
          ? err.message
          : "Failed to load inventory."
      );
    } finally {
      setLoading(false);
    }
  }, [lowStockOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await inventoryApi.createItem({
        ...itemForm,
        vendor_id: itemForm.vendor_id || null,
        unit_cost: Number(itemForm.unit_cost),
      });
      addToast("success", `Added ${itemForm.name} to inventory`);
      setItemOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to add item."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await inventoryApi.createVendor({
        ...vendorForm,
        email: vendorForm.email || null,
      });
      addToast("success", `Added vendor ${vendorForm.name}`);
      setVendorOpen(false);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Failed to add vendor."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    setSaving(true);
    try {
      await inventoryApi.recordMovement(moveTarget.id, moveForm);
      addToast("success", `Updated stock for ${moveTarget.name}`);
      setMoveTarget(null);
      void load();
    } catch (err) {
      addToast(
        "error",
        err instanceof NormalizedApiError ? err.message : "Stock update failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const itemColumns: Column<InventoryItem>[] = [
    {
      key: "sku",
      header: "SKU",
      render: (i) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {i.sku}
        </span>
      ),
    },
    {
      key: "name",
      header: "Supply Item",
      render: (i) => (
        <div>
          <div className="font-medium text-slate-900">{i.name}</div>
          <div className="text-xs text-slate-500">
            {i.category} · {i.location || "Main Store"}
          </div>
        </div>
      ),
    },
    {
      key: "vendor",
      header: "Vendor",
      render: (i) => <span className="text-xs">{i.vendor_name || "—"}</span>,
    },
    {
      key: "stock",
      header: "Stock",
      render: (i) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold">
            {i.stock_quantity} {i.unit}
          </span>
          {i.is_low_stock && <Badge variant="danger">Low Stock</Badge>}
        </div>
      ),
    },
    {
      key: "cost",
      header: "Unit Cost",
      render: (i) => `$${Number(i.unit_cost).toFixed(2)}`,
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: "Action",
            className: "text-right",
            render: (i: InventoryItem) => (
              <Button
                variant="outline"
                size="sm"
                icon={<ArrowDownUp className="h-3.5 w-3.5" />}
                onClick={() => setMoveTarget(i)}
              >
                Adjust Stock
              </Button>
            ),
          },
        ]
      : []),
  ];

  const vendorColumns: Column<Vendor>[] = [
    {
      key: "code",
      header: "Code",
      render: (v) => (
        <span className="font-mono text-xs font-semibold text-sky-700">
          {v.code}
        </span>
      ),
    },
    { key: "name", header: "Vendor Name", render: (v) => v.name },
    {
      key: "contact",
      header: "Contact",
      render: (v) => (
        <div className="text-xs">
          <div>{v.contact_person || "—"}</div>
          <div className="text-slate-500">{v.email || v.phone || "—"}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (v) => (
        <Badge variant={v.is_active ? "success" : "neutral"}>
          {v.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
  ];

  const movementColumns: Column<StockMovement>[] = [
    { key: "item", header: "Item", render: (m) => m.item_name },
    {
      key: "type",
      header: "Type",
      render: (m) => (
        <Badge variant={statusToBadgeVariant(m.movement_type === "in" ? "paid" : "warning")}>
          {m.movement_type.toUpperCase()}
        </Badge>
      ),
    },
    { key: "qty", header: "Qty", render: (m) => m.quantity },
    { key: "ref", header: "Reference", render: (m) => m.reference || "—" },
    {
      key: "date",
      header: "Timestamp",
      render: (m) => new Date(m.created_at).toLocaleString(),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medical Inventory & Vendors"
        description="Track medical supplies, low-stock alerts, vendor directories, and stock movements."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              {(["items", "vendors", "movements"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                    tab === t ? "bg-sky-50 text-sky-700" : "text-slate-600"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {canWrite && tab === "items" && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setItemOpen(true)}
              >
                Add Supply Item
              </Button>
            )}
            {canWrite && tab === "vendors" && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setVendorOpen(true)}
              >
                Add Vendor
              </Button>
            )}
          </div>
        }
      />

      {error && (
        <ErrorAlert title="Error" message={error} onRetry={() => void load()} />
      )}

      {tab === "items" && (
        <DataTable
          data={items}
          columns={itemColumns}
          keyExtractor={(i) => i.id}
          loading={loading}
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
      )}
      {tab === "vendors" && (
        <DataTable
          data={vendors}
          columns={vendorColumns}
          keyExtractor={(v) => v.id}
          loading={loading}
        />
      )}
      {tab === "movements" && (
        <DataTable
          data={movements}
          columns={movementColumns}
          keyExtractor={(m) => m.id}
          loading={loading}
        />
      )}

      {/* Add Supply Item Modal */}
      <Modal
        open={itemOpen}
        onClose={() => setItemOpen(false)}
        title="Add Medical Supply Item"
        footer={
          <>
            <Button variant="outline" onClick={() => setItemOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="inv-item-form" loading={saving}>
              Save Item
            </Button>
          </>
        }
      >
        <form id="inv-item-form" onSubmit={handleCreateItem} className="space-y-4">
          <Input
            label="Item Name"
            required
            value={itemForm.name}
            onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Category"
              required
              value={itemForm.category}
              onChange={(e) =>
                setItemForm({ ...itemForm, category: e.target.value })
              }
            />
            <Select
              label="Vendor"
              value={itemForm.vendor_id}
              onChange={(e) =>
                setItemForm({ ...itemForm, vendor_id: e.target.value })
              }
            >
              <option value="">None</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </Select>
            <Input
              label="Initial Quantity"
              type="number"
              value={itemForm.stock_quantity}
              onChange={(e) =>
                setItemForm({
                  ...itemForm,
                  stock_quantity: Number(e.target.value),
                })
              }
            />
            <Input
              label="Reorder Level"
              type="number"
              value={itemForm.reorder_level}
              onChange={(e) =>
                setItemForm({
                  ...itemForm,
                  reorder_level: Number(e.target.value),
                })
              }
            />
            <Input
              label="Unit Cost ($)"
              type="number"
              step="0.01"
              value={itemForm.unit_cost}
              onChange={(e) =>
                setItemForm({ ...itemForm, unit_cost: e.target.value })
              }
            />
            <Input
              label="Storage Location"
              value={itemForm.location}
              onChange={(e) =>
                setItemForm({ ...itemForm, location: e.target.value })
              }
            />
          </div>
        </form>
      </Modal>

      {/* Add Vendor Modal */}
      <Modal
        open={vendorOpen}
        onClose={() => setVendorOpen(false)}
        title="Add Supply Vendor"
        footer={
          <>
            <Button variant="outline" onClick={() => setVendorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="vendor-form" loading={saving}>
              Save Vendor
            </Button>
          </>
        }
      >
        <form id="vendor-form" onSubmit={handleCreateVendor} className="space-y-4">
          <Input
            label="Vendor Name"
            required
            value={vendorForm.name}
            onChange={(e) =>
              setVendorForm({ ...vendorForm, name: e.target.value })
            }
          />
          <Input
            label="Contact Person"
            value={vendorForm.contact_person}
            onChange={(e) =>
              setVendorForm({ ...vendorForm, contact_person: e.target.value })
            }
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              value={vendorForm.email}
              onChange={(e) =>
                setVendorForm({ ...vendorForm, email: e.target.value })
              }
            />
            <Input
              label="Phone"
              value={vendorForm.phone}
              onChange={(e) =>
                setVendorForm({ ...vendorForm, phone: e.target.value })
              }
            />
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={Boolean(moveTarget)}
        onClose={() => setMoveTarget(null)}
        title={`Adjust Stock — ${moveTarget?.name ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setMoveTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="move-form" loading={saving}>
              Apply Movement
            </Button>
          </>
        }
      >
        <form id="move-form" onSubmit={handleMove} className="space-y-4">
          <Select
            label="Movement Type"
            value={moveForm.movement_type}
            onChange={(e) =>
              setMoveForm({ ...moveForm, movement_type: e.target.value })
            }
          >
            <option value="in">Stock Receipt (In)</option>
            <option value="out">Stock Issue (Out)</option>
            <option value="adjustment">Set Exact Count (Adjustment)</option>
          </Select>
          <Input
            label="Quantity"
            type="number"
            min={1}
            required
            value={moveForm.quantity}
            onChange={(e) =>
              setMoveForm({ ...moveForm, quantity: Number(e.target.value) })
            }
          />
          <Input
            label="PO / Reference #"
            value={moveForm.reference}
            onChange={(e) =>
              setMoveForm({ ...moveForm, reference: e.target.value })
            }
          />
        </form>
      </Modal>
    </div>
  );
};
