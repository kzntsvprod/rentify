from fastapi import APIRouter, Depends, Query, Response, status
from datetime import date
from ..database import get_database
from ..repositories.category_repo import CategoryRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..repositories.booking_repo import BookingRepository
from ..services.equipment_service import EquipmentService
from ..schemas.enums import EquipmentStatus, UserRole
from ..schemas.equipment import (
    EquipmentCreate,
    EquipmentOut,
    EquipmentStatusUpdate,
    EquipmentUpdate,
)
from ..security import require_roles

router = APIRouter(prefix="/equipment", tags=["Equipment"])


def get_equipment_service() -> EquipmentService:
    db = get_database()
    return EquipmentService(
        EquipmentRepository(db),
        CategoryRepository(db),
        BookingRepository(db),
    )


@router.get("", response_model=list[EquipmentOut])
async def list_equipment(
    category_id: str | None = Query(default=None),
    status_filter: EquipmentStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    start_date: date | None = Query(default=None, alias="startDate"),
    end_date: date | None = Query(default=None, alias="endDate"),
    service: EquipmentService = Depends(get_equipment_service),
):
    return await service.list_equipment(
        category_id=category_id,
        status_filter=status_filter,
        search=search,
        min_price=min_price,
        max_price=max_price,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/{equipment_id}", response_model=EquipmentOut)
async def get_equipment(
    equipment_id: str,
    service: EquipmentService = Depends(get_equipment_service),
):
    return await service.get_equipment(equipment_id)


@router.post("", response_model=EquipmentOut, status_code=status.HTTP_201_CREATED)
async def create_equipment(
    payload: EquipmentCreate,
    _: dict = Depends(require_roles(UserRole.MANAGER, UserRole.ADMIN)),
    service: EquipmentService = Depends(get_equipment_service),
):
    return await service.create_equipment(payload)


@router.patch("/{equipment_id}", response_model=EquipmentOut)
async def update_equipment(
    equipment_id: str,
    payload: EquipmentUpdate,
    _: dict = Depends(require_roles(UserRole.MANAGER, UserRole.ADMIN)),
    service: EquipmentService = Depends(get_equipment_service),
):
    return await service.update_equipment(equipment_id, payload)


@router.patch("/{equipment_id}/status", response_model=EquipmentOut)
async def update_equipment_status(
    equipment_id: str,
    payload: EquipmentStatusUpdate,
    _: dict = Depends(require_roles(UserRole.MANAGER, UserRole.ADMIN)),
    service: EquipmentService = Depends(get_equipment_service),
):
    return await service.update_status(equipment_id, payload.status)


@router.delete("/{equipment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_equipment(
    equipment_id: str,
    _: dict = Depends(require_roles(UserRole.MANAGER, UserRole.ADMIN)),
    service: EquipmentService = Depends(get_equipment_service),
):
    await service.delete_equipment(equipment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)