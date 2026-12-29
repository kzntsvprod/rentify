from datetime import datetime
from bson import ObjectId
from ..schemas.enums import BookingStatus


class BookingRepository:
    def __init__(self, db):
        self.collection = db["bookings"]
        self.users_collection = db["users"]

    @staticmethod
    def _serialize(doc: dict | None) -> dict | None:
        if not doc:
            return None
        return {
            "id": str(doc["_id"]),
            "user_id": doc.get("user_id"),
            "user_full_name": doc.get("user_full_name"),
            "user_email": doc.get("user_email"),
            "equipment_id": doc["equipment_id"],
            "equipment_name": doc.get("equipment_name"),
            "start_date": doc["start_date"],
            "end_date": doc["end_date"],
            "total_price": doc.get("total_price"),
            "status": doc["status"],
            "issued_at": doc.get("issued_at"),
            "actual_return_date": doc.get("actual_return_date"),
            "created_at": doc.get("created_at"),
        }

    async def enrich_with_users(self, bookings: list[dict]) -> list[dict]:
        user_ids = [
            ObjectId(b["user_id"])
            for b in bookings
            if b.get("user_id") and ObjectId.is_valid(str(b["user_id"]))
        ]
        if not user_ids:
            return bookings

        cursor = self.users_collection.find(
            {"_id": {"$in": list(set(user_ids))}},
            {"full_name": 1, "email": 1},
        )
        users_map = {
            str(u["_id"]): {
                "full_name": u.get("full_name"),
                "email": u.get("email"),
            }
            async for u in cursor
        }

        for booking in bookings:
            u_info = users_map.get(str(booking.get("user_id")))
            if u_info:
                booking["user_full_name"] = booking.get("user_full_name") or u_info["full_name"]
                booking["user_email"] = booking.get("user_email") or u_info["email"]
        return bookings

    async def list_active(self) -> list[dict]:
        cursor = self.collection.find({"status": BookingStatus.ACTIVE.value}).sort(
            [("start_date", 1), ("_id", -1)]
        )
        return [self._serialize(doc) async for doc in cursor]

    async def list_active_by_equipment(self, equipment_id: str) -> list[dict]:
        cursor = self.collection.find(
            {
                "equipment_id": equipment_id,
                "status": BookingStatus.ACTIVE.value,
            }
        ).sort([("start_date", 1), ("end_date", 1)])
        return [self._serialize(doc) async for doc in cursor]

    async def list_all(self) -> list[dict]:
        cursor = self.collection.find({}).sort(
            [("start_date", 1), ("_id", -1)]
        )
        return [self._serialize(doc) async for doc in cursor]

    async def list_by_user(self, user_id: str) -> list[dict]:
        cursor = self.collection.find({"user_id": user_id}).sort(
            [("created_at", -1), ("_id", -1)]
        )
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

    async def update_status(self, booking_id: str, new_status: str) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        await self.collection.update_one(
            {"_id": ObjectId(booking_id)},
            {"$set": {"status": new_status}},
        )
        return await self.find_by_id(booking_id)

    async def mark_issued(self, booking_id: str, issued_at: datetime) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        await self.collection.update_one(
            {"_id": ObjectId(booking_id)},
            {"$set": {"issued_at": issued_at}},
        )
        return await self.find_by_id(booking_id)

    async def complete_booking(
        self,
        booking_id: str,
        actual_return_date_iso: str,
    ) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        await self.collection.update_one(
            {"_id": ObjectId(booking_id)},
            {
                "$set": {
                    "status": BookingStatus.COMPLETED.value,
                    "actual_return_date": actual_return_date_iso,
                }
            },
        )
        return await self.find_by_id(booking_id)