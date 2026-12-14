from bson import ObjectId
from pymongo import ReturnDocument


class UserRepository:
    def __init__(self, db):
        self.collection = db["users"]

    @staticmethod
    def _serialize(doc: dict | None, include_password: bool = False) -> dict | None:
        if not doc:
            return None

        data = {
            "id": str(doc["_id"]),
            "email": doc["email"],
            "full_name": doc.get("full_name", ""),
            "role": doc.get("role", "CLIENT"),
            "created_at": doc.get("created_at"),
        }
        if include_password:
            data["password_hash"] = doc.get("password_hash")
        return data

    async def find_by_email(self, email: str) -> dict | None:
        doc = await self.collection.find_one({"email": email.strip().lower()})
        return self._serialize(doc, include_password=True)

    async def find_by_id(self, user_id: str) -> dict | None:
        if not ObjectId.is_valid(user_id):
            return None
        doc = await self.collection.find_one(
            {"_id": ObjectId(user_id)},
            {"password_hash": 0},
        )
        return self._serialize(doc)

    async def count_all(self) -> int:
        return await self.collection.count_documents({})

    async def list_all(self) -> list[dict]:
        cursor = self.collection.find({}, {"password_hash": 0}).sort("_id", -1)
        return [self._serialize(doc) async for doc in cursor]

    async def create(self, user_data: dict) -> dict:
        doc = user_data.copy()
        result = await self.collection.insert_one(doc)
        doc["_id"] = result.inserted_id
        return self._serialize(doc)

    async def update_role(self, user_id: str, new_role: str) -> dict | None:
        if not ObjectId.is_valid(user_id):
            return None
        doc = await self.collection.find_one_and_update(
            {"_id": ObjectId(user_id)},
            {"$set": {"role": new_role}},
            projection={"password_hash": 0},
            return_document=ReturnDocument.AFTER,
        )
        return self._serialize(doc)