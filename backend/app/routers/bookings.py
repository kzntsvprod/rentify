from fastapi import APIRouter, Depends, status

from ..database import get_database
from ..repositories.booking_repo import BookingRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..schemas.booking import BookingCreate, BookingOut
from ..security import get_current_user
from ..services.booking_service import BookingService

router = APIRouter(prefix="/bookings", tags=["Bookings"])


def get_booking_service() -> BookingService:
    db = get_database()
    return BookingService(BookingRepository(db), EquipmentRepository(db))


@router.post("", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
async def create_booking(
    payload: BookingCreate,
    current_user: dict = Depends(get_current_user),
    service: BookingService = Depends(get_booking_service),
):
    user_id = str(current_user.get("id") or current_user.get("_id"))
    return await service.create_booking(user_id=user_id, payload=payload)