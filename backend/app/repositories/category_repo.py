import re
from bson import ObjectId


class CategoryRepository:
    def __init__(self, db):
        self.collection = db["categories"]

    @staticmethod
    def _serialize(doc: dict | None) -> dict | None:
        if not doc:
            return None
        return {
            "id": str(doc["_id"]),
            "name": doc["name"],
            "description": doc.get("description"),
        }

    async def list_all(self) -> list[dict]:
        cursor = self.collection.find().sort("name", 1)
        return [self._serialize(doc) async for doc in cursor]

    async def find_by_id(self, category_id: str) -> dict | None:
        if not ObjectId.is_valid(category_id):
            return None
        doc = await self.collection.find_one({"_id": ObjectId(category_id)})
        return self._serialize(doc)

    async def find_by_name(self, name: str) -> dict | None:
        pattern = f"^{re.escape(name.strip())}$"
        doc = await self.collection.find_one({"name": {"$regex": pattern, "$options": "i"}})
        return self._serialize(doc)

    async def create(self, data: dict) -> dict:
        result = await self.collection.insert_one(data)
        data["_id"] = result.inserted_id
        return self._serialize(data)

    async def delete(self, category_id: str) -> bool:
        if not ObjectId.is_valid(category_id):
            return False
        result = await self.collection.delete_one({"_id": ObjectId(category_id)})
        return result.deleted_count > 0