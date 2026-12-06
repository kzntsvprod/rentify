from datetime import date, datetime
from pydantic import AliasChoices, BaseModel, ConfigDict, Field
from .enums import BookingStatus


class BookingCreate(BaseModel):
    equipment_id: str = Field(
        validation_alias=AliasChoices("equipment_id", "equipmentId")
    )
    start_date: date = Field(
        validation_alias=AliasChoices("start_date", "startDate")
    )
    end_date: date = Field(
        validation_alias=AliasChoices("end_date", "endDate")
    )


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    equipment_id: str
    equipment_name: str | None = None
    start_date: str
    end_date: str
    total_price: float
    status: BookingStatus
    actual_return_date: str | None = None
    created_at: datetime | None = None