from bson import ObjectId


class UserRepository:
    def __init__(self, db):
        self.collection = db["users"]

    @staticmethod
    def _serialize(doc: dict | None) -> dict | None:
        if not doc:
            return None
        return {
            "id": str(doc["_id"]),
            "email": doc["email"],
            "full_name": doc["full_name"],
            "password_hash": doc["password_hash"],
            "role": doc["role"],
        }

    async def find_by_email(self, email: str) -> dict | None:
        doc = await self.collection.find_one({"email": email.lower()})
        return self._serialize(doc)

    async def find_by_id(self, user_id: str) -> dict | None:
        if not ObjectId.is_valid(user_id):
            return None
        doc = await self.collection.find_one({"_id": ObjectId(user_id)})
        return self._serialize(doc)

    async def count_all(self) -> int:
        return await self.collection.count_documents({})

    async def list_all(self) -> list[dict]:
        cursor = self.collection.find().sort("_id", -1)
        return [self._serialize(doc) async for doc in cursor]

    async def create(self, user_data: dict) -> dict:
        result = await self.collection.insert_one(user_data)
        user_data["_id"] = result.inserted_id
        return self._serialize(user_data)

    async def update_role(self, user_id: str, new_role: str) -> dict | None:
        if not ObjectId.is_valid(user_id):
            return None
        await self.collection.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"role": new_role}},
        )
        return await self.find_by_id(user_id)