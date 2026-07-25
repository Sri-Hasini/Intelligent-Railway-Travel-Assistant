from fastapi import APIRouter
from pydantic import BaseModel
from datetime import datetime, timedelta

router = APIRouter()


class ARPRequest(BaseModel):
    journey_date: str  # YYYY-MM-DD


class ARPResponse(BaseModel):
    journey_date: str
    booking_opens: str
    days_until_booking: int
    message: str


@router.post("/calculate-arp", response_model=ARPResponse)
async def calculate_arp(req: ARPRequest):
    journey = datetime.strptime(req.journey_date, "%Y-%m-%d")
    booking_opens = journey - timedelta(days=60)
    booking_opens = booking_opens.replace(hour=8, minute=0, second=0)
    days_until = (booking_opens.date() - datetime.now().date()).days

    if days_until > 0:
        msg = f"Booking opens in {days_until} days on {booking_opens.strftime('%d %b %Y at 8:00 AM')}"
    elif days_until == 0:
        msg = "Booking opens TODAY at 8:00 AM!"
    else:
        msg = f"Booking already opened on {booking_opens.strftime('%d %b %Y')}"

    return ARPResponse(
        journey_date=req.journey_date,
        booking_opens=booking_opens.strftime("%Y-%m-%d %H:%M:%S"),
        days_until_booking=days_until,
        message=msg,
    )


@router.get("/")
async def list_reminders():
    return {"reminders": [], "message": "Connect MongoDB to persist reminders"}
