from fastapi import APIRouter, Depends, HTTPException, Query, status

from ..database import get_database
from ..repositories.booking_repo import BookingRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..schemas.booking import BookingComplete, BookingCreate, BookingOut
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
    current_user: dict = Depends(get_current_user),
    service: BookingService = Depends(get_booking_service),
):
    user_id = str(current_user.get("id") or current_user.get("_id"))
    return await service.list_user_bookings(user_id=user_id)


@router.get("/active", response_model=list[BookingOut])
async def get_active_bookings_for_manager(
    search: str | None = Query(
        default=None,
        description="Пошук за прізвищем клієнта або номером замовлення (повний ID чи останні 6 символів)",
    ),
    _: dict = Depends(require_staff),
    service: BookingService = Depends(get_booking_service),
):
    return await service.search_active_bookings(search=search)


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
    payload: BookingComplete = BookingComplete(),
    current_user: dict = Depends(require_staff),
    service: BookingService = Depends(get_booking_service),
):
    return await service.complete_booking(
        booking_id=booking_id,
        payload=payload,
        current_user=current_user,
    )