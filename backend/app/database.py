import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI")
DB_NAME = os.getenv("DB_NAME", "rentify")

client: AsyncIOMotorClient | None = None


def get_database():
    return client[DB_NAME]


async def connect_to_mongo():
    global client
    if not MONGODB_URI:
        raise ValueError("MONGODB_URI не знайдено у файлі .env")
    client = AsyncIOMotorClient(MONGODB_URI)
    await client.admin.command("ping")
    print("MongoDB підключено успішно!")


async def close_mongo_connection():
    global client
    if client:
        client.close()