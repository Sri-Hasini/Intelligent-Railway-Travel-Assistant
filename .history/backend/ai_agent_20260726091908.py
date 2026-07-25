import re
import uuid
import requests
from datetime import datetime, timedelta
from ml_engine import calculate_arp, predict_waiting_list, predict_delay_and_risk, calculate_cancellation_refund

# ─── Lyzr Agent Configuration ───────────────────────────────────────────────
LYZR_API_URL = "https://agent-prod.studio.lyzr.ai/v3/inference/chat/"
LYZR_AGENT_ID = "6a644f98fe5f4b25dd8db2eb"
LYZR_API_KEY = "sk-default-0VtqwYk7bD1kcwzNn4QMeMBb25DqEl9d"

def _call_lyzr_agent(message: str, user_id: str = "guest", session_id: str = None) -> str:
    """
    Calls the published Lyzr agent and returns the response text.
    Falls back to a default message if the API is unreachable.
    """
    if not session_id:
        session_id = f"railmate-{user_id}-{uuid.uuid4().hex[:8]}"
    try:
        resp = requests.post(
            LYZR_API_URL,
            headers={
                "Content-Type": "application/json",
                "x-api-key": LYZR_API_KEY,
            },
            json={
                "user_id": user_id,
                "agent_id": LYZR_AGENT_ID,
                "session_id": session_id,
                "message": message,
            },
            timeout=30,
        )
        resp.raise_for_status()
        data = resp.json()
        return data.get("response", "I'm sorry, I couldn't generate a response. Please try again.")
    except Exception as e:
        print(f"[Lyzr Agent Error] {e}")
        return "I'm having trouble connecting to my knowledge base right now. Please try again in a moment."


def process_ai_chat_query(user_message: str, user_id: str = "guest", session_id: str = None):
    """
    RailMate AI Conversational Engine
    Parses user natural language, routes to appropriate sub-engines, and generates
    both friendly text response & rich structured card payload for frontend rendering.
    """
    msg = user_message.strip()
    msg_lower = msg.lower()
    
    # 1. Intent Detection: Cancellation Refund Calculation
    if any(k in msg_lower for k in ["cancel", "refund", "lose", "deduction", "cancellation"]):
        # Extract fare if present (e.g. ₹1850, 1850 rs, fare 1850)
        fare_match = re.search(r'(?:₹|rs\.?|fare|amount)?\s*(\d{3,5})', msg_lower)
        fare = float(fare_match.group(1)) if fare_match else 1850.0
        
        # Extract class if present
        class_type = "3A"
        for c in ["1a", "2a", "3a", "sl", "cc", "2s"]:
            if c in msg_lower:
                class_type = c.upper()
                break
                
        status = "CONFIRMED"
        if "wl" in msg_lower or "waiting" in msg_lower:
            status = "WL"
        elif "rac" in msg_lower:
            status = "RAC"
            
        hours_before = 52.0
        if "today" in msg_lower or "now" in msg_lower or "last minute" in msg_lower:
            hours_before = 5.0
        elif "tomorrow" in msg_lower or "1 day" in msg_lower:
            hours_before = 20.0
            
        res = calculate_cancellation_refund(total_fare=fare, ticket_type=class_type, status=status, hours_before_departure=hours_before)
        
        text_response = (
            f"If you cancel your {res['status']} {res['ticket_type']} ticket (Original Fare: ₹{res['total_fare']:.0f}), "
            f"the cancellation deduction will be **₹{res['total_deduction']:.0f}** ({res['deduction_percentage']}%).\n\n"
            f"• **Net Refund Amount:** ₹{res['refund_amount']:.0f}\n"
            f"• **Reason:** {res['reason']}"
        )
        
        return {
            "reply": text_response,
            "intent": "CANCELLATION_CALCULATOR",
            "card_data": {
                "type": "CANCELLATION_CARD",
                "total_fare": res['total_fare'],
                "ticket_type": res['ticket_type'],
                "status": res['status'],
                "cancellation_charge": res['cancellation_charge'],
                "total_deduction": res['total_deduction'],
                "refund_amount": res['refund_amount'],
                "deduction_percentage": res['deduction_percentage'],
                "reason": res['reason']
            }
        }
        
    # 2. Intent Detection: Waiting List Confirmation Prediction
    elif any(k in msg_lower for k in ["waiting", "wl", "confirmation", "chance", "book a waiting"]):
        wl_match = re.search(r'(?:wl|waiting|number|#)?\s*(\d{1,3})', msg_lower)
        wl_num = int(wl_match.group(1)) if wl_match else 35
        
        train_match = re.search(r'1\d{4}', msg)
        train_num = int(train_match.group(0)) if train_match else 12728
        
        res = predict_waiting_list(train_number=train_num, journey_date_str="2026-12-25", waiting_number=wl_num, class_type="3A", quota="GN", intent_tag="CONFIRMED")
        
        text_response = (
            f"Your current status is **WL {res['waiting_number']}** on Train #{res['train_number']}.\n\n"
            f"Based on historical booking patterns, your ticket has an estimated **{res['confirmation_probability']}% probability** of confirmation.\n\n"
            f"👉 **Recommendation:** {res['recommendation']}"
        )
        
        return {
            "reply": text_response,
            "intent": "WAITING_LIST_PREDICTION",
            "card_data": {
                "type": "WL_CARD",
                "train_number": res['train_number'],
                "waiting_number": res['waiting_number'],
                "probability": res['confirmation_probability'],
                "confidence_score": res['confidence_score'],
                "recommendation": res['recommendation'],
                "decision": res['decision']
            }
        }
        
    # 3. Intent Detection: Connecting Train Delay & Layover Risk
    elif any(k in msg_lower for k in ["connect", "guntur", "change train", "layover", "first train", "second train", "delay", "miss"]):
        res = predict_delay_and_risk(
            leg1_train=17248,
            leg2_train=12728,
            source="Nandyal",
            transfer_station="Guntur",
            destination="Rajahmundry",
            journey_date_str="2026-12-25",
            layover_minutes=60
        )
        
        text_response = (
            f"Analyzing connection at **{res['transfer_station']}** between Leg 1 (Train #{res['leg1_train']}) and Leg 2 (Train #{res['leg2_train']}):\n\n"
            f"• **Expected Leg 1 Arrival Delay:** ~{res['expected_delay_minutes']} minutes\n"
            f"• **Available Layover Buffer:** {res['layover_minutes']} minutes\n"
            f"• **Risk Level:** **{res['risk_level']}** ({res['miss_probability']}% miss probability)\n\n"
            f"👉 **Advice:** {res['recommendation']}"
        )
        
        return {
            "reply": text_response,
            "intent": "DELAY_PREDICTION",
            "card_data": {
                "type": "DELAY_CARD",
                "leg1_train": res['leg1_train'],
                "leg2_train": res['leg2_train'],
                "transfer_station": res['transfer_station'],
                "expected_delay": res['expected_delay_minutes'],
                "layover_minutes": res['layover_minutes'],
                "risk_level": res['risk_level'],
                "miss_probability": res['miss_probability'],
                "recommendation": res['recommendation']
            }
        }
        
    # 4. Default / General Queries → Lyzr Agent
    else:
        lyzr_response = _call_lyzr_agent(user_message, user_id, session_id)
        
        return {
            "reply": lyzr_response,
            "intent": "LYZR_AGENT",
            "card_data": {
                "type": "AI_RESPONSE",
                "source": "lyzr_agent",
                "agent_id": LYZR_AGENT_ID
            }
        }
