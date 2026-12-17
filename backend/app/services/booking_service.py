import asyncio
from collections import defaultdict
from datetime import date, datetime, timezone
from fastapi import HTTPException, status

from ..repositories.booking_repo import BookingRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..schemas.booking import BookingComplete, BookingCreate
from ..schemas.enums import BookingStatus, EquipmentStatus, UserRole
from .date_utils import calculate_total_price, parse_date, validate_date_range

_equipment_locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)


class BookingService:
    def __init__(
        self,
        booking_repo: BookingRepository,
        equipment_repo: EquipmentRepository,
    ):
        self.booking_repo = booking_repo
        self.equipment_repo = equipment_repo

    @staticmethod
    def _ensure_not_self_processing(booking: dict, current_user: dict) -> None:
        role = current_user.get("role")
        role_value = role.value if hasattr(role, "value") else str(role or "")

        if role_value.upper() != UserRole.MANAGER.value:
            return

        current_user_id = str(current_user.get("id") or current_user.get("_id") or "")
        booking_owner_id = str(booking.get("user_id") or "")

        if current_user_id and current_user_id == booking_owner_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Менеджер не може видавати або приймати повернення за власним "
                    "замовленням. Зверніться до іншого менеджера чи адміністратора."
                ),
            )

    async def create_booking(
        self,
        user_id: str,
        payload: BookingCreate,
        user_full_name: str | None = None,
        user_email: str | None = None,
    ) -> dict:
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
                "user_full_name": user_full_name,
                "user_email": user_email,
                "equipment_id": payload.equipment_id,
                "equipment_name": equipment["name"],
                "start_date": start_iso,
                "end_date": end_iso,
                "total_price": total_price,
                "status": BookingStatus.ACTIVE.value,
                "issued_at": None,
                "actual_return_date": None,
                "created_at": datetime.now(timezone.utc),
            }
            return await self.booking_repo.create(booking_doc)

    async def list_user_bookings(self, user_id: str) -> list[dict]:
        bookings = await self.booking_repo.list_by_user(user_id)
        return await self.booking_repo.enrich_with_users(bookings)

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

        if booking.get("issued_at") is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неможливо скасувати бронювання, техніку за яким уже видано",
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
            enriched = await self.booking_repo.enrich_with_users([updated])
            return enriched[0]

    async def search_active_bookings(self, search: str | None = None) -> list[dict]:
        active_bookings = await self.booking_repo.list_active()
        enriched = await self.booking_repo.enrich_with_users(active_bookings)

        if not search or not search.strip():
            return enriched

        raw_query = search.strip().lower()
        id_query = raw_query.lstrip("#")

        result: list[dict] = []
        for booking in enriched:
            booking_id = str(booking.get("id", "")).lower()
            full_name = str(booking.get("user_full_name") or "").lower()
            email = str(booking.get("user_email") or "").lower()

            matches_order_id = bool(id_query) and (
                booking_id == id_query or booking_id.endswith(id_query)
            )
            matches_client = raw_query in full_name or raw_query in email

            if matches_order_id or matches_client:
                result.append(booking)

        return result

    async def issue_equipment(self, booking_id: str, current_user: dict) -> dict:
        booking = await self.booking_repo.find_by_id(booking_id)
        if not booking:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Бронювання не знайдено",
            )

        self._ensure_not_self_processing(booking, current_user)

        if booking["status"] != BookingStatus.ACTIVE.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Видати техніку можна лише за активним бронюванням",
            )

        if booking.get("issued_at") is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Техніку за цим замовленням уже видано клієнту",
            )

        if parse_date(booking["end_date"]) < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Термін дії цього бронювання вже минув",
            )

        equipment_id = str(booking["equipment_id"])
        lock = _equipment_locks[equipment_id]
        async with lock:
            equipment = await self.equipment_repo.find_by_id(equipment_id)
            if not equipment:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Прив'язане обладнання не знайдено",
                )

            if equipment["status"] == EquipmentStatus.MAINTENANCE.value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Обладнання на технічному обслуговуванні — видача неможлива",
                )

            await self.equipment_repo.update(
                equipment_id,
                {"status": EquipmentStatus.RENTED.value},
            )
            updated = await self.booking_repo.mark_issued(
                booking_id,
                issued_at=datetime.now(timezone.utc),
            )
            enriched = await self.booking_repo.enrich_with_users([updated])
            return enriched[0]

    async def complete_booking(
        self,
        booking_id: str,
        payload: BookingComplete,
        current_user: dict,
    ) -> dict:
        if payload.equipment_status not in (
            EquipmentStatus.AVAILABLE,
            EquipmentStatus.MAINTENANCE,
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Після повернення техніка може отримати лише статус AVAILABLE або MAINTENANCE",
            )

        booking = await self.booking_repo.find_by_id(booking_id)
        if not booking:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Бронювання не знайдено",
            )

        self._ensure_not_self_processing(booking, current_user)

        if booking["status"] != BookingStatus.ACTIVE.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Закрити можна лише активне бронювання",
            )

        equipment_id = str(booking["equipment_id"])
        lock = _equipment_locks[equipment_id]
        async with lock:
            equipment = await self.equipment_repo.find_by_id(equipment_id)
            if not equipment:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Прив'язане обладнання не знайдено",
                )

            await self.equipment_repo.update(
                equipment_id,
                {"status": payload.equipment_status.value},
            )
            updated = await self.booking_repo.complete_booking(
                booking_id,
                actual_return_date_iso=payload.actual_return_date.isoformat(),
            )
            enriched = await self.booking_repo.enrich_with_users([updated])
            return enriched[0]