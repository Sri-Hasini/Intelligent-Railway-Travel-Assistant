from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional
from database import get_db
from ml_engine import predict_waiting_list, predict_delay_and_risk
from datetime import datetime

router = APIRouter(prefix="/api/predict", tags=["ML Predictions"])

class WLPredictRequest(BaseModel):
    train_number: int
    journey_date: str
    waiting_number: int
    class_type: Optional[str] = "3A"
    quota: Optional[str] = "GN"
    intent_tag: Optional[str] = "CONFIRMED"

class DelayPredictRequest(BaseModel):
    leg1_train: int
    leg2_train: int
    source: str
    transfer_station: str
    destination: str
    journey_date: str
    layover_minutes: Optional[int] = 60

@router.post("/wl")
def predict_wl_endpoint(payload: WLPredictRequest, db = Depends(get_db)):
    res = predict_waiting_list(
        train_number=payload.train_number,
        journey_date_str=payload.journey_date,
        waiting_number=payload.waiting_number,
        class_type=payload.class_type,
        quota=payload.quota,
        intent_tag=payload.intent_tag
    )
    
    if "error" not in res:
        record = {
            "train_number": str(payload.train_number),
            "journey_date": payload.journey_date,
            "waiting_number": payload.waiting_number,
            "class_type": payload.class_type,
            "quota": payload.quota,
            "intent_tag": payload.intent_tag,
            "probability_percentage": res['confirmation_probability'],
            "confidence_score": res['confidence_score'],
            "recommendation": res['recommendation'],
            "created_at": datetime.utcnow()
        }
        db.prediction_history.insert_one(record)
        
    return res

@router.post("/delay")
def predict_delay_endpoint(payload: DelayPredictRequest, db = Depends(get_db)):
    res = predict_delay_and_risk(
        leg1_train=payload.leg1_train,
        leg2_train=payload.leg2_train,
        source=payload.source,
        transfer_station=payload.transfer_station,
        destination=payload.destination,
        journey_date_str=payload.journey_date,
        layover_minutes=payload.layover_minutes
    )
    
    if "error" not in res:
        record = {
            "leg1_train": str(payload.leg1_train),
            "leg2_train": str(payload.leg2_train),
            "transfer_station": payload.transfer_station,
            "layover_minutes": payload.layover_minutes,
            "expected_delay_minutes": res['expected_delay_minutes'],
            "risk_level": res['risk_level'],
            "miss_probability": res['miss_probability'],
            "recommendation": res['recommendation'],
            "created_at": datetime.utcnow()
        }
        db.delay_predictions.insert_one(record)
        
    return res
