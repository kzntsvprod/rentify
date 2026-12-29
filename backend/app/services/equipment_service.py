from collections import defaultdict
from datetime import date
from fastapi import HTTPException, status
from ..repositories.category_repo import CategoryRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..repositories.booking_repo import BookingRepository
from ..schemas.enums import CategorySortBy, EquipmentSortBy, EquipmentStatus
from ..schemas.equipment import CategoryCreate, EquipmentCreate, EquipmentUpdate
from .date_utils import has_date_overlap, parse_date, validate_date_range


class CategoryService:
    def __init__(self, category_repo: CategoryRepository, equipment_repo: EquipmentRepository):
        self.category_repo = category_repo
        self.equipment_repo = equipment_repo

    async def list_categories(
            self,
            sort_by: CategorySortBy = CategorySortBy.NAME_ASC,
    ) -> list[dict]:
        categories = await self.category_repo.list_all()
        reverse = sort_by == CategorySortBy.NAME_DESC
        categories.sort(key=lambda c: str(c.get("name", "")).lower(), reverse=reverse)
        return categories

    async def create_category(self, payload: CategoryCreate) -> dict:
        existing = await self.category_repo.find_by_name(payload.name)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Категорія з такою назвою вже існує",
            )
        return await self.category_repo.create(
            {
                "name": payload.name.strip(),
                "description": payload.description.strip() if payload.description else None,
            }
        )

    async def delete_category(self, category_id: str) -> None:
        category = await self.category_repo.find_by_id(category_id)
        if not category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Категорію не знайдено",
            )

        linked_items = await self.equipment_repo.count_by_category(category_id)
        if linked_items > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неможливо видалити категорію, поки до неї прив'язане обладнання",
            )

        await self.category_repo.delete(category_id)


class EquipmentService:
    def __init__(
            self,
            equipment_repo: EquipmentRepository,
            category_repo: CategoryRepository,
            booking_repo: BookingRepository | None = None,
    ):
        self.equipment_repo = equipment_repo
        self.category_repo = category_repo
        self.booking_repo = booking_repo

    @staticmethod
    def _clean_specs(specs: list | None) -> list[dict]:
        if not specs:
            return []
        cleaned: list[dict] = []
        for item in specs:
            if hasattr(item, "label"):
                raw_label, raw_value = item.label, item.value
            elif isinstance(item, dict):
                raw_label, raw_value = item.get("label", ""), item.get("value", "")
            else:
                continue
            label = str(raw_label).strip()
            value = str(raw_value).strip()
            if label and value:
                cleaned.append({"label": label, "value": value})
        return cleaned

    @staticmethod
    def _extract_booked_ranges(bookings: list[dict], today: date) -> list[dict]:
        ranges: list[dict] = []
        for booking in bookings:
            b_start = parse_date(booking["start_date"])
            b_end = parse_date(booking["end_date"])
            if b_end >= today:
                ranges.append(
                    {
                        "start_date": b_start.isoformat(),
                        "end_date": b_end.isoformat(),
                    }
                )
            elif booking.get("issued_at") is not None:
                ranges.append(
                    {
                        "start_date": b_start.isoformat(),
                        "end_date": today.isoformat(),
                    }
                )

        ranges.sort(key=lambda r: (r["start_date"], r["end_date"]))
        return ranges

    @staticmethod
    def _matches_search(item: dict, search: str | None) -> bool:
        if not search or not search.strip():
            return True

        raw_query = search.strip().lower()
        id_query = raw_query.lstrip("#").strip()

        eq_id = str(item.get("id") or item.get("_id") or "").lower()
        category_id = str(item.get("category_id") or "").lower()
        name = str(item.get("name") or "").lower()
        description = str(item.get("description") or "").lower()
        category_name = str(item.get("category_name") or "").lower()
        specs_text = " ".join(
            f"{s.get('label', '')} {s.get('value', '')}"
            for s in (item.get("specs") or [])
            if isinstance(s, dict)
        ).lower()

        matches_id = bool(id_query) and (
                id_query in eq_id or id_query in category_id
        )
        matches_text = (
                raw_query in name
                or raw_query in description
                or raw_query in category_name
                or raw_query in specs_text
        )
        return matches_id or matches_text

    @staticmethod
    def _resolve_effective_status(
            item: dict,
            rented_today_ids: set[str],
            busy_ids: set[str] | None = None,
            has_date_filter: bool = False,
            includes_today: bool = False,
    ) -> str:
        raw_status = item["status"]
        if raw_status == EquipmentStatus.MAINTENANCE.value:
            return raw_status

        eq_id = str(item["id"])
        if has_date_filter:
            if busy_ids and eq_id in busy_ids:
                return EquipmentStatus.RENTED.value
            if (
                    raw_status == EquipmentStatus.RENTED.value
                    and includes_today
                    and eq_id not in rented_today_ids
            ):
                return EquipmentStatus.RENTED.value
            return EquipmentStatus.AVAILABLE.value

        if eq_id in rented_today_ids:
            return EquipmentStatus.RENTED.value
        return raw_status

    @staticmethod
    def _sort_equipment(items: list[dict], sort_by: EquipmentSortBy) -> list[dict]:
        if sort_by == EquipmentSortBy.PRICE_ASC:
            items.sort(key=lambda x: (float(x.get("daily_price", 0)), str(x.get("name", "")).lower()))
        elif sort_by == EquipmentSortBy.PRICE_DESC:
            items.sort(key=lambda x: (-float(x.get("daily_price", 0)), str(x.get("name", "")).lower()))
        elif sort_by == EquipmentSortBy.NAME_ASC:
            items.sort(key=lambda x: str(x.get("name", "")).lower())
        elif sort_by == EquipmentSortBy.NAME_DESC:
            items.sort(key=lambda x: str(x.get("name", "")).lower(), reverse=True)
        elif sort_by == EquipmentSortBy.STATUS:
            order = {
                EquipmentStatus.AVAILABLE.value: 0,
                EquipmentStatus.RENTED.value: 1,
                EquipmentStatus.MAINTENANCE.value: 2,
            }
            items.sort(key=lambda x: (order.get(x.get("status"), 9), str(x.get("name", "")).lower()))
        return items

    async def get_booked_dates(self, equipment_id: str) -> list[dict]:
        item = await self.equipment_repo.find_by_id(equipment_id)
        if not item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обладнання не знайдено",
            )
        if self.booking_repo is None:
            return []

        active_bookings = await self.booking_repo.list_active_by_equipment(str(item["id"]))
        return self._extract_booked_ranges(active_bookings, date.today())

    async def list_equipment(
            self,
            category_id: str | None = None,
            status_filter: EquipmentStatus | None = None,
            search: str | None = None,
            min_price: float | None = None,
            max_price: float | None = None,
            start_date: date | None = None,
            end_date: date | None = None,
            sort_by: EquipmentSortBy = EquipmentSortBy.NEWEST,
    ) -> list[dict]:
        if (start_date is None) ^ (end_date is None):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Потрібно передати обидві дати: startDate та endDate",
            )

        has_date_filter = bool(start_date and end_date)
        if has_date_filter:
            try:
                validate_date_range(start_date, end_date)
            except ValueError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=str(exc),
                ) from exc

        today = date.today()
        includes_today = bool(
            has_date_filter and has_date_overlap(start_date, end_date, today, today)
        )
        rented_today_ids: set[str] = set()
        busy_ids: set[str] = set()
        bookings_by_eq: dict[str, list[dict]] = defaultdict(list)
        exclude_statuses: list[str] | None = None

        if self.booking_repo is not None:
            active_bookings = await self.booking_repo.list_active()
            for booking in active_bookings:
                b_start = parse_date(booking["start_date"])
                b_end = parse_date(booking["end_date"])
                eq_id = str(booking["equipment_id"])
                bookings_by_eq[eq_id].append(booking)

                if has_date_overlap(today, today, b_start, b_end):
                    rented_today_ids.add(eq_id)

                if has_date_filter and has_date_overlap(start_date, end_date, b_start, b_end):
                    busy_ids.add(eq_id)

        if has_date_filter and status_filter is None:
            exclude_statuses = [EquipmentStatus.MAINTENANCE.value]

        exclude_ids = (
            busy_ids
            if (
                    has_date_filter
                    and status_filter not in (EquipmentStatus.RENTED, EquipmentStatus.MAINTENANCE)
            )
            else None
        )

        items = await self.equipment_repo.list_filtered(
            category_id=category_id,
            status=None,
            search=None,
            min_price=min_price,
            max_price=max_price,
            exclude_ids=exclude_ids,
            exclude_statuses=exclude_statuses,
        )
        categories = await self.category_repo.list_all()
        category_map = {c["id"]: c["name"] for c in categories}

        result: list[dict] = []
        for item in items:
            effective_status = self._resolve_effective_status(
                item=item,
                rented_today_ids=rented_today_ids,
                busy_ids=busy_ids,
                has_date_filter=has_date_filter,
                includes_today=includes_today,
            )

            if status_filter is not None and effective_status != status_filter.value:
                continue

            item["status"] = effective_status
            item["category_name"] = category_map.get(item["category_id"])
            item["specs"] = item.get("specs") or []
            item["booked_ranges"] = self._extract_booked_ranges(
                bookings_by_eq.get(str(item["id"]), []),
                today,
            )

            if search and search.strip() and not self._matches_search(item, search):
                continue

            result.append(item)

        return self._sort_equipment(result, sort_by)

    async def get_equipment(
            self,
            equipment_id: str,
            start_date: date | None = None,
            end_date: date | None = None,
    ) -> dict:
        if (start_date is None) ^ (end_date is None):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Потрібно передати обидві дати: startDate та endDate",
            )

        if start_date and end_date:
            try:
                validate_date_range(start_date, end_date)
            except ValueError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=str(exc),
                ) from exc

        item = await self.equipment_repo.find_by_id(equipment_id)
        if not item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обладнання не знайдено",
            )

        today = date.today()
        active_bookings: list[dict] = []
        if self.booking_repo is not None:
            active_bookings = await self.booking_repo.list_active_by_equipment(str(item["id"]))

        if (
                self.booking_repo is not None
                and item["status"] != EquipmentStatus.MAINTENANCE.value
        ):
            if start_date and end_date:
                is_busy = any(
                    has_date_overlap(
                        start_date,
                        end_date,
                        parse_date(b["start_date"]),
                        parse_date(b["end_date"]),
                    )
                    for b in active_bookings
                )
                includes_today = has_date_overlap(start_date, end_date, today, today)
                if is_busy:
                    item["status"] = EquipmentStatus.RENTED.value
                elif item["status"] == EquipmentStatus.RENTED.value and includes_today:
                    item["status"] = EquipmentStatus.RENTED.value
                else:
                    item["status"] = EquipmentStatus.AVAILABLE.value
            else:
                is_rented_today = any(
                    has_date_overlap(
                        today,
                        today,
                        parse_date(b["start_date"]),
                        parse_date(b["end_date"]),
                    )
                    for b in active_bookings
                )
                if is_rented_today:
                    item["status"] = EquipmentStatus.RENTED.value

        category = await self.category_repo.find_by_id(item["category_id"])
        item["category_name"] = category["name"] if category else None
        item["specs"] = item.get("specs") or []
        item["booked_ranges"] = self._extract_booked_ranges(active_bookings, today)
        return item

    async def create_equipment(self, payload: EquipmentCreate) -> dict:
        category = await self.category_repo.find_by_id(payload.category_id)
        if not category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обрану категорію не знайдено",
            )

        created = await self.equipment_repo.create(
            {
                "name": payload.name.strip(),
                "category_id": payload.category_id,
                "daily_price": round(payload.daily_price, 2),
                "description": payload.description.strip() if payload.description else None,
                "image_url": (payload.image_url.strip() or None) if payload.image_url else None,
                "status": EquipmentStatus.AVAILABLE.value,
                "specs": self._clean_specs(payload.specs),
            }
        )
        created["category_name"] = category["name"]
        created["booked_ranges"] = []
        return created

    async def update_equipment(self, equipment_id: str, payload: EquipmentUpdate) -> dict:
        existing = await self.equipment_repo.find_by_id(equipment_id)
        if not existing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обладнання не знайдено",
            )

        update_data = payload.model_dump(exclude_unset=True)
        if "category_id" in update_data:
            category = await self.category_repo.find_by_id(update_data["category_id"])
            if not category:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Обрану категорію не знайдено",
                )
        if "name" in update_data and update_data["name"] is not None:
            update_data["name"] = update_data["name"].strip()
        if "image_url" in update_data:
            raw_url = update_data["image_url"]
            update_data["image_url"] = (
                raw_url.strip() if isinstance(raw_url, str) and raw_url.strip() else None
            )
        if "daily_price" in update_data and update_data["daily_price"] is not None:
            update_data["daily_price"] = round(update_data["daily_price"], 2)
        if "status" in update_data and update_data["status"] is not None:
            update_data["status"] = update_data["status"].value
        if "specs" in update_data:
            update_data["specs"] = self._clean_specs(update_data["specs"])

        updated = await self.equipment_repo.update(equipment_id, update_data)
        category = await self.category_repo.find_by_id(updated["category_id"])
        updated["category_name"] = category["name"] if category else None
        updated["booked_ranges"] = (
            self._extract_booked_ranges(
                await self.booking_repo.list_active_by_equipment(str(updated["id"])),
                date.today(),
            )
            if self.booking_repo is not None
            else []
        )
        return updated

    async def update_status(self, equipment_id: str, new_status: EquipmentStatus) -> dict:
        existing = await self.equipment_repo.find_by_id(equipment_id)
        if not existing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обладнання не знайдено",
            )
        updated = await self.equipment_repo.update(equipment_id, {"status": new_status.value})
        category = await self.category_repo.find_by_id(updated["category_id"])
        updated["category_name"] = category["name"] if category else None
        updated["booked_ranges"] = (
            self._extract_booked_ranges(
                await self.booking_repo.list_active_by_equipment(str(updated["id"])),
                date.today(),
            )
            if self.booking_repo is not None
            else []
        )
        return updated

    async def delete_equipment(self, equipment_id: str) -> None:
        existing = await self.equipment_repo.find_by_id(equipment_id)
        if not existing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обладнання не знайдено",
            )
        if existing["status"] == EquipmentStatus.RENTED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неможливо видалити обладнання, яке зараз в оренді",
            )
        await self.equipment_repo.delete(equipment_id)