"""Checks that run without a LiveKit account or any AI model."""

import asyncio
import json
from unittest.mock import MagicMock

import pytest
from livekit.agents import ToolError
from livekit.agents.llm import ChatMessage
from livekit.agents.voice.events import ConversationItemAddedEvent

from agent import NORMAL_TIMES, URGENT_TIMES, Receptionist
from demo_events import DemoEvents

DETAILS = {
    "name": "Dana Lee",
    "phone": "555 0100",
    "address": "12 Oak Street",
    "problem": "Leaking water heater",
}


async def test_urgent_calls_get_times_today() -> None:
    agent = Receptionist(MagicMock())
    assert await agent.get_available_times(None, urgent=True) == " or ".join(
        URGENT_TIMES
    )
    assert await agent.get_available_times(None, urgent=False) == " or ".join(
        NORMAL_TIMES
    )


async def test_books_an_offered_time() -> None:
    agent = Receptionist(MagicMock())
    await agent.get_available_times(None, urgent=True)
    result = await agent.book_visit(None, **DETAILS, time=URGENT_TIMES[0])
    assert result == f"Booked for {URGENT_TIMES[0]}"


async def test_refuses_a_time_that_was_not_offered() -> None:
    with pytest.raises(ToolError):
        await Receptionist(MagicMock()).book_visit(
            None, **DETAILS, time="today at 3 AM"
        )


async def test_reply_speed_and_interruption_reach_the_page() -> None:
    sent: list[dict] = []

    async def send(text: str) -> None:
        sent.append(json.loads(text))

    events = DemoEvents(send)
    user = ChatMessage(role="user", content=["Hi"])
    user.metrics = {"end_of_turn_delay": 0.5}
    reply = ChatMessage(role="assistant", content=["Hello"], interrupted=True)
    reply.metrics = {"e2e_latency": 1.2, "llm_node_ttft": 0.4, "tts_node_ttfb": 0.2}

    events._on_item(ConversationItemAddedEvent(item=user))
    events._on_item(ConversationItemAddedEvent(item=reply))
    task = asyncio.create_task(events._run())
    await asyncio.sleep(0.05)
    task.cancel()

    assert [e["type"] for e in sent] == ["interrupted", "latency"]
    assert sent[1] == {
        "type": "latency",
        "id": reply.id,
        "total_ms": 1200,
        "turn_ms": 500,
        "llm_ms": 400,
        "tts_ms": 200,
    }


async def test_time_limit_events_reach_the_page() -> None:
    sent: list[dict] = []

    async def send(text: str) -> None:
        sent.append(json.loads(text))

    events = DemoEvents(send)
    task = asyncio.create_task(events._run())
    events.send_time_limit(180)
    await events.send_time_up()
    task.cancel()
    assert sent == [{"type": "time_limit", "seconds": 180}, {"type": "time_up"}]
