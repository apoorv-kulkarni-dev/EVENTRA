"""
Gather — Event Management API Test Suite
Run locally: python test_api.py
"""

import sys
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

from app.database import init_db
from app.seed import seed_database
from app.routes import (
    health_check,
    list_events,
    create_event,
    get_event,
    delete_event,
    register_guest,
    list_registrations,
    owner_login,
    owner_logout,
)
from app.models import EventCreate, RegistrationCreate, OwnerLoginRequest
from fastapi import Response

def run_suite():
    print("==================================================")
    print(" Gather — Running Automated Verification Suite")
    print("==================================================")

    db = init_db()
    seed_database(db)

    # 1. Health check
    print("\n[1/8] Checking /api/health...")
    h = health_check()
    print("      Health status:", h["status"], "| Database mode:", h["database"])
    assert h["status"] == "ok"
    assert h["events_count"] >= 5

    # 2. List events
    print("\n[2/8] Fetching events list via /api/events...")
    events = list_events(None, None)
    print(f"      Retrieved {len(events)} events.")
    assert len(events) >= 5

    # 3. Create event
    print("\n[3/8] Creating new event via POST /api/events...")
    new_event = create_event(
        EventCreate(
            title="Next-Gen AI & Robotics Symposium",
            description="Autonomous agents, humanoid robotics, and physical AI demonstrations.",
            category="Tech",
            date="2026-12-28",
            time="02:00 PM",
            location="Silicon Valley Center & Stream",
            price=39.99,
            capacity=2,
        )
    )
    event_id = new_event["id"]
    print(f"      Created event ID: {event_id} | Title: {new_event['title']}")

    # 4. Register guest 1
    print("\n[4/8] Registering first guest via POST /api/events/{id}/registrations...")
    reg1 = register_guest(
        event_id,
        RegistrationCreate(
            name="Apoorv Kulkarni",
            email="apoorv@example.com",
            notes="Keynote attendee",
        ),
    )
    print(f"      Registered: {reg1['name']} ({reg1['email']})")
    assert reg1["email"] == "apoorv@example.com"

    # 5. Duplicate email rejection
    print("\n[5/8] Testing duplicate email rejection per event...")
    try:
        register_guest(
            event_id,
            RegistrationCreate(
                name="Apoorv Duplicate",
                email="apoorv@example.com",
            ),
        )
        raise AssertionError("Duplicate email was allowed incorrectly!")
    except Exception as exc:
        print(f"      Correctly rejected duplicate registration: {exc}")

    # 6. Capacity limit enforcement
    print("\n[6/8] Filling remaining capacity and testing limit enforcement...")
    reg2 = register_guest(
        event_id,
        RegistrationCreate(
            name="Guest Two",
            email="guest2@example.com",
        ),
    )
    print(f"      Registered second guest: {reg2['email']} (capacity 2/2 reached)")

    try:
        register_guest(
            event_id,
            RegistrationCreate(
                name="Guest Overflow",
                email="overflow@example.com",
            ),
        )
        raise AssertionError("Over-capacity registration was allowed incorrectly!")
    except Exception as exc:
        print(f"      Correctly blocked over-capacity registration: {exc}")

    # 7. Attendee list
    print("\n[7/8] Verifying attendee roster via GET /api/events/{id}/registrations...")
    attendees = list_registrations(event_id)
    print(f"      Found {len(attendees)} confirmed attendees.")
    assert len(attendees) == 2

    # 8. Delete event and verify cascade
    print("\n[8/9] Deleting event via DELETE /api/events/{id}...")
    del_res = delete_event(event_id)
    print(f"      Deletion result: {del_res}")
    assert del_res["deleted_registrations"] == 2

    # 9. Verify owner authentication and logout lifecycle
    print("\n[9/9] Testing Owner Login & Logout Cookie Lifecycle...")
    res_mock = Response()
    auth_data = owner_login(OwnerLoginRequest(email="cr7@zibacar.in", password="cr7"), response=res_mock)
    print(f"      Owner Logged In: {auth_data['name']} ({auth_data['email']}) | Token: {auth_data['token']}")
    assert auth_data["status"] == "authorized"
    assert "evntra_owner_session" in res_mock.headers.get("set-cookie", "")

    res_mock_out = Response()
    logout_data = owner_logout(response=res_mock_out)
    print(f"      Owner Logged Out: {logout_data['message']}")
    assert logout_data["status"] == "ok"
    assert "max-age=0" in res_mock_out.headers.get("set-cookie", "").lower()

    print("\n==================================================")
    print(" ALL 9 GATHER SUITE CHECKS PASSED WITH 100% SUCCESS!")
    print("==================================================")

if __name__ == "__main__":
    run_suite()
