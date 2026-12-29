from datetime import date
from fastapi import APIRouter, Body, Depends, HTTPException, Query, status

from ..database import get_database
from ..repositories.booking_repo import BookingRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..schemas.booking import BookingComplete, BookingCreate, BookingOut
from ..schemas.enums import BookingSortBy, BookingStatus
from ..security import get_current_user
from ..services.booking_service import BookingService

router = APIRouter(prefix="/bookings", tags=["Bookings"])


def get_booking_service() -> BookingService:
    db = get_database()
    return BookingService(BookingRepository(db), EquipmentRepository(db))


def require_staff(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user.get("role") not in ("ADMIN", "MANAGER"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Доступ дозволено лише менеджеру або адміністратору",
        )
    return current_user


@router.get("/my", response_model=list[BookingOut])
async def get_my_bookings(
    search: str | None = Query(
        default=None,
        description="Пошук за ID замовлення (повний або короткий), ID девайсу чи назвою",
    ),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    status_filter: BookingStatus | None = Query(default=None, alias="status"),
    sort_by: BookingSortBy = Query(default=BookingSortBy.CREATED_DESC),
    current_user: dict = Depends(get_current_user),
    service: BookingService = Depends(get_booking_service),
):
    user_id = str(current_user.get("id") or current_user.get("_id"))
    return await service.list_user_bookings(
        user_id=user_id,
        search=search,
        date_from=date_from,
        date_to=date_to,
        status_filter=status_filter,
        sort_by=sort_by,
    )


@router.get("/active", response_model=list[BookingOut])
async def get_active_bookings_for_manager(
    search: str | None = Query(
        default=None,
        description="Пошук за ID замовлення, ID чи назвою девайсу, ім'ям або email клієнта",
    ),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: BookingSortBy = Query(default=BookingSortBy.START_ASC),
    _: dict = Depends(require_staff),
    service: BookingService = Depends(get_booking_service),
):
    return await service.search_active_bookings(
        search=search,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
    )


@router.get("/all", response_model=list[BookingOut])
async def get_all_bookings_for_staff(
    search: str | None = Query(
        default=None,
        description="Пошук за ID замовлення, ID чи назвою девайсу, ID, ім'ям або email клієнта",
    ),
    status_filter: BookingStatus | None = Query(default=None, alias="status"),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: BookingSortBy = Query(default=BookingSortBy.CREATED_DESC),
    _: dict = Depends(require_staff),
    service: BookingService = Depends(get_booking_service),
):
    return await service.search_all_bookings(
        search=search,
        status_filter=status_filter,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
    )


@router.post("", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
async def create_booking(
    payload: BookingCreate,
    current_user: dict = Depends(get_current_user),
    service: BookingService = Depends(get_booking_service),
):
    user_id = str(current_user.get("id") or current_user.get("_id"))
    return await service.create_booking(
        user_id=user_id,
        payload=payload,
        user_full_name=current_user.get("full_name"),
        user_email=current_user.get("email"),
    )


@router.patch("/{booking_id}/cancel", response_model=BookingOut)
async def cancel_booking(
    booking_id: str,
    current_user: dict = Depends(get_current_user),
    service: BookingService = Depends(get_booking_service),
):
    return await service.cancel_booking(booking_id=booking_id, current_user=current_user)


@router.patch("/{booking_id}/issue", response_model=BookingOut)
async def issue_booking_equipment(
    booking_id: str,
    current_user: dict = Depends(require_staff),
    service: BookingService = Depends(get_booking_service),
):
    return await service.issue_equipment(
        booking_id=booking_id,
        current_user=current_user,
    )


@router.patch("/{booking_id}/complete", response_model=BookingOut)
async def complete_booking_return(
    booking_id: str,
    payload: BookingComplete | None = Body(default=None),
    current_user: dict = Depends(require_staff),
    service: BookingService = Depends(get_booking_service),
):
    return await service.complete_booking(
        booking_id=booking_id,
        payload=payload or BookingComplete(),
        current_user=current_user,
    )