import re
from bson import ObjectId


class EquipmentRepository:
    def __init__(self, db):
        self.collection = db["equipment"]

    @staticmethod
    def _serialize(doc: dict | None) -> dict | None:
        if not doc:
            return None
        return {
            "id": str(doc["_id"]),
            "name": doc["name"],
            "category_id": doc["category_id"],
            "daily_price": doc["daily_price"],
            "description": doc.get("description"),
            "image_url": doc.get("image_url"),
            "status": doc["status"],
        }

    async def list_filtered(
        self,
        category_id: str | None = None,
        status: str | None = None,
        search: str | None = None,
        min_price: float | None = None,
        max_price: float | None = None,
        exclude_ids: set[str] | None = None,
        exclude_statuses: list[str] | None = None,
    ) -> list[dict]:
        query: dict = {}

        if category_id:
            query["category_id"] = category_id
        if status:
            query["status"] = status
        elif exclude_statuses:
            query["status"] = {"$nin": exclude_statuses}
        if search:
            query["name"] = {"$regex": re.escape(search.strip()), "$options": "i"}
        if min_price is not None or max_price is not None:
            price_filter: dict = {}
            if min_price is not None:
                price_filter["$gte"] = min_price
            if max_price is not None:
                price_filter["$lte"] = max_price
            query["daily_price"] = price_filter
        if exclude_ids:
            valid_ids = [
                ObjectId(eq_id) for eq_id in exclude_ids if ObjectId.is_valid(eq_id)
            ]
            if valid_ids:
                query["_id"] = {"$nin": valid_ids}

        cursor = self.collection.find(query).sort("_id", -1)
        return [self._serialize(doc) async for doc in cursor]

    async def find_by_id(self, equipment_id: str) -> dict | None:
        if not ObjectId.is_valid(equipment_id):
            return None
        doc = await self.collection.find_one({"_id": ObjectId(equipment_id)})
        return self._serialize(doc)

    async def count_by_category(self, category_id: str) -> int:
        return await self.collection.count_documents({"category_id": category_id})

    async def create(self, data: dict) -> dict:
        result = await self.collection.insert_one(data)
        data["_id"] = result.inserted_id
        return self._serialize(data)

    async def update(self, equipment_id: str, update_data: dict) -> dict | None:
        if not ObjectId.is_valid(equipment_id):
            return None
        if update_data:
            await self.collection.update_one(
                {"_id": ObjectId(equipment_id)},
                {"$set": update_data},
            )
        return await self.find_by_id(equipment_id)

    async def delete(self, equipment_id: str) -> bool:
        if not ObjectId.is_valid(equipment_id):
            return False
        result = await self.collection.delete_one({"_id": ObjectId(equipment_id)})
        return result.deleted_count > 0