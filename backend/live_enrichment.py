"""
Live Data Enrichment

After the hybrid search finds all trains, this module enriches
each train with live running status and optionally seat availability
by calling RailKit's trackTrain and getAvailability in parallel.
"""

import asyncio
import re
from typing import Optional

import railkit_client


# ── Helpers ─────────────────────────────────────────────────────


def _parse_availability_text(text: str) -> dict:
    """
    Parse RailKit availability text into structured data.

    Examples:
        "AVAILABLE-0042"  → {"status": "AVAILABLE", "count": 42}
        "WL12"            → {"status": "WL", "position": 12}
        "RAC 5"           → {"status": "RAC", "position": 5}
        "REGRET/WL"       → {"status": "REGRET", "count": 0}
    """
    text = text.strip().upper()

    # AVAILABLE-NNNN
    match = re.match(r"AVAILABLE[- ]?(\d+)", text)
    if match:
        return {"status": "AVAILABLE", "count": int(match.group(1))}

    # WL/NN or WL NN
    match = re.match(r"(?:GNWL|PQWL|TQWL|WL)[/ ]?(\d+)", text)
    if match:
        return {"status": "WL", "position": int(match.group(1))}

    # RAC NN or RAC/NN
    match = re.match(r"RAC[/ ]?(\d+)", text)
    if match:
        return {"status": "RAC", "position": int(match.group(1))}

    # REGRET or NOT AVAILABLE
    if "REGRET" in text or "NOT AVAILABLE" in text:
        return {"status": "NOT_AVAILABLE", "count": 0}

    return {"status": text, "raw": text}


# ── Live Status Enrichment ─────────────────────────────────────


async def enrich_with_live_status(
    train: dict,
    date: Optional[str] = None,
) -> dict:
    """
    Add live running status to a train result.

    Calls trackTrain to get current delay, position, and status.
    Adds a 'live_status' key to the train dict.
    """
    train_number = train.get("train_number", "")

    try:
        result = await railkit_client.track_train(train_number, date)

        if result.get("success") and result.get("data"):
            data = result["data"]

            # Extract delay from the most recent stoppage
            current_delay = 0
            timeline = data.get("timeline", [])

            for point in reversed(timeline):
                if point.get("type") == "stoppage" and point.get(
                    "status"
                ) in ("passed", "current"):
                    # Try departure delay first, then arrival
                    dep_delay = point.get("departure", {}).get("delay", "")
                    arr_delay = point.get("arrival", {}).get("delay", "")

                    delay_str = dep_delay or arr_delay
                    if delay_str and delay_str != "On Time":
                        # Parse "XX min late" or just the number
                        delay_match = re.search(r"(\d+)", str(delay_str))
                        if delay_match:
                            current_delay = int(delay_match.group(1))
                    break

            train["live_status"] = {
                "current_delay_minutes": current_delay,
                "current_station": data.get("currentStationCode", ""),
                "status_note": data.get("statusNote", ""),
                "last_update": data.get("lastUpdate", ""),
                "is_running": True,
            }
        else:
            train["live_status"] = {
                "current_delay_minutes": None,
                "current_station": None,
                "status_note": result.get(
                    "error", "Live status unavailable"
                ),
                "last_update": None,
                "is_running": False,
            }

    except Exception as exc:
        train["live_status"] = {
            "current_delay_minutes": None,
            "current_station": None,
            "status_note": f"Error fetching live status: {str(exc)}",
            "last_update": None,
            "is_running": False,
        }

    return train


# ── Availability Enrichment ────────────────────────────────────


async def enrich_with_availability(
    train: dict,
    date: str,
    class_type: str = "3A",
    quota: str = "GN",
) -> dict:
    """
    Add seat availability information to a train result.

    Calls getAvailability for the specified class and quota.
    Adds an 'availability' key to the train dict.
    """
    train_number = train.get("train_number", "")
    from_code = train.get("from_station", {}).get("code", "")
    to_code = train.get("to_station", {}).get("code", "")

    if not from_code or not to_code:
        train["availability"] = {
            "error": "Missing station codes for availability check"
        }
        return train

    try:
        result = await railkit_client.get_availability(
            train_no=train_number,
            from_stn=from_code,
            to_stn=to_code,
            date=date,
            coach=class_type,
            quota=quota,
        )

        if result.get("success") and result.get("data"):
            data = result["data"]

            # Extract fare info
            fare_data = data.get("fare", {})
            availability_list = data.get("availability", [])

            # Find the specific date's availability
            date_availability = None
            for entry in availability_list:
                if entry.get("date", "") and date in entry.get("date", ""):
                    date_availability = entry
                    break

            if not date_availability and availability_list:
                date_availability = availability_list[0]

            avail_text = ""
            prediction = ""
            if date_availability:
                avail_text = date_availability.get("availabilityText", "")
                prediction = date_availability.get("prediction", "")

            parsed = _parse_availability_text(avail_text) if avail_text else {}

            train["availability"] = {
                "class": class_type,
                "quota": quota,
                "status_text": avail_text,
                "prediction": prediction,
                "parsed": parsed,
                "fare": {
                    "total": fare_data.get("totalFare", 0),
                    "base": fare_data.get("baseFare", 0),
                },
            }
        else:
            train["availability"] = {
                "class": class_type,
                "quota": quota,
                "error": result.get("error", "Availability data unavailable"),
            }

    except Exception as exc:
        train["availability"] = {
            "class": class_type,
            "quota": quota,
            "error": f"Error fetching availability: {str(exc)}",
        }

    return train


# ── Batch Enrichment ───────────────────────────────────────────


async def enrich_trains(
    trains: list[dict],
    date: Optional[str] = None,
    include_live: bool = True,
    include_availability: bool = False,
    class_type: str = "3A",
    quota: str = "GN",
) -> list[dict]:
    """
    Enrich a list of trains with live data in parallel.

    Args:
        trains:               List of train dicts from hybrid search
        date:                 Journey date DD-MM-YYYY
        include_live:         Fetch live running status for each train
        include_availability: Fetch seat availability for each train
        class_type:           Coach class for availability check
        quota:                Booking quota for availability check

    Returns:
        The same list with 'live_status' and/or 'availability' added.
    """
    if not trains:
        return trains

    tasks = []

    for train in trains:
        async def enrich_single(t=train):
            if include_live:
                await enrich_with_live_status(t, date)
            if include_availability and date:
                await enrich_with_availability(t, date, class_type, quota)
            return t

        tasks.append(enrich_single())

    enriched = await asyncio.gather(*tasks, return_exceptions=True)

    # Filter out exceptions, keep successful results
    results = []
    for item in enriched:
        if isinstance(item, dict):
            results.append(item)
        elif isinstance(item, Exception):
            # Log but don't fail the whole batch
            print(f"[WARN] Enrichment error: {item}")

    return results if results else trains
