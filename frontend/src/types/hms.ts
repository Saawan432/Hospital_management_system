export interface Patient {
  id: string;
  mrn: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: "male" | "female" | "other";
  blood_group: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  city: string | null;
  allergies: string | null;
  medical_history: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relation: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Doctor {
  id: string;
  employee_code: string;
  department_id: string | null;
  department_name: string | null;
  full_name: string;
  email: string;
  phone: string;
  specialization: string;
  qualification: string | null;
  license_number: string | null;
  consultation_fee: string;
  available_days: string;
  shift_start: string;
  shift_end: string;
  slot_duration_minutes: number;
  bio: string | null;
  is_available: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Appointment {
  id: string;
  appointment_number: string;
  patient_id: string;
  patient_name: string;
  patient_mrn: string;
  doctor_id: string;
  doctor_name: string;
  department_id: string | null;
  department_name: string | null;
  scheduled_date: string;
  scheduled_time: string;
  duration_minutes: number;
  appointment_type: "consultation" | "follow_up" | "emergency" | "procedure";
  status: "scheduled" | "confirmed" | "in_progress" | "completed" | "cancelled" | "no_show";
  reason: string | null;
  notes: string | null;
  created_at: string;
}

export interface Prescription {
  id: string;
  encounter_id: string;
  patient_id: string;
  patient_name: string | null;
  doctor_id: string;
  doctor_name: string | null;
  medication_name: string;
  dosage: string;
  frequency: string;
  duration_days: number;
  instructions: string | null;
  status: "pending" | "dispensed" | "cancelled";
  created_at: string;
}

export interface Encounter {
  id: string;
  encounter_number: string;
  patient_id: string;
  patient_name: string;
  patient_mrn: string;
  doctor_id: string;
  doctor_name: string;
  appointment_id: string | null;
  chief_complaint: string;
  blood_pressure: string | null;
  heart_rate: number | null;
  temperature_c: string | null;
  spo2: number | null;
  weight_kg: string | null;
  diagnosis: string | null;
  clinical_notes: string | null;
  treatment_plan: string | null;
  follow_up_date: string | null;
  status: "open" | "completed";
  prescriptions: Prescription[];
  created_at: string;
}

export interface Bed {
  id: string;
  ward_id: string;
  ward_name: string | null;
  bed_number: string;
  room_number: string | null;
  status: "available" | "occupied" | "maintenance" | "reserved";
  notes: string | null;
}

export interface Ward {
  id: string;
  name: string;
  code: string;
  ward_type: string;
  floor: string | null;
  daily_rate: string;
  description: string | null;
  is_active: boolean;
  beds: Bed[];
}

export interface Admission {
  id: string;
  admission_number: string;
  patient_id: string;
  patient_name: string;
  patient_mrn: string;
  doctor_id: string;
  doctor_name: string;
  bed_id: string;
  bed_number: string;
  ward_name: string;
  admitted_at: string;
  discharged_at: string | null;
  status: "admitted" | "transferred" | "discharged";
  admission_reason: string;
  diagnosis_on_admission: string | null;
  discharge_summary: string | null;
}

export interface InvoiceItem {
  id: string;
  description: string;
  category: string;
  quantity: number;
  unit_price: string;
  total_price: string;
}

export interface Payment {
  id: string;
  invoice_id: string;
  receipt_number: string;
  amount: string;
  payment_method: string;
  reference_number: string | null;
  paid_at: string;
  notes: string | null;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  patient_id: string;
  patient_name: string;
  patient_mrn: string;
  issue_date: string;
  due_date: string;
  subtotal: string;
  tax_amount: string;
  discount_amount: string;
  total_amount: string;
  paid_amount: string;
  balance_due: string;
  status: "draft" | "issued" | "partial" | "paid" | "overdue" | "cancelled";
  notes: string | null;
  items: InvoiceItem[];
  payments: Payment[];
  created_at: string;
}

export interface Medicine {
  id: string;
  sku: string;
  name: string;
  generic_name: string | null;
  category: string;
  manufacturer: string | null;
  batch_number: string;
  expiry_date: string;
  unit: string;
  stock_quantity: number;
  reorder_level: number;
  unit_price: string;
  is_active: boolean;
  is_low_stock: boolean;
  created_at: string;
}

export interface DispenseRecord {
  id: string;
  medicine_id: string;
  medicine_name: string;
  patient_id: string;
  patient_name: string;
  prescription_id: string | null;
  quantity: number;
  unit_price: string;
  total_price: string;
  dispensed_at: string;
  notes: string | null;
}

export interface LabOrder {
  id: string;
  order_number: string;
  patient_id: string;
  patient_name: string;
  patient_mrn: string;
  doctor_id: string | null;
  doctor_name: string | null;
  test_name: string;
  test_category: string;
  sample_type: string;
  sample_id: string | null;
  priority: "routine" | "urgent" | "stat";
  status: "ordered" | "sample_collected" | "processing" | "completed" | "cancelled";
  ordered_at: string;
  collected_at: string | null;
  completed_at: string | null;
  result_value: string | null;
  reference_range: string | null;
  result_summary: string | null;
  is_abnormal: boolean;
  notes: string | null;
}

export interface Vendor {
  id: string;
  code: string;
  name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  vendor_id: string | null;
  vendor_name: string | null;
  unit: string;
  stock_quantity: number;
  reorder_level: number;
  unit_cost: string;
  location: string | null;
  is_active: boolean;
  is_low_stock: boolean;
  created_at: string;
}

export interface StockMovement {
  id: string;
  item_id: string;
  item_name: string;
  movement_type: "in" | "out" | "adjustment";
  quantity: number;
  reference: string | null;
  notes: string | null;
  created_at: string;
}

export interface ChartPoint {
  label: string;
  value: number;
}

export interface DashboardActivityItem {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  timestamp: string;
  status: string;
}

export interface DashboardSummary {
  total_patients: number;
  total_doctors: number;
  appointments_today: number;
  active_admissions: number;
  total_beds: number;
  occupied_beds: number;
  bed_occupancy_rate: number;
  total_revenue: string;
  outstanding_balance: string;
  pending_lab_orders: number;
  low_stock_alerts: number;
  appointments_by_status: Record<string, number>;
  revenue_by_category: ChartPoint[];
  ward_occupancy: ChartPoint[];
  recent_activities: DashboardActivityItem[];
}

export interface AuditLog {
  id: string;
  user_email: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  details: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface HospitalProfile {
  id: string;
  name: string;
  code: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  head_name: string | null;
  location: string | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface HospitalService {
  id: string;
  code: string;
  name: string;
  category: string;
  department_id: string | null;
  unit_price: string;
  description: string | null;
  is_active: boolean;
}
