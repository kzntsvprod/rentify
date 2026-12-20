from pydantic import BaseModel


class RankedAlternativeOut(BaseModel):
    id: str
    name: str
    category_id: str
    category_name: str
    daily_price: float
    status: str
    description: str | None = None
    image_url: str | None = None
    match_score: int
    price_diff: float
    bookings_count: int
    reasons: list[str]