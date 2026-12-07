import os
import logging
from urllib.parse import urlparse
from dotenv import load_dotenv
import pymongo
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError
import mongomock
from bson import ObjectId

load_dotenv()

logger = logging.getLogger("gather.database")
logging.basicConfig(level=logging.INFO)

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017/gather")

db = None
client = None
db_mode = "unknown"

def get_database_name(uri: str) -> str:
    try:
        parsed = urlparse(uri)
        path = parsed.path.lstrip("/")
        if path:
            # Strip query params if any
            return path.split("?")[0]
    except Exception:
        pass
    return "gather"

def init_db():
    global db, client, db_mode
    db_name = get_database_name(MONGODB_URI)

    # 1. Try real MongoDB connection
    try:
        real_client = pymongo.MongoClient(
            MONGODB_URI,
            serverSelectionTimeoutMS=1200,
            connectTimeoutMS=1200,
            socketTimeoutMS=1200,
        )
        # Verify server is actually responding
        real_client.admin.command("ping")
        client = real_client
        db = client[db_name]
        db_mode = "mongodb"
        logger.info(f"[DB] Successfully connected to MongoDB at {MONGODB_URI.split('@')[-1] if '@' in MONGODB_URI else MONGODB_URI}")
    except (ConnectionFailure, ServerSelectionTimeoutError, Exception) as exc:
        logger.warning(
            f"[DB] Could not connect to MongoDB ({exc}). Falling back to in-memory mongomock database. "
            "To use live MongoDB, ensure MongoDB service is running or provide a valid MONGODB_URI in .env."
        )
        mock_client = mongomock.MongoClient()
        client = mock_client
        db = client[db_name]
        db_mode = "mongomock"

    # Ensure unique compound index for registrations (one email per event)
    try:
        db.registrations.create_index([("event_id", 1), ("email", 1)], unique=True)
        db.events.create_index([("created_at", -1)])
    except Exception as e:
        logger.warning(f"[DB] Index creation note: {e}")

    return db

def get_db():
    global db
    if db is None:
        init_db()
    return db

def get_db_mode() -> str:
    global db_mode
    return db_mode

def serialize_doc(doc: dict | None) -> dict | None:
    if not doc:
        return None
    res = dict(doc)
    if "_id" in res:
        res["id"] = str(res["_id"])
        del res["_id"]
    return res

def serialize_docs(cursor) -> list[dict]:
    return [serialize_doc(doc) for doc in cursor if doc]

def to_object_id(id_str: str) -> ObjectId | str:
    try:
        return ObjectId(id_str)
    except Exception:
        return id_str
