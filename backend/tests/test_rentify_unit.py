import asyncio
from datetime import date, timedelta
import pytest
from bson import ObjectId
from fastapi import HTTPException
from pydantic import ValidationError

from app.schemas.booking import BookingCreate
from app.schemas.enums import BookingStatus, EquipmentStatus, UserRole
from app.schemas.equipment import EquipmentCreate
from app.services.analytics_service import AnalyticsService
from app.services.booking_service import BookingService
from app.services.date_utils import (
    calculate_total_price,
    has_date_overlap,
    parse_date,
    validate_date_range,
)
from app.services.recommendation_service import RecommendationService


class FakeEquipmentRepo:
    def __init__(self, items: dict[str, dict]):
        self.items = dict(items)

    async def find_by_id(self, equipment_id: str) -> dict | None:
        return self.items.get(str(equipment_id))


class FakeBookingRepo:
    def __init__(self, bookings: list[dict] | None = None):
        self.bookings = list(bookings or [])
        self.created: list[dict] = []

    async def find_by_id(self, booking_id: str) -> dict | None:
        return next((b for b in self.bookings if b.get("id") == booking_id), None)

    async def has_overlapping_booking(
        self,
        equipment_id: str,
        start_date_iso: str,
        end_date_iso: str,
    ) -> bool:
        req_start = parse_date(start_date_iso)
        req_end = parse_date(end_date_iso)
        for booking in self.bookings:
            if (
                str(booking.get("equipment_id")) == str(equipment_id)
                and booking.get("status") == BookingStatus.ACTIVE.value
                and has_date_overlap(
                    req_start,
                    req_end,
                    parse_date(booking["start_date"]),
                    parse_date(booking["end_date"]),
                )
            ):
                return True
        return False

    async def create(self, booking_doc: dict) -> dict:
        doc = {"id": f"booking-{len(self.created) + 1}", **booking_doc}
        self.bookings.append(doc)
        self.created.append(doc)
        return doc

    async def enrich_with_users(self, bookings: list[dict]) -> list[dict]:
        return bookings


class FakeCursor:
    def __init__(self, docs: list[dict]):
        self._docs = list(docs)

    def sort(self, field: str, direction: int = 1):
        self._docs.sort(key=lambda d: str(d.get(field, "")), reverse=(direction == -1))
        return self

    def __aiter__(self):
        self._iter = iter(self._docs)
        return self

    async def __anext__(self):
        try:
            return next(self._iter)
        except StopIteration:
            raise StopAsyncIteration


class FakeCollection:
    def __init__(self, docs: list[dict]):
        self._docs = list(docs)

    def find(self, query: dict | None = None, projection: dict | None = None):
        return FakeCursor(self._docs)

    async def find_one(self, query: dict) -> dict | None:
        for doc in self._docs:
            if all(doc.get(k) == v for k, v in query.items()):
                return doc
        return None


def test_calculate_total_price_single_and_multiple_days():
    start = date(2026, 12, 20)

    assert calculate_total_price(500.0, start, start) == 500.0
    assert calculate_total_price(450.5, start, start + timedelta(days=2)) == 1351.5


def test_check_free_dates_no_overlap():
    start_a = date(2026, 12, 20)
    end_a = date(2026, 12, 22)
    start_b = date(2026, 12, 23)
    end_b = date(2026, 12, 25)

    assert has_date_overlap(start_a, end_a, start_b, end_b) is False


def test_create_booking_success():
    today = date.today()
    start = today + timedelta(days=2)
    end = today + timedelta(days=4)

    eq_repo = FakeEquipmentRepo(
        {
            "eq-1": {
                "id": "eq-1",
                "name": "Перфоратор Bosch",
                "daily_price": 500.0,
                "status": EquipmentStatus.AVAILABLE.value,
            }
        }
    )
    booking_repo = FakeBookingRepo()
    service = BookingService(booking_repo, eq_repo)

    payload = BookingCreate(equipment_id="eq-1", start_date=start, end_date=end)
    result = asyncio.run(
        service.create_booking(
            user_id="user-1",
            payload=payload,
            user_full_name="Іван Франко",
            user_email="ivan@example.com",
        )
    )

    assert result["equipment_id"] == "eq-1"
    assert result["status"] == BookingStatus.ACTIVE.value
    assert result["total_price"] == 1500.0
    assert result["issued_at"] is None
    assert len(booking_repo.created) == 1


def test_get_ranked_alternatives_order_and_filtering():
    cat_tools = ObjectId()
    cat_photo = ObjectId()

    target_id = ObjectId()
    cand_best_id = ObjectId()
    cand_other_cat_id = ObjectId()
    cand_busy_id = ObjectId()
    cand_maintenance_id = ObjectId()

    fake_db = {
        "categories": FakeCollection(
            [
                {"_id": cat_tools, "name": "Електроінструмент"},
                {"_id": cat_photo, "name": "Фототехніка"},
            ]
        ),
        "equipment": FakeCollection(
            [
                {
                    "_id": target_id,
                    "name": "Перфоратор Bosch Pro",
                    "category_id": cat_tools,
                    "daily_price": 500.0,
                    "status": "AVAILABLE",
                    "description": "Потужний перфоратор для бетону",
                },
                {
                    "_id": cand_best_id,
                    "name": "Перфоратор Makita Pro",
                    "category_id": cat_tools,
                    "daily_price": 450.0,
                    "status": "AVAILABLE",
                    "description": "Надійний перфоратор для бетону",
                },
                {
                    "_id": cand_other_cat_id,
                    "name": "Камера Sony",
                    "category_id": cat_photo,
                    "daily_price": 1200.0,
                    "status": "AVAILABLE",
                    "description": "Беззеркальна камера",
                },
                {
                    "_id": cand_busy_id,
                    "name": "Перфоратор DeWalt",
                    "category_id": cat_tools,
                    "daily_price": 480.0,
                    "status": "AVAILABLE",
                    "description": "Перфоратор для бетону",
                },
                {
                    "_id": cand_maintenance_id,
                    "name": "Перфоратор Metabo",
                    "category_id": cat_tools,
                    "daily_price": 490.0,
                    "status": "MAINTENANCE",
                    "description": "Перфоратор для бетону",
                },
            ]
        ),
        "bookings": FakeCollection(
            [
                {
                    "equipment_id": str(cand_best_id),
                    "status": "COMPLETED",
                    "start_date": "2026-10-01",
                    "end_date": "2026-10-03",
                },
                {
                    "equipment_id": str(cand_best_id),
                    "status": "COMPLETED",
                    "start_date": "2026-10-10",
                    "end_date": "2026-10-12",
                },
                {
                    "equipment_id": str(cand_busy_id),
                    "status": "ACTIVE",
                    "start_date": "2026-12-24",
                    "end_date": "2026-12-26",
                },
            ]
        ),
    }

    service = RecommendationService(fake_db)
    alternatives = asyncio.run(
        service.get_ranked_alternatives(
            equipment_id=str(target_id),
            start_date="2026-12-25",
            end_date="2026-12-27",
            limit=3,
        )
    )

    returned_ids = [item["id"] for item in alternatives]
    assert returned_ids == [str(cand_best_id), str(cand_other_cat_id)]
    assert str(cand_busy_id) not in returned_ids
    assert str(cand_maintenance_id) not in returned_ids
    assert alternatives[0]["match_score"] == 92
    assert alternatives[0]["match_score"] > alternatives[1]["match_score"]
    assert "Та сама категорія" in alternatives[0]["reasons"]


def test_analytics_summary_kpi_calculation():
    fake_db = {
        "categories": FakeCollection([{"_id": "cat-1", "name": "Інструмент"}]),
        "equipment": FakeCollection(
            [
                {"_id": "eq-1", "name": "Перфоратор Bosch", "category_id": "cat-1", "daily_price": 500, "status": "AVAILABLE"},
                {"_id": "eq-2", "name": "Шурупокрут Makita", "category_id": "cat-1", "daily_price": 300, "status": "RENTED"},
                {"_id": "eq-3", "name": "Дриль DeWalt", "category_id": "cat-1", "daily_price": 400, "status": "MAINTENANCE"},
                {"_id": "eq-4", "name": "Лобзик Metabo", "category_id": "cat-1", "daily_price": 250, "status": "AVAILABLE"},
            ]
        ),
        "users": FakeCollection(
            [{"_id": "u-1", "full_name": "Іван Франко", "email": "ivan@example.com"}]
        ),
        "bookings": FakeCollection(
            [
                {"_id": "b-1", "equipment_id": "eq-1", "status": "COMPLETED", "total_price": 1500.0, "start_date": "2026-11-10", "issued_at": "2026-11-10T10:00:00Z"},
                {"_id": "b-2", "equipment_id": "eq-2", "status": "ACTIVE", "total_price": 900.0, "start_date": "2026-12-05", "issued_at": "2026-12-05T09:00:00Z"},
                {"_id": "b-3", "equipment_id": "eq-1", "status": "ACTIVE", "total_price": 600.0, "start_date": "2026-12-12", "issued_at": None},
                {"_id": "b-4", "equipment_id": "eq-3", "status": "CANCELLED", "total_price": 800.0, "start_date": "2026-12-01", "issued_at": None},
            ]
        ),
    }

    service = AnalyticsService(fake_db)
    summary = asyncio.run(service.get_summary())

    assert summary["total_revenue"] == 3000.0
    assert summary["completed_revenue"] == 1500.0
    assert summary["active_revenue"] == 1500.0
    assert summary["average_check"] == 1000.0
    assert summary["total_bookings"] == 4
    assert summary["active_rentals_count"] == 2
    assert summary["issued_rentals_count"] == 1
    assert summary["completed_rentals_count"] == 1
    assert summary["cancelled_rentals_count"] == 1
    assert summary["utilization_rate"] == 25.0
    assert summary["equipment_by_status"] == {"AVAILABLE": 2, "RENTED": 1, "MAINTENANCE": 1}
    assert summary["top_equipment"][0]["equipment_id"] == "eq-1"
    assert summary["top_equipment"][0]["total_revenue"] == 2100.0
    assert summary["revenue_by_month"] == [
        {"month": "2026-11", "revenue": 1500.0, "bookings_count": 1},
        {"month": "2026-12", "revenue": 1500.0, "bookings_count": 2},
    ]


def test_create_booking_date_overlap_returns_409():
    today = date.today()
    existing_start = today + timedelta(days=5)
    existing_end = today + timedelta(days=8)

    assert has_date_overlap(existing_start, existing_end, existing_end, existing_end + timedelta(days=2)) is True

    eq_repo = FakeEquipmentRepo(
        {
            "eq-1": {
                "id": "eq-1",
                "name": "Перфоратор Bosch",
                "daily_price": 500.0,
                "status": EquipmentStatus.AVAILABLE.value,
            }
        }
    )
    booking_repo = FakeBookingRepo(
        [
            {
                "id": "existing-1",
                "equipment_id": "eq-1",
                "status": BookingStatus.ACTIVE.value,
                "start_date": existing_start.isoformat(),
                "end_date": existing_end.isoformat(),
            }
        ]
    )
    service = BookingService(booking_repo, eq_repo)
    payload = BookingCreate(
        equipment_id="eq-1",
        start_date=today + timedelta(days=7),
        end_date=today + timedelta(days=10),
    )

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(service.create_booking(user_id="user-2", payload=payload))

    assert exc_info.value.status_code == 409


def test_end_date_before_start_date_rejected():
    today = date.today()
    start = today + timedelta(days=5)
    end = today + timedelta(days=2)

    with pytest.raises(ValueError):
        validate_date_range(start, end)

    eq_repo = FakeEquipmentRepo({})
    booking_repo = FakeBookingRepo()
    service = BookingService(booking_repo, eq_repo)
    payload = BookingCreate(equipment_id="eq-1", start_date=start, end_date=end)

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(service.create_booking(user_id="user-1", payload=payload))

    assert exc_info.value.status_code == 400


def test_create_booking_maintenance_equipment_rejected():
    today = date.today()
    eq_repo = FakeEquipmentRepo(
        {
            "eq-maint": {
                "id": "eq-maint",
                "name": "Генератор Honda",
                "daily_price": 900.0,
                "status": EquipmentStatus.MAINTENANCE.value,
            }
        }
    )
    booking_repo = FakeBookingRepo()
    service = BookingService(booking_repo, eq_repo)
    payload = BookingCreate(
        equipment_id="eq-maint",
        start_date=today + timedelta(days=2),
        end_date=today + timedelta(days=3),
    )

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(service.create_booking(user_id="user-1", payload=payload))

    assert exc_info.value.status_code == 400
    assert booking_repo.created == []


def test_empty_and_missing_required_fields_validation():
    with pytest.raises(ValidationError) as booking_exc:
        BookingCreate()
    booking_fields = {err["loc"][0] for err in booking_exc.value.errors()}
    assert {"equipment_id", "start_date", "end_date"} <= booking_fields

    with pytest.raises(ValidationError) as eq_exc:
        EquipmentCreate(name="", daily_price=0)
    eq_fields = {err["loc"][0] for err in eq_exc.value.errors()}
    assert {"name", "category_id", "daily_price"} <= eq_fields


def test_manager_cannot_issue_own_booking():
    today = date.today()
    booking_repo = FakeBookingRepo(
        [
            {
                "id": "b-own",
                "user_id": "manager-1",
                "equipment_id": "eq-1",
                "status": BookingStatus.ACTIVE.value,
                "issued_at": None,
                "start_date": today.isoformat(),
                "end_date": (today + timedelta(days=2)).isoformat(),
            }
        ]
    )
    service = BookingService(booking_repo, FakeEquipmentRepo({}))
    manager_user = {"id": "manager-1", "role": UserRole.MANAGER.value}

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(service.issue_equipment("b-own", manager_user))

    assert exc_info.value.status_code == 403