from datetime import date
from fastapi import HTTPException, status
from ..repositories.category_repo import CategoryRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..repositories.booking_repo import BookingRepository
from ..schemas.enums import EquipmentStatus
from ..schemas.equipment import CategoryCreate, EquipmentCreate, EquipmentUpdate
from .date_utils import has_date_overlap, parse_date, validate_date_range


class CategoryService:
    def __init__(self, category_repo: CategoryRepository, equipment_repo: EquipmentRepository):
        self.category_repo = category_repo
        self.equipment_repo = equipment_repo

    async def list_categories(self) -> list[dict]:
        return await self.category_repo.list_all()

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
    def _resolve_effective_status(item: dict, rented_today_ids: set[str]) -> str:
        raw_status = item["status"]
        if raw_status == EquipmentStatus.MAINTENANCE.value:
            return raw_status
        if str(item["id"]) in rented_today_ids:
            return EquipmentStatus.RENTED.value
        return raw_status

    async def list_equipment(
        self,
        category_id: str | None = None,
        status_filter: EquipmentStatus | None = None,
        search: str | None = None,
        min_price: float | None = None,
        max_price: float | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
    ) -> list[dict]:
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

        today = date.today()
        rented_today_ids: set[str] = set()
        busy_ids: set[str] = set()
        exclude_statuses: list[str] | None = None

        if self.booking_repo is not None:
            active_bookings = await self.booking_repo.list_active()
            for booking in active_bookings:
                b_start = parse_date(booking["start_date"])
                b_end = parse_date(booking["end_date"])
                eq_id = str(booking["equipment_id"])

                if has_date_overlap(today, today, b_start, b_end):
                    rented_today_ids.add(eq_id)

                if start_date and end_date and has_date_overlap(start_date, end_date, b_start, b_end):
                    busy_ids.add(eq_id)

        if start_date and end_date and status_filter is None:
            exclude_statuses = [EquipmentStatus.MAINTENANCE.value]

        items = await self.equipment_repo.list_filtered(
            category_id=category_id,
            status=None,
            search=search,
            min_price=min_price,
            max_price=max_price,
            exclude_ids=busy_ids,
            exclude_statuses=exclude_statuses,
        )
        categories = await self.category_repo.list_all()
        category_map = {c["id"]: c["name"] for c in categories}

        result: list[dict] = []
        for item in items:
            effective_status = self._resolve_effective_status(item, rented_today_ids)

            if status_filter is not None and effective_status != status_filter.value:
                continue

            item["status"] = effective_status
            item["category_name"] = category_map.get(item["category_id"])
            result.append(item)

        return result

    async def get_equipment(self, equipment_id: str) -> dict:
        item = await self.equipment_repo.find_by_id(equipment_id)
        if not item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обладнання не знайдено",
            )

        if (
            self.booking_repo is not None
            and item["status"] != EquipmentStatus.MAINTENANCE.value
        ):
            today_iso = date.today().isoformat()
            is_rented_today = await self.booking_repo.has_overlapping_booking(
                equipment_id=str(item["id"]),
                start_date_iso=today_iso,
                end_date_iso=today_iso,
            )
            if is_rented_today:
                item["status"] = EquipmentStatus.RENTED.value

        category = await self.category_repo.find_by_id(item["category_id"])
        item["category_name"] = category["name"] if category else None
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
                "image_url": payload.image_url.strip() if payload.image_url else None,
                "status": EquipmentStatus.AVAILABLE.value,
            }
        )
        created["category_name"] = category["name"]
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
        if "daily_price" in update_data and update_data["daily_price"] is not None:
            update_data["daily_price"] = round(update_data["daily_price"], 2)
        if "status" in update_data and update_data["status"] is not None:
            update_data["status"] = update_data["status"].value

        updated = await self.equipment_repo.update(equipment_id, update_data)
        category = await self.category_repo.find_by_id(updated["category_id"])
        updated["category_name"] = category["name"] if category else None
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