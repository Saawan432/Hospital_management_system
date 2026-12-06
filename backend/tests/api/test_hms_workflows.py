"""End-to-end API tests covering all Hospital Management System modules."""

from __future__ import annotations

from datetime import date, timedelta

from fastapi.testclient import TestClient


def _auth_headers(client: TestClient) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@medcore-hms.com", "password": "Admin@12345"},
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_patient_doctor_appointment_and_clinical_workflow(client: TestClient) -> None:
    headers = _auth_headers(client)

    # 1. Create Department & Doctor
    dept_res = client.post(
        "/api/v1/settings/departments",
        json={"code": "CARD", "name": "Cardiology", "head_name": "Dr. Vance"},
        headers=headers,
    )
    assert dept_res.status_code == 201
    dept_id = dept_res.json()["id"]

    doc_res = client.post(
        "/api/v1/doctors",
        json={
            "department_id": dept_id,
            "full_name": "Dr. Elena Vance",
            "email": "elena@medcore-hms.com",
            "phone": "+1-555-0101",
            "specialization": "Cardiology",
            "consultation_fee": "180.00",
        },
        headers=headers,
    )
    assert doc_res.status_code == 201
    doctor_id = doc_res.json()["id"]

    # 2. Register Patient
    pat_res = client.post(
        "/api/v1/patients",
        json={
            "first_name": "James",
            "last_name": "Anderson",
            "gender": "male",
            "phone": "+1-555-1001",
            "blood_group": "O+",
            "allergies": "Penicillin",
        },
        headers=headers,
    )
    assert pat_res.status_code == 201
    patient_id = pat_res.json()["id"]
    assert pat_res.json()["mrn"].startswith("PAT-")

    # 3. Book Appointment & Verify Double-Booking Conflict
    today_str = date.today().isoformat()
    apt_res = client.post(
        "/api/v1/appointments",
        json={
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "scheduled_date": today_str,
            "scheduled_time": "10:00",
            "appointment_type": "consultation",
            "reason": "Chest pain check",
        },
        headers=headers,
    )
    assert apt_res.status_code == 201

    conflict_res = client.post(
        "/api/v1/appointments",
        json={
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "scheduled_date": today_str,
            "scheduled_time": "10:00",
            "appointment_type": "consultation",
        },
        headers=headers,
    )
    assert conflict_res.status_code == 409

    # 4. Record Clinical Encounter + Prescription
    enc_res = client.post(
        "/api/v1/clinical/encounters",
        json={
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "chief_complaint": "Elevated BP",
            "blood_pressure": "140/90",
            "heart_rate": 78,
            "diagnosis": "Hypertension",
            "prescriptions": [
                {
                    "medication_name": "Lisinopril 10mg",
                    "dosage": "10 mg",
                    "frequency": "Once daily",
                    "duration_days": 30,
                }
            ],
        },
        headers=headers,
    )
    assert enc_res.status_code == 201
    assert len(enc_res.json()["prescriptions"]) == 1


def test_admissions_billing_pharmacy_lab_inventory_and_dashboard(client: TestClient) -> None:
    headers = _auth_headers(client)

    pat = client.post(
        "/api/v1/patients",
        json={"first_name": "Sophia", "last_name": "Martinez", "gender": "female", "phone": "555-2222"},
        headers=headers,
    ).json()
    doc = client.post(
        "/api/v1/doctors",
        json={
            "full_name": "Dr. Marcus Chen",
            "email": "marcus@medcore-hms.com",
            "phone": "555-3333",
            "specialization": "Internal Medicine",
        },
        headers=headers,
    ).json()

    # Ward, Bed, Admit, Discharge
    ward = client.post(
        "/api/v1/wards",
        json={"name": "General Ward", "code": "WRD-GEN", "ward_type": "general", "daily_rate": "200.00"},
        headers=headers,
    ).json()
    bed = client.post(
        "/api/v1/beds",
        json={"ward_id": ward["id"], "bed_number": "G-01", "room_number": "R-101"},
        headers=headers,
    ).json()

    adm_res = client.post(
        "/api/v1/admissions",
        json={
            "patient_id": pat["id"],
            "doctor_id": doc["id"],
            "bed_id": bed["id"],
            "admission_reason": "Observation",
        },
        headers=headers,
    )
    assert adm_res.status_code == 201
    adm_id = adm_res.json()["id"]

    dis_res = client.post(
        f"/api/v1/admissions/{adm_id}/discharge",
        json={"discharge_summary": "Stable and cleared for home."},
        headers=headers,
    )
    assert dis_res.status_code == 200
    assert dis_res.json()["status"] == "discharged"

    # Billing Invoice + Payment
    inv = client.post(
        "/api/v1/billing/invoices",
        json={
            "patient_id": pat["id"],
            "items": [
                {"description": "Consultation", "category": "consultation", "quantity": 1, "unit_price": "150.00"}
            ],
        },
        headers=headers,
    ).json()
    pay_res = client.post(
        f"/api/v1/billing/invoices/{inv['id']}/payments",
        json={"amount": "150.00", "payment_method": "card"},
        headers=headers,
    )
    assert pay_res.status_code == 201
    assert pay_res.json()["receipt_number"].startswith("RCP-")

    # Pharmacy Medicine + Dispense
    med = client.post(
        "/api/v1/pharmacy/medicines",
        json={
            "name": "Amoxicillin 500mg",
            "category": "Antibiotic",
            "batch_number": "B-01",
            "expiry_date": (date.today() + timedelta(days=180)).isoformat(),
            "stock_quantity": 50,
            "reorder_level": 10,
            "unit_price": "2.00",
        },
        headers=headers,
    ).json()
    disp = client.post(
        f"/api/v1/pharmacy/medicines/{med['id']}/dispense",
        json={"patient_id": pat["id"], "quantity": 10},
        headers=headers,
    )
    assert disp.status_code == 201

    # Lab Order + Result Verification
    lab = client.post(
        "/api/v1/laboratory/orders",
        json={"patient_id": pat["id"], "doctor_id": doc["id"], "test_name": "CBC", "priority": "stat"},
        headers=headers,
    ).json()
    lab_upd = client.patch(
        f"/api/v1/laboratory/orders/{lab['id']}",
        json={"status": "completed", "result_value": "Normal", "is_abnormal": False},
        headers=headers,
    )
    assert lab_upd.status_code == 200
    assert lab_upd.json()["status"] == "completed"

    # Inventory Item + Movement
    item = client.post(
        "/api/v1/inventory/items",
        json={"name": "Nitrile Gloves", "category": "PPE", "stock_quantity": 30, "reorder_level": 10, "unit_cost": "12.00"},
        headers=headers,
    ).json()
    mv = client.post(
        f"/api/v1/inventory/items/{item['id']}/movements",
        json={"movement_type": "out", "quantity": 5, "reference": "WARD-REQ-1"},
        headers=headers,
    )
    assert mv.status_code == 201

    # Dashboard Summary & Audit Logs
    dash = client.get("/api/v1/dashboard/summary", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["total_patients"] == 1
    assert float(dash.json()["total_revenue"]) == 150.0

    logs = client.get("/api/v1/audit-logs", headers=headers)
    assert logs.status_code == 200
    assert logs.json()["total"] >= 1
