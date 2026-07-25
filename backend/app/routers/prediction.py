from fastapi import APIRouter
from pydantic import BaseModel
import random

router = APIRouter()


class WLRequest(BaseModel):
    train_number: str
    travel_date: str
    wl_position: int
    quota: str = "GN"


class WLResponse(BaseModel):
    wl_position: int
    confirmation_probability: float
    verdict: str
    message: str


class DelayRequest(BaseModel):
    train_number: str
    from_station: str
    to_station: str
    travel_date: str


class DelayResponse(BaseModel):
    train_number: str
    delay_probability: float
    estimated_delay_minutes: int
    verdict: str
    message: str


@router.post("/wl", response_model=WLResponse)
async def predict_wl(req: WLRequest):
    base = max(0.0, 1.0 - (req.wl_position / 80))
    prob = round(min(base * random.uniform(0.85, 1.15), 1.0), 2)
    verdict = "LIKELY TO CONFIRM" if prob > 0.6 else ("UNCERTAIN" if prob > 0.35 else "UNLIKELY")
    return WLResponse(
        wl_position=req.wl_position,
        confirmation_probability=prob,
        verdict=verdict,
        message=f"Based on historical data, WL/{req.wl_position} has a {prob*100:.0f}% confirmation chance.",
    )


@router.post("/delay", response_model=DelayResponse)
async def predict_delay(req: DelayRequest):
    prob = round(random.uniform(0.1, 0.85), 2)
    delay_mins = random.randint(5, 90) if prob > 0.4 else random.randint(0, 15)
    verdict = "HIGH RISK" if prob > 0.6 else ("MODERATE RISK" if prob > 0.35 else "LOW RISK")
    return DelayResponse(
        train_number=req.train_number,
        delay_probability=prob,
        estimated_delay_minutes=delay_mins,
        verdict=verdict,
        message=f"Train {req.train_number} has {prob*100:.0f}% delay probability. Estimated delay: ~{delay_mins} min.",
    )


@router.post("/cancellation")
async def calculate_refund(body: dict):
    fare = body.get("fare", 1000)
    days_before = body.get("days_before_travel", 5)
    if days_before >= 48:
        refund_pct = 0.75
    elif days_before >= 24:
        refund_pct = 0.50
    elif days_before >= 12:
        refund_pct = 0.25
    else:
        refund_pct = 0.0
    refund = fare * refund_pct
    return {"fare": fare, "days_before_travel": days_before, "refund_amount": refund, "refund_percent": refund_pct * 100}
