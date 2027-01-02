import json
from collections.abc import AsyncIterable, AsyncIterator
from typing import Any, TypedDict

from fastapi.encoders import jsonable_encoder
from sse_starlette.sse import EventSourceResponse, ServerSentEvent


class StreamEvent(TypedDict):
    event: str
    data: Any


async def _serialize_events(
    events: AsyncIterable[StreamEvent],
) -> AsyncIterator[ServerSentEvent]:
    async for event in events:
        yield ServerSentEvent(
            event=event["event"],
            data=json.dumps(jsonable_encoder(event["data"]), separators=(",", ":")),
        )


def stream_events(events: AsyncIterable[StreamEvent]) -> EventSourceResponse:
    return EventSourceResponse(_serialize_events(events))
