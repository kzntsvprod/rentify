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
            "start_date": doc["start_date"],
            "end_date": doc["end_date"],
            "total_price": doc.get("total_price"),
            "status": doc["status"],
            "actual_return_date": doc.get("actual_return_date"),
            "created_at": doc.get("created_at"),
        }

    async def list_active(self) -> list[dict]:
        cursor = self.collection.find({"status": "ACTIVE"})
        return [self._serialize(doc) async for doc in cursor]