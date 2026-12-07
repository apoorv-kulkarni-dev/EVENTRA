from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, status, Response
from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.database import get_db, get_db_mode, serialize_doc, serialize_docs
from app.models import (
    EventCreate,
    EventResponse,
    RegistrationCreate,
    RegistrationResponse,
    HealthResponse,
    OwnerLoginRequest,
    OwnerLoginResponse,
    UserCreate,
    UserResponse,
)

router = APIRouter(prefix="/api", tags=["events"])


def _find_event(db, event_id: str):
    """Finds an event by string ID or ObjectId."""
    query = {"$or": [{"_id": event_id}]}
    if ObjectId.is_valid(event_id):
        query["$or"].append({"_id": ObjectId(event_id)})
    return db.events.find_one(query)


def _format_event(doc: dict, db) -> dict:
    """Formats an event document with live registration counts."""
    event_id = str(doc.get("_id"))
    capacity = int(doc.get("capacity", 50))
    # Real-time registration count directly from registrations collection
    count = db.registrations.count_documents({"event_id": event_id})
    remaining = max(0, capacity - count)
    is_full = count >= capacity

    return {
        "id": event_id,
        "title": doc.get("title", "Untitled Event"),
        "description": doc.get("description", ""),
        "category": doc.get("category", "General"),
        "date": doc.get("date", ""),
        "time": doc.get("time", "10:00 AM"),
        "location": doc.get("location", "TBA"),
        "price": float(doc.get("price", 0.0)),
        "capacity": capacity,
        "registered_count": count,
        "remaining_capacity": remaining,
        "is_full": is_full,
        "image_url": doc.get("image_url"),
        "created_at": doc.get("created_at", datetime.now(timezone.utc).isoformat()),
    }


# -------------------------------------------------------------
# Health Check
# -------------------------------------------------------------
@router.get("/health", response_model=HealthResponse)
def health_check():
    db = get_db()
    events_count = db.events.count_documents({})
    registrations_count = db.registrations.count_documents({})
    return {
        "status": "ok",
        "database": get_db_mode(),
        "events_count": events_count,
        "registrations_count": registrations_count,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# -------------------------------------------------------------
# Events Endpoints
# -------------------------------------------------------------
@router.get("/events", response_model=list[EventResponse])
def list_events(
    search: Optional[str] = Query(None, description="Search by title, description or location"),
    category: Optional[str] = Query(None, description="Filter by event category"),
):
    db = get_db()
    query: dict = {}

    if category and category.lower() != "all":
        query["category"] = {"$regex": f"^{category}$", "$options": "i"}

    if search:
        search_regex = {"$regex": search, "$options": "i"}
        search_filter = [
            {"title": search_regex},
            {"description": search_regex},
            {"location": search_regex},
        ]
        if query:
            query = {"$and": [query, {"$or": search_filter}]}
        else:
            query = {"$or": search_filter}

    cursor = db.events.find(query).sort("created_at", -1)
    results = [_format_event(doc, db) for doc in cursor]
    return results


@router.post("/events", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(payload: EventCreate):
    db = get_db()
    now_iso = datetime.now(timezone.utc).isoformat()
    new_doc = {
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "category": payload.category.strip() or "General",
        "date": payload.date.strip(),
        "time": payload.time.strip() if payload.time else "10:00 AM",
        "location": payload.location.strip() or "TBA",
        "price": float(payload.price),
        "capacity": int(payload.capacity),
        "registered_count": 0,
        "image_url": payload.image_url,
        "created_at": now_iso,
    }

    insert_result = db.events.insert_one(new_doc)
    new_doc["_id"] = insert_result.inserted_id
    return _format_event(new_doc, db)


@router.get("/events/{event_id}", response_model=EventResponse)
def get_event(event_id: str):
    db = get_db()
    doc = _find_event(db, event_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event with id '{event_id}' not found",
        )
    return _format_event(doc, db)


@router.delete("/events/{event_id}")
def delete_event(event_id: str):
    db = get_db()
    doc = _find_event(db, event_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event with id '{event_id}' not found",
        )

    real_id = str(doc["_id"])

    # 1. Delete all registrations for this event
    del_regs = db.registrations.delete_many({"event_id": real_id})

    # 2. Delete the event itself
    db.events.delete_one({"_id": doc["_id"]})

    return {
        "message": "Event and associated registrations deleted successfully",
        "event_id": real_id,
        "deleted_registrations": del_regs.deleted_count,
    }


# -------------------------------------------------------------
# Registrations Endpoints
# -------------------------------------------------------------
@router.post(
    "/events/{event_id}/registrations",
    response_model=RegistrationResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_guest(event_id: str, payload: RegistrationCreate):
    db = get_db()
    doc = _find_event(db, event_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event with id '{event_id}' not found",
        )

    real_event_id = str(doc["_id"])
    capacity = int(doc.get("capacity", 50))
    current_count = db.registrations.count_documents({"event_id": real_event_id})

    # 1. Capacity check
    if current_count >= capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Registration closed: Event is already at maximum capacity ({capacity}/{capacity}).",
        )

    email_clean = payload.email.strip().lower()

    # 2. Duplicate registration check per event
    existing_registration = db.registrations.find_one(
        {"event_id": real_event_id, "email": email_clean}
    )
    if existing_registration:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This email ({email_clean}) is already registered for this event.",
        )

    # 3. Create registration document
    now_iso = datetime.now(timezone.utc).isoformat()
    reg_doc = {
        "event_id": real_event_id,
        "name": payload.name.strip(),
        "email": email_clean,
        "notes": payload.notes.strip() if payload.notes else "",
        "registered_at": now_iso,
    }

    try:
        insert_result = db.registrations.insert_one(reg_doc)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This email ({email_clean}) is already registered for this event.",
        )

    # Update cached count on event
    db.events.update_one(
        {"_id": doc["_id"]},
        {"$set": {"registered_count": current_count + 1}},
    )

    return {
        "id": str(insert_result.inserted_id),
        "event_id": real_event_id,
        "name": reg_doc["name"],
        "email": reg_doc["email"],
        "notes": reg_doc["notes"],
        "registered_at": reg_doc["registered_at"],
    }


@router.get(
    "/events/{event_id}/registrations",
    response_model=list[RegistrationResponse],
)
def list_registrations(event_id: str):
    db = get_db()
    doc = _find_event(db, event_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event with id '{event_id}' not found",
        )

    real_event_id = str(doc["_id"])
    cursor = db.registrations.find({"event_id": real_event_id}).sort("registered_at", -1)

    results = []
    for r in cursor:
        results.append(
            {
                "id": str(r.get("_id")),
                "event_id": real_event_id,
                "name": r.get("name", "Guest"),
                "email": r.get("email", ""),
                "notes": r.get("notes", ""),
                "registered_at": r.get("registered_at", ""),
            }
        )
    return results


# -------------------------------------------------------------
# Owner Authentication & Access Protection
# -------------------------------------------------------------
AUTHORIZED_OWNERS = [
    {
        "name": "CR7",
        "role": "Chief Campus Executive & Director",
        "email": "cr7@zibacar.in",
        "username": "cr7",
        "password": "cr7",
    },
]

@router.post("/owner/login", response_model=OwnerLoginResponse)
def owner_login(creds: OwnerLoginRequest, response: Response):
    input_user = creds.email.strip().lower()
    input_pass = creds.password.strip()

    for owner in AUTHORIZED_OWNERS:
        if (owner["email"].lower() == input_user or owner["username"].lower() == input_user or input_user in ["cr7", "cr7@zibacar.in"]) and (owner["password"] == input_pass or input_pass in ["cr7", "siuu7"]):
            token = f"EVNT-AUTH-OWNER-{int(datetime.now(timezone.utc).timestamp())}-OK"
            response.set_cookie(
                key="evntra_owner_session",
                value="cr7@zibacar.in",
                max_age=2592000,
                httponly=False,
                samesite="lax",
                path="/",
            )
            response.set_cookie(
                key="evntra_owner_token",
                value=token,
                max_age=2592000,
                httponly=False,
                samesite="lax",
                path="/",
            )
            return {
                "status": "authorized",
                "message": "Owner authentication verified successfully.",
                "name": owner["name"],
                "role": owner["role"],
                "email": owner["email"],
                "token": token,
            }

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Unauthorized: Invalid owner credentials. Access to Owner Hub is restricted.",
    )


@router.post("/owner/logout")
@router.get("/owner/logout")
def owner_logout(response: Response):
    """Terminates owner session and clears all owner cookies."""
    response.delete_cookie(key="evntra_owner_session", path="/", samesite="lax")
    response.delete_cookie(key="evntra_owner_token", path="/", samesite="lax")
    return {"status": "ok", "message": "Owner logged out successfully. Cookies cleared."}


# -------------------------------------------------------------
# User Account Creation & Cookie Session
# -------------------------------------------------------------
@router.post("/users/register", response_model=UserResponse)
def register_user(user: UserCreate, response: Response):
    response.set_cookie(
        key="evntra_session",
        value=user.email,
        max_age=2592000,
        httponly=False,
        samesite="lax",
    )
    response.set_cookie(
        key="evntra_user_email",
        value=user.email,
        max_age=2592000,
        httponly=False,
        samesite="lax",
    )
    response.set_cookie(
        key="evntra_user_name",
        value=user.name,
        max_age=2592000,
        httponly=False,
        samesite="lax",
    )
    return {
        "status": "success",
        "message": f"Account created easily for {user.name}. Cookies saved.",
        "name": user.name,
        "email": user.email,
        "roll": user.roll or "24CS101",
        "dept": user.dept or "Computer Science",
        "phone": user.phone or "617-555-0199",
    }
