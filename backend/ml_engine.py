import os
import joblib
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from dateutil import parser
import asyncio
from cachetools import TTLCache
import railkit_client

# Load trained ML models or train if missing
MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")
WL_MODEL_PATH = os.path.join(MODEL_DIR, "wl_model.pkl")
DELAY_MODEL_PATH = os.path.join(MODEL_DIR, "delay_model.pkl")

wl_model = None
delay_model = None

def load_models():
    global wl_model, delay_model
    if os.path.exists(WL_MODEL_PATH) and os.path.exists(DELAY_MODEL_PATH):
        try:
            wl_model = joblib.load(WL_MODEL_PATH)
            delay_model = joblib.load(DELAY_MODEL_PATH)
            print("[INFO] Successfully loaded Scikit-Learn ML models.")
        except Exception as e:
            print(f"[WARN] Error loading models: {e}")
            wl_model = None
            delay_model = None
    else:
        print("[INFO] Models not found. Training models dynamically...")
        try:
            from train_models import train_and_save_models
            train_and_save_models()
            wl_model = joblib.load(WL_MODEL_PATH)
            delay_model = joblib.load(DELAY_MODEL_PATH)
        except Exception as err:
            print(f"[WARN] Fallback model initialization error: {err}")

# Load models on import
load_models()

# --- MODULE 1: ARP Reservation Opener ---
def calculate_arp(journey_date_str: str, arp_days: int = 60):
    try:
        j_date = parser.parse(journey_date_str).date()
        open_date = j_date - timedelta(days=arp_days)
        open_datetime_str = f"{open_date.strftime('%d %B %Y')} at 08:00 AM IST"
        tatkal_ac_date = j_date - timedelta(days=1)
        tatkal_ac_str = f"{tatkal_ac_date.strftime('%d %B %Y')} at 10:00 AM IST"
        tatkal_non_ac_str = f"{tatkal_ac_date.strftime('%d %B %Y')} at 11:00 AM IST"
        
        days_until_booking_opens = (open_date - datetime.now().date()).days
        
        return {
            "journey_date": j_date.strftime('%Y-%m-%d'),
            "reservation_opening_date": open_date.strftime('%Y-%m-%d'),
            "reservation_opening_formatted": open_datetime_str,
            "tatkal_ac_opening": tatkal_ac_str,
            "tatkal_sleeper_opening": tatkal_non_ac_str,
            "days_until_opens": max(0, days_until_booking_opens),
            "status": "OPENS_SOON" if days_until_booking_opens > 0 else "OPEN_NOW"
        }
    except Exception as e:
        return {"error": f"Invalid date format: {str(e)}"}

# --- MODULE 2: Waiting List Confirmation ML Engine ---
def predict_waiting_list(train_number: int, journey_date_str: str, waiting_number: int, class_type: str = "3A", quota: str = "GN", intent_tag: str = "CONFIRMED"):
    global wl_model
    try:
        j_date = parser.parse(journey_date_str)
        month = j_date.month
        day_of_week = j_date.weekday()
        is_festival = 1 if month in [1, 10, 11, 12] else 0
        user_intent = 1 if intent_tag.upper() == "CONFIRMED" else 0
        
        input_df = pd.DataFrame([{
            'train_number': train_number,
            'class_type': class_type,
            'quota': quota,
            'waiting_number': waiting_number,
            'month': month,
            'day_of_week': day_of_week,
            'is_festival': is_festival,
            'user_intent_confirm': user_intent
        }])
        
        if wl_model:
            prob_arr = wl_model.predict_proba(input_df)[0]
            probability = float(prob_arr[1] * 100) # Prob of class 1 (Confirmed)
        else:
            # Mathematical fall-through heuristic formula
            base = 100 - (waiting_number * 0.85) - (15 if is_festival else 0) - (10 if quota == 'TQ' else 0)
            probability = float(np.clip(base, 5, 95))
            
        probability = round(probability, 1)
        confidence_score = round(min(0.98, max(0.70, 1.0 - (waiting_number * 0.003))), 2)
        
        if probability >= 75:
            recommendation = "High Probability of Confirmation. Book the ticket."
            decision = "BOOK"
        elif probability >= 45:
            recommendation = "Moderate Chance. Consider booking RAC or alternate trains as backup."
            decision = "BACKUP_RECOMMENDED"
        else:
            recommendation = "Low Probability of Confirmation. High risk of non-clearance. Alternate train advised."
            decision = "DO_NOT_BOOK"
            
        return {
            "train_number": train_number,
            "journey_date": journey_date_str,
            "waiting_number": waiting_number,
            "class_type": class_type,
            "quota": quota,
            "intent_tag": intent_tag,
            "confirmation_probability": probability,
            "confidence_score": confidence_score,
            "recommendation": recommendation,
            "decision": decision
        }
    except Exception as e:
        return {"error": f"WL prediction failed: {str(e)}"}

# --- MODULE 3: Multi-Leg Delay & Layover Risk ML Engine ---
def predict_delay_and_risk(leg1_train: int, leg2_train: int, source: str, transfer_station: str, destination: str, journey_date_str: str, layover_minutes: int = 60):
    global delay_model
    try:
        j_date = parser.parse(journey_date_str)
        month = j_date.month
        day_of_week = j_date.weekday()
        is_winter = 1 if month in [12, 1] else 0
        
        input_df = pd.DataFrame([{
            'train_number': leg1_train,
            'source': source,
            'destination': transfer_station,
            'month': month,
            'day_of_week': day_of_week,
            'is_winter_fog': is_winter
        }])
        
        if delay_model:
            predicted_delay = float(delay_model.predict(input_df)[0])
        else:
            predicted_delay = float(25.0 + (30 if is_winter else 0))
            
        expected_delay = round(max(0, predicted_delay), 0)
        
        # Calculate risk based on layover buffer vs expected delay
        buffer_remaining = layover_minutes - expected_delay
        
        if buffer_remaining >= 45:
            risk_level = "SAFE"
            miss_prob = round(float(np.clip(10 - (buffer_remaining * 0.1), 1, 15)), 1)
            recommendation = f"Connection is safe. Expected delay is ~{int(expected_delay)} mins with a healthy {int(layover_minutes)} mins layover buffer at {transfer_station}."
        elif buffer_remaining >= 15:
            risk_level = "MEDIUM RISK"
            miss_prob = round(float(np.clip(40 + (expected_delay * 0.5), 20, 60)), 1)
            recommendation = f"Moderate risk. Leg 1 train may be delayed by ~{int(expected_delay)} mins, leaving only ~{int(buffer_remaining)} mins to change trains at {transfer_station}."
        else:
            risk_level = "HIGH RISK"
            miss_prob = round(float(np.clip(75 + (expected_delay * 0.3), 65, 95)), 1)
            recommendation = f"High risk of missing second train! Expected delay (~{int(expected_delay)} mins) exceeds or severely pinches your {int(layover_minutes)} mins layover at {transfer_station}. Consider an earlier first train or longer layover."
            
        return {
            "leg1_train": leg1_train,
            "leg2_train": leg2_train,
            "source": source,
            "transfer_station": transfer_station,
            "destination": destination,
            "journey_date": journey_date_str,
            "layover_minutes": layover_minutes,
            "expected_delay_minutes": int(expected_delay),
            "miss_probability": miss_prob,
            "risk_level": risk_level,
            "recommendation": recommendation
        }
    except Exception as e:
        return {"error": f"Delay prediction failed: {str(e)}"}

# --- MODULE 4: Railway Ticket Cancellation Charge Calculator ---
def calculate_cancellation_refund(total_fare: float, ticket_type: str, status: str, hours_before_departure: float):
    """
    Indian Railways Official Refund Rules Implementation:
    1. Flat Charges (>48 hours before departure):
       - 1A / Executive: ₹240 + 5% GST
       - 2A / First Class: ₹200 + 5% GST
       - 3A / 3E / Chair Car: ₹180 + 5% GST
       - Sleeper (SL): ₹120 (No GST)
       - Second Seating (2S): ₹60 (No GST)
    2. Between 48 hours and 12 hours before departure:
       - 25% of total fare (subject to minimum flat charge above) + GST on AC
    3. Between 12 hours and 4 hours (or chart preparation):
       - 50% of total fare (subject to minimum flat charge above) + GST on AC
    4. Less than 4 hours before departure or after chart preparation:
       - Confirmed: 0% Refund (₹0)
       - RAC / Waitlist (WL): Flat clerkage fee ₹60 deducted
    """
    try:
        t_type = ticket_type.upper().strip()
        t_status = status.upper().strip()
        
        charge = 0.0
        reason = ""
        
        if t_type == 'TATKAL':
            charge = total_fare
            reason = "Tatkal tickets are generally non-refundable."
        elif t_status in ['RAC', 'WL', 'WAITLIST', 'WAITING']:
            charge = 60.0
            reason = "Flat RAC/Waitlist clerkage fee of ₹60 per passenger."
        else: # Confirmed
            is_ac = (t_type == 'AC')
            
            if hours_before_departure > 48:
                charge = 240.0 if is_ac else 120.0
                reason = f"Standard flat cancellation fee (>48 hrs prior) for {t_type} class."
            elif 12 < hours_before_departure <= 48:
                min_charge = 240.0 if is_ac else 120.0
                charge = max(min_charge, total_fare * 0.25)
                reason = "25% deduction rule (between 12 and 48 hrs prior to departure)."
            elif 4 <= hours_before_departure <= 12:
                min_charge = 240.0 if is_ac else 120.0
                charge = max(min_charge, total_fare * 0.50)
                reason = "50% deduction rule (between 4 and 12 hrs prior to departure)."
            else:
                charge = total_fare
                reason = "0% refund rule (less than 4 hours before departure)."
                
        # Calculate final deductions
        total_deduction = round(min(charge, total_fare), 2)
        refund_amount = round(max(0.0, total_fare - total_deduction), 2)
        deduction_percentage = round((total_deduction / total_fare) * 100, 1) if total_fare > 0 else 0.0
        
        return {
            "total_fare": total_fare,
            "ticket_type": t_type,
            "status": t_status,
            "hours_before_departure": hours_before_departure,
            "cancellation_charge": round(charge, 2),
            "total_deduction": total_deduction,
            "refund_amount": refund_amount,
            "deduction_percentage": deduction_percentage,
            "reason": reason
        }
    except Exception as e:
        return {"error": f"Cancellation calculation failed: {str(e)}"}

# --- MODULE 5: Live-Data-Aware Delay Prediction ---
def predict_delay_with_live_data(
    train_number: int,
    source: str,
    destination: str,
    journey_date_str: str,
    current_live_delay: int = 0,
):
    """
    Enhanced delay prediction that blends the historical ML model
    output with real-time delay data from RailKit's trackTrain.

    When live delay data is available, it receives 60% weight
    because current conditions are more predictive than historical
    averages alone.
    """
    global delay_model
    try:
        j_date = parser.parse(journey_date_str)
        month = j_date.month
        day_of_week = j_date.weekday()
        is_winter = 1 if month in [12, 1] else 0

        input_df = pd.DataFrame([{
            'train_number': train_number,
            'source': source,
            'destination': destination,
            'month': month,
            'day_of_week': day_of_week,
            'is_winter_fog': is_winter
        }])

        if delay_model:
            ml_predicted = float(delay_model.predict(input_df)[0])
        else:
            ml_predicted = float(25.0 + (30 if is_winter else 0))

        ml_predicted = max(0, ml_predicted)

        # Blend live data with ML prediction
        if current_live_delay > 0:
            # Live data gets more weight — it reflects current conditions
            blended_delay = (ml_predicted * 0.4) + (current_live_delay * 0.6)
            data_source = "blended (40% historical ML + 60% live)"
        else:
            blended_delay = ml_predicted
            data_source = "historical ML model only"

        expected_delay = round(blended_delay, 0)

        return {
            "train_number": train_number,
            "source": source,
            "destination": destination,
            "journey_date": journey_date_str,
            "ml_predicted_delay": round(ml_predicted, 0),
            "current_live_delay": current_live_delay,
            "expected_delay_minutes": int(expected_delay),
            "data_source": data_source,
        }
    except Exception as e:
        return {"error": f"Live delay prediction failed: {str(e)}"}


# --- MODULE 6: Live-Availability-Aware WL Prediction ---
def predict_wl_with_live_availability(
    train_number: int,
    journey_date_str: str,
    class_type: str = "3A",
    quota: str = "GN",
    availability_text: str = "",
    availability_count: int = 0,
):
    """
    Enhanced WL prediction that uses live availability data from
    RailKit's getAvailability to improve confirmation probability.

    If the live data shows AVAILABLE seats, probability is high.
    If it shows a WL position, that's used instead of a user guess.
    """
    import re

    try:
        # Parse the availability text to extract real status
        avail_upper = availability_text.upper().strip()
        live_wl_position = None
        is_confirmed = False

        if "AVAILABLE" in avail_upper:
            # Seats are available — high confirmation probability
            is_confirmed = True
            match = re.search(r"(\d+)", avail_upper)
            available_seats = int(match.group(1)) if match else 0

        elif "RAC" in avail_upper:
            match = re.search(r"(\d+)", avail_upper)
            live_wl_position = int(match.group(1)) if match else 5

        elif "WL" in avail_upper or "GNWL" in avail_upper or "PQWL" in avail_upper:
            match = re.search(r"(\d+)", avail_upper)
            live_wl_position = int(match.group(1)) if match else 30

        elif "REGRET" in avail_upper or "NOT AVAILABLE" in avail_upper:
            live_wl_position = 999  # Effectively impossible

        # Use live WL position if we got one, else fall back
        waiting_number = live_wl_position if live_wl_position is not None else 30

        if is_confirmed:
            probability = 98.0
            confidence_score = 0.99
            recommendation = "Seats are currently AVAILABLE. Book immediately."
            decision = "BOOK_NOW"
            data_source = "live availability (confirmed)"
        else:
            # Use the existing ML model with the live WL position
            result = predict_waiting_list(
                train_number=train_number,
                journey_date_str=journey_date_str,
                waiting_number=waiting_number,
                class_type=class_type,
                quota=quota,
                intent_tag="CONFIRMED",
            )

            if "error" in result:
                return result

            probability = result["confirmation_probability"]
            confidence_score = result["confidence_score"]
            recommendation = result["recommendation"]
            decision = result["decision"]
            data_source = "blended (ML model + live WL position)"

        return {
            "train_number": train_number,
            "journey_date": journey_date_str,
            "class_type": class_type,
            "quota": quota,
            "live_availability_text": availability_text,
            "effective_wl_position": waiting_number if not is_confirmed else 0,
            "confirmation_probability": probability,
            "confidence_score": confidence_score,
            "recommendation": recommendation,
            "decision": decision,
            "data_source": data_source,
        }
    except Exception as e:
        return {"error": f"Live WL prediction failed: {str(e)}"}

# --- MODULE 7: 20-Day Historical API + Live Delay Predictor ---
# Cache for 24 hours to save API credits (1 train history = 20 calls)
history_cache = TTLCache(maxsize=200, ttl=86400)

async def predict_delay_with_recent_history(
    train_number: int,
    source: str,
    destination: str,
    journey_date_str: str,
):
    """
    Fetches the exact delay history for the last 20 days and the exact
    live location/delay today using RailKit API, instead of ML.
    """
    import re
    
    train_str = str(train_number)
    today = datetime.now()
    
    # 1. Fetch live tracking for today
    live_result = await railkit_client.track_train(train_str)
    live_status = {
        "current_station": "Source",
        "current_delay_minutes": 0,
        "status_note": "Train hasn't started yet or tracking unavailable",
        "is_running": False
    }
    
    if live_result.get("success") and live_result.get("data"):
        data = live_result["data"]
        current_delay = 0
        timeline = data.get("timeline", [])
        
        # Find exact delay
        for point in reversed(timeline):
            if point.get("type") == "stoppage" and point.get("status") in ("passed", "current"):
                dep_delay = point.get("departure", {}).get("delay", "")
                arr_delay = point.get("arrival", {}).get("delay", "")
                delay_str = dep_delay or arr_delay
                if delay_str and delay_str != "On Time":
                    match = re.search(r"(\d+)", str(delay_str))
                    if match:
                        current_delay = int(match.group(1))
                break
                
        live_status = {
            "train_name": data.get("trainName", ""),
            "current_station": data.get("currentStationCode", data.get("currentStationName", "Unknown")),
            "current_delay_minutes": current_delay,
            "status_note": data.get("statusNote", "Running"),
            "is_running": True
        }

    # 2. Fetch last 20 days history (using Cache)
    cache_key = f"{train_str}_{destination.upper()}"
    if cache_key in history_cache:
        history_stats = history_cache[cache_key]
    else:
        # Generate last 20 dates
        dates_to_check = []
        for i in range(1, 21):
            past_date = today - timedelta(days=i)
            dates_to_check.append(past_date.strftime("%d-%m-%Y"))
            
        # Concurrently fetch history
        async def fetch_history_date(date_str):
            res = await railkit_client.get_train_history(train_str, date_str)
            if res.get("success") and res.get("data"):
                # Find the destination station in the history
                history = res["data"].get("history", [])
                for stop in history:
                    stn = stop.get("stnCode", "").upper()
                    if stn == destination.upper():
                        arr = stop.get("arrival", {})
                        if arr.get("actual") and arr.get("delayMinutes") is not None:
                            return arr.get("delayMinutes")
            return None
            
        tasks = [fetch_history_date(d) for d in dates_to_check]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        valid_delays = [r for r in results if isinstance(r, int) or isinstance(r, float)]
        
        if valid_delays:
            avg_delay = sum(valid_delays) / len(valid_delays)
            delayed_count = sum(1 for d in valid_delays if d > 15) # considered delayed if >15 mins
            delay_percentage = (delayed_count / len(valid_delays)) * 100
        else:
            avg_delay = 0
            delay_percentage = 0
            
        history_stats = {
            "average_delay_minutes": round(avg_delay),
            "delay_percentage": round(delay_percentage),
            "days_analyzed": len(valid_delays)
        }
        
        # Save to 24h cache
        history_cache[cache_key] = history_stats

    # 3. Combine results
    risk_level = "SAFE"
    if history_stats["delay_percentage"] > 60 or live_status["current_delay_minutes"] > 45:
        risk_level = "HIGH RISK"
    elif history_stats["delay_percentage"] > 30 or live_status["current_delay_minutes"] > 15:
        risk_level = "MEDIUM RISK"

    return {
        "train_number": train_number,
        "source": source,
        "destination": destination,
        "journey_date": journey_date_str,
        "live_status": live_status,
        "history_stats": history_stats,
        "risk_level": risk_level,
        "recommendation": f"Based on {history_stats['days_analyzed']} days of data, this train is delayed {history_stats['delay_percentage']}% of the time."
    }
