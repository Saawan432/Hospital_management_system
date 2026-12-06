import { apiClient } from "@/api/client";
import type { PaginatedResponse } from "@/types/api";
import type {
  Admission,
  Appointment,
  AuditLog,
  Bed,
  DashboardSummary,
  Department,
  DispenseRecord,
  Doctor,
  Encounter,
  HospitalProfile,
  HospitalService,
  InventoryItem,
  Invoice,
  LabOrder,
  Medicine,
  Patient,
  Payment,
  Prescription,
  StockMovement,
  Vendor,
  Ward,
} from "@/types/hms";

export const dashboardApi = {
  summary: async () =>
    (await apiClient.get<DashboardSummary>("/dashboard/summary")).data,
  auditLogs: async (params?: { page?: number; page_size?: number; resource_type?: string }) =>
    (await apiClient.get<PaginatedResponse<AuditLog>>("/audit-logs", { params })).data,
};

export const patientsApi = {
  list: async (params?: { search?: string; gender?: string; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<Patient>>("/patients", { params })).data,
  get: async (id: string) =>
    (await apiClient.get<Patient>(`/patients/${id}`)).data,
  create: async (payload: Partial<Patient>) =>
    (await apiClient.post<Patient>("/patients", payload)).data,
  update: async (id: string, payload: Partial<Patient>) =>
    (await apiClient.patch<Patient>(`/patients/${id}`, payload)).data,
  remove: async (id: string) => {
    await apiClient.delete(`/patients/${id}`);
  },
};

export const doctorsApi = {
  list: async (params?: { search?: string; department_id?: string; is_available?: boolean; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<Doctor>>("/doctors", { params })).data,
  create: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Doctor>("/doctors", payload)).data,
  update: async (id: string, payload: Record<string, unknown>) =>
    (await apiClient.patch<Doctor>(`/doctors/${id}`, payload)).data,
};

export const appointmentsApi = {
  list: async (params?: { doctor_id?: string; patient_id?: string; status?: string; scheduled_date?: string; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<Appointment>>("/appointments", { params })).data,
  create: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Appointment>("/appointments", payload)).data,
  update: async (id: string, payload: Record<string, unknown>) =>
    (await apiClient.patch<Appointment>(`/appointments/${id}`, payload)).data,
};

export const clinicalApi = {
  listEncounters: async (params?: { patient_id?: string; doctor_id?: string; status?: string; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<Encounter>>("/clinical/encounters", { params })).data,
  createEncounter: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Encounter>("/clinical/encounters", payload)).data,
  updateEncounter: async (id: string, payload: Record<string, unknown>) =>
    (await apiClient.patch<Encounter>(`/clinical/encounters/${id}`, payload)).data,
  listPrescriptions: async (params?: { patient_id?: string; status?: string; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<Prescription>>("/clinical/prescriptions", { params })).data,
};

export const admissionsApi = {
  listWards: async () => (await apiClient.get<Ward[]>("/wards")).data,
  createWard: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Ward>("/wards", payload)).data,
  listBeds: async (params?: { ward_id?: string; status?: string }) =>
    (await apiClient.get<Bed[]>("/beds", { params })).data,
  createBed: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Bed>("/beds", payload)).data,
  updateBed: async (id: string, payload: Record<string, unknown>) =>
    (await apiClient.patch<Bed>(`/beds/${id}`, payload)).data,
  listAdmissions: async (params?: { status?: string; patient_id?: string; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<Admission>>("/admissions", { params })).data,
  admit: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Admission>("/admissions", payload)).data,
  transfer: async (id: string, payload: { new_bed_id: string; notes?: string }) =>
    (await apiClient.post<Admission>(`/admissions/${id}/transfer`, payload)).data,
  discharge: async (id: string, payload: { discharge_summary: string }) =>
    (await apiClient.post<Admission>(`/admissions/${id}/discharge`, payload)).data,
};

export const billingApi = {
  listInvoices: async (params?: { patient_id?: string; status?: string; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<Invoice>>("/billing/invoices", { params })).data,
  createInvoice: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Invoice>("/billing/invoices", payload)).data,
  recordPayment: async (invoiceId: string, payload: Record<string, unknown>) =>
    (await apiClient.post<Payment>(`/billing/invoices/${invoiceId}/payments`, payload)).data,
  createRazorpayOrder: async (invoiceId: string, amount: number, currency = "INR") =>
    (
      await apiClient.post<{
        order_id: string;
        amount: number;
        currency: string;
        key_id: string;
        invoice_number: string;
      }>(`/billing/invoices/${invoiceId}/razorpay/order`, { amount, currency })
    ).data,
  verifyRazorpayPayment: async (
    invoiceId: string,
    payload: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
      amount: number;
    }
  ) =>
    (
      await apiClient.post<Payment>(
        `/billing/invoices/${invoiceId}/razorpay/verify`,
        payload
      )
    ).data,
};

export const pharmacyApi = {
  listMedicines: async (params?: { search?: string; category?: string; low_stock_only?: boolean; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<Medicine>>("/pharmacy/medicines", { params })).data,
  createMedicine: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Medicine>("/pharmacy/medicines", payload)).data,
  updateMedicine: async (id: string, payload: Record<string, unknown>) =>
    (await apiClient.patch<Medicine>(`/pharmacy/medicines/${id}`, payload)).data,
  dispense: async (medicineId: string, payload: { patient_id: string; prescription_id?: string; quantity: number; notes?: string }) =>
    (await apiClient.post<DispenseRecord>(`/pharmacy/medicines/${medicineId}/dispense`, payload)).data,
  listDispenses: async (params?: { page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<DispenseRecord>>("/pharmacy/dispense-records", { params })).data,
};

export const laboratoryApi = {
  listOrders: async (params?: { search?: string; status?: string; priority?: string; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<LabOrder>>("/laboratory/orders", { params })).data,
  createOrder: async (payload: Record<string, unknown>) =>
    (await apiClient.post<LabOrder>("/laboratory/orders", payload)).data,
  updateOrder: async (id: string, payload: Record<string, unknown>) =>
    (await apiClient.patch<LabOrder>(`/laboratory/orders/${id}`, payload)).data,
};

export const inventoryApi = {
  listVendors: async () => (await apiClient.get<Vendor[]>("/inventory/vendors")).data,
  createVendor: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Vendor>("/inventory/vendors", payload)).data,
  listItems: async (params?: { search?: string; category?: string; low_stock_only?: boolean; page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<InventoryItem>>("/inventory/items", { params })).data,
  createItem: async (payload: Record<string, unknown>) =>
    (await apiClient.post<InventoryItem>("/inventory/items", payload)).data,
  recordMovement: async (itemId: string, payload: Record<string, unknown>) =>
    (await apiClient.post<StockMovement>(`/inventory/items/${itemId}/movements`, payload)).data,
  listMovements: async (params?: { page?: number; page_size?: number }) =>
    (await apiClient.get<PaginatedResponse<StockMovement>>("/inventory/movements", { params })).data,
};

export const settingsApi = {
  getHospital: async () => (await apiClient.get<HospitalProfile>("/settings/hospital")).data,
  updateHospital: async (payload: Partial<HospitalProfile>) =>
    (await apiClient.patch<HospitalProfile>("/settings/hospital", payload)).data,
  listDepartments: async () => (await apiClient.get<Department[]>("/settings/departments")).data,
  createDepartment: async (payload: Record<string, unknown>) =>
    (await apiClient.post<Department>("/settings/departments", payload)).data,
  listServices: async () => (await apiClient.get<HospitalService[]>("/settings/services")).data,
  createService: async (payload: Record<string, unknown>) =>
    (await apiClient.post<HospitalService>("/settings/services", payload)).data,
};
