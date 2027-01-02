from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response, status
from sse_starlette.sse import EventSourceResponse

from app.core.ai_service import StreamEvent, stream_events
from app.core.auth import get_current_user
from app.features.messages import schemas
from app.features.messages.service import MessageSvc


router = APIRouter()


@router.get("/chats/{chat_id}/turns", response_model=schemas.TurnPage)
async def list_turns(
    chat_id: UUID,
    limit: int = Query(20, ge=1, le=100),
    cursor: str | None = None,
    user: dict = Depends(get_current_user),
    service: MessageSvc = None,
):
    return await service.list_turns(chat_id, UUID(str(user["id"])), limit, cursor)



#. Saves user's query in Db , generates and streams AI response and saves it to db too.
@router.post(
    "/chats/{chat_id}/turns",
    status_code=status.HTTP_200_OK,
    response_class=EventSourceResponse,
)
async def send_turn(
    chat_id: UUID,
    request: schemas.SendTurnRequest,
    idempotency_key: str | None = Header(None, alias="Idempotency-Key", max_length=100),
    user: dict = Depends(get_current_user),
    service: MessageSvc = None,
):
    user_id = UUID(str(user["id"]))
    turn = await service.send_turn(user, chat_id, request)

    async def events():
        yield StreamEvent(
            event="user_turn.saved",
            data={"turn": turn},
        )
        if request.respond:
            async for event in service.stream_ai_response(chat_id, user_id):
                yield event

    return stream_events(events())


@router.delete(
    "/chats/{chat_id}/turns/{turn_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
) #. Used for deleting a top level message and all messages(chats) after it. Rewinds conversation to turn user wants.
async def rewind_to_before_turn(
    chat_id: UUID,
    turn_id: UUID,
    user: dict = Depends(get_current_user),
    service: MessageSvc = None,
):
    await service.delete_turn_and_following(chat_id, turn_id, UUID(str(user["id"])))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/chats/{chat_id}/turns/{turn_id}/variants",
    response_model=schemas.TurnVariantList,
)
async def list_turn_variants(
    chat_id: UUID,
    turn_id: UUID,
    user: dict = Depends(get_current_user),
    service: MessageSvc = None,
):
    return await service.list_variants(chat_id, turn_id, UUID(str(user["id"])))

#. Used for regeneratiing a varient of already existing user-ai message set.
@router.post(
    "/chats/{chat_id}/turns/{turn_id}/regenerate",
    status_code=status.HTTP_200_OK,
)
async def regenerate_turn(
    chat_id: UUID,
    turn_id: UUID,
    idempotency_key: str | None = Header(None, alias="Idempotency-Key", max_length=100),
    user: dict = Depends(get_current_user),
):
    raise HTTPException(status_code=501, detail="Turn generation is not implemented")


@router.put(
    "/chats/{chat_id}/turns/{turn_id}/selected-variant",
    response_model=schemas.TurnRead,
)
async def select_turn_variant(
    chat_id: UUID,
    turn_id: UUID,
    request: schemas.SelectVariantRequest,
    user: dict = Depends(get_current_user),
    service: MessageSvc = None,
):
    return await service.select_variant(
        chat_id,
        turn_id,
        request.variant_id,
        UUID(str(user["id"])),
    )


@router.patch(
    "/chats/{chat_id}/messages/{message_id}",
    response_model=schemas.MessageRead,
)
async def edit_message(
    chat_id: UUID,
    message_id: UUID,
    request: schemas.EditMessageRequest,
    user: dict = Depends(get_current_user),
    service: MessageSvc = None,
):
    return await service.edit_message(
        chat_id,
        message_id,
        UUID(str(user["id"])),
        request.text,
    )
