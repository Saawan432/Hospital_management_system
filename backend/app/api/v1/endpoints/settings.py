"""Hospital Settings, Departments, and Service Catalog API endpoints."""

from __future__ import annotations

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictException, NotFoundException
from app.db.session import get_db
from app.dependencies.auth import get_current_user, require_permissions
from app.models.auth import User
from app.models.hospital import Department, Hospital, HospitalService
from app.schemas.settings import (
    DepartmentCreate,
    DepartmentResponse,
    DepartmentUpdate,
    HospitalProfileResponse,
    HospitalProfileUpdate,
    HospitalServiceCreate,
    HospitalServiceResponse,
)
from app.services.audit_service import record_audit

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("/hospital", response_model=HospitalProfileResponse)
def get_hospital_profile(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HospitalProfileResponse:
    hospital = db.scalar(select(Hospital).limit(1))
    if hospital is None:
        raise NotFoundException("Hospital", "default")
    return HospitalProfileResponse.model_validate(hospital)


@router.patch("/hospital", response_model=HospitalProfileResponse)
def update_hospital_profile(
    payload: HospitalProfileUpdate,
    current_user: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> HospitalProfileResponse:
    hospital = db.scalar(select(Hospital).limit(1))
    if hospital is None:
        raise NotFoundException("Hospital", "default")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(hospital, k, v)
    record_audit(
        db,
        user=current_user,
        action="UPDATE_HOSPITAL_PROFILE",
        resource_type="hospital",
        resource_id=hospital.code,
        details=f"Updated hospital profile ({hospital.name})",
    )
    db.commit()
    db.refresh(hospital)
    return HospitalProfileResponse.model_validate(hospital)


@router.get("/departments", response_model=List[DepartmentResponse])
def list_departments(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[DepartmentResponse]:
    depts = db.scalars(select(Department).order_by(Department.name.asc())).all()
    return [DepartmentResponse.model_validate(d) for d in depts]


@router.post("/departments", response_model=DepartmentResponse, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreate,
    current_user: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> DepartmentResponse:
    if db.scalar(select(Department).where(Department.code == payload.code)) is not None:
        raise ConflictException(f"Department code '{payload.code}' already exists.")
    dept = Department(hospital_id=current_user.hospital_id, **payload.model_dump())
    db.add(dept)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_DEPARTMENT",
        resource_type="department",
        resource_id=dept.code,
        details=f"Created department {dept.name}",
    )
    db.commit()
    db.refresh(dept)
    return DepartmentResponse.model_validate(dept)


@router.patch("/departments/{dept_id}", response_model=DepartmentResponse)
def update_department(
    dept_id: UUID,
    payload: DepartmentUpdate,
    current_user: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> DepartmentResponse:
    dept = db.get(Department, dept_id)
    if dept is None:
        raise NotFoundException("Department", dept_id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(dept, k, v)
    db.commit()
    db.refresh(dept)
    return DepartmentResponse.model_validate(dept)


@router.get("/services", response_model=List[HospitalServiceResponse])
def list_services(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[HospitalServiceResponse]:
    services = db.scalars(select(HospitalService).order_by(HospitalService.name.asc())).all()
    return [HospitalServiceResponse.model_validate(s) for s in services]


@router.post("/services", response_model=HospitalServiceResponse, status_code=status.HTTP_201_CREATED)
def create_service(
    payload: HospitalServiceCreate,
    current_user: User = Depends(require_permissions("settings:manage")),
    db: Session = Depends(get_db),
) -> HospitalServiceResponse:
    if db.scalar(select(HospitalService).where(HospitalService.code == payload.code)) is not None:
        raise ConflictException(f"Service code '{payload.code}' already exists.")
    service = HospitalService(**payload.model_dump())
    db.add(service)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_SERVICE",
        resource_type="service",
        resource_id=service.code,
        details=f"Added service {service.name} (${service.unit_price})",
    )
    db.commit()
    db.refresh(service)
    return HospitalServiceResponse.model_validate(service)
