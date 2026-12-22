import os
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
MONGODB_DB = os.getenv("MONGODB_DB", "mit_student_outpass")

_client: AsyncIOMotorClient | None = None


def get_database() -> AsyncIOMotorDatabase:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(MONGODB_URI)
    return _client[MONGODB_DB]


async def ensure_indexes() -> None:
    db = get_database()
    await db.students.create_index("registerNumber", unique=True)
    await db.students.create_index("email", unique=True)
    await db.outpasses.create_index("outpassId", unique=True)
    await db.outpasses.create_index([("studentId", 1), ("createdAt", -1)])
    await db.holiday_periods.create_index("id", unique=True)
    await db.holiday_declarations.create_index(
        [("studentId", 1), ("periodId", 1)], unique=True
    )


async def close_database() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None
