from pydantic import BaseModel, Field
from .enums import EquipmentStatus


class EquipmentSpecItem(BaseModel):
    label: str = Field(..., min_length=1, max_length=80)
    value: str = Field(..., min_length=1, max_length=200)


class BookedDateRange(BaseModel):
    start_date: str
    end_date: str


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=60)
    description: str | None = Field(default=None, max_length=300)


class CategoryOut(BaseModel):
    id: str
    name: str
    description: str | None = None


class EquipmentCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    category_id: str
    daily_price: float = Field(..., gt=0)
    description: str | None = Field(default=None, max_length=1000)
    image_url: str | None = None
    specs: list[EquipmentSpecItem] = Field(default_factory=list)


class EquipmentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    category_id: str | None = None
    daily_price: float | None = Field(default=None, gt=0)
    description: str | None = Field(default=None, max_length=1000)
    image_url: str | None = None
    status: EquipmentStatus | None = None
    specs: list[EquipmentSpecItem] | None = None


class EquipmentStatusUpdate(BaseModel):
    status: EquipmentStatus


class EquipmentOut(BaseModel):
    id: str
    name: str
    category_id: str
    category_name: str | None = None
    daily_price: float
    description: str | None = None
    image_url: str | None = None
    status: EquipmentStatus
    specs: list[EquipmentSpecItem] = Field(default_factory=list)
    booked_ranges: list[BookedDateRange] = Field(default_factory=list)