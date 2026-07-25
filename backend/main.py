from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db, db
from routes import auth, reminders, predictions, cancellation, ai_chat

# Initialize SQLite/PostgreSQL Database
init_db()

app = FastAPI(
    title="Intelligent Railway Travel Assistant API",
    description="Backend API powered by FastAPI & Scikit-Learn for Team Iron Minds Hackathon Project",
    version="1.0.0"
)

# CORS Middleware setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Routers
app.include_router(auth.router)
app.include_router(reminders.router)
app.include_router(predictions.router)
app.include_router(cancellation.router)
app.include_router(ai_chat.router)

@app.get("/")
def root():
    return {
        "status": "ONLINE",
        "app": "Intelligent Railway Travel Assistant",
        "team": "Iron Minds",
        "members": ["K. Subramanyam", "T. Aravind Sai Kumar", "P. Varun Kumar", "S. Sri Hasini"],
        "docs_url": "/docs"
    }

@app.get("/api/db-check")
def db_check():
    try:
        # Ping the database
        db.command("ping")
        return {"status": "success", "message": "Successfully connected to MongoDB!"}
    except Exception as e:
        return {"status": "error", "message": f"MongoDB connection failed: {str(e)}"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
