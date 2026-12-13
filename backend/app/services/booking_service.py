import asyncio
from collections import defaultdict
from datetime import date, datetime, timezone
from fastapi import HTTPException, status

from ..repositories.booking_repo import BookingRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..schemas.booking import BookingCreate
from ..schemas.enums import BookingStatus, EquipmentStatus
from .date_utils import calculate_total_price, validate_date_range, parse_date

_equipment_locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)


class BookingService:
    def __init__(
        self,
        booking_repo: BookingRepository,
        equipment_repo: EquipmentRepository,
    ):
        self.booking_repo = booking_repo
        self.equipment_repo = equipment_repo

    async def create_booking(self, user_id: str, payload: BookingCreate) -> dict:
        if payload.start_date < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неможливо створити бронювання на минулу дату",
            )

        try:
            validate_date_range(payload.start_date, payload.end_date)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

        equipment = await self.equipment_repo.find_by_id(payload.equipment_id)
        if not equipment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обладнання не знайдено",
            )

        if equipment["status"] == EquipmentStatus.MAINTENANCE.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Обладнання знаходиться на технічному обслуговуванні",
            )

        start_iso = payload.start_date.isoformat()
        end_iso = payload.end_date.isoformat()

        lock = _equipment_locks[payload.equipment_id]
        async with lock:
            is_busy = await self.booking_repo.has_overlapping_booking(
                equipment_id=payload.equipment_id,
                start_date_iso=start_iso,
                end_date_iso=end_iso,
            )
            if is_busy:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Обладнання вже заброньоване на вибрані дати",
                )

            total_price = calculate_total_price(
                daily_price=equipment["daily_price"],
                start_date=payload.start_date,
                end_date=payload.end_date,
            )

            booking_doc = {
                "user_id": user_id,
                "equipment_id": payload.equipment_id,
                "equipment_name": equipment["name"],
                "start_date": start_iso,
                "end_date": end_iso,
                "total_price": total_price,
                "status": BookingStatus.ACTIVE.value,
                "actual_return_date": None,
                "created_at": datetime.now(timezone.utc),
            }
            return await self.booking_repo.create(booking_doc)

    async def list_user_bookings(self, user_id: str) -> list[dict]:
        return await self.booking_repo.list_by_user(user_id)

    async def cancel_booking(self, booking_id: str, current_user: dict) -> dict:
        booking = await self.booking_repo.find_by_id(booking_id)
        if not booking:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Бронювання не знайдено",
            )

        is_staff = current_user.get("role") in ("ADMIN", "MANAGER")
        current_user_id = str(current_user.get("id") or current_user.get("_id"))
        if str(booking["user_id"]) != current_user_id and not is_staff:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Ви не можете скасувати чуже бронювання",
            )

        if booking["status"] != BookingStatus.ACTIVE.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Скасувати можна лише активне бронювання",
            )

        booking_start = parse_date(booking["start_date"])
        if booking_start <= date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неможливо скасувати бронювання в день початку або після старту оренди",
            )

        lock = _equipment_locks[str(booking["equipment_id"])]
        async with lock:
            updated = await self.booking_repo.update_status(
                booking_id, BookingStatus.CANCELLED.value
            )
            return updated