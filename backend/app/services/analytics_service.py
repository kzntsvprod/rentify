import csv
import io
from collections import defaultdict
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


class AnalyticsService:
    def __init__(self, db):
        self.bookings_col = db["bookings"]
        self.equipment_col = db["equipment"]
        self.categories_col = db["categories"]
        self.users_col = db["users"]

    @staticmethod
    def _norm_date(value) -> str:
        if not value:
            return ""
        return str(value)[:10]

    async def _load_maps(self):
        categories = [doc async for doc in self.categories_col.find({})]
        cat_map = {str(c["_id"]): c.get("name", "Без категорії") for c in categories}

        equipment = [doc async for doc in self.equipment_col.find({})]
        eq_map = {}
        for eq in equipment:
            eq_id = str(eq["_id"])
            eq_map[eq_id] = {
                "id": eq_id,
                "name": eq.get("name", "Невідомий девайс"),
                "category_name": cat_map.get(str(eq.get("category_id", "")), "Без категорії"),
                "daily_price": float(eq.get("daily_price", 0)),
                "status": str(eq.get("status", "AVAILABLE")).upper(),
            }

        users = [doc async for doc in self.users_col.find({}, {"password_hash": 0})]
        user_map = {
            str(u["_id"]): {
                "full_name": u.get("full_name", "Клієнт"),
                "email": u.get("email", ""),
            }
            for u in users
        }
        return eq_map, user_map

    async def get_summary(
        self,
        date_from: str | None = None,
        date_to: str | None = None,
        top_limit: int = 5,
        top_sort_by: str = "revenue_desc",
        revenue_sort_by: str = "month_asc",
    ) -> dict:
        eq_map, _ = await self._load_maps()
        bookings = [doc async for doc in self.bookings_col.find({})]

        if date_from:
            bookings = [b for b in bookings if self._norm_date(b.get("start_date")) >= date_from]
        if date_to:
            bookings = [b for b in bookings if self._norm_date(b.get("start_date")) <= date_to]

        completed_revenue = 0.0
        active_revenue = 0.0
        active_count = 0
        issued_count = 0
        completed_count = 0
        cancelled_count = 0

        eq_stats = defaultdict(
            lambda: {"bookings_count": 0, "total_revenue": 0.0, "fallback_name": None}
        )
        monthly_stats = defaultdict(lambda: {"revenue": 0.0, "bookings_count": 0})

        for b in bookings:
            status = str(b.get("status", "")).upper()
            price = float(b.get("total_price", 0) or 0)
            eq_id = str(b.get("equipment_id", ""))
            start_str = self._norm_date(b.get("start_date"))
            month_key = start_str[:7] if len(start_str) >= 7 else "Інше"

            if status == "CANCELLED":
                cancelled_count += 1
                continue

            if status == "COMPLETED":
                completed_count += 1
                completed_revenue += price
            elif status == "ACTIVE":
                active_count += 1
                active_revenue += price
                if b.get("issued_at"):
                    issued_count += 1

            eq_stats[eq_id]["bookings_count"] += 1
            eq_stats[eq_id]["total_revenue"] += price
            if not eq_stats[eq_id]["fallback_name"] and b.get("equipment_name"):
                eq_stats[eq_id]["fallback_name"] = b.get("equipment_name")

            monthly_stats[month_key]["revenue"] += price
            monthly_stats[month_key]["bookings_count"] += 1

        total_revenue = round(completed_revenue + active_revenue, 2)
        non_cancelled = active_count + completed_count
        average_check = round(total_revenue / non_cancelled, 2) if non_cancelled > 0 else 0.0

        status_counts = {"AVAILABLE": 0, "RENTED": 0, "MAINTENANCE": 0}
        for eq in eq_map.values():
            st = eq["status"]
            if st in status_counts:
                status_counts[st] += 1

        total_eq = len(eq_map)
        utilization_rate = (
            round((status_counts["RENTED"] / total_eq) * 100, 1) if total_eq > 0 else 0.0
        )

        top_equipment = []
        for eq_id, stats in eq_stats.items():
            eq_info = eq_map.get(eq_id)
            fallback_name = stats["fallback_name"] or f"Видалений девайс ({eq_id[-6:]})"
            top_equipment.append(
                {
                    "equipment_id": eq_id,
                    "name": eq_info["name"] if eq_info else fallback_name,
                    "category_name": eq_info["category_name"] if eq_info else "—",
                    "daily_price": eq_info["daily_price"] if eq_info else 0.0,
                    "bookings_count": stats["bookings_count"],
                    "total_revenue": round(stats["total_revenue"], 2),
                }
            )

        top_sort = (
            top_sort_by.value if hasattr(top_sort_by, "value") else str(top_sort_by or "revenue_desc")
        ).lower()

        if top_sort == "bookings_desc":
            top_equipment.sort(
                key=lambda x: (x["bookings_count"], x["total_revenue"]),
                reverse=True,
            )
        elif top_sort == "price_desc":
            top_equipment.sort(
                key=lambda x: (x["daily_price"], x["total_revenue"]),
                reverse=True,
            )
        elif top_sort == "price_asc":
            top_equipment.sort(key=lambda x: (x["daily_price"], -x["total_revenue"]))
        elif top_sort == "name_asc":
            top_equipment.sort(key=lambda x: (x["name"].lower(), -x["total_revenue"]))
        else:
            top_equipment.sort(
                key=lambda x: (x["total_revenue"], x["bookings_count"]),
                reverse=True,
            )

        revenue_by_month = [
            {
                "month": month,
                "revenue": round(vals["revenue"], 2),
                "bookings_count": vals["bookings_count"],
            }
            for month, vals in monthly_stats.items()
        ]

        rev_sort = (
            revenue_sort_by.value
            if hasattr(revenue_sort_by, "value")
            else str(revenue_sort_by or "month_asc")
        ).lower()

        if rev_sort == "month_desc":
            revenue_by_month.sort(key=lambda x: x["month"], reverse=True)
        elif rev_sort == "revenue_desc":
            revenue_by_month.sort(
                key=lambda x: (x["revenue"], x["month"]),
                reverse=True,
            )
        elif rev_sort == "revenue_asc":
            revenue_by_month.sort(key=lambda x: (x["revenue"], x["month"]))
        elif rev_sort == "bookings_desc":
            revenue_by_month.sort(
                key=lambda x: (x["bookings_count"], x["revenue"]),
                reverse=True,
            )
        else:
            revenue_by_month.sort(key=lambda x: x["month"])

        return {
            "total_revenue": total_revenue,
            "completed_revenue": round(completed_revenue, 2),
            "active_revenue": round(active_revenue, 2),
            "average_check": average_check,
            "total_bookings": len(bookings),
            "active_rentals_count": active_count,
            "issued_rentals_count": issued_count,
            "completed_rentals_count": completed_count,
            "cancelled_rentals_count": cancelled_count,
            "utilization_rate": utilization_rate,
            "equipment_by_status": status_counts,
            "top_equipment": top_equipment[:top_limit],
            "revenue_by_month": revenue_by_month,
        }

    async def export_bookings_csv(
        self,
        date_from: str | None = None,
        date_to: str | None = None,
    ) -> str:
        eq_map, user_map = await self._load_maps()
        cursor = self.bookings_col.find({}).sort("_id", -1)
        bookings = [doc async for doc in cursor]

        if date_from:
            bookings = [b for b in bookings if self._norm_date(b.get("start_date")) >= date_from]
        if date_to:
            bookings = [b for b in bookings if self._norm_date(b.get("start_date")) <= date_to]

        output = io.StringIO()
        output.write("\ufeff")
        writer = csv.writer(output, delimiter=";")

        writer.writerow(
            [
                "ID замовлення",
                "Клієнт",
                "Email",
                "Девайс",
                "Категорія",
                "Дата початку",
                "Дата завершення",
                "Факт. повернення",
                "Статус",
                "Сума (грн)",
            ]
        )

        for b in bookings:
            eq = eq_map.get(str(b.get("equipment_id", "")), {})
            user = user_map.get(str(b.get("user_id", "")), {})
            writer.writerow(
                [
                    str(b["_id"]),
                    user.get("full_name") or b.get("user_full_name") or "—",
                    user.get("email") or b.get("user_email") or "—",
                    eq.get("name") or b.get("equipment_name") or "—",
                    eq.get("category_name") or "—",
                    self._norm_date(b.get("start_date")),
                    self._norm_date(b.get("end_date")),
                    self._norm_date(b.get("actual_return_date")) or "—",
                    b.get("status") or "—",
                    f"{float(b.get('total_price', 0) or 0):.2f}",
                ]
            )

        return output.getvalue()

    async def export_bookings_xlsx(
        self,
        date_from: str | None = None,
        date_to: str | None = None,
    ) -> bytes:
        eq_map, user_map = await self._load_maps()
        cursor = self.bookings_col.find({}).sort("_id", -1)
        bookings = [doc async for doc in cursor]

        if date_from:
            bookings = [b for b in bookings if self._norm_date(b.get("start_date")) >= date_from]
        if date_to:
            bookings = [b for b in bookings if self._norm_date(b.get("start_date")) <= date_to]

        wb = Workbook()
        ws = wb.active
        ws.title = "Звіт оренд"

        headers = [
            "ID замовлення",
            "Клієнт",
            "Email",
            "Девайс",
            "Категорія",
            "Дата початку",
            "Дата завершення",
            "Факт. повернення",
            "Статус",
            "Сума (грн)",
        ]
        ws.append(headers)

        header_fill = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF")
        for cell in ws[1]:
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[1].height = 24
        ws.freeze_panes = "A2"

        for b in bookings:
            eq = eq_map.get(str(b.get("equipment_id", "")), {})
            user = user_map.get(str(b.get("user_id", "")), {})
            ws.append(
                [
                    str(b["_id"]),
                    user.get("full_name") or b.get("user_full_name") or "—",
                    user.get("email") or b.get("user_email") or "—",
                    eq.get("name") or b.get("equipment_name") or "—",
                    eq.get("category_name") or "—",
                    self._norm_date(b.get("start_date")),
                    self._norm_date(b.get("end_date")),
                    self._norm_date(b.get("actual_return_date")) or "—",
                    b.get("status") or "—",
                    round(float(b.get("total_price", 0) or 0), 2),
                ]
            )

        for col_idx, col_cells in enumerate(ws.columns, start=1):
            max_len = max((len(str(cell.value or "")) for cell in col_cells), default=10)
            col_letter = get_column_letter(col_idx)
            ws.column_dimensions[col_letter].width = min(max_len + 4, 45)

        for row_idx in range(2, ws.max_row + 1):
            ws.cell(row=row_idx, column=10).number_format = "#,##0.00"

        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        return output.getvalue()