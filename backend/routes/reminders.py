from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timedelta
from dateutil import parser as dateparser
from database import get_db
from ml_engine import calculate_arp

router = APIRouter(prefix="/api/reminders", tags=["Reminders"])

class ReminderCreate(BaseModel):
    source_station: str
    destination_station: str
    journey_date: str
    train_number: Optional[str] = None
    reminder_time: Optional[str] = "08:00 AM"

class ReminderResponse(BaseModel):
    id: str
    source_station: str
    destination_station: str
    journey_date: str
    train_number: Optional[str]
    reservation_opening_date: str
    reminder_time: str
    status: str

class ARPRequest(BaseModel):
    journey_date: str

@router.post("/calculate-arp")
def calculate_arp_endpoint(payload: ARPRequest):
    """
    Calculate ARP booking opening date and reminder date.

    Logic (with example):
      - Journey date     : 24 September 2026
      - ARP              : 60 days
      - Booking opens    : 24 Sep − 60 days = 26 July 2026 at 08:00 AM
      - Reminder date    : 1 day before booking opens = 25 July 2026
      - Today            : 25 July 2026
      - Days until booking opens   : 1
      - Days until reminder fires  : 0 (reminder fires TODAY!)
    """
    try:
        journey_date_str = payload.journey_date
        arp_days = 60

        j_date = dateparser.parse(journey_date_str).date()
        today = datetime.now().date()

        # Booking opening date (ARP days before journey)
        booking_open_date = j_date - timedelta(days=arp_days)
        booking_open_formatted = f"{booking_open_date.strftime('%d %B %Y')} at 08:00 AM IST"

        # Days from today until booking opens
        days_until_booking = (booking_open_date - today).days

        # Reminder date = 1 day BEFORE booking opens so user can prepare
        reminder_date = booking_open_date - timedelta(days=1)
        reminder_formatted = f"{reminder_date.strftime('%d %B %Y')} at 08:00 AM IST"
        days_until_reminder = (reminder_date - today).days

        # Tatkal dates
        tatkal_date = j_date - timedelta(days=1)
        tatkal_ac_str = f"{tatkal_date.strftime('%d %B %Y')} at 10:00 AM IST"
        tatkal_non_ac_str = f"{tatkal_date.strftime('%d %B %Y')} at 11:00 AM IST"

        # Build human-readable message
        if days_until_booking > 1:
            message = f"Booking opens in {days_until_booking} days on {booking_open_date.strftime('%d %b %Y')} at 8:00 AM. We'll remind you 1 day before!"
        elif days_until_booking == 1:
            message = f"Booking opens TOMORROW ({booking_open_date.strftime('%d %b %Y')}) at 8:00 AM! Get ready to book your tickets."
        elif days_until_booking == 0:
            message = f"Booking is OPEN NOW! Rush to IRCTC and book your ticket for {j_date.strftime('%d %b %Y')}."
        else:
            message = f"Booking already opened on {booking_open_date.strftime('%d %b %Y')}. You can book now on IRCTC."

        # Reminder status
        if days_until_reminder > 0:
            reminder_message = f"⏰ Reminder set! You'll be alerted on {reminder_date.strftime('%d %b %Y')} — 1 day before booking opens."
        elif days_until_reminder == 0:
            reminder_message = f"🔔 Reminder fires TODAY! Booking opens tomorrow ({booking_open_date.strftime('%d %b %Y')}) at 8:00 AM."
        else:
            reminder_message = f"✅ Reminder already passed. Booking is open — go book now!"

        return {
            "journey_date": j_date.strftime('%Y-%m-%d'),
            "journey_date_formatted": j_date.strftime('%d %B %Y'),
            "booking_opens": booking_open_formatted,
            "booking_open_date": booking_open_date.strftime('%Y-%m-%d'),
            "days_until_booking": max(0, days_until_booking),
            "reminder_date": reminder_date.strftime('%Y-%m-%d'),
            "reminder_date_formatted": reminder_formatted,
            "days_until_reminder": max(0, days_until_reminder),
            "reminder_message": reminder_message,
            "tatkal_ac_opening": tatkal_ac_str,
            "tatkal_sleeper_opening": tatkal_non_ac_str,
            "message": message,
            "status": "OPEN_NOW" if days_until_booking <= 0 else "OPENS_SOON",
            "arp_days": arp_days,
        }
    except Exception as e:
        return {"error": f"Invalid date format: {str(e)}"}

@router.post("/", response_model=ReminderResponse)
def create_reminder(payload: ReminderCreate, db = Depends(get_db)):
    arp_res = calculate_arp(payload.journey_date)
    open_date = arp_res.get("reservation_opening_date", payload.journey_date) if isinstance(arp_res, dict) else payload.journey_date
    
    new_rem = {
        "source_station": payload.source_station,
        "destination_station": payload.destination_station,
        "journey_date": payload.journey_date,
        "train_number": payload.train_number,
        "reservation_opening_date": open_date,
        "reminder_time": payload.reminder_time,
        "status": "ACTIVE"
    }
    result = db.reminders.insert_one(new_rem)
    new_rem["id"] = str(result.inserted_id)
    return new_rem

@router.get("/", response_model=List[ReminderResponse])
def list_reminders(db = Depends(get_db)):
    reminders = list(db.reminders.find())
    for r in reminders:
        r["id"] = str(r["_id"])
    return reminders

@router.delete("/{reminder_id}")
def delete_reminder(reminder_id: str, db = Depends(get_db)):
    try:
        rid = int(reminder_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid reminder ID")
        
    result = db.reminders.delete_one({"id": rid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Reminder not found")
    return {"message": "Reminder deleted successfully"}
