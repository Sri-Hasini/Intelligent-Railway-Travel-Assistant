import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import init_db
from routes import auth
from routes import reminders
from routes import predictions
from routes import cancellation
from routes import ai_chat
from routes.trains import router as trains_router
from routes.trains import station_router
import railkit_client


app = FastAPI(
    title="Intelligent Railway Travel Assistant API",
    description=(
        "FastAPI backend for the Intelligent Railway Travel Assistant "
        "developed by Team Iron Minds."
    ),
    version="1.0.0",
)


# -------------------------------------------------------------------
# CORS
# -------------------------------------------------------------------

# The production frontend and backend are served through the same
# Vercel domain, but allowing origins here also makes local development
# straightforward.
#
# You can optionally set FRONTEND_URL in Vercel later.

frontend_url = os.getenv("FRONTEND_URL", "").strip()

allowed_origins = [
    "http://localhost:3000",
    "http://localhost:5173",
]

if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))


app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------------------------------------------------------
# Routers
# -------------------------------------------------------------------

app.include_router(auth.router)
app.include_router(reminders.router)
app.include_router(predictions.router)
app.include_router(cancellation.router)
app.include_router(ai_chat.router)
app.include_router(trains_router)
app.include_router(station_router)


# -------------------------------------------------------------------
# Application startup
# -------------------------------------------------------------------

@app.on_event("startup")
def startup_event():
    """
    Initialize resources required by the application.

    MongoDB itself does not require table creation, but init_db()
    verifies the connection and creates useful indexes.
    """
    try:
        init_db()
        print("[INFO] Application startup completed.")
    except Exception as exc:
        # We log rather than crashing the entire frontend/backend
        # deployment. Database-dependent endpoints will still return
        # appropriate errors if MongoDB is unavailable.
        print(f"[WARN] Database initialization failed: {exc}")

    # The RailKit HTTP client is lazily initialized on first use.
    print("[INFO] RailKit bridge client ready (lazy init).")


@app.on_event("shutdown")
async def shutdown_event():
    """Clean up the RailKit async HTTP client on shutdown."""
    await railkit_client.close_client()
    print("[INFO] RailKit client closed.")


# -------------------------------------------------------------------
# Public routes
# -------------------------------------------------------------------

@app.get("/")
def root():
    return {
        "status": "ONLINE",
        "application": "Intelligent Railway Travel Assistant",
        "team": "Iron Minds",
        "version": "1.0.0",
        "api": "FastAPI",
        "docs": "/docs",
    }


@app.get("/api")
def api_root():
    return {
        "status": "ONLINE",
        "message": "RailMate API is running successfully.",
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "RailMate Backend",
    }


# -------------------------------------------------------------------
# Local development only
# -------------------------------------------------------------------

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
    )