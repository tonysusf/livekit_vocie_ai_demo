"""How a call ends. These run the real LiveKit session with scripted replies in place of
the AI model, so they need no account and use no AI minutes."""

import asyncio
import json
from collections.abc import AsyncIterator
from unittest.mock import AsyncMock, MagicMock

import pytest
from livekit.agents import AgentSession, llm

import call_ending
import demo_events
from agent import URGENT_TIMES, Receptionist
from call_ending import GOODBYE, STILL_THERE, TIME_UP_GOODBYE, CallEnding
from demo_events import DemoEvents

BOOKING = {
    "name": "Dana Lee",
    "phone": "555 0100",
    "address": "12 Oak Street",
    "problem": "Leaking water heater",
    "time": URGENT_TIMES[0],
}


class NoModel(llm.LLM):
    """LiveKit needs a model to be set, but the script answers before it is used."""

    def chat(self, **_):
        raise AssertionError("the tests should never ask a model")


class ScriptedReceptionist(Receptionist):
    """Replies with the next line of a script: words to say, or an action to use."""

    def __init__(self, ending: CallEnding, script: list) -> None:
        super().__init__(ending)
        self.script = script
        self._offered_times = [*URGENT_TIMES]

    async def llm_node(self, chat_ctx, tools, model_settings) -> AsyncIterator:
        line = self.script.pop(0)
        if isinstance(line, str):
            yield line
            return
        name, args = line
        call = llm.FunctionToolCall(
            name=name, arguments=json.dumps(args), call_id=f"call_{len(self.script)}"
        )
        yield llm.ChatChunk(
            id="scripted", delta=llm.ChoiceDelta(role="assistant", tool_calls=[call])
        )


class Call:
    """A call with no LiveKit room. `ended` lists what happened when it closed."""

    def __init__(self, script: list) -> None:
        self.ended: list[str] = []
        self.sent: list[str] = []
        ctx = MagicMock()
        ctx.delete_room = AsyncMock(side_effect=lambda: self.ended.append("room"))
        ctx.shutdown.side_effect = lambda reason: self.ended.append(reason)

        async def send(text: str) -> None:
            self.sent.append(json.loads(text)["type"])

        self.session = AgentSession(llm=NoModel(), user_away_timeout=0.1)
        self.events = DemoEvents(send)
        self.events.attach(self.session)
        self.ending = CallEnding(ctx, self.session, self.events)
        self.agent = ScriptedReceptionist(self.ending, script)

    async def __aenter__(self) -> "Call":
        await self.session.start(self.agent)
        return self

    async def __aexit__(self, *_) -> None:
        await self.ending.aclose()
        await self.session.aclose()
        await self.events.aclose()

    async def says(self, text: str) -> None:
        await self.session.run(user_input=text)

    @property
    def heard(self) -> list[str]:
        """What the caller heard, in order."""
        return [
            item.text_content
            for item in self.session.history.items
            if item.type == "message" and item.role == "assistant"
        ]


@pytest.fixture(autouse=True)
def short_waits(monkeypatch) -> None:
    monkeypatch.setattr(call_ending, "NO_ANSWER_SECONDS", 0.1)
    monkeypatch.setattr(call_ending, "GOODBYE_TIMEOUT_SECONDS", 0.5)
    monkeypatch.setattr(call_ending, "CLOSE_DELAY_SECONDS", 0)


def slow_goodbye(call: Call) -> tuple[list[str], MagicMock]:
    """Replaces speech with a goodbye that plays until the test finishes it."""
    said: list[str] = []
    speech = MagicMock(interrupted=False)
    speech.finished = asyncio.Event()
    speech.wait_for_playout = speech.finished.wait

    def say(text: str, **_) -> MagicMock:
        said.append(text)
        return speech

    call.session.say = say
    return said, speech


async def test_hangs_up_when_the_caller_is_finished() -> None:
    script = [
        ("book_visit", BOOKING),
        "You're booked. Anything else?",
        ("end_call", {}),
    ]
    async with Call(script) as call:
        call.ending.start(60)
        await call.says("Yes, that's right.")
        assert call.ended == []
        await call.says("No, that's all.")
        await asyncio.sleep(0.05)
        assert call.heard[-1] == GOODBYE
        assert call.sent[-1] == "call_ended"
        assert call.ended == ["room", "caller finished"]


async def test_hangs_up_after_a_goodbye_without_a_booking() -> None:
    async with Call([("end_call", {})]) as call:
        call.ending.start(60)
        await call.says("Never mind, bye.")
        await asyncio.sleep(0.05)
        assert call.ended == ["room", "caller finished"]


async def test_must_ask_for_anything_else_before_hanging_up() -> None:
    script = [("book_visit", BOOKING), ("end_call", {}), "Booked. Anything else?"]
    async with Call(script) as call:
        call.ending.start(60)
        await call.says("Yes, that's right.")
        await asyncio.sleep(0.05)
        assert GOODBYE not in call.heard
        assert call.ended == []


async def test_stays_for_one_more_question() -> None:
    script = [("book_visit", BOOKING), "Anything else?", "It's eighty-nine dollars."]
    async with Call(script) as call:
        call.ending.start(60)
        await call.says("Yes, that's right.")
        await call.says("How much is the visit?")
        assert call.heard[-1] == "It's eighty-nine dollars."
        assert call.ended == []


async def test_stays_if_the_caller_interrupts_the_goodbye() -> None:
    async with Call([]) as call:
        _, goodbye = slow_goodbye(call)
        call.ending.hang_up()
        await asyncio.sleep(0.01)
        goodbye.interrupted = True
        goodbye.finished.set()
        await asyncio.sleep(0.05)
        assert call.ended == []


async def test_asks_once_then_hangs_up_when_the_caller_goes_quiet() -> None:
    script = [("book_visit", BOOKING), "You're booked. Anything else?"]
    async with Call(script) as call:
        call.ending.start(60)
        await call.says("Yes, that's right.")
        await asyncio.sleep(0.5)
        assert call.heard[-2:] == [STILL_THERE, GOODBYE]
        assert call.ended == ["room", "caller finished"]


async def test_an_answer_stops_the_quiet_check(monkeypatch) -> None:
    monkeypatch.setattr(call_ending, "NO_ANSWER_SECONDS", 0.2)
    async with Call([]) as call:
        call.ending.visit_booked()
        call.ending._on_user_state(MagicMock(new_state="away"))
        await asyncio.sleep(0.05)
        call.ending._on_user_state(MagicMock(new_state="speaking"))
        await asyncio.sleep(0.3)
        assert call.heard == [STILL_THERE]
        assert call.ended == []


async def test_silence_before_a_booking_does_not_hang_up() -> None:
    async with Call(["What's the problem?"]) as call:
        call.ending.start(60)
        await call.says("Hi.")
        await asyncio.sleep(0.4)
        assert STILL_THERE not in call.heard
        assert call.ended == []


async def test_time_limit_says_goodbye_then_ends_the_call() -> None:
    async with Call([]) as call:
        call.ending.start(0.05)
        await asyncio.sleep(0.01)
        assert call.ended == []
        await asyncio.sleep(0.15)
        assert call.heard == [TIME_UP_GOODBYE]
        assert call.sent == ["time_up"]
        assert call.ended == ["room", "time limit"]


@pytest.mark.parametrize("problem", ["error", "stuck"])
async def test_the_call_still_ends_if_the_goodbye_fails(problem) -> None:
    async with Call([]) as call:
        slow_goodbye(call)
        if problem == "error":
            call.session.say = MagicMock(side_effect=RuntimeError("no voice"))
        call.ending.start(0)
        await asyncio.sleep(0.7)
        assert call.ended == ["room", "time limit"]


async def test_the_call_still_ends_if_the_page_cannot_be_told(monkeypatch) -> None:
    monkeypatch.setattr(demo_events, "SEND_TIMEOUT_SECONDS", 0.05)
    async with Call([]) as call:
        call.events._send = lambda _: asyncio.sleep(60)
        call.ending.start(0)
        await asyncio.sleep(0.3)
        assert call.ended == ["room", "time limit"]


async def test_time_limit_does_not_say_goodbye_twice() -> None:
    async with Call([]) as call:
        said, goodbye = slow_goodbye(call)
        call.ending.start(0.05)
        call.ending.hang_up()
        await asyncio.sleep(0.15)
        assert call.ended == []
        goodbye.finished.set()
        await asyncio.sleep(0.05)
        assert said == [GOODBYE]
        assert call.ended == ["room", "caller finished"]


async def test_nothing_else_ends_the_call_once_time_is_up() -> None:
    async with Call([]) as call:
        said, goodbye = slow_goodbye(call)
        call.ending.start(0)
        await asyncio.sleep(0.05)
        call.ending.hang_up()
        goodbye.finished.set()
        await asyncio.sleep(0.05)
        assert said == [TIME_UP_GOODBYE]
        assert call.ended == ["room", "time limit"]


async def test_nothing_happens_after_the_caller_leaves() -> None:
    async with Call([]) as call:
        call.ending.start(0.05)
        await call.ending.aclose()
        await asyncio.sleep(0.1)
        assert call.heard == []
        assert call.ended == []
