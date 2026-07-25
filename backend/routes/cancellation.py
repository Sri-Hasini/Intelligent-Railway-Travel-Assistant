from fastapi import APIRouter, Depends
from pydantic import BaseModel
from database import get_db
from ml_engine import calculate_cancellation_refund
from datetime import datetime

router = APIRouter(prefix="/api/cancellation", tags=["Cancellation Calculator"])

class CancellationRequest(BaseModel):
    total_fare: float
    ticket_type: str
    status: str
    hours_before_departure: float

@router.post("/calculate")
def calculate_cancellation_endpoint(payload: CancellationRequest, db = Depends(get_db)):
    res = calculate_cancellation_refund(
        total_fare=payload.total_fare,
        ticket_type=payload.ticket_type,
        status=payload.status,
        hours_before_departure=payload.hours_before_departure
    )
    
    if "error" not in res:
        record = {
            "total_fare": payload.total_fare,
            "ticket_type": payload.ticket_type,
            "status": payload.status,
            "hours_before_departure": payload.hours_before_departure,
            "cancellation_charge": res['cancellation_charge'],
            "refund_amount": res['refund_amount'],
            "deduction_percentage": res['deduction_percentage'],
            "created_at": datetime.utcnow()
        }
        db.cancellation_calculations.insert_one(record)
        
    return res
