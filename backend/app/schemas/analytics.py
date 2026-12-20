from pydantic import BaseModel


class TopEquipmentItem(BaseModel):
    equipment_id: str
    name: str
    category_name: str
    daily_price: float
    bookings_count: int
    total_revenue: float


class MonthlyRevenueItem(BaseModel):
    month: str
    revenue: float
    bookings_count: int


class StatusBreakdown(BaseModel):
    AVAILABLE: int = 0
    RENTED: int = 0
    MAINTENANCE: int = 0


class AnalyticsSummaryOut(BaseModel):
    total_revenue: float
    completed_revenue: float
    active_revenue: float
    average_check: float
    total_bookings: int
    active_rentals_count: int
    issued_rentals_count: int
    completed_rentals_count: int
    cancelled_rentals_count: int
    utilization_rate: float
    equipment_by_status: StatusBreakdown
    top_equipment: list[TopEquipmentItem]
    revenue_by_month: list[MonthlyRevenueItem]