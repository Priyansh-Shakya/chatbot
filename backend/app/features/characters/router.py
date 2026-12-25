from fastapi import APIRouter, Depends, status, Query
from uuid import UUID
from typing import Optional, List
from app.core.auth import get_current_user, get_current_user_optional
from app.features.characters.service import CharacterSvc
from app.features.characters.schemas import (
    CharacterCreate,
    CharacterUpdate,
    CharacterMemberInput,
    CharacterMemberUpdate,
    CharacterDetail,
    CharacterPage,
    CharacterMember,
    ContentRating,
)

router = APIRouter()


@router.get("/characters", response_model=CharacterPage)
async def browse_characters(
    q: Optional[str] = None,
    tag: Optional[List[str]] = Query(None),
    rating: Optional[ContentRating] = None,
    sort: str = "trending",
    creator_id: Optional[UUID] = None,
    limit: int = 20,
    cursor: Optional[str] = None,
    user: Optional[dict] = Depends(get_current_user_optional),
    service: CharacterSvc = None,
):
    """Browse and search public characters."""
    return await service.browse_characters(user, q, tag, rating, sort, creator_id, limit, cursor)


@router.post("/characters", response_model=CharacterDetail, status_code=status.HTTP_201_CREATED)
async def create_character(
    data: CharacterCreate,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Create a character with its cast members."""
    return await service.create_character(user, data)


@router.get("/me/characters", response_model=CharacterPage)
async def list_my_characters(
    limit: int = 20,
    cursor: Optional[str] = None,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Characters created by the current user."""
    return await service.list_my_characters(user, limit, cursor)


@router.get("/me/favorites", response_model=CharacterPage)
async def list_my_favorites(
    limit: int = 20,
    cursor: Optional[str] = None,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Characters the current user has favorited."""
    return await service.list_my_favorites(user, limit, cursor)


@router.get("/tags", response_model=dict)
async def list_tags(kind: Optional[str] = None, service: CharacterSvc = None):
    """Tags for filters and the character editor."""
    return await service.list_tags(kind)


@router.get("/characters/{character_id}", response_model=CharacterDetail)
async def get_character(
    character_id: UUID,
    user: Optional[dict] = Depends(get_current_user_optional),
    service: CharacterSvc = None,
):
    """Character detail."""
    return await service.get_character(user, character_id)


@router.patch("/characters/{character_id}", response_model=CharacterDetail)
async def update_character(
    character_id: UUID,
    data: CharacterUpdate,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Update character fields."""
    return await service.update_character(user, character_id, data)


@router.delete("/characters/{character_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_character(
    character_id: UUID,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Delete a character."""
    await service.delete_character(user, character_id)
    return None


@router.put("/characters/{character_id}/favorite", status_code=status.HTTP_204_NO_CONTENT)
async def favorite_character(
    character_id: UUID,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Add to favorites (idempotent)."""
    await service.favorite_character(user, character_id)
    return None


@router.delete("/characters/{character_id}/favorite", status_code=status.HTTP_204_NO_CONTENT)
async def unfavorite_character(
    character_id: UUID,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Remove from favorites (idempotent)."""
    await service.unfavorite_character(user, character_id)
    return None


@router.post("/characters/{character_id}/members", response_model=CharacterMember, status_code=status.HTTP_201_CREATED)
async def add_character_member(
    character_id: UUID,
    member_in: CharacterMemberInput,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Add a cast member to a character."""
    return await service.add_character_member(user, character_id, member_in)


@router.patch("/characters/{character_id}/members/{member_id}", response_model=CharacterMember)
async def update_character_member(
    character_id: UUID,
    member_id: UUID,
    member_update: CharacterMemberUpdate,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Update a cast member."""
    return await service.update_character_member(user, character_id, member_id, member_update)


@router.delete("/characters/{character_id}/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_character_member(
    character_id: UUID,
    member_id: UUID,
    user: dict = Depends(get_current_user),
    service: CharacterSvc = None,
):
    """Remove a cast member."""
    await service.delete_character_member(user, character_id, member_id)
    return None
