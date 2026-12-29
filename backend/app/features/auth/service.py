import os
import httpx
from fastapi import HTTPException, Depends
from typing_extensions import Annotated
from app.features.auth.schemas import (
    SignUpRequest,
    SignInRequest,
    RefreshTokenRequest,
    RecoverRequest,
    UpdateUserRequest,
)

SUPABASE_URL = os.getenv("SUPABASE_URL", "http://127.0.0.1:54321")
DEFAULT_LOCAL_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJpYXQiOjE2ODg5ODIxMDAsImV4cCI6MjAwNDU1ODUwMH0.q29505_9oQx0aWj19m375zO68eM_d88f_g131_f"
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", DEFAULT_LOCAL_ANON_KEY)


class AuthService:
    def __init__(self):
        self.base_url = f"{SUPABASE_URL.rstrip('/')}/auth/v1"
        self.headers = {
            "apikey": SUPABASE_ANON_KEY,
            "Content-Type": "application/json",
        }

    async def _handle_response(self, response: httpx.Response):
        if response.is_error:
            try:
                err_data = response.json()
                detail = (
                    err_data.get("error_description")
                    or err_data.get("msg")
                    or err_data.get("message")
                    or response.text
                )
                print(f"[AuthService] Supabase error ({response.status_code}): {detail}")
            except Exception:
                detail = response.text
            print(f"[AuthService] Supabase error ({response.status_code}): {detail}")
            raise HTTPException(status_code=response.status_code, detail=detail)
        return response.json()

    async def signup(self, req: SignUpRequest) -> dict:
        url = f"{self.base_url}/signup"
        payload = {
            "email": req.email,
            "password": req.password,
        }
        if req.data:
            payload["data"] = req.data

        async with httpx.AsyncClient() as client:
            res = await client.post(url, json=payload, headers=self.headers)
            return await self._handle_response(res)

    async def signin(self, req: SignInRequest) -> dict:
        url = f"{self.base_url}/token?grant_type=password"
        payload = {
            "email": req.email,
            "password": req.password,
        }
        async with httpx.AsyncClient() as client:
            res = await client.post(url, json=payload, headers=self.headers)
            return await self._handle_response(res)

    async def refresh_token(self, req: RefreshTokenRequest) -> dict:
        if not req.refresh_token:
            raise HTTPException(status_code=400, detail="Refresh token is missing")
        url = f"{self.base_url}/token?grant_type=refresh_token"
        payload = {
            "refresh_token": req.refresh_token,
        }
        async with httpx.AsyncClient() as client:
            res = await client.post(url, json=payload, headers=self.headers)
            return await self._handle_response(res)

    async def logout(self, user: dict) -> dict:
        url = f"{self.base_url}/logout"
        headers = {**self.headers, "Authorization": f"Bearer {user['token']}"}
        async with httpx.AsyncClient() as client:
            res = await client.post(url, headers=headers)
            if res.status_code == 204 or res.is_success:
                return {"message": "Successfully logged out"}
            return await self._handle_response(res)

    async def get_user(self, user: dict) -> dict:
        url = f"{self.base_url}/user"
        headers = {**self.headers, "Authorization": f"Bearer {user['token']}"}
        async with httpx.AsyncClient() as client:
            res = await client.get(url, headers=headers)
            return await self._handle_response(res)

    async def recover(self, req: RecoverRequest) -> dict:
        url = f"{self.base_url}/recover"
        payload = {"email": req.email}
        async with httpx.AsyncClient() as client:
            res = await client.post(url, json=payload, headers=self.headers)
            if res.is_success:
                return {"message": "Password recovery email sent if user exists"}
            return await self._handle_response(res)

    async def update_user(self, user: dict, req: UpdateUserRequest) -> dict:
        url = f"{self.base_url}/user"
        headers = {**self.headers, "Authorization": f"Bearer {user['token']}"}
        payload = {}
        if req.password:
            payload["password"] = req.password
        if req.email:
            payload["email"] = req.email
        if req.data:
            payload["data"] = req.data

        async with httpx.AsyncClient() as client:
            res = await client.put(url, json=payload, headers=headers)
            return await self._handle_response(res)


AuthSvc = Annotated[AuthService, Depends()]
