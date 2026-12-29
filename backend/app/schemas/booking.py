from datetime import date, datetime
from pydantic import AliasChoices, BaseModel, ConfigDict, Field
from .enums import BookingStatus, EquipmentStatus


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


class BookingComplete(BaseModel):
    actual_return_date: date = Field(
        default_factory=date.today,
        validation_alias=AliasChoices("actual_return_date", "actualReturnDate"),
    )
    equipment_status: EquipmentStatus = Field(
        default=EquipmentStatus.AVAILABLE,
        validation_alias=AliasChoices("equipment_status", "equipmentStatus"),
    )


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    user_full_name: str | None = None
    user_email: str | None = None
    equipment_id: str
    equipment_name: str | None = None
    start_date: str
    end_date: str
    total_price: float
    status: BookingStatus
    issued_at: datetime | None = None
    actual_return_date: str | None = None
    created_at: datetime | None = None
    can_issue: bool = False
    issue_block_reason: str | None = None