from datetime import date
import io
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse

from ..database import get_database
from ..schemas.analytics import AnalyticsSummaryOut
from ..schemas.enums import UserRole
from ..security import require_roles
from ..services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics (Admin)"])


def get_analytics_service() -> AnalyticsService:
    return AnalyticsService(get_database())


@router.get("/summary", response_model=AnalyticsSummaryOut)
async def get_analytics_summary(
    date_from: str | None = Query(default=None, description="Початкова дата YYYY-MM-DD"),
    date_to: str | None = Query(default=None, description="Кінцева дата YYYY-MM-DD"),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    service: AnalyticsService = Depends(get_analytics_service),
):
    return await service.get_summary(date_from=date_from, date_to=date_to)


@router.get("/export/csv")
async def export_analytics_csv(
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    service: AnalyticsService = Depends(get_analytics_service),
):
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
    xlsx_bytes = await service.export_bookings_xlsx(date_from=date_from, date_to=date_to)
    filename = f"rentify_report_{date.today().isoformat()}.xlsx"

    return StreamingResponse(
        io.BytesIO(xlsx_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )