import os
import re
import uuid
import requests

from ml_engine import (
    predict_waiting_list,
    predict_delay_and_risk,
    calculate_cancellation_refund,
)


# -------------------------------------------------------------------
# Lyzr Agent Configuration
# -------------------------------------------------------------------

LYZR_API_URL = os.getenv(
    "LYZR_API_URL",
    "https://agent-prod.studio.lyzr.ai/v3/inference/chat/",
)

LYZR_AGENT_ID = os.getenv(
    "LYZR_AGENT_ID",
    "6a644f98fe5f4b25dd8db2eb",
)

# IMPORTANT:
# Never hardcode the API key in this file.
#
# Add LYZR_API_KEY in:
# Vercel -> Project -> Settings -> Environment Variables

LYZR_API_KEY = os.getenv("LYZR_API_KEY")


def _call_lyzr_agent(
    message: str,
    user_id: str = "guest",
    session_id: str | None = None,
) -> str:

    if not LYZR_API_KEY:
        print("[Lyzr Agent Error] LYZR_API_KEY is not configured.")

        return (
            "The RailMate AI service is not configured yet. "
            "Please add the LYZR_API_KEY environment variable."
        )

    if not session_id:
        session_id = (
            f"railmate-{user_id}-{uuid.uuid4().hex[:8]}"
        )

    try:
        response = requests.post(
            LYZR_API_URL,
            headers={
                "Content-Type": "application/json",
                "x-api-key": LYZR_API_KEY,
            },
            json={
                "user_id": str(user_id),
                "agent_id": LYZR_AGENT_ID,
                "session_id": session_id,
                "message": message,
            },
            timeout=30,
        )

        response.raise_for_status()

        data = response.json()

        reply = data.get("response")

        if not reply:
            return (
                "I couldn't generate a response right now. "
                "Please try again."
            )

        return reply

    except requests.Timeout:
        print("[Lyzr Agent Error] Request timed out.")

        return (
            "The AI assistant is taking longer than expected. "
            "Please try again."
        )

    except requests.RequestException as exc:
        print(f"[Lyzr Agent HTTP Error] {exc}")

        return (
            "I'm having trouble connecting to the AI service "
            "right now. Please try again in a moment."
        )

    except Exception as exc:
        print(f"[Lyzr Agent Error] {exc}")

        return (
            "The AI assistant encountered an unexpected error. "
            "Please try again."
        )


def process_ai_chat_query(
    user_message: str,
    user_id: str = "guest",
    session_id: str | None = None,
):

    msg = user_message.strip()

    if not msg:
        return {
            "reply": "Please enter a question.",
            "intent": "EMPTY_MESSAGE",
            "card_data": None,
        }

    msg_lower = msg.lower()

    # ===============================================================
    # 1. CANCELLATION / REFUND
    # ===============================================================

    cancellation_keywords = [
        "cancel",
        "refund",
        "lose",
        "deduction",
        "cancellation",
    ]

    if any(keyword in msg_lower for keyword in cancellation_keywords):

        fare_match = re.search(
            r"(?:₹|rs\.?|fare|amount)?\s*(\d{3,6})",
            msg_lower,
        )

        fare = (
            float(fare_match.group(1))
            if fare_match
            else 1850.0
        )

        class_type = "3A"

        for ticket_class in [
            "1a",
            "2a",
            "3a",
            "sl",
            "cc",
            "2s",
        ]:
            if ticket_class in msg_lower:
                class_type = ticket_class.upper()
                break

        status = "CONFIRMED"

        if "wl" in msg_lower or "waiting" in msg_lower:
            status = "WL"

        elif "rac" in msg_lower:
            status = "RAC"

        hours_before = 52.0

        if (
            "today" in msg_lower
            or "now" in msg_lower
            or "last minute" in msg_lower
        ):
            hours_before = 5.0

        elif (
            "tomorrow" in msg_lower
            or "1 day" in msg_lower
        ):
            hours_before = 20.0

        result = calculate_cancellation_refund(
            total_fare=fare,
            ticket_type=class_type,
            status=status,
            hours_before_departure=hours_before,
        )

        if "error" in result:
            return {
                "reply": result["error"],
                "intent": "CANCELLATION_CALCULATOR",
                "card_data": None,
            }

        reply = (
            f"If you cancel your {result['status']} "
            f"{result['ticket_type']} ticket "
            f"(Original Fare: ₹{result['total_fare']:.0f}), "
            f"the estimated deduction is "
            f"₹{result['total_deduction']:.0f} "
            f"({result['deduction_percentage']}%).\n\n"
            f"Net Refund Amount: "
            f"₹{result['refund_amount']:.0f}\n\n"
            f"Reason: {result['reason']}"
        )

        return {
            "reply": reply,
            "intent": "CANCELLATION_CALCULATOR",
            "card_data": {
                "type": "CANCELLATION_CARD",
                "total_fare": result["total_fare"],
                "ticket_type": result["ticket_type"],
                "status": result["status"],
                "cancellation_charge": result[
                    "cancellation_charge"
                ],
                "total_deduction": result[
                    "total_deduction"
                ],
                "refund_amount": result["refund_amount"],
                "deduction_percentage": result[
                    "deduction_percentage"
                ],
                "reason": result["reason"],
            },
        }

    # ===============================================================
    # 2. WAITING LIST PREDICTION
    # ===============================================================

    waiting_keywords = [
        "waiting",
        "wl",
        "confirmation",
        "chance",
        "book a waiting",
    ]

    if any(keyword in msg_lower for keyword in waiting_keywords):

        wl_match = re.search(
            r"(?:wl|waiting|number|#)?\s*(\d{1,3})",
            msg_lower,
        )

        waiting_number = (
            int(wl_match.group(1))
            if wl_match
            else 35
        )

        train_match = re.search(r"\b1\d{4}\b", msg)

        train_number = (
            int(train_match.group(0))
            if train_match
            else 12728
        )

        result = predict_waiting_list(
            train_number=train_number,
            journey_date_str="2026-12-25",
            waiting_number=waiting_number,
            class_type="3A",
            quota="GN",
            intent_tag="CONFIRMED",
        )

        if "error" in result:
            return {
                "reply": result["error"],
                "intent": "WAITING_LIST_PREDICTION",
                "card_data": None,
            }

        reply = (
            f"Your current status is WL "
            f"{result['waiting_number']} on Train "
            f"#{result['train_number']}.\n\n"
            f"Estimated confirmation probability: "
            f"{result['confirmation_probability']}%.\n\n"
            f"Recommendation: "
            f"{result['recommendation']}"
        )

        return {
            "reply": reply,
            "intent": "WAITING_LIST_PREDICTION",
            "card_data": {
                "type": "WL_CARD",
                "train_number": result["train_number"],
                "waiting_number": result[
                    "waiting_number"
                ],
                "probability": result[
                    "confirmation_probability"
                ],
                "confidence_score": result[
                    "confidence_score"
                ],
                "recommendation": result[
                    "recommendation"
                ],
                "decision": result["decision"],
            },
        }

    # ===============================================================
    # 3. CONNECTING TRAIN / DELAY RISK
    # ===============================================================

    delay_keywords = [
        "connect",
        "guntur",
        "change train",
        "layover",
        "first train",
        "second train",
        "delay",
        "miss",
    ]

    if any(keyword in msg_lower for keyword in delay_keywords):

        result = predict_delay_and_risk(
            leg1_train=17248,
            leg2_train=12728,
            source="Nandyal",
            transfer_station="Guntur",
            destination="Rajahmundry",
            journey_date_str="2026-12-25",
            layover_minutes=60,
        )

        if "error" in result:
            return {
                "reply": result["error"],
                "intent": "DELAY_PREDICTION",
                "card_data": None,
            }

        reply = (
            f"Connection analysis at "
            f"{result['transfer_station']}:\n\n"
            f"Expected arrival delay: "
            f"approximately "
            f"{result['expected_delay_minutes']} minutes.\n"
            f"Available layover: "
            f"{result['layover_minutes']} minutes.\n"
            f"Risk level: {result['risk_level']}.\n"
            f"Miss probability: "
            f"{result['miss_probability']}%.\n\n"
            f"Advice: {result['recommendation']}"
        )

        return {
            "reply": reply,
            "intent": "DELAY_PREDICTION",
            "card_data": {
                "type": "DELAY_CARD",
                "leg1_train": result["leg1_train"],
                "leg2_train": result["leg2_train"],
                "transfer_station": result[
                    "transfer_station"
                ],
                "expected_delay": result[
                    "expected_delay_minutes"
                ],
                "layover_minutes": result[
                    "layover_minutes"
                ],
                "risk_level": result["risk_level"],
                "miss_probability": result[
                    "miss_probability"
                ],
                "recommendation": result[
                    "recommendation"
                ],
            },
        }

    # ===============================================================
    # 4. GENERAL QUERY -> LYZR
    # ===============================================================

    lyzr_response = _call_lyzr_agent(
        message=msg,
        user_id=user_id,
        session_id=session_id,
    )

    return {
        "reply": lyzr_response,
        "intent": "LYZR_AGENT",
        "card_data": {
            "type": "AI_RESPONSE",
            "source": "lyzr_agent",
            "agent_id": LYZR_AGENT_ID,
        },
    }