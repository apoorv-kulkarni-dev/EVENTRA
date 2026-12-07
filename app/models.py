from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field, EmailStr

class EventCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=150, description="Title of the event")
    description: str = Field(default="", max_length=2000, description="Event description")
    category: str = Field(default="Tech", max_length=50, description="Category of the event")
    date: str = Field(..., description="Event date (e.g. YYYY-MM-DD or readable string)")
    time: Optional[str] = Field(default="10:00 AM", description="Event start time")
    location: str = Field(default="Main Hall / Virtual", max_length=200, description="Venue or online link")
    price: float = Field(default=0.0, ge=0, description="Ticket price in USD")
    capacity: int = Field(default=50, ge=1, le=50000, description="Maximum attendee capacity")
    image_url: Optional[str] = Field(default=None, description="Optional banner image URL")

class EventResponse(BaseModel):
    id: str
    title: str
    description: str = ""
    category: str = "Tech"
    date: str
    time: Optional[str] = "10:00 AM"
    location: str = "TBA"
    price: float = 0.0
    capacity: int = 50
    registered_count: int = 0
    remaining_capacity: int = 50
    is_full: bool = False
    image_url: Optional[str] = None
    created_at: str

class RegistrationCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100, description="Full name of guest")
    email: EmailStr = Field(..., description="Email address for ticket and updates")
    notes: Optional[str] = Field(default="", max_length=500, description="Optional notes or dietary requests")

class RegistrationResponse(BaseModel):
    id: str
    event_id: str
    name: str
    email: str
    notes: Optional[str] = ""
    registered_at: str

class HealthResponse(BaseModel):
    status: str
    database: str
    events_count: int
    registrations_count: int
    timestamp: str

class OwnerLoginRequest(BaseModel):
    email: str
    password: str

class OwnerLoginResponse(BaseModel):
    status: str
    message: str
    name: str
    role: str
    email: str
    token: str

class UserCreate(BaseModel):
    name: str = Field(default="ZEAL Zibacar Student", max_length=100)
    email: EmailStr
    roll: Optional[str] = "24CS101"
    dept: Optional[str] = "Computer Science"
    phone: Optional[str] = "617-555-0199"
    password: Optional[str] = "user123"

class UserResponse(BaseModel):
    status: str
    message: str
    name: str
    email: str
    roll: str
    dept: str
    phone: str
