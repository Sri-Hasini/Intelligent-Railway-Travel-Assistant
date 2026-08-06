// ─────────────────────────────────────────────────────────────────
// RailKit Bridge Service
// ─────────────────────────────────────────────────────────────────
// Lightweight Express server that wraps the RailKit Node.js SDK
// and exposes each method as a simple REST endpoint callable from
// the Python FastAPI backend.
// ─────────────────────────────────────────────────────────────────

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const {
  configure,
  checkPNRStatus,
  getTrainInfo,
  trackTrain,
  getTrainHistory,
  liveAtStation,
  searchTrainBetweenStations,
  getAvailability,
  fareLookup,
  cancelList,
} = require("railkit");

// ── Configure RailKit SDK ──────────────────────────────────────

const API_KEY = process.env.RAILKIT_API_KEY;

if (!API_KEY) {
  console.error("[FATAL] RAILKIT_API_KEY is not set in .env");
  process.exit(1);
}

configure(API_KEY);
console.log("[INFO] RailKit SDK configured successfully.");

// ── Express App ────────────────────────────────────────────────

const app = express();
app.use(cors());
app.use(express.json());

const PORT = parseInt(process.env.BRIDGE_PORT || "3001", 10);

// ── Helper: Wrap async route handlers ──────────────────────────

function asyncHandler(fn) {
  return (req, res) => {
    Promise.resolve(fn(req, res)).catch((err) => {
      console.error(`[ERROR] ${req.path}:`, err.message || err);
      res.status(500).json({
        success: false,
        error: err.message || "Internal bridge error",
      });
    });
  };
}

// ── Health Check ───────────────────────────────────────────────

app.get(
  "/health",
  asyncHandler(async (_req, res) => {
    res.json({ status: "healthy", service: "railkit-bridge" });
  })
);

// ── 1. Search Trains Between Stations ──────────────────────────

app.get(
  "/api/search-trains",
  asyncHandler(async (req, res) => {
    const { from, to, date } = req.query;

    if (!from || !to) {
      return res
        .status(400)
        .json({ success: false, error: "from and to are required" });
    }

    const result = date
      ? await searchTrainBetweenStations(from, to, date)
      : await searchTrainBetweenStations(from, to);

    res.json(result);
  })
);

// ── 2. Live At Station ─────────────────────────────────────────

app.get(
  "/api/live-at-station",
  asyncHandler(async (req, res) => {
    const { station, hours } = req.query;

    if (!station) {
      return res
        .status(400)
        .json({ success: false, error: "station is required" });
    }

    const h = hours ? parseInt(hours, 10) : 2;
    const result = await liveAtStation(station, h);

    res.json(result);
  })
);

// ── 3. Train Info (Route + Schedule) ───────────────────────────

app.get(
  "/api/train-info",
  asyncHandler(async (req, res) => {
    const { train } = req.query;

    if (!train) {
      return res
        .status(400)
        .json({ success: false, error: "train is required" });
    }

    const result = await getTrainInfo(train);
    res.json(result);
  })
);

// ── 4. Track Train (Live Running Status) ───────────────────────

app.get(
  "/api/track-train",
  asyncHandler(async (req, res) => {
    const { train, date } = req.query;

    if (!train) {
      return res
        .status(400)
        .json({ success: false, error: "train is required" });
    }

    const result = date
      ? await trackTrain(train, date)
      : await trackTrain(train);

    res.json(result);
  })
);

// ── 5. Train History ───────────────────────────────────────────

app.get(
  "/api/train-history",
  asyncHandler(async (req, res) => {
    const { train, date } = req.query;

    if (!train || !date) {
      return res
        .status(400)
        .json({ success: false, error: "train and date are required" });
    }

    const result = await getTrainHistory(train, date);
    res.json(result);
  })
);

// ── 6. Seat Availability ──────────────────────────────────────

app.get(
  "/api/availability",
  asyncHandler(async (req, res) => {
    const { train, from, to, date, class: coach, quota } = req.query;

    if (!train || !from || !to || !date || !coach || !quota) {
      return res.status(400).json({
        success: false,
        error: "train, from, to, date, class, and quota are required",
      });
    }

    const result = await getAvailability(train, from, to, date, coach, quota);
    res.json(result);
  })
);

// ── 7. PNR Status ─────────────────────────────────────────────

app.get(
  "/api/pnr",
  asyncHandler(async (req, res) => {
    const { pnr } = req.query;

    if (!pnr) {
      return res
        .status(400)
        .json({ success: false, error: "pnr is required" });
    }

    const result = await checkPNRStatus(pnr);
    res.json(result);
  })
);

// ── 8. Fare Lookup ────────────────────────────────────────────

app.get(
  "/api/fare",
  asyncHandler(async (req, res) => {
    const { train, from, to, date, class: travelClass, quota } = req.query;

    if (!train || !from || !to || !date || !travelClass || !quota) {
      return res.status(400).json({
        success: false,
        error: "train, from, to, date, class, and quota are required",
      });
    }

    const result = await fareLookup(
      train,
      from,
      to,
      date,
      travelClass,
      quota
    );
    res.json(result);
  })
);

// ── 9. Cancelled Trains ───────────────────────────────────────

app.get(
  "/api/cancel-list",
  asyncHandler(async (_req, res) => {
    const result = await cancelList();
    res.json(result);
  })
);

// ── Start Server ──────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[INFO] RailKit Bridge running on http://localhost:${PORT}`);
  console.log(`[INFO] Endpoints available:`);
  console.log(`       GET /api/search-trains?from=X&to=Y&date=Z`);
  console.log(`       GET /api/live-at-station?station=X&hours=N`);
  console.log(`       GET /api/train-info?train=X`);
  console.log(`       GET /api/track-train?train=X&date=Y`);
  console.log(`       GET /api/train-history?train=X&date=Y`);
  console.log(
    `       GET /api/availability?train=X&from=Y&to=Z&date=D&class=C&quota=Q`
  );
  console.log(`       GET /api/pnr?pnr=X`);
  console.log(
    `       GET /api/fare?train=X&from=Y&to=Z&date=D&class=C&quota=Q`
  );
  console.log(`       GET /api/cancel-list`);
});
