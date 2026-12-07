# EVNTRA — ZEAL Zibacar Collegiate Event & Festival Hub 🎓✨

A full-stack collegiate event discovery, registration, and administrative command platform engineered for **ZEAL Zibacar** (*Zeal Institute of Business Administration, Computer Application & Research, Narhe, Pune*).

Built with **FastAPI**, **MongoDB** (with automatic zero-config in-memory mock fallback), **Vanilla JS**, **Tailwind CSS**, and **Lenis Smooth Scroll** in an **EVNTRA Midnight Purple** aesthetic.

---

## 🌟 Key Features

- **Discover Campus Festivals & Events**:
  - Over 29 authentic collegiate festivals across Tech, Cultural, Management, Workshops, and Sports.
  - Category filtering, real-time search, interactive venue tags, and live seat capacity counters.
- **Effortless Student Registration & Cookie Persistence**:
  - Zero-friction student sign-up with smart default fallbacks.
  - Seamless 30-day cookie management (`evntra_session`, `evntra_user_profile`, `evntra_auth_token`).
  - Automatic profile restoration and saved registration history.
  - 1-click sample student auto-fill for testing.
- **Owner Command Center (`/owner`)**:
  - Dedicated administrative dashboard for authorized personnel (`cr7@zibacar.in`).
  - Create, publish, monitor, edit, and delete events.
  - Live venue analytics, revenue calculators, and attendee roster exports.
- **Robust Backend Architecture**:
  - RESTful endpoints built with FastAPI & Pydantic.
  - Multi-guest registration with duplicate prevention per event.
  - Automatic fallback to `mongomock` if local MongoDB is not running.
  - Automated 8-step test suite verifying end-to-end functionality.

---

## 📁 Project Structure

```text
eventora-fullstack/
├── app/
│   ├── database.py       # MongoDB & Mongomock connection manager
│   ├── models.py         # Pydantic schemas for events, users & registrations
│   ├── routes.py         # FastAPI REST endpoints & cookie handlers
│   └── seed.py           # 29 pre-configured ZEAL Zibacar festivals & venues
├── static/
│   ├── index.html        # Public-facing student event discovery portal
│   └── owner.html        # Administrative Owner Command Center
├── index.html            # Root portal entry
├── owner.html            # Root owner entry
├── main.py               # Application entry point & static file mounter
├── test_api.py           # Automated 8-step verification test suite
├── requirements.txt      # Python dependencies
├── .env.example          # Environment variable template
└── .gitignore            # Git ignore configuration
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Python 3.10 or higher
- Git (optional, for cloning & version control)
- MongoDB Community Server (optional — defaults to built-in in-memory mock automatically if MongoDB is not running)

### 2. Clone & Setup

```bash
# Clone the repository
git clone https://github.com/<your-username>/eventora-fullstack.git
cd eventora-fullstack

# Create a virtual environment
python -m venv .venv

# Activate the virtual environment
# On Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# On macOS / Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Environment Configuration

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
*(Default settings connect to `mongodb://localhost:27017/gather` with automatic in-memory fallback).*

### 4. Run the Platform

```bash
uvicorn app.main:app --reload --port 8000
```

- **Student Discovery Portal**: [http://localhost:8000/](http://localhost:8000/)
- **Owner Command Center**: [http://localhost:8000/owner](http://localhost:8000/owner)
- **Interactive Swagger API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Health Check**: [http://localhost:8000/api/health](http://localhost:8000/api/health)

---

## 🧪 Automated Test Suite

Run the full end-to-end verification suite with:

```bash
python test_api.py
```

Checks:
- Health endpoint status & DB mode
- Fetching 29 initial seeded festivals
- Event creation with validation
- Attendee registration & duplicate prevention
- Strict capacity limit enforcement
- Attendee roster retrieval
- Cascade deletion of events and registrations

---

## 🔐 Credentials & Roles

| Role | Email / Identifier | Passcode |
| :--- | :--- | :--- |
| **Administrator (CR7)** | `cr7@zibacar.in` | `cr7` or `siuu7` |
| **Sample Student** | `student@zibacar.in` | Auto-filled via 1-click button |

---

## 📜 License
Developed for collegiate event management at ZEAL Zibacar. Open for educational and institutional use.
