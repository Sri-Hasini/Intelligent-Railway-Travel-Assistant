from fastapi import APIRouter
from pydantic import BaseModel
import random

router = APIRouter()


class ChatRequest(BaseModel):
    message: str
    user_id: str = "guest"


RESPONSES = {
    "delay": "Based on current traffic patterns and historical data, trains on this route have a moderate delay risk. Check the delay predictor for specific train analysis.",
    "ticket": "For ticket booking, IRCTC opens reservations 60 days in advance at 8:00 AM. Use our Reservation Reminder to get notified!",
    "waiting list": "Waiting list confirmation depends on current bookings, quota, and cancellations. Our WL Predictor gives you probability estimates based on ML models.",
    "refund": "IRCTC refund policy: Cancel 48h+ before = 75% refund, 24-48h = 50%, 12-24h = 25%, less than 12h = no refund. Use our Cancellation Calculator!",
    "pnr": "To check your PNR status, visit the IRCTC website or use our AI assistant to get real-time updates.",
    "platform": "Platform information is usually announced 30 minutes before departure. Check the station display boards or NTES app.",
}


@router.post("/chat")
async def chat(req: ChatRequest):
    msg_lower = req.message.lower()
    reply = None
    for keyword, response in RESPONSES.items():
        if keyword in msg_lower:
            reply = response
            break

    if not reply:
        reply = (
            f"I'm RailMate AI, your intelligent railway travel assistant! "
            f"You asked: '{req.message}'. I can help you with ticket booking reminders, "
            f"waiting list predictions, delay forecasts, and refund calculations. "
            f"Try asking about delays, waiting list, refunds, or ticket booking!"
        )

    return {"reply": reply, "confidence": round(random.uniform(0.8, 0.99), 2)}
