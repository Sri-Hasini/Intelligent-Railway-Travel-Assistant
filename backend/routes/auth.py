from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from database import get_db
import hashlib
import secrets
from datetime import datetime

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


def hash_password(password: str) -> str:
    """Simple SHA-256 password hashing."""
    return hashlib.sha256(password.encode()).hexdigest()


def generate_token(user_id: str) -> str:
    """Generate a simple token for the session."""
    return f"{user_id}_{secrets.token_hex(32)}"


@router.post("/register")
def register(payload: RegisterRequest, db=Depends(get_db)):
    # Check if email already exists
    existing = db.users.find_one({"email": payload.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered.")

    # Create new user with hashed password
    new_user = {
        "name": payload.name,
        "email": payload.email,
        "password": hash_password(payload.password),
        "created_at": datetime.utcnow().isoformat()
    }
    db.users.insert_one(new_user)

    # Fetch the newly created user to get its id
    created = db.users.find_one({"email": payload.email})
    user_id_str = str(created["id"])
    token = generate_token(user_id_str)

    return {
        "access_token": token,
        "user": {
            "id": user_id_str,
            "name": new_user["name"],
            "email": new_user["email"],
        },
    }


@router.post("/login")
def login(payload: LoginRequest, db=Depends(get_db)):
    user = db.users.find_one({"email": payload.email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if user["password"] != hash_password(payload.password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    user_id_str = str(user["id"])
    token = generate_token(user_id_str)

    return {
        "access_token": token,
        "user": {
            "id": user_id_str,
            "name": user["name"],
            "email": user["email"],
        },
    }
