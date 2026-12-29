from datetime import date
from fastapi import APIRouter, Depends, Query, Response, status

from ..database import get_database
from ..repositories.booking_repo import BookingRepository
from ..repositories.category_repo import CategoryRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..schemas.enums import AlternativeSortBy, EquipmentSortBy, EquipmentStatus, UserRole
from ..schemas.equipment import (
    BookedDateRange,
    EquipmentCreate,
    EquipmentOut,
    EquipmentStatusUpdate,
    EquipmentUpdate,
)
from ..schemas.recommendation import RankedAlternativeOut
from ..security import require_roles
from ..services.equipment_service import EquipmentService
from ..services.recommendation_service import RecommendationService

router = APIRouter(prefix="/equipment", tags=["Equipment"])


def get_equipment_service() -> EquipmentService:
    db = get_database()
    return EquipmentService(
        EquipmentRepository(db),
        CategoryRepository(db),
        BookingRepository(db),
    )


def get_recommendation_service() -> RecommendationService:
    return RecommendationService(get_database())


@router.get("", response_model=list[EquipmentOut])
async def list_equipment(
        category_id: str | None = Query(default=None),
        status_filter: EquipmentStatus | None = Query(default=None, alias="status"),
        search: str | None = Query(default=None),
        min_price: float | None = Query(default=None, ge=0),
        max_price: float | None = Query(default=None, ge=0),
        start_date: date | None = Query(default=None, alias="startDate"),
        end_date: date | None = Query(default=None, alias="endDate"),
        sort_by: EquipmentSortBy = Query(default=EquipmentSortBy.NEWEST),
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
        sort_by=sort_by,
    )


@router.get("/{equipment_id}/booked-dates", response_model=list[BookedDateRange])
async def get_equipment_booked_dates(
        equipment_id: str,
        service: EquipmentService = Depends(get_equipment_service),
):
    return await service.get_booked_dates(equipment_id)


@router.get("/{equipment_id}", response_model=EquipmentOut)
async def get_equipment(
        equipment_id: str,
        start_date: date | None = Query(default=None, alias="startDate"),
        end_date: date | None = Query(default=None, alias="endDate"),
        service: EquipmentService = Depends(get_equipment_service),
):
    return await service.get_equipment(
        equipment_id=equipment_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/{equipment_id}/alternatives", response_model=list[RankedAlternativeOut])
async def get_equipment_alternatives(
        equipment_id: str,
        start_date: date | None = Query(default=None, description="YYYY-MM-DD"),
        end_date: date | None = Query(default=None, description="YYYY-MM-DD"),
        limit: int = Query(default=3, ge=1, le=6),
        sort_by: AlternativeSortBy = Query(default=AlternativeSortBy.MATCH_DESC),
        service: RecommendationService = Depends(get_recommendation_service),
):
    return await service.get_ranked_alternatives(
        equipment_id=equipment_id,
        start_date=start_date.isoformat() if start_date else None,
        end_date=end_date.isoformat() if end_date else None,
        limit=limit,
        sort_by=sort_by,
    )


@router.post("", response_model=EquipmentOut, status_code=status.HTTP_201_CREATED)
async def create_equipment(
        payload: EquipmentCreate,
        _: dict = Depends(require_roles(UserRole.ADMIN)),
        service: EquipmentService = Depends(get_equipment_service),
):
    return await service.create_equipment(payload)


@router.patch("/{equipment_id}", response_model=EquipmentOut)
async def update_equipment(
        equipment_id: str,
        payload: EquipmentUpdate,
        _: dict = Depends(require_roles(UserRole.ADMIN)),
        service: EquipmentService = Depends(get_equipment_service),
):
    return await service.update_equipment(equipment_id, payload)


@router.patch("/{equipment_id}/status", response_model=EquipmentOut)
async def update_equipment_status(
        equipment_id: str,
        payload: EquipmentStatusUpdate,
        _: dict = Depends(require_roles(UserRole.ADMIN)),
        service: EquipmentService = Depends(get_equipment_service),
):
    return await service.update_status(equipment_id, payload.status)


@router.delete("/{equipment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_equipment(
        equipment_id: str,
        _: dict = Depends(require_roles(UserRole.ADMIN)),
        service: EquipmentService = Depends(get_equipment_service),
):
    await service.delete_equipment(equipment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)