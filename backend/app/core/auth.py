import os
import time
import uuid

import httpx
from dotenv import load_dotenv
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer
from jose import jwt

from app.core.db import get_db

load_dotenv()

# ---------------------------------------------------------------------------
# HTTPBearer extracts the "Authorization: Bearer <token>" header automatically.
# FastAPI will return a 403 by itself if the header is missing entirely.
# ---------------------------------------------------------------------------
security = HTTPBearer()

# ---------------------------------------------------------------------------
# SUPABASE_URL must match whatever your frontend is pointing at:
#   Local dev  → http://127.0.0.1:54321   (supabase start)
#   Production → https://yourproject.supabase.co
# ---------------------------------------------------------------------------
SUPABASE_URL = os.getenv("SUPABASE_URL")
if not SUPABASE_URL:
    raise RuntimeError("SUPABASE_URL is not set in your .env file")

# Standard OIDC path — Supabase will not change this URL.
JWKS_URL = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"

# Local JWT secret fallback for local Supabase development (HS256)
DEFAULT_LOCAL_JWT_SECRET = "super-secret-jwt-token-with-at-least-32-characters-long"
SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", DEFAULT_LOCAL_JWT_SECRET)

# ---------------------------------------------------------------------------
# JWKS (JSON Web Key Set) cache
# ---------------------------------------------------------------------------
_jwks_cache: dict | None = None
_jwks_fetched_at: float = 0
JWKS_TTL_SECONDS = 3600  # 1 hour


async def get_jwks() -> dict:
    """Fetch Supabase public keys, using a TTL-based in-memory cache."""
    global _jwks_cache, _jwks_fetched_at

    cache_age = time.time() - _jwks_fetched_at
    if _jwks_cache is None or cache_age > JWKS_TTL_SECONDS:
        async with httpx.AsyncClient() as client:
            response = await client.get(JWKS_URL)
            response.raise_for_status()
            _jwks_cache = response.json()
            _jwks_fetched_at = time.time()

    return _jwks_cache


async def get_public_key(token: str) -> dict:
    """Match the token's 'kid' (key ID) header against our cached JWKS."""
    headers = jwt.get_unverified_header(token)
    kid = headers.get("kid")
    if not kid:
        raise HTTPException(status_code=401, detail="Token header missing 'kid'")

    jwks = await get_jwks()
    for key in jwks.get("keys", []):
        if key["kid"] == kid:
            return key

    global _jwks_cache
    _jwks_cache = None
    jwks = await get_jwks()
    for key in jwks.get("keys", []):
        if key["kid"] == kid:
            return key

    raise HTTPException(status_code=401, detail="Public key not found for this token")


async def get_current_user(creds=Depends(security)) -> dict:
    """
    FastAPI dependency — validates the JWT and returns the decoded user payload.
    Supports both local Supabase (HS256 with JWT secret) and production Supabase (ES256 via JWKS).
    """
    token = creds.credentials

    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg", "ES256")

        if alg == "HS256":
            payload = jwt.decode(
                token,
                SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
        else:
            key = await get_public_key(token)
            payload = jwt.decode(
                token,
                key,
                algorithms=[alg, "ES256", "RS256"],
                options={"verify_aud": False},
            )
    except HTTPException:
        raise
    except Exception as e:
        print(f"[auth] JWT verification failed: {e}")
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    return {
        "id":    payload["sub"],          # Supabase user UUID
        "email": payload.get("email"),
        "role":  payload.get("role"),
        "token": token,                   # pass this to supabase-py server-side calls
    }


# Doesn't automatically raise 403 if Authorization header is missing
optional_security = HTTPBearer(auto_error=False)


async def get_current_user_optional(
    creds=Depends(optional_security),
) -> dict | None:
    """Optional authentication dependency."""
    if creds is None:
        return None

    token = creds.credentials

    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg", "ES256")

        if alg == "HS256":
            payload = jwt.decode(
                token,
                SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
        else:
            key = await get_public_key(token)
            payload = jwt.decode(
                token,
                key,
                algorithms=[alg, "ES256", "RS256"],
                options={"verify_aud": False},
            )

        return {
            "id": payload["sub"],
            "email": payload.get("email"),
            "role": payload.get("role"),
            "token": token,
        }
    except Exception as e:
        print(f"[auth] Optional auth failed: {e}")
        return None


async def check_role(user: dict | None, db) -> str:
    """Fetch role from DB users table for the given JWT user."""
    if user is None or not user.get("id"):
        return "guest"
    try:
        uid = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        row = await db.fetchrow("select role::text from users where user_id = $1", uid)
        return row["role"] if row and row.get("role") else "guest"
    except Exception as e:
        print(f"[auth] Error checking role for user {user.get('id')}: {e}")
        return "guest"


async def is_admin(user: dict | None, db) -> bool:
    role = await check_role(user, db)
    return role == "admin"


async def require_admin(user=Depends(get_current_user), db=Depends(get_db)) -> dict:
    """FastAPI dependency enforcing admin role or raising HTTP 403."""
    if not await is_admin(user, db):
        raise HTTPException(status_code=403, detail="Forbidden: Admin access required")
    return user
