from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import reminder, prediction, ai_agent, auth

app = FastAPI(title="RailMate AI Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Auth routes
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])

# Feature routes
app.include_router(reminder.router, prefix="/api/reminders", tags=["Reminders"])
app.include_router(prediction.router, prefix="/api/predict", tags=["Prediction"])
app.include_router(ai_agent.router, prefix="/api/ai-agent", tags=["AI Agent"])


@app.get("/")
async def root():
    return {"message": "RailMate AI Backend is running", "version": "1.0.0"}
