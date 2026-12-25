from fastapi import APIRouter, Depends
from pydantic import BaseModel
from app.core.db import get_db
from app.core.auth import get_current_user
from app.features.profiles.service import ProfileSvc
from app.features.profiles import schemas
from app.features.profiles.schemas import ProfileCreate, ProfileRead

router = APIRouter()


class AgeConfirmationRequest(BaseModel):
    confirmed_adult: bool


@router.post('/me', response_model=ProfileRead)
async def create_profile(user: dict = Depends(get_current_user), profile: ProfileCreate = None, service: ProfileSvc = None):
    return await service.create_profile(user, profile)


@router.get('/me', response_model=ProfileRead)
async def get_user_profile(user: dict = Depends(get_current_user), service: ProfileSvc = None):
    return await service.user_profile(user)


@router.patch('/me', response_model=ProfileRead)
async def update_user_profile(profile: schemas.ProfileUpdate, user: dict = Depends(get_current_user), service: ProfileSvc = None):
    return await service.update_profile(user=user, profile=profile)


@router.delete('/me')
async def delete_profile(user: dict = Depends(get_current_user), service: ProfileSvc = None):
    return await service.delete_profile(user)


@router.post('/me/age-confirmation', response_model=ProfileRead)
async def user_age_confirmation(body: AgeConfirmationRequest, user: dict = Depends(get_current_user), service: ProfileSvc = None):
    return await service.user_age_confirm(user)


@router.get('/me/usage')
async def user_usage(user: dict = Depends(get_current_user), service: ProfileSvc = None):
    return await service.get_user_usage(user)
