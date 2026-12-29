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
            "specs": doc.get("specs") or [],
        }

    async def list_all(self) -> list[dict]:
        cursor = self.collection.find({}).sort("_id", -1)
        return [self._serialize(doc) async for doc in cursor]

    async def list_filtered(
        self,
        category_id: str | None = None,
        status: str | None = None,
        search: str | None = None,
        min_price: float | None = None,
        max_price: float | None = None,
        exclude_ids: set[str] | list[str] | None = None,
        exclude_statuses: list[str] | None = None,
    ) -> list[dict]:
        query: dict = {}

        if category_id:
            query["category_id"] = category_id

        if status:
            query["status"] = status
        elif exclude_statuses:
            query["status"] = {"$nin": list(exclude_statuses)}

        if min_price is not None or max_price is not None:
            price_query: dict = {}
            if min_price is not None:
                price_query["$gte"] = min_price
            if max_price is not None:
                price_query["$lte"] = max_price
            query["daily_price"] = price_query

        if exclude_ids:
            obj_ids = [
                ObjectId(str(eq_id))
                for eq_id in exclude_ids
                if ObjectId.is_valid(str(eq_id))
            ]
            if obj_ids:
                query["_id"] = {"$nin": obj_ids}

        if search and search.strip():
            escaped = re.escape(search.strip())
            query["$or"] = [
                {"name": {"$regex": escaped, "$options": "i"}},
                {"description": {"$regex": escaped, "$options": "i"}},
            ]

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
        doc = data.copy()
        result = await self.collection.insert_one(doc)
        doc["_id"] = result.inserted_id
        return self._serialize(doc)

    async def update(self, equipment_id: str, update_data: dict) -> dict | None:
        if not ObjectId.is_valid(equipment_id):
            return None
        if update_data:
            await self.collection.update_one(
                {"_id": ObjectId(equipment_id)},
                {"$set": update_data},
            )
        return await self.find_by_id(equipment_id)

    async def update_status(self, equipment_id: str, new_status: str) -> dict | None:
        return await self.update(equipment_id, {"status": new_status})

    async def delete(self, equipment_id: str) -> bool:
        if not ObjectId.is_valid(equipment_id):
            return False
        result = await self.collection.delete_one({"_id": ObjectId(equipment_id)})
        return result.deleted_count > 0