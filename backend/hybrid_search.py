"""
Hybrid Train Search Engine

Solves the intermediate station problem by combining:
1. searchTrainBetweenStations — direct trains (may miss intermediate stops)
2. liveAtStation              — all trains halting at the source station
3. getTrainInfo               — full route to verify destination is downstream

This ensures trains originating from earlier stations (e.g., Vijayawada)
that stop at the user's boarding station (e.g., Samalkot) and continue
to the user's destination (e.g., Vizag) are included in the results.
"""

import asyncio
from typing import Optional

import railkit_client


# ── Helpers ─────────────────────────────────────────────────────


def _find_station_index(route: list[dict], station_code: str) -> Optional[int]:
    """
    Find the index of a station in a train's route list.

    Matches by station code (case-insensitive).
    Returns None if the station is not found.
    """
    code_upper = station_code.upper().strip()
    for i, stop in enumerate(route):
        stn_code = stop.get("stnCode", "").upper().strip()
        if stn_code == code_upper:
            return i
    return None


def _build_train_result_from_route(
    train_number: str,
    train_name: str,
    train_info: dict,
    route: list[dict],
    from_idx: int,
    to_idx: int,
    source: str = "intermediate",
) -> dict:
    """
    Build a standardised train result dict from route data.

    Extracts the departure time at the boarding station and
    arrival time at the alighting station from the route list.
    """
    from_stop = route[from_idx]
    to_stop = route[to_idx]

    # Train's actual origin and final destination
    origin_stop = route[0]
    dest_stop = route[-1]

    # Collect intermediate halts between from and to
    halts = []
    for stop in route[from_idx : to_idx + 1]:
        halts.append(
            {
                "station_code": stop.get("stnCode", ""),
                "station_name": stop.get("stnName", ""),
                "arrival": stop.get("arrival", "--"),
                "departure": stop.get("departure", "--"),
                "distance": stop.get("distance", "0"),
                "day": stop.get("day", "1"),
            }
        )

    # Extract info fields
    info = train_info.get("data", {}).get("trainInfo", {})

    # Calculate distance between from and to stops
    try:
        from_dist = int(from_stop.get("distance", "0"))
        to_dist = int(to_stop.get("distance", "0"))
        segment_distance = to_dist - from_dist
    except (ValueError, TypeError):
        segment_distance = 0

    return {
        "train_number": train_number,
        "train_name": train_name,
        "train_type": info.get("type", ""),
        "source_station": {
            "code": origin_stop.get("stnCode", ""),
            "name": origin_stop.get("stnName", ""),
        },
        "destination_station": {
            "code": dest_stop.get("stnCode", ""),
            "name": dest_stop.get("stnName", ""),
        },
        "from_station": {
            "code": from_stop.get("stnCode", ""),
            "name": from_stop.get("stnName", ""),
            "departure": from_stop.get("departure", "--"),
        },
        "to_station": {
            "code": to_stop.get("stnCode", ""),
            "name": to_stop.get("stnName", ""),
            "arrival": to_stop.get("arrival", "--"),
        },
        "running_days": info.get("running_days", ""),
        "distance": str(segment_distance),
        "travel_time": info.get("travel_time", ""),
        "halts": halts,
        "search_source": source,  # "direct" or "intermediate"
    }


def _build_train_result_from_direct(train: dict) -> dict:
    """
    Build a standardised train result from searchTrainBetweenStations
    response data.
    """
    return {
        "train_number": train.get("train_no", ""),
        "train_name": train.get("train_name", ""),
        "train_type": train.get("type", ""),
        "source_station": {
            "code": train.get("source_stn_code", ""),
            "name": train.get("source_stn_name", ""),
        },
        "destination_station": {
            "code": train.get("dstn_stn_code", ""),
            "name": train.get("dstn_stn_name", ""),
        },
        "from_station": {
            "code": train.get("from_stn_code", ""),
            "name": train.get("from_stn_name", ""),
            "departure": train.get("from_time", "--"),
        },
        "to_station": {
            "code": train.get("to_stn_code", ""),
            "name": train.get("to_stn_name", ""),
            "arrival": train.get("to_time", "--"),
        },
        "running_days": train.get("running_days", ""),
        "distance": train.get("distance", "0"),
        "travel_time": train.get("travel_time", ""),
        "halts": [],  # Will be enriched later if needed
        "search_source": "direct",
    }


def _sort_by_departure(trains: list[dict]) -> list[dict]:
    """Sort trains by departure time at the user's boarding station."""

    def parse_time(t: dict) -> str:
        dep = t.get("from_station", {}).get("departure", "99:99")
        if dep == "--" or dep == "SRC":
            return "00:00"
        return dep

    return sorted(trains, key=parse_time)


# ── Main Hybrid Search ─────────────────────────────────────────


async def hybrid_train_search(
    from_station: str,
    to_station: str,
    date: Optional[str] = None,
) -> dict:
    """
    Perform a hybrid train search that discovers BOTH direct trains
    and trains passing through intermediate stations.

    Args:
        from_station: User's boarding station code (e.g. "SLO")
        to_station:   User's alighting station code (e.g. "VSKP")
        date:         Journey date DD-MM-YYYY (optional)

    Returns:
        {
            "success": True/False,
            "search": { "from", "to", "date", "direct_count",
                        "intermediate_count", "total" },
            "trains": [ ... ],
            "errors": [ ... ]  // partial errors if any
        }
    """
    from_station = from_station.upper().strip()
    to_station = to_station.upper().strip()
    errors = []

    # ── PATH 1: Direct search ──────────────────────────────────

    direct_result = await railkit_client.search_trains(
        from_station, to_station, date
    )

    direct_trains = []
    direct_train_numbers = set()

    if direct_result.get("success") and direct_result.get("data"):
        raw_direct = direct_result["data"]
        if isinstance(raw_direct, list):
            for t in raw_direct:
                train_no = t.get("train_no", "")
                direct_train_numbers.add(train_no)
                direct_trains.append(_build_train_result_from_direct(t))
    else:
        errors.append(
            f"Direct search returned: "
            f"{direct_result.get('error', 'no data')}"
        )

    # ── PATH 2: Intermediate station discovery ─────────────────

    # Get all trains currently halting at the from_station
    # Use the 8-hour window to maximise coverage
    station_result = await railkit_client.live_at_station(
        from_station, hours=8
    )

    intermediate_trains = []

    if station_result.get("success") and station_result.get("data"):
        station_data = station_result["data"]
        all_station_trains = station_data.get("trains", [])

        # Filter out trains already found in direct search
        candidates = [
            t
            for t in all_station_trains
            if t.get("trainNo", "") not in direct_train_numbers
            and not t.get("cancelled", False)
        ]

        if candidates:
            # For each candidate, fetch the full route and check
            # if the destination appears AFTER the from_station
            async def check_candidate(candidate: dict) -> Optional[dict]:
                train_no = candidate.get("trainNo", "")
                train_name = candidate.get("trainName", "")

                try:
                    info = await railkit_client.get_train_info(train_no)

                    if not info.get("success") or not info.get("data"):
                        return None

                    route = info["data"].get("route", [])
                    if not route:
                        return None

                    from_idx = _find_station_index(route, from_station)
                    to_idx = _find_station_index(route, to_station)

                    # Both stations must exist AND to must be after from
                    if (
                        from_idx is not None
                        and to_idx is not None
                        and to_idx > from_idx
                    ):
                        return _build_train_result_from_route(
                            train_number=train_no,
                            train_name=train_name,
                            train_info=info,
                            route=route,
                            from_idx=from_idx,
                            to_idx=to_idx,
                            source="intermediate",
                        )

                except Exception as exc:
                    errors.append(
                        f"Error checking train {train_no}: {str(exc)}"
                    )

                return None

            # Run all candidate checks concurrently
            results = await asyncio.gather(
                *[check_candidate(c) for c in candidates],
                return_exceptions=True,
            )

            for result in results:
                if isinstance(result, dict):
                    intermediate_trains.append(result)
                elif isinstance(result, Exception):
                    errors.append(f"Candidate check error: {str(result)}")

    else:
        errors.append(
            f"Live station query returned: "
            f"{station_result.get('error', 'no data')}"
        )

    # ── MERGE & DEDUPLICATE ────────────────────────────────────

    # Use train number as dedup key
    seen = set()
    all_trains = []

    for t in direct_trains:
        tn = t["train_number"]
        if tn not in seen:
            seen.add(tn)
            all_trains.append(t)

    for t in intermediate_trains:
        tn = t["train_number"]
        if tn not in seen:
            seen.add(tn)
            all_trains.append(t)

    # Sort by departure time
    all_trains = _sort_by_departure(all_trains)

    return {
        "success": True,
        "search": {
            "from": from_station,
            "to": to_station,
            "date": date or "today",
            "direct_count": len(direct_trains),
            "intermediate_count": len(intermediate_trains),
            "total": len(all_trains),
        },
        "trains": all_trains,
        "errors": errors if errors else None,
    }
