"""
RailKit Client — Async HTTP wrapper for the RailKit Node.js bridge.

Provides a clean Python interface for all RailKit SDK methods by
calling the bridge service over HTTP. Includes connection pooling,
retry logic, and LRU caching for train route data.
"""

import os
import asyncio
import time
from typing import Optional
from functools import lru_cache

import httpx


# ── Configuration ───────────────────────────────────────────────

BRIDGE_URL = os.getenv("RAILKIT_BRIDGE_URL", "http://localhost:3001")

# Timeout: 15 seconds per request (RailKit upstream can be slow)
DEFAULT_TIMEOUT = 15.0

# Cache TTL for train info (routes rarely change): 24 hours
TRAIN_INFO_CACHE_TTL = 86400  # seconds


# ── In-memory cache for train routes ───────────────────────────

_train_info_cache: dict[str, dict] = {}
_train_info_timestamps: dict[str, float] = {}


def _get_cached_train_info(train_number: str) -> Optional[dict]:
    """Return cached train info if still valid, else None."""
    if train_number in _train_info_cache:
        age = time.time() - _train_info_timestamps.get(train_number, 0)
        if age < TRAIN_INFO_CACHE_TTL:
            return _train_info_cache[train_number]
        else:
            # Expired — remove from cache
            del _train_info_cache[train_number]
            del _train_info_timestamps[train_number]
    return None


def _set_cached_train_info(train_number: str, data: dict) -> None:
    """Store train info in cache with current timestamp."""
    _train_info_cache[train_number] = data
    _train_info_timestamps[train_number] = time.time()


# ── Shared HTTP client ─────────────────────────────────────────

_client: Optional[httpx.AsyncClient] = None


def get_client() -> httpx.AsyncClient:
    """Get or create the shared async HTTP client."""
    global _client
    if _client is None or _client.is_closed:
        _client = httpx.AsyncClient(
            base_url=BRIDGE_URL,
            timeout=DEFAULT_TIMEOUT,
            limits=httpx.Limits(
                max_keepalive_connections=10,
                max_connections=20,
            ),
        )
    return _client


async def close_client() -> None:
    """Close the shared HTTP client. Call on app shutdown."""
    global _client
    if _client is not None and not _client.is_closed:
        await _client.aclose()
        _client = None


# ── Helper: Request with retry ─────────────────────────────────

async def _request(path: str, params: dict, retries: int = 1) -> dict:
    """
    Make a GET request to the bridge service.

    Returns the parsed JSON response. On timeout, retries once.
    On any failure, returns {"success": False, "error": "..."}.
    """
    client = get_client()
    last_error = None

    for attempt in range(1 + retries):
        try:
            response = await client.get(path, params=params)
            response.raise_for_status()
            return response.json()

        except httpx.TimeoutException:
            last_error = "Request to RailKit bridge timed out"
            if attempt < retries:
                await asyncio.sleep(0.5)  # Brief pause before retry

        except httpx.HTTPStatusError as exc:
            return {
                "success": False,
                "error": f"Bridge returned {exc.response.status_code}: "
                         f"{exc.response.text[:200]}",
            }

        except httpx.ConnectError:
            return {
                "success": False,
                "error": "Cannot connect to RailKit bridge. "
                         "Is the bridge service running on "
                         f"{BRIDGE_URL}?",
            }

        except Exception as exc:
            return {
                "success": False,
                "error": f"Unexpected error: {str(exc)}",
            }

    return {"success": False, "error": last_error}


# ── Public API ─────────────────────────────────────────────────


async def search_trains(
    from_stn: str,
    to_stn: str,
    date: Optional[str] = None,
) -> dict:
    """
    Search for direct trains between two stations.

    Args:
        from_stn: Source station code (e.g. "NDLS")
        to_stn:   Destination station code (e.g. "BCT")
        date:     Journey date DD-MM-YYYY (optional)
    """
    params = {"from": from_stn, "to": to_stn}
    if date:
        params["date"] = date
    return await _request("/api/search-trains", params)


async def live_at_station(
    station_code: str,
    hours: int = 2,
) -> dict:
    """
    Get upcoming trains at a station.

    Args:
        station_code: Station code (e.g. "NDLS")
        hours:        Time window — 2, 4, or 8 (default 2)
    """
    return await _request(
        "/api/live-at-station",
        {"station": station_code, "hours": str(hours)},
    )


async def get_train_info(train_number: str) -> dict:
    """
    Get full train information including route/schedule.
    Results are cached for 24 hours.

    Args:
        train_number: 5-digit train number (e.g. "12301")
    """
    # Check cache first
    cached = _get_cached_train_info(train_number)
    if cached is not None:
        return cached

    result = await _request(
        "/api/train-info",
        {"train": train_number},
    )

    # Cache successful responses
    if result.get("success"):
        _set_cached_train_info(train_number, result)

    return result


async def track_train(
    train_number: str,
    date: Optional[str] = None,
) -> dict:
    """
    Get live running status of a train.

    Args:
        train_number: 5-digit train number
        date:         Date DD-MM-YYYY (optional, defaults to today)
    """
    params = {"train": train_number}
    if date:
        params["date"] = date
    return await _request("/api/track-train", params)


async def get_train_history(
    train_number: str,
    date: str,
) -> dict:
    """
    Get completed journey history for a train on a specific date.

    Args:
        train_number: 5-digit train number
        date:         Journey date DD-MM-YYYY
    """
    return await _request(
        "/api/train-history",
        {"train": train_number, "date": date},
    )


async def get_availability(
    train_no: str,
    from_stn: str,
    to_stn: str,
    date: str,
    coach: str,
    quota: str,
) -> dict:
    """
    Check seat availability for a specific train, class, and date.

    Args:
        train_no:  5-digit train number
        from_stn:  Source station code
        to_stn:    Destination station code
        date:      Journey date DD-MM-YYYY
        coach:     Class code (e.g. "3A", "SL", "2A")
        quota:     Quota code (e.g. "GN", "TQ")
    """
    return await _request(
        "/api/availability",
        {
            "train": train_no,
            "from": from_stn,
            "to": to_stn,
            "date": date,
            "class": coach,
            "quota": quota,
        },
    )


async def check_pnr(pnr: str) -> dict:
    """
    Check PNR status.

    Args:
        pnr: 10-digit PNR number
    """
    return await _request("/api/pnr", {"pnr": pnr})


async def fare_lookup(
    train_no: str,
    from_stn: str,
    to_stn: str,
    date: str,
    travel_class: str,
    quota: str,
) -> dict:
    """
    Get fare breakdown for a journey.

    Args:
        train_no:      5-digit train number
        from_stn:      Source station code
        to_stn:        Destination station code
        date:          Journey date DD-MM-YYYY
        travel_class:  Class code
        quota:         Quota code
    """
    return await _request(
        "/api/fare",
        {
            "train": train_no,
            "from": from_stn,
            "to": to_stn,
            "date": date,
            "class": travel_class,
            "quota": quota,
        },
    )


async def get_cancel_list() -> dict:
    """Get all fully and partially cancelled trains."""
    return await _request("/api/cancel-list", {})
