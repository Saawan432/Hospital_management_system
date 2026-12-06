# PostgreSQL Database Schema & Relationship Overview

## Core Design Principles
- **UUID Primary Keys**: Every entity uses a `UUID` primary key (`UUIDMixin`) to prevent ID enumeration and simplify future distributed/multi-hospital scaling.
- **Consistent UTC Timestamps**: `created_at` and `updated_at` use `TIMESTAMP WITH TIME ZONE` stored in UTC (`TimestampMixin`).
- **Multi-Hospital Readiness**: The `hospitals` table is created in Phase 1 so subsequent domain tables can reference `hospital_id` cleanly.
- **Soft Deletion (`SoftDeleteMixin`)**: Used on clinical, patient, and financial records where audit history must be preserved.
- **Financial Precision**: Billing and payment amounts will use `NUMERIC(12, 2)` (never floating-point).

## Phase 1 Tables
- **`hospitals`**: Stores hospital facility metadata (`id`, `name`, `code`, `email`, `phone`, `address`, `is_active`, `created_at`, `updated_at`).

## Planned Entity-Relationship Overview (Phases 2–6)

```mermaid
erDiagram
    HOSPITALS ||--o{ USERS : employs
    ROLES ||--o{ USERS : assigned_to
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : granted_via
    HOSPITALS ||--o{ PATIENTS : registers
    PATIENTS ||--o{ EMERGENCY_CONTACTS : has
    HOSPITALS ||--o{ DEPARTMENTS : contains
    DEPARTMENTS ||--o{ DOCTORS : assigns
    PATIENTS ||--o{ APPOINTMENTS : books
    DOCTORS ||--o{ APPOINTMENTS : attends
    APPOINTMENTS ||--o| ENCOUNTERS : produces
    ENCOUNTERS ||--o{ PRESCRIPTIONS : issues
    WARDS ||--o{ ROOMS : contains
    ROOMS ||--o{ BEDS : has
    PATIENTS ||--o{ ADMISSIONS : admitted_via
    BEDS ||--o{ ADMISSIONS : allocated_to
    PATIENTS ||--o{ INVOICES : billed_to
    INVOICES ||--o{ PAYMENTS : settled_by
```
