"""
Train Routes — FastAPI endpoints for live train data.

Provides hybrid train search, live tracking, seat availability,
PNR status, station boards, and cancelled trains — all powered
by the RailKit bridge service.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Query, HTTPException

import railkit_client
from hybrid_search import hybrid_train_search
from live_enrichment import enrich_trains


router = APIRouter(prefix="/api/trains", tags=["Live Train Data"])


# ── 1. Hybrid Train Search ────────────────────────────────────


@router.get("/search")
async def search_trains_endpoint(
    from_stn: str = Query(
        ..., alias="from", description="Source station code (e.g. SLO)"
    ),
    to_stn: str = Query(
        ..., alias="to", description="Destination station code (e.g. VSKP)"
    ),
    date: Optional[str] = Query(
        None, description="Journey date DD-MM-YYYY (defaults to today)"
    ),
    enrich: Optional[str] = Query(
        None,
        description="Set to 'true' to include live delay status",
    ),
    class_type: Optional[str] = Query(
        None,
        alias="class",
        description="Coach class for availability (e.g. 3A, SL)",
    ),
    quota: Optional[str] = Query(
        "GN", description="Booking quota (default GN)"
    ),
):
    """
    Hybrid train search between two stations.

    Discovers BOTH direct trains and trains from intermediate stations
    that halt at the source and continue to the destination.

    Query params:
        from    — Source station code (required)
        to      — Destination station code (required)
        date    — Journey date DD-MM-YYYY (optional)
        enrich  — "true" to fetch live delay per train (optional)
        class   — Coach class for availability check (optional)
        quota   — Booking quota (default "GN")
    """
    # Default date to today in DD-MM-YYYY format
    if not date:
        date = datetime.now().strftime("%d-%m-%Y")

    # Perform hybrid search
    result = await hybrid_train_search(from_stn, to_stn, date)

    if not result.get("success"):
        raise HTTPException(
            status_code=502,
            detail="Hybrid search failed. Is the RailKit bridge running?",
        )

    # Optionally enrich with live data
    trains = result.get("trains", [])

    if enrich and enrich.lower() == "true" and trains:
        include_availability = class_type is not None
        trains = await enrich_trains(
            trains,
            date=date,
            include_live=True,
            include_availability=include_availability,
            class_type=class_type or "3A",
            quota=quota or "GN",
        )
        result["trains"] = trains

    return result


# ── 2. Live Train Tracking ─────────────────────────────────────


@router.get("/{train_number}/track")
async def track_train_endpoint(
    train_number: str,
    date: Optional[str] = Query(
        None, description="Date DD-MM-YYYY (defaults to today)"
    ),
):
    """
    Get live running status of a specific train.

    Returns current position, delay, and station-by-station timeline.
    """
    result = await railkit_client.track_train(train_number, date)

    if not result.get("success"):
        raise HTTPException(
            status_code=502,
            detail=result.get("error", "Failed to track train"),
        )

    return result


# ── 3. Train Info (Route + Schedule) ───────────────────────────


@router.get("/{train_number}/info")
async def train_info_endpoint(train_number: str):
    """
    Get full route and schedule for a train.

    Results are cached for 24 hours since routes rarely change.
    """
    result = await railkit_client.get_train_info(train_number)

    if not result.get("success"):
        raise HTTPException(
            status_code=502,
            detail=result.get("error", "Failed to get train info"),
        )

    return result


# ── 4. Seat Availability ──────────────────────────────────────


@router.get("/{train_number}/availability")
async def availability_endpoint(
    train_number: str,
    from_stn: str = Query(
        ..., alias="from", description="Source station code"
    ),
    to_stn: str = Query(
        ..., alias="to", description="Destination station code"
    ),
    date: str = Query(..., description="Journey date DD-MM-YYYY"),
    class_type: str = Query(
        "3A", alias="class", description="Coach class (3A, SL, 2A, etc.)"
    ),
    quota: str = Query("GN", description="Quota (GN, TQ, etc.)"),
):
    """
    Check seat availability and fare for a specific train.
    """
    result = await railkit_client.get_availability(
        train_no=train_number,
        from_stn=from_stn,
        to_stn=to_stn,
        date=date,
        coach=class_type,
        quota=quota,
    )

    if not result.get("success"):
        raise HTTPException(
            status_code=502,
            detail=result.get("error", "Failed to get availability"),
        )

    return result


# ── 5. PNR Status ─────────────────────────────────────────────


@router.get("/pnr/{pnr}")
async def pnr_status_endpoint(pnr: str):
    """
    Check PNR status with full passenger details.
    """
    result = await railkit_client.check_pnr(pnr)

    if not result.get("success"):
        raise HTTPException(
            status_code=502,
            detail=result.get("error", "Failed to check PNR"),
        )

    return result


# ── 6. Cancelled Trains ───────────────────────────────────────


@router.get("/cancelled")
async def cancelled_trains_endpoint():
    """
    Get all currently fully and partially cancelled trains.
    """
    result = await railkit_client.get_cancel_list()

    if not result.get("success"):
        raise HTTPException(
            status_code=502,
            detail=result.get("error", "Failed to get cancelled trains"),
        )

    return result


# ── Station Board (separate prefix) ───────────────────────────
# This is under /api/stations/ not /api/trains/, so we create a
# separate router for it.

station_router = APIRouter(
    prefix="/api/stations", tags=["Station Data"]
)


@station_router.get("/{station_code}/live")
async def station_board_endpoint(
    station_code: str,
    hours: Optional[int] = Query(
        2, description="Time window: 2, 4, or 8 hours"
    ),
):
    """
    Get live station board showing upcoming trains.
    """
    if hours not in (2, 4, 8):
        hours = 2

    result = await railkit_client.live_at_station(station_code, hours)

    if not result.get("success"):
        raise HTTPException(
            status_code=502,
            detail=result.get("error", "Failed to get station board"),
        )

    return result
