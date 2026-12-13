from bson import ObjectId
from ..schemas.enums import BookingStatus


class BookingRepository:
    def __init__(self, db):
        self.collection = db["bookings"]

    @staticmethod
    def _serialize(doc: dict | None) -> dict | None:
        if not doc:
            return None
        return {
            "id": str(doc["_id"]),
            "user_id": doc.get("user_id"),
            "equipment_id": doc["equipment_id"],
            "equipment_name": doc.get("equipment_name"),
            "start_date": doc["start_date"],
            "end_date": doc["end_date"],
            "total_price": doc.get("total_price"),
            "status": doc["status"],
            "actual_return_date": doc.get("actual_return_date"),
            "created_at": doc.get("created_at"),
        }

    async def list_active(self) -> list[dict]:
        cursor = self.collection.find({"status": BookingStatus.ACTIVE.value})
        return [self._serialize(doc) async for doc in cursor]

    async def has_overlapping_booking(
        self,
        equipment_id: str,
        start_date_iso: str,
        end_date_iso: str,
    ) -> bool:
        conflict = await self.collection.find_one(
            {
                "equipment_id": equipment_id,
                "status": BookingStatus.ACTIVE.value,
                "start_date": {"$lte": end_date_iso},
                "end_date": {"$gte": start_date_iso},
            }
        )
        return conflict is not None

    async def create(self, data: dict) -> dict:
        doc = data.copy()
        result = await self.collection.insert_one(doc)
        doc["_id"] = result.inserted_id
        return self._serialize(doc)

    async def find_by_id(self, booking_id: str) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        doc = await self.collection.find_one({"_id": ObjectId(booking_id)})
        return self._serialize(doc)

    async def list_by_user(self, user_id: str) -> list[dict]:
        cursor = self.collection.find({"user_id": user_id}).sort(
            [("created_at", -1), ("_id", -1)]
        )
        return [self._serialize(doc) async for doc in cursor]

    async def update_status(self, booking_id: str, new_status: str) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        await self.collection.update_one(
            {"_id": ObjectId(booking_id)},
            {"$set": {"status": new_status}},
        )
        doc = await self.collection.find_one({"_id": ObjectId(booking_id)})
        return self._serialize(doc)