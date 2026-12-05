from datetime import date
import pytest
from fastapi import HTTPException

from app.schemas.enums import EquipmentStatus
from app.services.date_utils import has_date_overlap
from app.services.equipment_service import EquipmentService


@pytest.mark.parametrize(
    "start_a, end_a, start_b, end_b, expected",
    [
        (date(2026, 6, 10), date(2026, 6, 15), date(2026, 6, 10), date(2026, 6, 15), True),
        (date(2026, 6, 10), date(2026, 6, 15), date(2026, 6, 13), date(2026, 6, 20), True),
        (date(2026, 6, 13), date(2026, 6, 20), date(2026, 6, 10), date(2026, 6, 15), True),
        (date(2026, 6, 10), date(2026, 6, 20), date(2026, 6, 12), date(2026, 6, 14), True),
        (date(2026, 6, 10), date(2026, 6, 12), date(2026, 6, 12), date(2026, 6, 15), True),
        (date(2026, 6, 12), date(2026, 6, 12), date(2026, 6, 10), date(2026, 6, 15), True),
        (date(2026, 6, 10), date(2026, 6, 12), date(2026, 6, 13), date(2026, 6, 15), False),
        (date(2026, 6, 1), date(2026, 6, 5), date(2026, 6, 10), date(2026, 6, 15), False),
        (date(2026, 6, 20), date(2026, 6, 25), date(2026, 6, 10), date(2026, 6, 15), False),
    ],
)
def test_has_date_overlap_edge_cases(start_a, end_a, start_b, end_b, expected):
    assert has_date_overlap(start_a, end_a, start_b, end_b) is expected


def test_has_date_overlap_raises_on_invalid_range():
    with pytest.raises(ValueError, match="endDate"):
        has_date_overlap(
            date(2026, 6, 15),
            date(2026, 6, 10),
            date(2026, 6, 12),
            date(2026, 6, 14),
        )


class FakeEquipmentRepo:
    async def list_filtered(
        self,
        category_id=None,
        status=None,
        search=None,
        min_price=None,
        max_price=None,
        exclude_ids=None,
        exclude_statuses=None,
    ):
        items = [
            {"id": "eq1", "name": "Sony A7 IV", "category_id": "cat1", "status": EquipmentStatus.AVAILABLE.value},
            {"id": "eq2", "name": "Canon R6", "category_id": "cat1", "status": EquipmentStatus.AVAILABLE.value},
            {"id": "eq3", "name": "DJI Ronin", "category_id": "cat1", "status": EquipmentStatus.MAINTENANCE.value},
        ]
        result = []
        for item in items:
            if exclude_ids and item["id"] in exclude_ids:
                continue
            if exclude_statuses and item["status"] in exclude_statuses:
                continue
            result.append(dict(item))
        return result


class FakeCategoryRepo:
    async def list_all(self):
        return [{"id": "cat1", "name": "Камери"}]


class FakeBookingRepo:
    async def list_active(self):
        return [
            {
                "id": "b1",
                "equipment_id": "eq1",
                "start_date": "2026-06-10",
                "end_date": "2026-06-14",
                "status": "ACTIVE",
            }
        ]


@pytest.mark.anyio
async def test_list_equipment_filters_busy_and_maintenance():
    service = EquipmentService(FakeEquipmentRepo(), FakeCategoryRepo(), FakeBookingRepo())

    result = await service.list_equipment(
        start_date=date(2026, 6, 12),
        end_date=date(2026, 6, 16),
    )

    assert [item["id"] for item in result] == ["eq2"]
    assert result[0]["category_name"] == "Камери"


@pytest.mark.anyio
async def test_list_equipment_raises_400_if_only_one_date_passed():
    service = EquipmentService(FakeEquipmentRepo(), FakeCategoryRepo(), FakeBookingRepo())

    with pytest.raises(HTTPException) as exc:
        await service.list_equipment(start_date=date(2026, 6, 12))

    assert exc.value.status_code == 400


@pytest.mark.anyio
async def test_list_equipment_raises_400_if_end_before_start():
    service = EquipmentService(FakeEquipmentRepo(), FakeCategoryRepo(), FakeBookingRepo())

    with pytest.raises(HTTPException) as exc:
        await service.list_equipment(
            start_date=date(2026, 6, 16),
            end_date=date(2026, 6, 12),
        )

    assert exc.value.status_code == 400