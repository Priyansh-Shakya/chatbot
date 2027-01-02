import json
import os
from collections.abc import AsyncIterator, Mapping, Sequence
from typing import Any

import httpx


OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"
POLLINATION_CHAT_URL = "https://gen.pollinations.ai/v1/chat/completions"


async def _stream_chat_completion(
    *,
    provider: str,
    url: str,
    api_key: str,
    model: str,
    messages: Sequence[Mapping[str, Any]],
    temperature: float,
    max_tokens: int,
) -> AsyncIterator[str]:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }
    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "stream": True,
    }

    timeout = httpx.Timeout(connect=20, read=120, write=30, pool=10)
    async with httpx.AsyncClient(timeout=timeout) as client:
        async with client.stream("POST", url, headers=headers, json=payload) as response:
            if response.is_error:
                body = (await response.aread()).decode("utf-8", errors="replace")
                raise RuntimeError(f"{provider} API returned HTTP {response.status_code}: {body[:1000]}")

            data_lines: list[str] = []
            async for line in response.aiter_lines():
                if line.startswith("data:"):
                    data_lines.append(line[5:].lstrip())
                elif not line and data_lines:
                    chunk = _content_from_sse_data(provider, "\n".join(data_lines))
                    data_lines.clear()
                    if chunk is not None:
                        yield chunk

            if data_lines:
                chunk = _content_from_sse_data(provider, "\n".join(data_lines))
                if chunk is not None:
                    yield chunk


def _content_from_sse_data(provider: str, data: str) -> str | None:
    if data == "[DONE]":
        return None

    try:
        event = json.loads(data)
    except json.JSONDecodeError as error:
        raise RuntimeError(f"{provider} returned malformed streaming data") from error

    choices = event.get("choices")
    if not isinstance(choices, list) or not choices:
        return None

    delta = choices[0].get("delta", {})
    content = delta.get("content")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(
            part["text"]
            for part in content
            if isinstance(part, dict) and isinstance(part.get("text"), str)
        )
    return None


async def openrouter_chat(
    messages: Sequence[Mapping[str, Any]],
    model: str | None = None,
    temperature: float = 0.7,
    max_tokens: int = 1000,
) -> AsyncIterator[str]:
    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        raise RuntimeError("OPENROUTER_API_KEY is not set")
    selected_model = model or os.getenv("OPENROUTER_MODEL")
    if not selected_model:
        raise RuntimeError("OPENROUTER_MODEL is not set")

    async for chunk in _stream_chat_completion(
        provider="OpenRouter",
        url=os.getenv("OPENROUTER_BASE_URL", OPENROUTER_CHAT_URL),
        api_key=api_key,
        model=selected_model,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
    ):
        yield chunk


async def pollination_chat(
    messages: Sequence[Mapping[str, Any]],
    model: str | None = None,
    temperature: float = 0.7,
    max_tokens: int = 1000,
) -> AsyncIterator[str]:
    api_key = os.getenv("POLLINATION_AI_API")
    if not api_key:
        raise RuntimeError("POLLINATION_AI_API is not set")
    selected_model = model or os.getenv("POLLINATION_MODEL")
    if not selected_model:
        raise RuntimeError("POLLINATION_MODEL is not set")

    async for chunk in _stream_chat_completion(
        provider="Pollinations AI",
        url=os.getenv("POLLINATION_AI_BASE_URL", POLLINATION_CHAT_URL),
        api_key=api_key,
        model=selected_model,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
    ):
        yield chunk


async def request_llm(
    provider: int,
    messages: Sequence[Mapping[str, Any]],
    model: str | None = None,
    temperature: float = 0.7,
    max_tokens: int = 1000,
) -> AsyncIterator[str]:
    if provider == 1:
        chunks = openrouter_chat(messages, model, temperature, max_tokens)
    elif provider == 2:
        chunks = pollination_chat(messages, model, temperature, max_tokens)
    else:
        raise ValueError("provider must be 1 (OpenRouter) or 2 (Pollinations AI)")

    async for chunk in chunks:
        yield chunk
