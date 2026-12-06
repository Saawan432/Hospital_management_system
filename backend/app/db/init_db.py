"""Database initialization and development seed helpers.

Idempotently seeds:
1. Default Hospital (`MedCore General Hospital`), Departments, and Master Services
2. Granular RBAC permissions and 9 system roles
3. Development Super Admin and sample staff accounts (non-production only)
4. Realistic sample Patients, Doctors, Appointments, Wards/Beds, Admissions,
   Clinical Encounters/Prescriptions, Invoices/Payments, Pharmacy Medicines,
   Lab Test Orders, Vendors/Inventory, and Audit Logs.
"""

from __future__ import annotations

import logging
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Dict, List, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.models.admission import Admission, Bed, Ward
from app.models.appointment import Appointment
from app.models.audit import AuditLog
from app.models.auth import Permission, Role, User
from app.models.billing import Invoice, InvoiceItem, Payment
from app.models.clinical import Encounter, Prescription
from app.models.doctor import Doctor
from app.models.hospital import Department, Hospital, HospitalService
from app.models.inventory import InventoryItem, StockMovement, Vendor
from app.models.laboratory import LabTestOrder
from app.models.patient import Patient
from app.models.pharmacy import Medicine

logger = logging.getLogger(__name__)

# (code, module, description)
DEFAULT_PERMISSIONS: List[Tuple[str, str, str]] = [
    ("users:read", "users", "View user accounts"),
    ("users:create", "users", "Create new user accounts"),
    ("users:update", "users", "Update user profiles and roles"),
    ("users:deactivate", "users", "Activate or deactivate user accounts"),
    ("roles:read", "roles", "View roles and permissions"),
    ("roles:manage", "roles", "Manage role permissions"),
    ("patients:read", "patients", "View patient demographics and history"),
    ("patients:write", "patients", "Register and update patients"),
    ("doctors:read", "doctors", "View doctor and staff profiles"),
    ("doctors:write", "doctors", "Manage doctor and staff schedules"),
    ("appointments:read", "appointments", "View appointments"),
    ("appointments:write", "appointments", "Book, reschedule, and cancel appointments"),
    ("clinical:read", "clinical", "View clinical notes and prescriptions"),
    ("clinical:write", "clinical", "Record consultations, diagnoses, and prescriptions"),
    ("admissions:read", "admissions", "View ward, bed, and admission records"),
    ("admissions:write", "admissions", "Admit, transfer, and discharge patients"),
    ("billing:read", "billing", "View invoices and payment history"),
    ("billing:write", "billing", "Create invoices, record payments, and issue refunds"),
    ("pharmacy:read", "pharmacy", "View medicines and stock levels"),
    ("pharmacy:write", "pharmacy", "Manage medicines and dispense prescriptions"),
    ("laboratory:read", "laboratory", "View lab tests and orders"),
    ("laboratory:write", "laboratory", "Create lab orders and enter/verify results"),
    ("inventory:read", "inventory", "View medical supplies and purchase orders"),
    ("inventory:write", "inventory", "Manage suppliers, procurement, and stock movements"),
    ("reports:read", "reports", "View operational and financial dashboards"),
    ("audit:read", "audit", "View system audit logs"),
    ("settings:read", "settings", "View hospital profile, departments, and service catalog"),
    ("settings:manage", "settings", "Manage hospital settings, departments, and services"),
]

# role_name -> (display_name, description, permission_codes)
DEFAULT_ROLES: Dict[str, Tuple[str, str, List[str]]] = {
    "super_admin": (
        "Super Admin",
        "Full system access across all hospitals and modules.",
        [p[0] for p in DEFAULT_PERMISSIONS],
    ),
    "hospital_admin": (
        "Hospital Administrator",
        "Manages hospital staff, operations, and reporting.",
        [
            "users:read",
            "users:create",
            "users:update",
            "users:deactivate",
            "roles:read",
            "patients:read",
            "doctors:read",
            "doctors:write",
            "appointments:read",
            "admissions:read",
            "billing:read",
            "reports:read",
            "audit:read",
            "settings:read",
            "settings:manage",
        ],
    ),
    "doctor": (
        "Doctor",
        "Manages clinical consultations, diagnoses, prescriptions, and lab orders.",
        [
            "patients:read",
            "doctors:read",
            "appointments:read",
            "appointments:write",
            "clinical:read",
            "clinical:write",
            "admissions:read",
            "admissions:write",
            "laboratory:read",
            "laboratory:write",
            "pharmacy:read",
            "reports:read",
        ],
    ),
    "nurse": (
        "Nurse",
        "Supports inpatient care, bed allocations, and clinical observations.",
        [
            "patients:read",
            "appointments:read",
            "clinical:read",
            "admissions:read",
            "admissions:write",
            "pharmacy:read",
            "laboratory:read",
        ],
    ),
    "receptionist": (
        "Receptionist",
        "Handles patient registration, appointments, and front-desk billing.",
        [
            "patients:read",
            "patients:write",
            "doctors:read",
            "appointments:read",
            "appointments:write",
            "admissions:read",
            "billing:read",
            "billing:write",
        ],
    ),
    "accountant": (
        "Accountant",
        "Manages hospital invoicing, payments, refunds, and financial reports.",
        [
            "patients:read",
            "billing:read",
            "billing:write",
            "reports:read",
        ],
    ),
    "pharmacist": (
        "Pharmacist",
        "Manages medicine inventory, batches, and prescription dispensing.",
        [
            "patients:read",
            "clinical:read",
            "pharmacy:read",
            "pharmacy:write",
            "reports:read",
        ],
    ),
    "lab_technician": (
        "Laboratory Technician",
        "Processes specimen orders and records/verifies laboratory results.",
        [
            "patients:read",
            "laboratory:read",
            "laboratory:write",
            "reports:read",
        ],
    ),
    "inventory_manager": (
        "Inventory Manager",
        "Manages medical supplies, suppliers, and purchase orders.",
        [
            "inventory:read",
            "inventory:write",
            "reports:read",
        ],
    ),
}


def init_db(db: Session) -> None:
    """Seed default hospital, RBAC, and realistic development data."""
    # 1. Default Hospital
    hospital = db.scalar(select(Hospital).where(Hospital.code == "MEDCORE-HQ"))
    if hospital is None:
        hospital = Hospital(
            name="MedCore General Hospital",
            code="MEDCORE-HQ",
            email="admin@medcore-hms.com",
            phone="+1-555-0100",
            address="100 Healthcare Ave, Medical District, Boston, MA 02115",
            is_active=True,
        )
        db.add(hospital)
        db.flush()

    # 2. Permissions
    existing_perms = {p.code: p for p in db.scalars(select(Permission)).all()}
    for code, module, description in DEFAULT_PERMISSIONS:
        if code not in existing_perms:
            perm = Permission(code=code, module=module, description=description)
            db.add(perm)
            existing_perms[code] = perm
    db.flush()

    # 3. Roles
    existing_roles = {r.name: r for r in db.scalars(select(Role)).all()}
    for role_name, (display_name, description, perm_codes) in DEFAULT_ROLES.items():
        role = existing_roles.get(role_name)
        if role is None:
            role = Role(
                name=role_name,
                display_name=display_name,
                description=description,
                is_system=True,
            )
            db.add(role)
            existing_roles[role_name] = role
        # Sync any newly added permissions for system roles
        current_codes = {p.code for p in role.permissions}
        for c in perm_codes:
            if c in existing_perms and c not in current_codes:
                role.permissions.append(existing_perms[c])
    db.flush()

    # 4. Development Super Admin & sample staff users
    if settings.ENVIRONMENT != "production":
        admin_email = "admin@medcore-hms.com"
        admin = db.scalar(select(User).where(User.email == admin_email))
        if admin is None:
            admin = User(
                hospital_id=hospital.id,
                role_id=existing_roles["super_admin"].id,
                email=admin_email,
                full_name="System Super Admin",
                phone="+1-555-0101",
                hashed_password=hash_password("Admin@12345"),
                is_active=True,
            )
            db.add(admin)
            logger.info("Seeded development Super Admin account: %s", admin_email)

        if settings.ENVIRONMENT == "development":
            _seed_development_data(db, hospital, existing_roles)

    db.commit()


def _seed_development_data(
    db: Session, hospital: Hospital, roles: Dict[str, Role]
) -> None:
    """Populate realistic clinical, operational, and financial sample data."""
    # Only seed domain data if no departments exist yet
    if db.scalar(select(Department).limit(1)) is not None:
        return

    today = date.today()
    now = datetime.now(timezone.utc)

    # Departments
    dept_specs = [
        ("CARD", "Cardiology", "Dr. Elena Vance", "Building A, Floor 3"),
        ("NEUR", "Neurology", "Dr. Marcus Chen", "Building A, Floor 4"),
        ("ORTH", "Orthopedics", "Dr. Priya Nair", "Building B, Floor 2"),
        ("PEDI", "Pediatrics", "Dr. Hannah Brooks", "Building C, Floor 1"),
        ("GMED", "General Medicine", "Dr. David Okafor", "Building A, Floor 1"),
        ("EMER", "Emergency Medicine", "Dr. Sarah Jenkins", "Ground Floor, Trauma Wing"),
    ]
    departments: Dict[str, Department] = {}
    for code, name, head, loc in dept_specs:
        dept = Department(
            hospital_id=hospital.id,
            code=code,
            name=name,
            head_name=head,
            location=loc,
            description=f"{name} clinical department",
            is_active=True,
        )
        db.add(dept)
        departments[code] = dept
    db.flush()

    # Master Services
    services = [
        ("SRV-CONS-GEN", "General Outpatient Consultation", "consultation", "GMED", "100.00"),
        ("SRV-CONS-SPEC", "Specialist Consultation", "consultation", "CARD", "180.00"),
        ("SRV-ECG", "12-Lead ECG", "procedure", "CARD", "75.00"),
        ("SRV-MRI", "Brain MRI Scan", "radiology", "NEUR", "450.00"),
        ("SRV-XRAY", "Digital X-Ray", "radiology", "ORTH", "120.00"),
        ("SRV-CBC", "Complete Blood Count (CBC)", "laboratory", "GMED", "45.00"),
    ]
    for code, name, cat, d_code, price in services:
        db.add(
            HospitalService(
                code=code,
                name=name,
                category=cat,
                department_id=departments[d_code].id,
                unit_price=Decimal(price),
                is_active=True,
            )
        )

    # Sample Staff Users
    staff_users = [
        ("doctor@medcore-hms.com", "Dr. Elena Vance", "doctor", "+1-555-0110"),
        ("nurse@medcore-hms.com", "Clara Barton, RN", "nurse", "+1-555-0111"),
        ("reception@medcore-hms.com", "Liam Carter", "receptionist", "+1-555-0112"),
        ("pharmacist@medcore-hms.com", "Maya Patel, PharmD", "pharmacist", "+1-555-0113"),
        ("lab@medcore-hms.com", "Noah Kim", "lab_technician", "+1-555-0114"),
    ]
    for email, full_name, role_name, phone in staff_users:
        if db.scalar(select(User).where(User.email == email)) is None:
            db.add(
                User(
                    hospital_id=hospital.id,
                    role_id=roles[role_name].id,
                    email=email,
                    full_name=full_name,
                    phone=phone,
                    hashed_password=hash_password("Staff@12345"),
                    is_active=True,
                )
            )
    db.flush()

    # Doctors
    doc_specs = [
        ("DOC-001", "Dr. Elena Vance", "elena.vance@medcore-hms.com", "+1-555-0201", "CARD", "Interventional Cardiology", "MD, FACC", "180.00"),
        ("DOC-002", "Dr. Marcus Chen", "marcus.chen@medcore-hms.com", "+1-555-0202", "NEUR", "Clinical Neurology", "MD, PhD", "190.00"),
        ("DOC-003", "Dr. Priya Nair", "priya.nair@medcore-hms.com", "+1-555-0203", "ORTH", "Orthopedic Surgery", "MS, Ortho", "160.00"),
        ("DOC-004", "Dr. Hannah Brooks", "hannah.brooks@medcore-hms.com", "+1-555-0204", "PEDI", "Pediatrics & Neonatology", "MD, FAAP", "130.00"),
        ("DOC-005", "Dr. David Okafor", "david.okafor@medcore-hms.com", "+1-555-0205", "GMED", "Internal Medicine", "MD, FACP", "110.00"),
    ]
    doctors: List[Doctor] = []
    for code, name, email, phone, d_code, spec, qual, fee in doc_specs:
        doc = Doctor(
            hospital_id=hospital.id,
            department_id=departments[d_code].id,
            employee_code=code,
            full_name=name,
            email=email,
            phone=phone,
            specialization=spec,
            qualification=qual,
            license_number=f"MED-{code}",
            consultation_fee=Decimal(fee),
            available_days="Mon,Tue,Wed,Thu,Fri",
            shift_start="09:00",
            shift_end="17:00",
            slot_duration_minutes=30,
            is_available=True,
            is_active=True,
        )
        db.add(doc)
        doctors.append(doc)
    db.flush()

    # Patients
    patient_specs = [
        ("PAT-0001", "James", "Anderson", date(1978, 4, 12), "male", "O+", "+1-555-1001", "james.a@example.com", "Penicillin", "Hypertension, Type 2 Diabetes", "BlueCross PPO", "BC-99281"),
        ("PAT-0002", "Sophia", "Martinez", date(1990, 9, 23), "female", "A+", "+1-555-1002", "sophia.m@example.com", "None known", "Seasonal asthma", "Aetna Gold", "AE-44109"),
        ("PAT-0003", "Robert", "Williams", date(1962, 11, 3), "male", "B+", "+1-555-1003", "robert.w@example.com", "Sulfa drugs", "Coronary artery disease", "Medicare", "MC-77412"),
        ("PAT-0004", "Emily", "Thompson", date(2016, 6, 18), "female", "AB+", "+1-555-1004", "emily.t@example.com", "Peanuts", "Pediatric checkups", "UnitedHealth", "UH-31822"),
        ("PAT-0005", "Daniel", "Kim", date(1985, 2, 28), "male", "O-", "+1-555-1005", "daniel.k@example.com", "Latex", "ACL reconstruction 2022", "Cigna Plus", "CG-55910"),
        ("PAT-0006", "Olivia", "Bennett", date(1994, 7, 14), "female", "A-", "+1-555-1006", "olivia.b@example.com", "None known", "Migraine history", "BlueCross PPO", "BC-10293"),
    ]
    patients: List[Patient] = []
    for mrn, fn, ln, dob, gender, bg, phone, email, allergies, hist, ins_p, ins_n in patient_specs:
        p = Patient(
            hospital_id=hospital.id,
            mrn=mrn,
            first_name=fn,
            last_name=ln,
            date_of_birth=dob,
            gender=gender,
            blood_group=bg,
            phone=phone,
            email=email,
            address="Boston, MA",
            city="Boston",
            allergies=allergies,
            medical_history=hist,
            emergency_contact_name=f"{ln} Family Contact",
            emergency_contact_phone="+1-555-9900",
            emergency_contact_relation="Spouse/Parent",
            insurance_provider=ins_p,
            insurance_number=ins_n,
            is_active=True,
        )
        db.add(p)
        patients.append(p)
    db.flush()

    # Appointments
    appt_specs = [
        ("APT-0001", patients[0], doctors[0], today, "09:30", "follow_up", "confirmed", "Routine cardiology blood pressure check"),
        ("APT-0002", patients[1], doctors[4], today, "10:30", "consultation", "scheduled", "Persistent cough and mild fever"),
        ("APT-0003", patients[2], doctors[0], today, "11:30", "consultation", "in_progress", "Chest tightness evaluation"),
        ("APT-0004", patients[3], doctors[3], today + timedelta(days=1), "14:00", "follow_up", "scheduled", "Annual pediatric wellness visit"),
        ("APT-0005", patients[4], doctors[2], today - timedelta(days=1), "15:00", "consultation", "completed", "Right knee stiffness"),
        ("APT-0006", patients[5], doctors[1], today + timedelta(days=2), "10:00", "consultation", "confirmed", "Recurring migraine headaches"),
    ]
    appointments: List[Appointment] = []
    for num, pat, doc, d, t, atype, st, reason in appt_specs:
        apt = Appointment(
            appointment_number=num,
            patient_id=pat.id,
            doctor_id=doc.id,
            department_id=doc.department_id,
            scheduled_date=d,
            scheduled_time=t,
            duration_minutes=30,
            appointment_type=atype,
            status=st,
            reason=reason,
        )
        db.add(apt)
        appointments.append(apt)
    db.flush()

    # Wards & Beds
    ward_specs = [
        ("WRD-GEN", "General Medical Ward", "general", "Floor 2", "180.00", 6),
        ("WRD-ICU", "Intensive Care Unit (ICU)", "icu", "Floor 3", "650.00", 4),
        ("WRD-PED", "Pediatric Ward", "pediatric", "Floor 1", "220.00", 4),
    ]
    all_beds: List[Bed] = []
    for w_code, w_name, w_type, floor, rate, bed_count in ward_specs:
        ward = Ward(
            hospital_id=hospital.id,
            code=w_code,
            name=w_name,
            ward_type=w_type,
            floor=floor,
            daily_rate=Decimal(rate),
            is_active=True,
        )
        db.add(ward)
        db.flush()
        for idx in range(1, bed_count + 1):
            bed = Bed(
                ward_id=ward.id,
                bed_number=f"{w_code.split('-')[1]}-{idx:02d}",
                room_number=f"R-{idx:02d}",
                status="available",
            )
            db.add(bed)
            all_beds.append(bed)
    db.flush()

    # Active Admissions (occupy 2 beds)
    all_beds[0].status = "occupied"
    all_beds[6].status = "occupied"
    db.add(
        Admission(
            admission_number="ADM-0001",
            patient_id=patients[2].id,
            doctor_id=doctors[0].id,
            bed_id=all_beds[6].id,
            admitted_at=now - timedelta(days=2),
            status="admitted",
            admission_reason="Acute coronary syndrome observation",
            diagnosis_on_admission="Unstable angina",
        )
    )
    db.add(
        Admission(
            admission_number="ADM-0002",
            patient_id=patients[4].id,
            doctor_id=doctors[2].id,
            bed_id=all_beds[0].id,
            admitted_at=now - timedelta(days=1),
            status="admitted",
            admission_reason="Post-operative orthopedic monitoring",
            diagnosis_on_admission="Meniscal tear repair",
        )
    )

    # Encounters & Prescriptions
    enc1 = Encounter(
        encounter_number="ENC-0001",
        patient_id=patients[0].id,
        doctor_id=doctors[0].id,
        appointment_id=appointments[0].id,
        chief_complaint="Elevated blood pressure readings at home",
        blood_pressure="142/88",
        heart_rate=76,
        temperature_c="36.8",
        spo2=98,
        weight_kg="82.5",
        diagnosis="Essential hypertension, controlled adjustment",
        clinical_notes="Patient adherent to diet. Mild morning headaches.",
        treatment_plan="Continue Lisinopril 10mg daily; recheck BP in 4 weeks.",
        follow_up_date=today + timedelta(days=28),
        status="completed",
    )
    db.add(enc1)
    db.flush()
    db.add(
        Prescription(
            encounter_id=enc1.id,
            patient_id=patients[0].id,
            doctor_id=doctors[0].id,
            medication_name="Lisinopril 10mg",
            dosage="10 mg",
            frequency="Once daily",
            duration_days=30,
            instructions="Take in the morning with water.",
            status="pending",
        )
    )

    # Invoices & Payments
    inv1 = Invoice(
        invoice_number="INV-0001",
        patient_id=patients[0].id,
        appointment_id=appointments[0].id,
        issue_date=today - timedelta(days=3),
        due_date=today + timedelta(days=11),
        subtotal=Decimal("255.00"),
        tax_amount=Decimal("0.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("255.00"),
        paid_amount=Decimal("255.00"),
        status="paid",
        notes="Cardiology follow-up + ECG",
    )
    db.add(inv1)
    db.flush()
    db.add(
        InvoiceItem(
            invoice_id=inv1.id,
            description="Specialist Consultation - Cardiology",
            category="consultation",
            quantity=1,
            unit_price=Decimal("180.00"),
            total_price=Decimal("180.00"),
        )
    )
    db.add(
        InvoiceItem(
            invoice_id=inv1.id,
            description="12-Lead ECG",
            category="procedure",
            quantity=1,
            unit_price=Decimal("75.00"),
            total_price=Decimal("75.00"),
        )
    )
    db.add(
        Payment(
            invoice_id=inv1.id,
            receipt_number="RCP-0001",
            amount=Decimal("255.00"),
            payment_method="card",
            reference_number="TXN-884120",
            paid_at=now - timedelta(days=2),
        )
    )

    inv2 = Invoice(
        invoice_number="INV-0002",
        patient_id=patients[2].id,
        issue_date=today - timedelta(days=1),
        due_date=today + timedelta(days=14),
        subtotal=Decimal("1300.00"),
        tax_amount=Decimal("0.00"),
        discount_amount=Decimal("100.00"),
        total_amount=Decimal("1200.00"),
        paid_amount=Decimal("500.00"),
        status="partial",
        notes="ICU Admission deposit & diagnostics",
    )
    db.add(inv2)
    db.flush()
    db.add(
        InvoiceItem(
            invoice_id=inv2.id,
            description="ICU Bed Charges (2 Days)",
            category="bed",
            quantity=2,
            unit_price=Decimal("650.00"),
            total_price=Decimal("1300.00"),
        )
    )
    db.add(
        Payment(
            invoice_id=inv2.id,
            receipt_number="RCP-0002",
            amount=Decimal("500.00"),
            payment_method="insurance",
            reference_number="CLM-4410",
            paid_at=now - timedelta(hours=12),
        )
    )

    # Pharmacy Medicines
    med_specs = [
        ("MED-0001", "Lisinopril 10mg", "Lisinopril", "Cardiovascular", "CardioPharm", "B-2026-01", today + timedelta(days=365), "tablet", 420, 100, "1.25"),
        ("MED-0002", "Amoxicillin 500mg", "Amoxicillin", "Antibiotic", "MedLife Labs", "B-2026-04", today + timedelta(days=240), "capsule", 180, 100, "2.10"),
        ("MED-0003", "Metformin 500mg", "Metformin HCl", "Endocrinology", "GlucoCare", "B-2026-09", today + timedelta(days=300), "tablet", 35, 80, "0.95"),
        ("MED-0004", "Paracetamol 500mg", "Acetaminophen", "Analgesic", "GenMed", "B-2026-11", today + timedelta(days=25), "tablet", 540, 150, "0.40"),
        ("MED-0005", "Atorvastatin 20mg", "Atorvastatin", "Cardiovascular", "CardioPharm", "B-2026-14", today + timedelta(days=400), "tablet", 260, 75, "1.80"),
    ]
    for sku, name, gen, cat, mfg, batch, exp, unit, qty, reorder, price in med_specs:
        db.add(
            Medicine(
                sku=sku,
                name=name,
                generic_name=gen,
                category=cat,
                manufacturer=mfg,
                batch_number=batch,
                expiry_date=exp,
                unit=unit,
                stock_quantity=qty,
                reorder_level=reorder,
                unit_price=Decimal(price),
                is_active=True,
            )
        )

    # Lab Test Orders
    db.add(
        LabTestOrder(
            order_number="LAB-0001",
            patient_id=patients[0].id,
            doctor_id=doctors[0].id,
            test_name="Lipid Panel",
            test_category="Biochemistry",
            sample_type="Blood",
            sample_id="SMP-9012",
            priority="routine",
            status="completed",
            ordered_at=now - timedelta(days=2),
            collected_at=now - timedelta(days=2, hours=-1),
            completed_at=now - timedelta(days=1),
            result_value="LDL 118 mg/dL, HDL 52 mg/dL",
            reference_range="LDL < 130 mg/dL, HDL > 40 mg/dL",
            result_summary="Within acceptable borderline range.",
            is_abnormal=False,
        )
    )
    db.add(
        LabTestOrder(
            order_number="LAB-0002",
            patient_id=patients[2].id,
            doctor_id=doctors[0].id,
            test_name="Troponin I High-Sensitivity",
            test_category="Cardiac Markers",
            sample_type="Blood",
            sample_id="SMP-9044",
            priority="stat",
            status="processing",
            ordered_at=now - timedelta(hours=3),
            collected_at=now - timedelta(hours=2),
        )
    )
    db.add(
        LabTestOrder(
            order_number="LAB-0003",
            patient_id=patients[1].id,
            doctor_id=doctors[4].id,
            test_name="Complete Blood Count (CBC)",
            test_category="Hematology",
            sample_type="Blood",
            priority="routine",
            status="ordered",
            ordered_at=now - timedelta(hours=1),
        )
    )

    # Vendors & Inventory
    v1 = Vendor(
        code="VND-001",
        name="MedSupply Global Inc.",
        contact_person="Rachel Green",
        email="orders@medsupply.example.com",
        phone="+1-800-555-4321",
        address="500 Industrial Pkwy, Newark, NJ",
        is_active=True,
    )
    v2 = Vendor(
        code="VND-002",
        name="Apex Surgical Systems",
        contact_person="Tom Harris",
        email="sales@apexsurgical.example.com",
        phone="+1-800-555-7890",
        address="220 Tech Blvd, Cambridge, MA",
        is_active=True,
    )
    db.add_all([v1, v2])
    db.flush()

    inv_items = [
        ("SUP-0001", "Nitrile Examination Gloves (Box of 100)", "PPE", v1.id, "box", 140, 50, "12.50", "Central Store A1"),
        ("SUP-0002", "Surgical Masks ASTM Level 3", "PPE", v1.id, "box", 18, 40, "14.00", "Central Store A2"),
        ("SUP-0003", "IV Cannula 20G Sterile", "Consumables", v2.id, "pack", 85, 30, "28.00", "ICU Supply Room"),
        ("SUP-0004", "Sterile Gauze Swabs 4x4", "Surgical", v2.id, "pack", 210, 60, "9.50", "Central Store B1"),
    ]
    for sku, name, cat, vid, unit, qty, reorder, cost, loc in inv_items:
        item = InventoryItem(
            sku=sku,
            name=name,
            category=cat,
            vendor_id=vid,
            unit=unit,
            stock_quantity=qty,
            reorder_level=reorder,
            unit_cost=Decimal(cost),
            location=loc,
            is_active=True,
        )
        db.add(item)
        db.flush()
        db.add(
            StockMovement(
                item_id=item.id,
                movement_type="in",
                quantity=qty,
                reference="PO-INIT-001",
                notes="Initial stock receipt",
            )
        )

    # Audit Logs
    db.add_all(
        [
            AuditLog(
                user_email="admin@medcore-hms.com",
                action="SYSTEM_SEED",
                resource_type="database",
                details="Initialized development HMS dataset",
                created_at=now - timedelta(hours=4),
            ),
            AuditLog(
                user_email="doctor@medcore-hms.com",
                action="CREATE_ENCOUNTER",
                resource_type="encounter",
                resource_id="ENC-0001",
                details="Recorded clinical encounter for PAT-0001",
                created_at=now - timedelta(hours=2),
            ),
        ]
    )


if __name__ == "__main__":
    from app.db.session import SessionLocal

    with SessionLocal() as session:
        init_db(session)
        print("Database seed completed successfully.")
