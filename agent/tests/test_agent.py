"""Checks that run without a LiveKit account or any AI model."""

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock

import pytest
from livekit.agents import ToolError
from livekit.agents.llm import ChatMessage
from livekit.agents.voice.events import ConversationItemAddedEvent

import agent as agent_module
from agent import (
    GOODBYE,
    NORMAL_TIMES,
    URGENT_TIMES,
    Receptionist,
    end_call_at_limit,
)
from demo_events import DemoEvents

DETAILS = {
    "name": "Dana Lee",
    "phone": "555 0100",
    "address": "12 Oak Street",
    "problem": "Leaking water heater",
}


async def test_urgent_calls_get_times_today() -> None:
    agent = Receptionist()
    assert await agent.get_available_times(None, urgent=True) == " or ".join(
        URGENT_TIMES
    )
    assert await agent.get_available_times(None, urgent=False) == " or ".join(
        NORMAL_TIMES
    )


async def test_books_an_offered_time() -> None:
    agent = Receptionist()
    await agent.get_available_times(None, urgent=True)
    result = await agent.book_visit(None, **DETAILS, time=URGENT_TIMES[0])
    assert result == f"Booked for {URGENT_TIMES[0]}"


async def test_refuses_a_time_that_was_not_offered() -> None:
    with pytest.raises(ToolError):
        await Receptionist().book_visit(None, **DETAILS, time="today at 3 AM")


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


def _fake_call() -> tuple[MagicMock, MagicMock, MagicMock, list[str]]:
    """A call with no LiveKit connection. The list records what happened, in order."""
    steps: list[str] = []
    ctx, session, events = MagicMock(), MagicMock(), MagicMock()
    events.send_time_up = AsyncMock(side_effect=lambda: steps.append("time_up"))
    session.interrupt = AsyncMock()
    speech = MagicMock()
    speech.wait_for_playout = AsyncMock(side_effect=lambda: steps.append("goodbye"))
    session.say.return_value = speech
    ctx.delete_room = AsyncMock(side_effect=lambda: steps.append("delete_room"))
    ctx.shutdown.side_effect = lambda reason: steps.append("shutdown")
    return ctx, session, events, steps


async def test_time_limit_says_goodbye_then_ends_the_call(monkeypatch) -> None:
    monkeypatch.setattr(agent_module, "CALL_LIMIT_SECONDS", 0.05)
    ctx, session, events, steps = _fake_call()
    task = asyncio.create_task(end_call_at_limit(ctx, session, events))
    await asyncio.sleep(0.01)
    assert steps == []
    await task
    assert steps == ["time_up", "goodbye", "delete_room", "shutdown"]
    session.say.assert_called_once_with(GOODBYE, allow_interruptions=False)


@pytest.mark.parametrize("problem", ["error", "stuck"])
async def test_time_limit_ends_the_call_if_goodbye_fails(monkeypatch, problem) -> None:
    monkeypatch.setattr(agent_module, "CALL_LIMIT_SECONDS", 0)
    monkeypatch.setattr(agent_module, "GOODBYE_TIMEOUT_SECONDS", 0.05)
    ctx, session, events, steps = _fake_call()
    if problem == "error":
        session.say.side_effect = RuntimeError("AgentSession isn't running")
    else:
        session.say.return_value.wait_for_playout = asyncio.Event().wait
    await end_call_at_limit(ctx, session, events)
    assert steps == ["time_up", "delete_room", "shutdown"]


async def test_time_limit_does_nothing_after_the_caller_leaves(monkeypatch) -> None:
    monkeypatch.setattr(agent_module, "CALL_LIMIT_SECONDS", 0.02)
    ctx, session, events, steps = _fake_call()
    task = asyncio.create_task(end_call_at_limit(ctx, session, events))
    await asyncio.sleep(0)
    task.cancel()
    await asyncio.sleep(0.05)
    assert task.cancelled()
    assert steps == []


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
