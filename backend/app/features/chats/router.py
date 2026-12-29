from fastapi import APIRouter, Depends, status
from uuid import UUID
from app.features.chats import schemas
from app.core.auth import get_current_user
from app.features.chats.service import ChatSvc

router = APIRouter()


@router.get('/chats', response_model=schemas.ChatList)
async def user_chat_list(user = Depends(get_current_user), service: ChatSvc = None):
    items = await service.user_chats(user)
    return schemas.ChatList(items=items)


@router.post('/chats', response_model=schemas.ChatRead, status_code=status.HTTP_201_CREATED)
async def create_chat(chat: schemas.ChatCreate, user = Depends(get_current_user), service: ChatSvc = None):
    print("CREATE CHAT API CALLED:", chat)
    return await service.create_chat(chat, user)


@router.get('/chats/{chat_id}', response_model=schemas.ChatRead)
async def get_chat(chat_id: UUID, user = Depends(get_current_user), service: ChatSvc = None):
    return await service.get_chat(chat_id, user)


@router.patch('/chats/{chat_id}', response_model=schemas.ChatRead)
async def update_chat(chat_id: UUID, chat: schemas.ChatUpdate, user = Depends(get_current_user), service: ChatSvc = None):
    return await service.update_chat(chat, chat_id, user)


@router.delete('/chats/{chat_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_chat(chat_id: UUID, user = Depends(get_current_user), service: ChatSvc = None):
    await service.delete_chat(chat_id, user)
    return None
