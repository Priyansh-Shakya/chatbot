from fastapi import APIRouter, Depends, status
from uuid import UUID
from app.core.auth import get_current_user
from app.features.personas.service import PersonaSvc
from app.features.personas.schemas import PersonaInput, PersonaUpdate, PersonaRead, PersonaListResponse

router = APIRouter()


@router.get("", response_model=PersonaListResponse)
async def list_personas(user: dict = Depends(get_current_user), service: PersonaSvc = None):
    """The user's personas."""
    return await service.list_personas(user)


@router.post("", response_model=PersonaRead, status_code=status.HTTP_201_CREATED)
async def create_persona(persona_in: PersonaInput, user: dict = Depends(get_current_user), service: PersonaSvc = None):
    """Create a persona."""
    return await service.create_persona(user, persona_in)


@router.get("/{persona_id}", response_model=PersonaRead)
async def get_persona(persona_id: UUID, user: dict = Depends(get_current_user), service: PersonaSvc = None):
    """Get a persona."""
    return await service.get_persona(user, persona_id)


@router.patch("/{persona_id}", response_model=PersonaRead)
async def update_persona(persona_id: UUID, persona_update: PersonaUpdate, user: dict = Depends(get_current_user), service: PersonaSvc = None):
    """Update a persona."""
    return await service.update_persona(user, persona_id, persona_update)


@router.delete("/{persona_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_persona(persona_id: UUID, user: dict = Depends(get_current_user), service: PersonaSvc = None):
    """Delete a persona."""
    await service.delete_persona(user, persona_id)
    return None
