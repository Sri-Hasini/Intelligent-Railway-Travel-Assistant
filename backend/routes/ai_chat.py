from fastapi import APIRouter
from pydantic import BaseModel
from ai_agent import process_ai_chat_query

router = APIRouter(prefix="/api/ai-agent", tags=["RailMate AI Agent"])

class ChatMessagePayload(BaseModel):
    message: str
    user_id: str = "guest"

@router.post("/chat")
def ai_chat_endpoint(payload: ChatMessagePayload):
    return process_ai_chat_query(payload.message, user_id=payload.user_id)

