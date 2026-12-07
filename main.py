import sys
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

# Ensure utf-8 output on Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

load_dotenv()

from app.database import init_db, get_db
from app.seed import seed_database
from app.routes import router as api_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Connect to DB and seed initial data if needed
    db = init_db()
    seed_database(db)
    yield
    # Shutdown logic if any

app = FastAPI(
    title="Gather — Event Management",
    description="A full-stack event organizer dashboard built with FastAPI, MongoDB, and a responsive browser interface.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# Enable CORS for developer ease
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routes
app.include_router(api_router)

# Ensure static directory exists
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
if not os.path.exists(STATIC_DIR):
    os.makedirs(STATIC_DIR, exist_ok=True)

# Mount static assets
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

def resolve_file(filename: str):
    """Find file in static directory or fallback to project root."""
    static_file = os.path.join(STATIC_DIR, filename)
    if os.path.exists(static_file):
        return static_file
    root_file = os.path.join(BASE_DIR, filename)
    if os.path.exists(root_file):
        return root_file
    return None

@app.get("/", include_in_schema=False)
@app.get("/index", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
async def serve_index():
    path = resolve_file("index.html")
    if path:
        return FileResponse(path)
    return {
        "message": "Gather API is running. Create static/index.html to view the dashboard.",
        "docs": "/docs",
        "api": "/api/events",
        "health": "/api/health",
    }

@app.get("/owner", include_in_schema=False)
@app.get("/owner/", include_in_schema=False)
@app.get("/owner.html", include_in_schema=False)
@app.get("/admin", include_in_schema=False)
@app.get("/admin/", include_in_schema=False)
@app.get("/admin.html", include_in_schema=False)
async def serve_owner():
    path = resolve_file("owner.html")
    if path:
        return FileResponse(path)
    index_path = resolve_file("index.html")
    if index_path:
        return FileResponse(index_path)
    return {"message": "Owner portal not found. Please ensure owner.html exists."}

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8000"))
    host = os.getenv("HOST", "127.0.0.1")
    print(f"\n=======================================================")
    print(f" Gather — Event Management Dashboard")
    print(f" Server running at: http://{host}:{port}")
    print(f" Interactive Swagger API Docs: http://{host}:{port}/docs")
    print(f" Health check: http://{host}:{port}/api/health")
    print(f"=======================================================\n")
    uvicorn.run("main:app", host=host, port=port, reload=True)
