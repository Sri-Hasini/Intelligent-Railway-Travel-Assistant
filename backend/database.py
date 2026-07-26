import os
import sqlite3
import shutil
from datetime import datetime


# ================================================================
# DATABASE LOCATION
# ================================================================
#
# Local computer:
#     backend/rail_assistant.db
#
# Vercel:
#     /tmp/rail_assistant.db
#
# Vercel serverless functions cannot reliably write into the
# deployed application directory, but /tmp is writable.
# ================================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
LOCAL_DB_PATH = os.path.join(BASE_DIR, "rail_assistant.db")

IS_VERCEL = os.getenv("VERCEL") == "1"

if IS_VERCEL:
    DB_PATH = "/tmp/rail_assistant.db"
else:
    DB_PATH = LOCAL_DB_PATH


def prepare_database():
    """
    On Vercel, copy the bundled database into /tmp the first time
    this function instance starts.

    /tmp is writable on Vercel.
    """

    if IS_VERCEL:
        if not os.path.exists(DB_PATH):
            if os.path.exists(LOCAL_DB_PATH):
                try:
                    shutil.copy2(LOCAL_DB_PATH, DB_PATH)
                    print(
                        "[INFO] SQLite database copied to "
                        "/tmp/rail_assistant.db"
                    )
                except Exception as exc:
                    print(
                        f"[WARN] Could not copy existing database: {exc}"
                    )


def get_connection():
    """
    Return a SQLite connection using the correct database path.
    """

    prepare_database()

    conn = sqlite3.connect(
        DB_PATH,
        timeout=20,
        check_same_thread=False,
    )

    conn.row_factory = sqlite3.Row

    return conn


def init_db():
    """
    Create all required database tables if they do not exist.
    """

    conn = get_connection()

    try:
        cursor = conn.cursor()

        # --------------------------------------------------------
        # USERS
        # --------------------------------------------------------

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )

        # --------------------------------------------------------
        # REMINDERS
        # --------------------------------------------------------

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS reminders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL DEFAULT 'guest',
                source_station TEXT,
                destination_station TEXT,
                journey_date TEXT,
                train_number TEXT,
                reservation_opening_date TEXT,
                reminder_time TEXT DEFAULT '08:00 AM',
                status TEXT DEFAULT 'ACTIVE'
            )
            """
        )

        # Handle older databases that may not contain user_id.

        try:
            cursor.execute(
                """
                ALTER TABLE reminders
                ADD COLUMN user_id TEXT NOT NULL DEFAULT 'guest'
                """
            )
        except sqlite3.OperationalError:
            pass

        # --------------------------------------------------------
        # WAITING LIST PREDICTION HISTORY
        # --------------------------------------------------------

        cursor.execute(
            """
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
            """
        )

        # --------------------------------------------------------
        # DELAY PREDICTION HISTORY
        # --------------------------------------------------------

        cursor.execute(
            """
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
            """
        )

        # --------------------------------------------------------
        # CANCELLATION HISTORY
        # --------------------------------------------------------

        cursor.execute(
            """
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
            """
        )

        # --------------------------------------------------------
        # DEFAULT DEMO USER
        # --------------------------------------------------------

        existing_user = cursor.execute(
            "SELECT id FROM users LIMIT 1"
        ).fetchone()

        if not existing_user:
            cursor.execute(
                """
                INSERT INTO users
                (
                    name,
                    email,
                    password,
                    created_at
                )
                VALUES (?, ?, ?, ?)
                """,
                (
                    "Team Iron Minds User",
                    "user@ironminds.railway",
                    "",
                    datetime.utcnow().isoformat(),
                ),
            )

        conn.commit()

        print(
            f"[INFO] SQLite database initialized: {DB_PATH}"
        )

    except Exception as exc:

        conn.rollback()

        print(
            f"[ERROR] Database initialization failed: {exc}"
        )

        raise

    finally:
        conn.close()


# ================================================================
# SQLITE COLLECTION WRAPPER
# ================================================================

class SQLiteCollection:

    def __init__(self, table):
        self.table = table

    def insert_one(self, document):

        conn = get_connection()

        try:

            keys = [
                key
                for key in document.keys()
                if key != "id"
            ]

            columns = ", ".join(keys)

            placeholders = ", ".join(
                ["?" for _ in keys]
            )

            values = []

            for key in keys:

                value = document[key]

                if isinstance(
                    value,
                    (int, float, str, type(None)),
                ):
                    values.append(value)
                else:
                    values.append(str(value))

            cursor = conn.execute(
                f"""
                INSERT INTO {self.table}
                ({columns})
                VALUES ({placeholders})
                """,
                values,
            )

            conn.commit()

            return type(
                "InsertResult",
                (),
                {
                    "inserted_id": cursor.lastrowid
                },
            )()

        except Exception:

            conn.rollback()

            raise

        finally:

            conn.close()

    def find_one(self, query=None):

        conn = get_connection()

        try:

            if not query:

                row = conn.execute(
                    f"""
                    SELECT *
                    FROM {self.table}
                    LIMIT 1
                    """
                ).fetchone()

            else:

                conditions = " AND ".join(
                    [
                        f"{key} = ?"
                        for key in query.keys()
                    ]
                )

                values = list(query.values())

                row = conn.execute(
                    f"""
                    SELECT *
                    FROM {self.table}
                    WHERE {conditions}
                    LIMIT 1
                    """,
                    values,
                ).fetchone()

            if row:
                return dict(row)

            return None

        finally:

            conn.close()

    def find(self, query=None):

        conn = get_connection()

        try:

            if not query:

                rows = conn.execute(
                    f"""
                    SELECT *
                    FROM {self.table}
                    """
                ).fetchall()

            else:

                conditions = " AND ".join(
                    [
                        f"{key} = ?"
                        for key in query.keys()
                    ]
                )

                values = list(query.values())

                rows = conn.execute(
                    f"""
                    SELECT *
                    FROM {self.table}
                    WHERE {conditions}
                    """,
                    values,
                ).fetchall()

            return [
                dict(row)
                for row in rows
            ]

        finally:

            conn.close()

    def delete_one(self, query):

        conn = get_connection()

        try:

            conditions = " AND ".join(
                [
                    f"{key} = ?"
                    for key in query.keys()
                ]
            )

            values = list(query.values())

            cursor = conn.execute(
                f"""
                DELETE FROM {self.table}
                WHERE {conditions}
                """,
                values,
            )

            conn.commit()

            return type(
                "DeleteResult",
                (),
                {
                    "deleted_count": cursor.rowcount
                },
            )()

        except Exception:

            conn.rollback()

            raise

        finally:

            conn.close()

    def create_index(self, *args, **kwargs):
        return None


# ================================================================
# DATABASE OBJECT
# ================================================================

class Database:

    def __getattr__(self, collection_name):

        return SQLiteCollection(
            collection_name
        )


db = Database()


def get_db():

    yield db