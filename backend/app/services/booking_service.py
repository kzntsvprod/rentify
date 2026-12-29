import asyncio
from collections import defaultdict
from datetime import date, datetime, timezone
from fastapi import HTTPException, status

from ..repositories.booking_repo import BookingRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..schemas.booking import BookingComplete, BookingCreate
from ..schemas.enums import BookingSortBy, BookingStatus, EquipmentStatus, UserRole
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

    @staticmethod
    def _compute_issue_eligibility(
        booking: dict,
        equipment_status: str | None,
        today: date,
    ) -> tuple[bool, str | None]:
        if booking.get("status") != BookingStatus.ACTIVE.value:
            return False, None

        if booking.get("issued_at") is not None:
            return False, "Техніку вже видано клієнту"

        start_dt = parse_date(booking["start_date"])
        end_dt = parse_date(booking["end_date"])

        if today < start_dt:
            return False, f"Видача доступна з {start_dt.strftime('%d.%m.%Y')}"

        if today > end_dt:
            return False, "Термін дії бронювання вже минув"

        if equipment_status is None:
            return False, "Прив'язане обладнання не знайдено"

        if equipment_status == EquipmentStatus.MAINTENANCE.value:
            return False, "Обладнання на технічному обслуговуванні"

        if equipment_status == EquipmentStatus.RENTED.value:
            return False, "Техніка ще не повернута з попередньої оренди"

        return True, None

    async def _attach_issue_flags(self, bookings: list[dict]) -> list[dict]:
        if not bookings:
            return bookings

        eq_ids = {
            str(b["equipment_id"])
            for b in bookings
            if b.get("status") == BookingStatus.ACTIVE.value
            and b.get("issued_at") is None
            and b.get("equipment_id")
        }
        eq_status_map: dict[str, str | None] = {}
        for eq_id in eq_ids:
            eq = await self.equipment_repo.find_by_id(eq_id)
            eq_status_map[eq_id] = eq.get("status") if eq else None

        today = date.today()
        for booking in bookings:
            can_issue, reason = self._compute_issue_eligibility(
                booking=booking,
                equipment_status=eq_status_map.get(str(booking.get("equipment_id"))),
                today=today,
            )
            booking["can_issue"] = can_issue
            booking["issue_block_reason"] = reason
        return bookings

    @staticmethod
    def _matches_search(booking: dict, search: str | None) -> bool:
        if not search or not search.strip():
            return True

        raw_query = search.strip().lower()
        id_query = raw_query.lstrip("#").strip()

        booking_id = str(booking.get("id") or booking.get("_id") or "").lower()
        equipment_id = str(booking.get("equipment_id") or "").lower()
        equipment_name = str(booking.get("equipment_name") or "").lower()
        user_id = str(booking.get("user_id") or "").lower()
        full_name = str(booking.get("user_full_name") or "").lower()
        email = str(booking.get("user_email") or "").lower()

        matches_id = bool(id_query) and (
            id_query in booking_id
            or id_query in equipment_id
            or id_query in user_id
        )
        matches_text = (
            raw_query in equipment_name
            or raw_query in full_name
            or raw_query in email
        )
        return matches_id or matches_text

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
            created = await self.booking_repo.create(booking_doc)
            enriched = await self.booking_repo.enrich_with_users([created])
            await self._attach_issue_flags(enriched)
            return enriched[0]

    @staticmethod
    def _filter_and_sort(
        bookings: list[dict],
        date_from: date | None = None,
        date_to: date | None = None,
        status_filter: BookingStatus | None = None,
        sort_by: BookingSortBy = BookingSortBy.CREATED_DESC,
    ) -> list[dict]:
        if date_from and date_to and date_to < date_from:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Кінцева дата (date_to) не може бути раніше початкової (date_from)",
            )

        result = list(bookings)

        if status_filter is not None:
            result = [b for b in result if b.get("status") == status_filter.value]

        if date_from or date_to:
            filtered: list[dict] = []
            for b in result:
                b_start = parse_date(b["start_date"])
                b_end = parse_date(b["end_date"])
                if date_from and b_end < date_from:
                    continue
                if date_to and b_start > date_to:
                    continue
                filtered.append(b)
            result = filtered

        def _created_ts(b: dict) -> float:
            val = b.get("created_at")
            if isinstance(val, datetime):
                aware = val if val.tzinfo is not None else val.replace(tzinfo=timezone.utc)
                return aware.timestamp()
            return 0.0

        if sort_by == BookingSortBy.CREATED_DESC:
            result.sort(key=lambda b: (_created_ts(b), str(b.get("id", ""))), reverse=True)
        elif sort_by == BookingSortBy.CREATED_ASC:
            result.sort(key=lambda b: (_created_ts(b), str(b.get("id", ""))))
        elif sort_by == BookingSortBy.START_ASC:
            result.sort(key=lambda b: (str(b.get("start_date", "")), str(b.get("id", ""))))
        elif sort_by == BookingSortBy.START_DESC:
            result.sort(
                key=lambda b: (str(b.get("start_date", "")), str(b.get("id", ""))),
                reverse=True,
            )
        elif sort_by == BookingSortBy.PRICE_DESC:
            result.sort(key=lambda b: (-float(b.get("total_price") or 0), -_created_ts(b)))
        elif sort_by == BookingSortBy.PRICE_ASC:
            result.sort(key=lambda b: (float(b.get("total_price") or 0), -_created_ts(b)))
        elif sort_by == BookingSortBy.STATUS:
            order = {
                BookingStatus.ACTIVE.value: 0,
                BookingStatus.COMPLETED.value: 1,
                BookingStatus.CANCELLED.value: 2,
            }
            result.sort(key=lambda b: (order.get(str(b.get("status")), 9), -_created_ts(b)))

        return result

    async def list_user_bookings(
        self,
        user_id: str,
        search: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        status_filter: BookingStatus | None = None,
        sort_by: BookingSortBy = BookingSortBy.CREATED_DESC,
    ) -> list[dict]:
        bookings = await self.booking_repo.list_by_user(user_id)
        enriched = await self.booking_repo.enrich_with_users(bookings)
        if search and search.strip():
            enriched = [b for b in enriched if self._matches_search(b, search)]
        sorted_items = self._filter_and_sort(
            enriched,
            date_from=date_from,
            date_to=date_to,
            status_filter=status_filter,
            sort_by=sort_by,
        )
        return await self._attach_issue_flags(sorted_items)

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
            await self._attach_issue_flags(enriched)
            return enriched[0]

    async def search_active_bookings(
        self,
        search: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort_by: BookingSortBy = BookingSortBy.START_ASC,
    ) -> list[dict]:
        active_bookings = await self.booking_repo.list_active()
        enriched = await self.booking_repo.enrich_with_users(active_bookings)

        if search and search.strip():
            result = [b for b in enriched if self._matches_search(b, search)]
        else:
            result = enriched

        sorted_items = self._filter_and_sort(
            result,
            date_from=date_from,
            date_to=date_to,
            sort_by=sort_by,
        )
        return await self._attach_issue_flags(sorted_items)

    async def search_all_bookings(
        self,
        search: str | None = None,
        status_filter: BookingStatus | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort_by: BookingSortBy = BookingSortBy.CREATED_DESC,
    ) -> list[dict]:
        all_bookings = await self.booking_repo.list_all()
        enriched = await self.booking_repo.enrich_with_users(all_bookings)

        if search and search.strip():
            result = [b for b in enriched if self._matches_search(b, search)]
        else:
            result = enriched

        sorted_items = self._filter_and_sort(
            result,
            date_from=date_from,
            date_to=date_to,
            status_filter=status_filter,
            sort_by=sort_by,
        )
        return await self._attach_issue_flags(sorted_items)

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

        today = date.today()
        start_dt = parse_date(booking["start_date"])
        end_dt = parse_date(booking["end_date"])

        if today < start_dt:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Неможливо видати техніку до початку оренди. "
                    f"Видача дозволена з {start_dt.strftime('%d.%m.%Y')}."
                ),
            )

        if today > end_dt:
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

            if equipment["status"] == EquipmentStatus.RENTED.value:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Техніка ще знаходиться в оренді та не була повернена попереднім клієнтом",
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
            await self._attach_issue_flags(enriched)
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
            await self._attach_issue_flags(enriched)
            return enriched[0]