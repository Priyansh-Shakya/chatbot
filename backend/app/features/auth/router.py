from fastapi import APIRouter, Depends
from typing import Any
from app.core.auth import get_current_user
from app.features.auth.schemas import (
    SignUpRequest,
    SignInRequest,
    RefreshTokenRequest,
    RecoverRequest,
    UpdateUserRequest,
    AuthResponse,
)
from app.features.auth.service import AuthSvc

router = APIRouter()


@router.post("/signup", response_model=Any)
async def signup(req: SignUpRequest, service: AuthSvc):
    """Register a new user with Supabase Auth."""
    print("Signup request Recived:", req)
    return await service.signup(req)


@router.post("/signin", response_model=Any)
async def signin(req: SignInRequest, service: AuthSvc):
    """Sign in an existing user with email and password."""
    return await service.signin(req)


@router.post("/login", response_model=Any)
async def login(req: SignInRequest, service: AuthSvc):
    """Alias for signin."""
    print("SignIn Request Received:", req)
    return await service.signin(req)


@router.post("/token", response_model=Any)
async def token(req: SignInRequest, service: AuthSvc):
    """OAuth/token endpoint supporting password grant."""
    return await service.signin(req)


@router.post("/refresh", response_model=Any)
async def refresh(req: RefreshTokenRequest, service: AuthSvc):
    """Refresh access token using a refresh token."""
    return await service.refresh_token(req)


@router.post("/logout")
async def logout(user: dict = Depends(get_current_user), service: AuthSvc = None):
    """Sign out the current authenticated user."""
    return await service.logout(user)


@router.get("/me", response_model=Any)
async def get_me(user: dict = Depends(get_current_user), service: AuthSvc = None):
    """Get current authenticated user details from Supabase Auth."""
    return await service.get_user(user)


@router.post("/recover", response_model=Any)
async def recover(req: RecoverRequest, service: AuthSvc):
    """Send password reset recovery email."""
    return await service.recover(req)


@router.put("/user", response_model=Any)
async def update_user(
    req: UpdateUserRequest,
    user: dict = Depends(get_current_user),
    service: AuthSvc = None,
):
    """Update current user password, email, or metadata."""
    return await service.update_user(user, req)
