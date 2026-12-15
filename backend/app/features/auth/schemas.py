from pydantic import BaseModel, EmailStr
from typing import Optional, Dict, Any


class SignUpRequest(BaseModel):
    email: EmailStr
    password: str
    data: Optional[Dict[str, Any]] = None  # user_metadata


class SignInRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class RecoverRequest(BaseModel):
    email: EmailStr


class UpdateUserRequest(BaseModel):
    password: Optional[str] = None
    email: Optional[EmailStr] = None
    data: Optional[Dict[str, Any]] = None  # user_metadata


class UserResponse(BaseModel):
    id: str
    email: Optional[str] = None
    role: Optional[str] = None
    aud: Optional[str] = None
    user_metadata: Optional[Dict[str, Any]] = None
    app_metadata: Optional[Dict[str, Any]] = None


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in: Optional[int] = None
    expires_at: Optional[int] = None
    user: Optional[Dict[str, Any] | UserResponse] = None
