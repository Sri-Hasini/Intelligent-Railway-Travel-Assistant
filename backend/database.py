import os
import sqlite3
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), "rail_assistant.db")

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    c = conn.cursor()

    # Users table
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)

    # Reminders table (user_id scopes reminders per account)
    c.execute("""
        CREATE TABLE IF NOT EXISTS reminders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL DEFAULT 'guest',
            source_station TEXT,
            destination_station TEXT,
            journey_date TEXT,
            train_number TEXT,
            reservation_opening_date TEXT,
            reminder_time TEXT DEFAULT '07:45 AM',
            status TEXT DEFAULT 'ACTIVE'
        )
    """)
    # Migrate existing rows that have no user_id
    try:
        c.execute("ALTER TABLE reminders ADD COLUMN user_id TEXT NOT NULL DEFAULT 'guest'")
    except Exception:
        pass  # column already exists

    # Prediction history table
    c.execute("""
        CREATE TABLE IF NOT EXISTS prediction_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            train_number TEXT,
            journey_date TEXT,
            waiting_number INTEGER,
            class_type TEXT,
            quota TEXT,
            intent_tag TEXT,
            probability_percentage REAL,
            confidence_score REAL,
            recommendation TEXT,
            created_at TEXT
        )
    """)

    # Delay predictions table
    c.execute("""
        CREATE TABLE IF NOT EXISTS delay_predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            leg1_train TEXT,
            leg2_train TEXT,
            transfer_station TEXT,
            layover_minutes INTEGER,
            expected_delay_minutes INTEGER,
            risk_level TEXT,
            miss_probability REAL,
            recommendation TEXT,
            created_at TEXT
        )
    """)

    # Cancellation calculations table
    c.execute("""
        CREATE TABLE IF NOT EXISTS cancellation_calculations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            total_fare REAL,
            ticket_type TEXT,
            status TEXT,
            hours_before_departure REAL,
            cancellation_charge REAL,
            refund_amount REAL,
            deduction_percentage REAL,
            created_at TEXT
        )
    """)

    # Seed a default user if none exists
    existing = c.execute("SELECT id FROM users LIMIT 1").fetchone()
    if not existing:
        c.execute(
            "INSERT INTO users (name, email, password, created_at) VALUES (?, ?, ?, ?)",
            ("Team Iron Minds User", "user@ironminds.railway", "", datetime.utcnow().isoformat())
        )

    conn.commit()
    conn.close()
    print("[INFO] SQLite database initialized successfully.")


class _FakeDB:
    """Thin SQLite wrapper that mimics basic dict-based insert/find operations."""

    def __init__(self, table: str):
        self._table = table

    # --- helpers ---
    def _cols_vals(self, doc: dict):
        keys = [k for k in doc if k != "id"]
        cols = ", ".join(keys)
        placeholders = ", ".join(["?" for _ in keys])
        vals = [str(v) if not isinstance(v, (int, float, str)) else v for v in [doc[k] for k in keys]]
        return cols, placeholders, vals

    def insert_one(self, doc: dict):
        conn = get_connection()
        try:
            cols, placeholders, vals = self._cols_vals(doc)
            conn.execute(f"INSERT INTO {self._table} ({cols}) VALUES ({placeholders})", vals)
            conn.commit()
        except Exception as e:
            print(f"[WARN] insert_one failed on {self._table}: {e}")
        finally:
            conn.close()

    def find_one(self, query: dict = None):
        conn = get_connection()
        try:
            if not query:
                row = conn.execute(f"SELECT * FROM {self._table} LIMIT 1").fetchone()
            else:
                conditions = " AND ".join([f"{k} = ?" for k in query])
                vals = list(query.values())
                row = conn.execute(f"SELECT * FROM {self._table} WHERE {conditions} LIMIT 1", vals).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()

    def find(self, query: dict = None):
        conn = get_connection()
        try:
            if not query:
                rows = conn.execute(f"SELECT * FROM {self._table}").fetchall()
            else:
                conditions = " AND ".join([f"{k} = ?" for k in query])
                vals = list(query.values())
                rows = conn.execute(f"SELECT * FROM {self._table} WHERE {conditions}", vals).fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()

    def delete_one(self, query: dict):
        conn = get_connection()
        try:
            conditions = " AND ".join([f"{k} = ?" for k in query])
            vals = list(query.values())
            result = conn.execute(f"DELETE FROM {self._table} WHERE {conditions} LIMIT 1", vals)
            conn.commit()
            return type("R", (), {"deleted_count": result.rowcount})()
        finally:
            conn.close()

    def create_index(self, *args, **kwargs):
        pass  # SQLite handles uniqueness via schema


class _DB:
    """Exposes collections as attributes."""
    def __getattr__(self, name):
        return _FakeDB(name)


db = _DB()


def get_db():
    try:
        yield db
    finally:
        pass
