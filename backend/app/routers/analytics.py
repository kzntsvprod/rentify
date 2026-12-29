from datetime import date
import io
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from ..database import get_database
from ..schemas.analytics import AnalyticsSummaryOut
from ..schemas.enums import UserRole
from ..security import require_roles
from ..services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics (Admin)"])


def get_analytics_service() -> AnalyticsService:
    return AnalyticsService(get_database())


def _validate_date_range(date_from: str | None, date_to: str | None) -> None:
    if date_from and date_to and date_to < date_from:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Кінцева дата не може бути раніше початкової",
        )


@router.get("/summary", response_model=AnalyticsSummaryOut)
async def get_analytics_summary(
    date_from: str | None = Query(default=None, description="Початкова дата YYYY-MM-DD"),
    date_to: str | None = Query(default=None, description="Кінцева дата YYYY-MM-DD"),
    top_sort_by: str = Query(default="revenue_desc"),
    revenue_sort_by: str = Query(default="month_asc"),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    service: AnalyticsService = Depends(get_analytics_service),
):
    _validate_date_range(date_from, date_to)
    return await service.get_summary(
        date_from=date_from,
        date_to=date_to,
        top_sort_by=top_sort_by,
        revenue_sort_by=revenue_sort_by,
    )


@router.get("/export/csv")
async def export_analytics_csv(
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    service: AnalyticsService = Depends(get_analytics_service),
):
    _validate_date_range(date_from, date_to)
    csv_content = await service.export_bookings_csv(date_from=date_from, date_to=date_to)
    filename = f"rentify_report_{date.today().isoformat()}.csv"

    return StreamingResponse(
        iter([csv_content]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/xlsx")
async def export_analytics_xlsx(
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    service: AnalyticsService = Depends(get_analytics_service),
):
    _validate_date_range(date_from, date_to)
    xlsx_bytes = await service.export_bookings_xlsx(date_from=date_from, date_to=date_to)
    filename = f"rentify_report_{date.today().isoformat()}.xlsx"

    return StreamingResponse(
        io.BytesIO(xlsx_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )