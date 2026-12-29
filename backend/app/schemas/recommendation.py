from pydantic import BaseModel, Field
from .enums import EquipmentStatus
from .equipment import EquipmentSpecItem


class RankedAlternativeOut(BaseModel):
    id: str
    name: str
    category_id: str
    category_name: str
    daily_price: float
    status: EquipmentStatus
    description: str | None = None
    image_url: str | None = None
    specs: list[EquipmentSpecItem] = Field(default_factory=list)
    match_score: int
    price_diff: float
    bookings_count: int
    reasons: list[str]